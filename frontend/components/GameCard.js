// components/GameCard.js
// One game in the Lines list: both team logos, tip-off time, Underdog's best-scored side in
// each market, and a note when the three books disagree on the line.

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import TeamLogo from './TeamLogo';
import ValueBadge from './ValueBadge';
import { colors, fonts, radius, spacing } from '../theme';
import { MARKETS, MARKET_LABELS, formatAmerican, formatLine } from '../utils/odds';

const SHORT = { draftkings: 'DK', fanduel: 'FD' };

// One-line summary of what the reference books post, used when there are no Underdog numbers.
function summary(game, market) {
  return Object.keys(game.books)
    .filter((b) => b !== 'underdog' && game.books[b][market])
    .map((b) => {
      const m = game.books[b][market];
      const text =
        market === 'spread'
          ? `${game.away.abbr} ${formatLine(m.line)}`
          : market === 'total'
          ? `${m.line}`
          : `${game.away.abbr} ${formatAmerican(m.away)}`;
      return `${SHORT[b]} ${text}`;
    })
    .join('  ·  ');
}

export default function GameCard({ game, analysis, marketFilter, onPress }) {
  // Show every market, or only the one the user selected.
  const markets = (marketFilter === 'all' ? MARKETS : [marketFilter]).filter(
    (m) => analysis[m].best || summary(game, m)
  );

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${game.away.name} at ${game.home.name}`}
    >
      {/* Header: logos, abbreviations, tip-off */}
      <View style={styles.header}>
        <View style={styles.team}>
          <TeamLogo team={game.away} />
          <Text style={styles.abbr}>{game.away.abbr}</Text>
        </View>
        <View style={styles.center}>
          <Text style={styles.at}>@</Text>
          <Text style={styles.tip}>{game.tip} CT</Text>
        </View>
        <View style={styles.team}>
          <TeamLogo team={game.home} />
          <Text style={styles.abbr}>{game.home.abbr}</Text>
        </View>
      </View>

      {/* One row per market: Underdog's best-scored side and its value */}
      {markets.map((m) => {
        const info = analysis[m];
        if (!info.best) {
          // Live game, no Underdog numbers entered yet: show the market lines instead.
          return (
            <View key={m} style={styles.row}>
              <Text style={styles.marketLabel}>{MARKET_LABELS[m]}</Text>
              <Text style={styles.pick} numberOfLines={1}>{summary(game, m)}</Text>
            </View>
          );
        }
        return (
          <View key={m} style={styles.row}>
            <Text style={styles.marketLabel}>{MARKET_LABELS[m]}</Text>
            <Text style={styles.pick} numberOfLines={1}>
              {info.best.label} <Text style={styles.mult}>{info.best.mult.toFixed(2)}x</Text>
            </Text>
            <ValueBadge value={info.best.value} />
          </View>
        );
      })}

      {/* Footer: warns when the books are not on the same number */}
      <View style={styles.footer}>
        {markets.some((m) => analysis[m].gap > 0) ? (
          <View style={styles.gapRow}>
            <Ionicons name="swap-vertical" size={14} color={colors.warn} />
            <Text style={styles.gapText}>Books differ on the line</Text>
          </View>
        ) : (
          <Text style={styles.sameText}>All books on the same line</Text>
        )}
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  pressed: { opacity: 0.75 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  team: { alignItems: 'center', width: 80 },
  abbr: { color: colors.text, fontSize: fonts.h3, fontWeight: '700', marginTop: spacing.xs },
  center: { alignItems: 'center' },
  at: { color: colors.muted, fontSize: fonts.h2, fontWeight: '300' },
  tip: { color: colors.muted, fontSize: fonts.small },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  marketLabel: { color: colors.muted, width: 78, fontSize: fonts.small + 1 },
  pick: { color: colors.text, flex: 1, fontSize: fonts.body, fontWeight: '600', marginRight: spacing.sm },
  mult: { color: colors.muted, fontWeight: '400' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  gapRow: { flexDirection: 'row', alignItems: 'center' },
  gapText: { color: colors.warn, fontSize: fonts.small, marginLeft: spacing.xs },
  sameText: { color: colors.muted, fontSize: fonts.small },
});
