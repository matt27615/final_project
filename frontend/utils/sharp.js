// utils/sharp.js
// Odds helpers. The phone no longer talks to SharpAPI directly: it calls OUR server (see
// ../backend), which holds the user's encrypted API key, caches answers and spaces requests
// out for the free plan's rate limit. The reshaping of the rows into games and players below
// still happens here on the phone.

import { PROP_BOOKS } from './props';
import { americanToImplied } from './odds';
import { teamInfo } from './teams';
import { ApiError, api } from './api';

const CACHE_MS = 2 * 60 * 1000;

let keySaved = false; // does the server hold a SharpAPI key for this user?
const cache = new Map(); // cacheKey -> { t, value }

// AuthContext tells us whether the logged-in user has a saved key.
export const setKeyStatus = (value) => {
  keySaved = !!value;
  cache.clear();
};
// Kept for the screens: truthy when a key is saved on the server (the key itself never comes back).
export const getKey = () => (keySaved ? 'saved-on-server' : '');
// Screens call setKey('') when the server says the key was rejected.
export const setKey = (key) => {
  if (!key) setKeyStatus(false);
};

// Send a new key to the server (it checks it with SharpAPI, encrypts it and stores it).
export async function saveKey(key) {
  const user = await api('/me/api-key', { method: 'PUT', body: { api_key: key.trim() } });
  setKeyStatus(true);
  return user;
}

// One request through our server. route is 'events', 'games' or 'props'.
async function apiGet(route, params = {}) {
  if (!keySaved) {
    const err = new ApiError('Add your SharpAPI key first.', 409, 'no_key');
    err.code = 'auth';
    throw err;
  }
  const query = Object.entries(params)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
  try {
    return await api(`/odds/${route}${query ? `?${query}` : ''}`);
  } catch (err) {
    // Missing or rejected key: the screens treat code "auth" as "ask for the key again".
    if (err.code === 'key_rejected' || err.code === 'no_key') err.code = 'auth';
    throw err;
  }
}

// The API wraps its list in a "data" field; accept a few shapes to be safe.
function rowsOf(payload) {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === 'object') {
    for (const k of ['data', 'odds', 'results', 'items']) {
      if (Array.isArray(payload[k])) return payload[k];
    }
  }
  return [];
}

async function cached(key, loader, force) {
  const hit = cache.get(key);
  if (!force && hit && Date.now() - hit.t < CACHE_MS) return hit.value;
  const value = await loader();
  cache.set(key, { t: Date.now(), value });
  return value;
}

// Tonight's NBA games: [{ id, away, home, start }] sorted by start time.
export function fetchEvents(force = false) {
  return cached(
    'events',
    async () => {
      const rows = rowsOf(
        await apiGet('events')
      );
      const seen = new Map();
      rows.forEach((r) => {
        if (r.event_id && !seen.has(r.event_id)) {
          seen.set(r.event_id, {
            id: r.event_id,
            away: r.away_team,
            home: r.home_team,
            start: r.event_start_time,
          });
        }
      });
      return [...seen.values()].sort((a, b) => String(a.start).localeCompare(String(b.start)));
    },
    force
  );
}

// All player-prop rows (main and alternate lines) for one game and one market.
export function fetchMarket(eventId, market, force = false) {
  return cached(
    `${eventId}|${market}`,
    async () => {
      const out = [];
      for (let offset = 0; offset <= 800; offset += 200) {
        const rows = rowsOf(
          await apiGet('props', { event_id: eventId, market, offset })
        );
        out.push(...rows);
        if (rows.length < 200) break;
      }
      return out;
    },
    force
  );
}

// ---- live game lines (spread / total / moneyline) --------------------------------------
// Downloads the main pre-game lines from DraftKings and FanDuel and reshapes them into the
// same format as assets/lines.json, so the Lines screen can show either source.

const SIDE_PAIRS = { moneyline: ['away', 'home'], point_spread: ['away', 'home'], total_points: ['over', 'under'] };

function pickPrice(g, side) {
  return g[side] ? g[side].price : undefined;
}

// Turn all rows for ONE event / book / market into { line?, a, b } in our format.
function reshapeMarket(market, rows) {
  const [a, b] = SIDE_PAIRS[market];
  const groups = new Map();
  rows.forEach((r) => {
    const side = r.selection_type;
    const price = Number(r.odds_american);
    if (![a, b].includes(side) || Number.isNaN(price)) return;
    const line = r.line == null ? null : Number(r.line);
    // Group spread rows by absolute line (the two sides have opposite signs); totals by line.
    const k = market === 'point_spread' ? (line == null ? 'x' : Math.abs(line)) : market === 'total_points' ? line : 'ml';
    const g = groups.get(k) || {};
    g[side] = { price, line };
    groups.set(k, g);
  });
  // If several lines were returned, use the one whose two prices are closest to even.
  let best = null;
  let bestGap = Infinity;
  groups.forEach((g) => {
    if (!g[a] || !g[b]) return;
    const gap = Math.abs(americanToImplied(g[a].price) - americanToImplied(g[b].price));
    if (gap < bestGap) {
      bestGap = gap;
      best = g;
    }
  });
  if (!best) return null;

  if (market === 'moneyline') return { away: best.away.price, home: best.home.price };
  if (market === 'total_points') {
    return { line: best.over.line, over: best.over.price, under: best.under.price };
  }
  // Spread: our format stores the AWAY team's line (+ means the away team is the underdog).
  let awayLine = best.away.line;
  const homeLine = best.home.line;
  if (awayLine == null && homeLine != null) {
    awayLine = -homeLine;
  } else if (awayLine != null && homeLine != null && awayLine * homeLine > 0) {
    // Both signs match, so the feed is not signing per side: the favourite has the shorter price.
    awayLine = best.away.price < best.home.price ? -Math.abs(awayLine) : Math.abs(awayLine);
  }
  if (awayLine == null) return null;
  return { line: awayLine, away: best.away.price, home: best.home.price };
}

// Local kickoff time, e.g. "6:10 PM" (Central time when the phone supports it).
function tipTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  try {
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' });
  } catch (e) {
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }
}

export function fetchLiveGames(force = false) {
  return cached(
    'live-games',
    async () => {
      const rows = [];
      for (let offset = 0; offset <= 400; offset += 200) {
        const page = rowsOf(
          await apiGet('games', { offset })
        );
        rows.push(...page);
        if (page.length < 200) break;
      }

      // Group rows by event, then by book and market.
      const events = new Map();
      rows.forEach((r) => {
        if (!r.event_id) return;
        if (!events.has(r.event_id)) {
          events.set(r.event_id, { id: r.event_id, away: r.away_team, home: r.home_team, start: r.event_start_time, rows: {} });
        }
        const ev = events.get(r.event_id);
        const marketName = r.market_type || r.market;
        if (!SIDE_PAIRS[marketName]) return;
        const k = `${r.sportsbook}|${marketName}`;
        (ev.rows[k] = ev.rows[k] || []).push(r);
      });

      const now = Date.now();
      const games = [];
      events.forEach((ev) => {
        const startMs = new Date(ev.start).getTime();
        // Keep upcoming games within the next 36 hours (skip anything already started).
        if (!Number.isNaN(startMs) && (startMs < now - 15 * 60 * 1000 || startMs > now + 36 * 3600 * 1000)) return;
        const books = {};
        PROP_BOOKS.forEach((book) => {
          const entry = { format: 'american' };
          [['spread', 'point_spread'], ['total', 'total_points'], ['moneyline', 'moneyline']].forEach(([ours, theirs]) => {
            const shaped = ev.rows[`${book}|${theirs}`] && reshapeMarket(theirs, ev.rows[`${book}|${theirs}`]);
            if (shaped) entry[ours] = shaped;
          });
          if (entry.spread || entry.total || entry.moneyline) books[book] = entry;
        });
        if (Object.keys(books).length === 0) return;
        games.push({
          id: ev.id,
          tip: tipTime(ev.start),
          startMs,
          live: true,
          away: teamInfo(ev.away),
          home: teamInfo(ev.home),
          books,
        });
      });
      return games.sort((x, y) => x.startMs - y.startMs);
    },
    force
  );
}
