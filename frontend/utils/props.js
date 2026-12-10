// utils/props.js
// Math for player props. A "ladder" is every line a book offers for a player (e.g. 19.5, 22.5,
// 24.5 points), each with an Over and an Under price. For every book we:
//   1. convert American prices to implied probabilities,
//   2. remove the book's fee where both sides are posted (two-sided lines),
//   3. estimate the fair chance of the Over at any line by interpolating the ladder.
// The result is compared with Underdog's multiplier:  value = fair probability x multiplier - 1.

import { americanToImplied } from './odds';

export const PROP_BOOKS = ['draftkings', 'fanduel'];
export const PROP_BOOK_LABELS = { draftkings: 'DraftKings', fanduel: 'FanDuel' };
export const STATS = [
  { key: 'points', market: 'player_points', label: 'Points' },
  { key: 'rebounds', market: 'player_rebounds', label: 'Rebounds' },
  { key: 'assists', market: 'player_assists', label: 'Assists' },
];

const logit = (p) => Math.log(p / (1 - p));
const invLogit = (x) => 1 / (1 + Math.exp(-x));

// "Luka Dončić" -> "luka doncic" so names match across books.
export function normName(name) {
  return String(name || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, '')
    .trim();
}

const median = (arr) => {
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

// Turn one book's raw {line -> {over, under}} map into a sorted list of
// { line, pOver, kind } points. kind is 'two-sided' (fee removed exactly) or
// 'one-sided' (only one price posted, so the fee is estimated).
function buildCurve(lineMap) {
  const entries = [...lineMap.entries()].sort((a, b) => a[0] - b[0]);
  const totals = entries.filter(([, d]) => d.over != null && d.under != null).map(([, d]) => d.over + d.under);
  const K = totals.length ? median(totals) : 1.06;
  const points = [];
  entries.forEach(([line, d]) => {
    if (d.over != null && d.under != null) {
      points.push({ line, pOver: d.over / (d.over + d.under), kind: 'two-sided' });
    } else if (d.over != null) {
      points.push({ line, pOver: Math.min(d.over / K, 0.999), kind: 'one-sided' });
    } else if (d.under != null) {
      points.push({ line, pOver: 1 - Math.min(d.under / K, 0.999), kind: 'one-sided' });
    }
  });
  return { points, hold: K - 1 };
}

// Group the raw API rows by player. Returns [{ key, name, curves: { draftkings, fanduel }, mainLine }]
export function buildPlayers(rows) {
  const players = new Map();
  rows.forEach((r) => {
    const side = r.selection_type;
    if ((side !== 'over' && side !== 'under') || r.line == null || !r.player_name) return;
    if (!PROP_BOOKS.includes(r.sportsbook)) return;
    const price = Number(r.odds_american);
    if (Number.isNaN(price)) return;
    const key = normName(r.player_name);
    if (!players.has(key)) players.set(key, { key, name: r.player_name, raw: {} });
    const p = players.get(key);
    if (!p.raw[r.sportsbook]) p.raw[r.sportsbook] = new Map();
    const lineMap = p.raw[r.sportsbook];
    const line = Number(r.line);
    const slot = lineMap.get(line) || {};
    slot[side] = americanToImplied(price);
    lineMap.set(line, slot);
  });

  return [...players.values()]
    .map((p) => {
      const curves = {};
      PROP_BOOKS.forEach((book) => {
        if (p.raw[book]) curves[book] = buildCurve(p.raw[book]);
      });
      const mainLines = {};
      PROP_BOOKS.forEach((book) => {
        if (curves[book]) mainLines[book] = mainLineOf(curves[book].points);
      });
      return { key: p.key, name: p.name, curves, mainLines };
    })
    .filter((p) => Object.keys(p.curves).length > 0)
    .sort((a, b) => a.name.localeCompare(b.name));
}

// The "main" line is the one where the Over is closest to a coin flip.
function mainLineOf(points) {
  if (!points.length) return null;
  const two = points.filter((pt) => pt.kind === 'two-sided');
  const pool = two.length ? two : points;
  return pool.reduce((best, pt) => (Math.abs(pt.pOver - 0.5) < Math.abs(best.pOver - 0.5) ? pt : best)).line;
}

// Fair chance of the Over at `line` from one book's points (null if outside the book's range).
export function pOverAt(points, line) {
  if (!points.length) return null;
  const exact = points.find((pt) => Math.abs(pt.line - line) < 1e-9);
  if (exact) return { p: exact.pOver, kind: exact.kind };
  if (line < points[0].line || line > points[points.length - 1].line) return null;
  // points are sorted by line: lo = last point below, hi = first point above
  const lo = [...points].reverse().find((pt) => pt.line < line);
  const hi = points.find((pt) => pt.line > line);
  const w = (line - lo.line) / (hi.line - lo.line);
  const p = invLogit((1 - w) * logit(lo.pOver) + w * logit(hi.pOver));
  const exactBoth = lo.kind === 'two-sided' && hi.kind === 'two-sided';
  return { p, kind: exactBoth ? 'interpolated' : 'approximate' };
}

// Combine both books at `line`. Returns null if neither book covers that line.
export function fairAtLine(player, line) {
  const per = {};
  PROP_BOOKS.forEach((book) => {
    if (!player.curves[book]) return;
    const hit = pOverAt(player.curves[book].points, line);
    if (hit) per[book] = hit;
  });
  const hits = Object.values(per);
  if (!hits.length) return null;
  const over = hits.reduce((sum, h) => sum + h.p, 0) / hits.length;
  const spread = hits.length > 1 ? Math.max(...hits.map((h) => h.p)) - Math.min(...hits.map((h) => h.p)) : null;
  return { per, over, under: 1 - over, spread, approx: hits.some((h) => h.kind !== 'two-sided') };
}

// value = fair probability x Underdog multiplier - 1
export const propValue = (p, mult) => p * mult - 1;

// Ladder rows for the detail table: every line either book offers.
export function ladderRows(player) {
  const lines = new Set();
  PROP_BOOKS.forEach((b) => player.curves[b]?.points.forEach((pt) => lines.add(pt.line)));
  return [...lines]
    .sort((a, b) => a - b)
    .map((line) => {
      const row = { line };
      PROP_BOOKS.forEach((b) => {
        const pt = player.curves[b]?.points.find((x) => x.line === line);
        row[b] = pt ? { p: pt.pOver, kind: pt.kind } : null;
      });
      return row;
    });
}
