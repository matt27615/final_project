// utils/odds.js
// Pure helper functions for the odds maths. No React in here, so they are easy to test.
//
// Background:
//  * A sportsbook price contains a fee ("vig"), so the two sides of a market add up to
//    MORE than 100%. Dividing each side by the total removes the fee and gives a
//    "no-vig" (fair) probability.
//  * FanDuel and DraftKings are used as the market reference. Underdog is the book being scored.
//  * When two books use different lines (e.g. -2.5 vs -1.5) we shift the probability by a
//    fixed amount per point. POINT_VALUE is an approximation for NBA spreads and totals.

export const POINT_VALUE = 0.027; // about 2.7% win probability per point of line (estimate)
export const REFERENCE_BOOKS = ['fanduel', 'draftkings'];
export const BOOK_LABELS = {
  underdog: 'Underdog',
  fanduel: 'FanDuel',
  draftkings: 'DraftKings',
};
export const MARKETS = ['spread', 'total', 'moneyline'];
export const MARKET_LABELS = { spread: 'Spread', total: 'Total', moneyline: 'Moneyline' };

// The two sides of each market. The FIRST side is the one we compute the probability for.
const SIDES = {
  spread: ['away', 'home'],
  total: ['over', 'under'],
  moneyline: ['away', 'home'],
};

// ---- price conversions ---------------------------------------------------

// American odds (-110, +150) -> implied probability including the fee
export function americanToImplied(american) {
  return american < 0 ? -american / (-american + 100) : 100 / (american + 100);
}

// Any price -> implied probability. "decimal" prices are Underdog multipliers like 1.93x.
export function priceToImplied(price, format) {
  return format === 'decimal' ? 1 / price : americanToImplied(price);
}

// Remove the fee from a two-sided market by rescaling so the two sides sum to 1.
export function noVigPair(p1, p2) {
  const total = p1 + p2;
  return [p1 / total, p2 / total];
}

// The book's fee on a two-sided market, e.g. 0.065 means 6.5%.
export function holdOf(price1, price2, format) {
  return priceToImplied(price1, format) + priceToImplied(price2, format) - 1;
}

const clamp = (p) => Math.min(0.99, Math.max(0.01, p));

// ---- formatting ----------------------------------------------------------

export function formatAmerican(a) {
  return a > 0 ? `+${a}` : `${a}`;
}

export function formatPrice(price, format) {
  return format === 'decimal' ? `${price.toFixed(2)}x` : formatAmerican(price);
}

// +1.5 / -3.5 for spreads
export function formatLine(n) {
  return n > 0 ? `+${n}` : `${n}`;
}

export function formatPct(p, digits = 1) {
  return `${(p * 100).toFixed(digits)}%`;
}

// +4.5% / -3.2% for value
export function formatValue(v) {
  const pct = (v * 100).toFixed(1);
  return v > 0 ? `+${pct}%` : `${pct}%`;
}

// ---- fair probability ----------------------------------------------------

// Probability that the FIRST side (away / over) wins at UNDERDOG's number, according to ONE
// reference book. We remove that book's fee, then shift for any difference in the line.
export function bookFirstSideProb(book, market, underdogLine) {
  const m = book[market];
  const [s1, s2] = SIDES[market];
  const [p1] = noVigPair(priceToImplied(m[s1], book.format), priceToImplied(m[s2], book.format));
  if (market === 'spread') {
    // Away team getting MORE points at Underdog's line makes the away side easier to win.
    return clamp(p1 + POINT_VALUE * (underdogLine - m.line));
  }
  if (market === 'total') {
    // A LOWER total at Underdog makes the over easier to win.
    return clamp(p1 + POINT_VALUE * (m.line - underdogLine));
  }
  return clamp(p1);
}

// Average the reference books. Returns the first-side probability, the per-book values and
// how far apart the books were (a sign the estimate is shaky).
export function fairProbability(game, market) {
  const ud = game.books.underdog[market];
  const perBook = [];
  REFERENCE_BOOKS.forEach((name) => {
    const book = game.books[name];
    if (book && book[market]) {
      perBook.push({ book: name, first: bookFirstSideProb(book, market, ud.line) });
    }
  });
  if (perBook.length === 0) return null;
  const first = perBook.reduce((sum, b) => sum + b.first, 0) / perBook.length;
  const values = perBook.map((b) => b.first);
  return { first, perBook, disagreement: Math.max(...values) - Math.min(...values) };
}

// ---- market analysis -----------------------------------------------------

function sideLabel(game, market, side, ud) {
  if (market === 'spread') {
    return side === 'away'
      ? `${game.away.abbr} ${formatLine(ud.line)}`
      : `${game.home.abbr} ${formatLine(-ud.line)}`;
  }
  if (market === 'total') {
    return `${side === 'over' ? 'Over' : 'Under'} ${ud.line}`;
  }
  return `${side === 'away' ? game.away.abbr : game.home.abbr} to win`;
}

// Score both sides of one market at Underdog's price.
//   value = fair probability x Underdog multiplier - 1
// A positive value means Underdog pays more than the market says the side is worth.
export function analyzeMarket(game, market) {
  const ud = game.books.underdog[market];
  const fair = fairProbability(game, market);
  const sides = SIDES[market].map((side, i) => {
    const mult = ud[side];
    const p = fair ? (i === 0 ? fair.first : 1 - fair.first) : null;
    return {
      side,
      label: sideLabel(game, market, side, ud),
      mult,
      breakEven: 1 / mult,
      fair: p,
      value: p === null ? null : p * mult - 1,
    };
  });
  const best = sides.reduce((a, b) => (b.value > a.value ? b : a));
  return {
    market,
    sides,
    best,
    fair,
    hold: holdOf(ud[SIDES[market][0]], ud[SIDES[market][1]], 'decimal'),
  };
}

// How many points the books disagree on the line (spread or total). 0 for moneyline.
export function lineGap(game, market) {
  if (market === 'moneyline') return 0;
  const lines = Object.values(game.books)
    .filter((b) => b[market])
    .map((b) => b[market].line);
  if (lines.length === 0) return 0;
  return Math.max(...lines) - Math.min(...lines);
}

// Everything the list screen needs for one game.
export function analyzeGame(game) {
  const markets = {};
  MARKETS.forEach((m) => {
    // Live games have no Underdog numbers until the user types them in.
    if (!game.books.underdog || !game.books.underdog[m]) {
      markets[m] = { market: m, sides: [], best: null, fair: null, hold: null, gap: lineGap(game, m) };
    } else {
      markets[m] = { ...analyzeMarket(game, m), gap: lineGap(game, m) };
    }
  });
  return markets;
}

// Best value among the markets that are currently selected ('all' or one market name).
export function bestValueFor(analysis, marketFilter) {
  const keys = marketFilter === 'all' ? MARKETS : [marketFilter];
  let best = null;
  keys.forEach((k) => {
    const cand = analysis[k].best;
    if (cand && cand.value !== null && (best === null || cand.value > best.value)) {
      best = { ...cand, market: k };
    }
  });
  return best;
}

// Largest line gap among the selected markets.
export function maxGapFor(analysis, marketFilter) {
  const keys = marketFilter === 'all' ? MARKETS : [marketFilter];
  return Math.max(...keys.map((k) => analysis[k].gap));
}
