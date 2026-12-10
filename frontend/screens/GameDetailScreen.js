// screens/GameDetailScreen.js
// Detail view for one game (opened from the Lines list). For each market it shows all three
// books side by side, then scores both Underdog sides against the market.

import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import BookTable from '../components/BookTable';
import TeamLogo from '../components/TeamLogo';
import ValueBadge from '../components/ValueBadge';
import UnderdogEntry, { parseUnderdog } from '../components/UnderdogEntry';
import { colors, fonts, radius, spacing } from '../theme';
import {
  BOOK_LABELS,
  MARKETS,
  MARKET_LABELS,
  analyzeGame,
  formatPct,
  lineGap,
} from '../utils/odds';

export default function GameDetailScreen({ route, navigation }) {
  // The game object is passed from the list screen through navigation params.
  const base = route.params.game;

  // Live games come without Underdog numbers; the user types them per market.
  const [udInputs, setUdInputs] = useState({});
  const parsed = {};
  MARKETS.forEach((m) => {
    parsed[m] = base.live ? parseUnderdog(m, udInputs[m]) : { entry: null, error: null };
  });
  const game = useMemo(() => {
    if (!base.live) return base;
    const underdog = { format: 'decimal' };
    MARKETS.forEach((m) => {
      if (parsed[m].entry) underdog[m] = parsed[m].entry;
    });
    const books = { ...base.books };
    if (Object.keys(underdog).length > 1) books.underdog = underdog;
    return { ...base, books };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, udInputs]);
  const analysis = analyzeGame(game);

  // Jump to the Log tab with this side pre-filled.
  const logSide = (market, side) => {
    const line = game.books.underdog[market].line;
    navigation.navigate('Entries', {
      screen: 'LogForm',
      params: { prefill: {
        game: `${game.away.abbr} @ ${game.home.abbr}`,
        market,
        pick: side.label,
        line: line === undefined ? '' : String(market === 'spread' && side.side === 'home' ? -line : line),
        multiplier: String(side.mult),
        stake: '',
        notes: '',
        fair_prob: side.fair,
        value_pct: side.value === undefined || side.value === null ? undefined : side.value * 100,
      } },
    });
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.team}>
          <TeamLogo team={game.away} size={56} />
          <Text style={styles.teamName}>{game.away.name}</Text>
        </View>
        <Text style={styles.at}>@</Text>
        <View style={styles.team}>
          <TeamLogo team={game.home} size={56} />
          <Text style={styles.teamName}>{game.home.name}</Text>
        </View>
      </View>
      <Text style={styles.tip}>Tip-off {game.tip} CT{game.live ? ' · live lines' : ''}</Text>

      {/* One section per market */}
      {MARKETS.map((market) => {
        const info = analysis[market];
        const gap = lineGap(game, market);
        return (
          <View key={market} style={styles.section}>
            <Text style={styles.sectionTitle}>{MARKET_LABELS[market]}</Text>
            {Object.keys(game.books).some((b) => game.books[b][market]) ? (
              <BookTable game={game} market={market} />
            ) : (
              <Text style={styles.gapNote}>No lines posted for this market yet.</Text>
            )}

            {gap > 0 && (
              <Text style={styles.gapNote}>
                The books are {gap} {gap === 1 ? 'point' : 'points'} apart on this line, so the
                estimate adjusts for the difference.
              </Text>
            )}

            {base.live && (
              <UnderdogEntry
                market={market}
                game={game}
                value={udInputs[market]}
                onChange={(v) => setUdInputs((prev) => ({ ...prev, [market]: v }))}
                error={parsed[market].error}
              />
            )}

            {/* Underdog sides, scored against the FanDuel / DraftKings market */}
            {info.sides.map((side) => (
              <View key={side.side} style={styles.sideCard}>
                <View style={styles.sideTop}>
                  <Text style={styles.sideLabel}>{side.label}</Text>
                  <ValueBadge value={side.value} />
                </View>
                <Text style={styles.sideDetail}>
                  Underdog pays {side.mult.toFixed(2)}x, so it needs a {formatPct(side.breakEven)} win
                  chance to break even. The market says {formatPct(side.fair)}.
                </Text>
                <Pressable
                  style={({ pressed }) => [styles.logBtn, pressed && styles.pressed]}
                  onPress={() => logSide(market, side)}
                  accessibilityRole="button"
                >
                  <Text style={styles.logBtnText}>Log this line</Text>
                </Pressable>
              </View>
            ))}

            {info.fair && (
              <Text style={styles.footnote}>
                Underdog's fee on this market: {formatPct(info.hold)}.{' '}
                {info.fair.perBook
                  .map((b) => `${BOOK_LABELS[b.book]} fair first side ${formatPct(b.first)}`)
                  .join('; ')}
                .
              </Text>
            )}
          </View>
        );
      })}

      <Text style={styles.disclaimer}>
        Value = fair win chance x Underdog multiplier - 1. It is an estimate for learning
        purposes, not betting advice.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', marginTop: spacing.sm },
  team: { alignItems: 'center', width: 130 },
  teamName: { color: colors.text, fontSize: fonts.body, fontWeight: '700', textAlign: 'center', marginTop: spacing.sm },
  at: { color: colors.muted, fontSize: fonts.h2 },
  tip: { color: colors.muted, textAlign: 'center', marginTop: spacing.md, marginBottom: spacing.lg },
  section: { marginBottom: spacing.xl },
  sectionTitle: { color: colors.text, fontSize: fonts.h2, fontWeight: '800', marginBottom: spacing.sm },
  gapNote: { color: colors.warn, fontSize: fonts.small, marginBottom: spacing.md, lineHeight: 17 },
  sideCard: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  sideTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sideLabel: { color: colors.text, fontSize: fonts.h3, fontWeight: '700' },
  sideDetail: { color: colors.muted, fontSize: fonts.small + 1, lineHeight: 18, marginTop: spacing.sm },
  logBtn: {
    alignSelf: 'flex-start',
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  logBtnText: { color: colors.accent, fontSize: fonts.small + 1, fontWeight: '700' },
  pressed: { opacity: 0.7 },
  footnote: { color: colors.muted, fontSize: fonts.small, marginTop: spacing.xs, lineHeight: 16 },
  disclaimer: { color: colors.muted, fontSize: fonts.small, textAlign: 'center', marginTop: spacing.md },
});
