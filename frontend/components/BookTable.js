// components/BookTable.js
// Side-by-side table for ONE market (spread, total or moneyline) showing what each
// sportsbook is offering. Used on the game detail screen.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing } from '../theme';
import { BOOK_LABELS, formatLine, formatPrice } from '../utils/odds';

// Build the two text cells (one per side) for a book in a given market.
function cells(game, market, book) {
  const m = book[market];
  if (market === 'spread') {
    return [
      `${game.away.abbr} ${formatLine(m.line)}  ${formatPrice(m.away, book.format)}`,
      `${game.home.abbr} ${formatLine(-m.line)}  ${formatPrice(m.home, book.format)}`,
    ];
  }
  if (market === 'total') {
    return [`O ${m.line}  ${formatPrice(m.over, book.format)}`, `U ${m.line}  ${formatPrice(m.under, book.format)}`];
  }
  return [
    `${game.away.abbr}  ${formatPrice(m.away, book.format)}`,
    `${game.home.abbr}  ${formatPrice(m.home, book.format)}`,
  ];
}

export default function BookTable({ game, market }) {
  const names = Object.keys(game.books).filter((b) => game.books[b][market]);
  return (
    <View style={styles.table}>
      {names.map((name, i) => {
        const [left, right] = cells(game, market, game.books[name]);
        return (
          <View key={name} style={[styles.row, i === 0 && styles.firstRow]}>
            <Text style={[styles.book, name === 'underdog' && styles.underdog]}>{BOOK_LABELS[name]}</Text>
            <Text style={styles.cell}>{left}</Text>
            <Text style={styles.cell}>{right}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  table: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    overflow: 'hidden',
    marginBottom: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.card,
  },
  firstRow: { borderTopWidth: 0 },
  book: { color: colors.muted, width: 78, fontSize: fonts.small + 1, fontWeight: '600' },
  underdog: { color: colors.accent },
  cell: { color: colors.text, flex: 1, fontSize: fonts.small + 1 },
});
