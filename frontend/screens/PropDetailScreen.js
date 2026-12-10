// screens/PropDetailScreen.js
// One player's prop. Shows the full ladder from DraftKings and FanDuel (fee removed), then lets
// the user type the line and multipliers shown on Underdog to see the estimated value.

import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import FormField from '../components/FormField';
import ValueBadge from '../components/ValueBadge';
import { colors, fonts, radius, spacing } from '../theme';
import { formatPct } from '../utils/odds';
import { PROP_BOOKS, PROP_BOOK_LABELS, fairAtLine, ladderRows, propValue } from '../utils/props';
import { parseNumber } from '../utils/validation';

export default function PropDetailScreen({ route, navigation }) {
  const { player, stat, game } = route.params;
  const rows = ladderRows(player);
  const startLine = player.mainLines.draftkings ?? player.mainLines.fanduel;

  const [line, setLine] = useState(startLine != null ? String(startLine) : '');
  const [higher, setHigher] = useState('');
  const [lower, setLower] = useState('');
  const [errors, setErrors] = useState({});
  const [result, setResult] = useState(null);

  const check = () => {
    const found = {};
    const lineNum = parseNumber(line);
    const hi = parseNumber(higher);
    const lo = parseNumber(lower);
    if (Number.isNaN(lineNum)) found.line = 'Enter the line shown on Underdog, e.g. 24.5.';
    if (higher.trim() === '' && lower.trim() === '') {
      found.higher = 'Enter at least one multiplier.';
    }
    if (higher.trim() !== '' && (Number.isNaN(hi) || hi <= 1 || hi > 100)) {
      found.higher = 'Must be a number above 1, e.g. 1.87.';
    }
    if (lower.trim() !== '' && (Number.isNaN(lo) || lo <= 1 || lo > 100)) {
      found.lower = 'Must be a number above 1, e.g. 1.87.';
    }
    setErrors(found);
    if (Object.keys(found).length) {
      setResult(null);
      return;
    }
    const fair = fairAtLine(player, lineNum);
    if (!fair) {
      setErrors({ line: 'The books do not cover that line. Try a line inside the table above.' });
      setResult(null);
      return;
    }
    setResult({
      line: lineNum,
      fair,
      sides: [
        higher.trim() !== '' && { label: 'Higher', mult: hi, p: fair.over, value: propValue(fair.over, hi) },
        lower.trim() !== '' && { label: 'Lower', mult: lo, p: fair.under, value: propValue(fair.under, lo) },
      ].filter(Boolean),
    });
  };

  const logSide = (side) =>
    navigation.navigate('Entries', {
      screen: 'LogForm',
      params: { prefill: {
        game,
        market: 'prop',
        pick: `${player.name} ${side.label} ${String(result.line)} ${stat}`,
        line: String(result.line),
        multiplier: String(side.mult),
        stake: '',
        notes: '',
        fair_prob: side.p,
        value_pct: side.value === undefined || side.value === null ? undefined : side.value * 100,
      } },
    });

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.name}>{player.name}</Text>
      <Text style={styles.sub}>
        {stat} {game ? `· ${game}` : ''}
      </Text>

      <Text style={styles.section}>Market ladder</Text>
      <Text style={styles.note}>
        Chance of going Higher at each line, with each book's fee removed. A "~" means the book only
        posted one side, so the number is approximate.
      </Text>
      <View style={styles.table}>
        <View style={[styles.tr, styles.th]}>
          <Text style={[styles.td, styles.thText]}>Line</Text>
          {PROP_BOOKS.map((b) => (
            <Text key={b} style={[styles.td, styles.thText]}>{PROP_BOOK_LABELS[b]}</Text>
          ))}
        </View>
        {rows.map((r) => (
          <View key={r.line} style={styles.tr}>
            <Text style={[styles.td, styles.lineCell]}>{String(r.line)}</Text>
            {PROP_BOOKS.map((b) => (
              <Text key={b} style={styles.td}>
                {r[b] ? `${r[b].kind === 'two-sided' ? '' : '~'}${formatPct(r[b].p, 0)}` : '-'}
              </Text>
            ))}
          </View>
        ))}
      </View>

      <Text style={styles.section}>Compare with Underdog</Text>
      <Text style={styles.note}>Type the line and the multipliers shown on the Underdog card.</Text>
      <FormField label="Underdog line" value={line} onChangeText={setLine} keyboardType="decimal-pad" error={errors.line} />
      <View style={styles.pair}>
        <View style={styles.half}>
          <FormField label="Higher multiplier" placeholder="1.87" value={higher} onChangeText={setHigher} keyboardType="decimal-pad" error={errors.higher} />
        </View>
        <View style={styles.half}>
          <FormField label="Lower multiplier" placeholder="1.87" value={lower} onChangeText={setLower} keyboardType="decimal-pad" error={errors.lower} />
        </View>
      </View>
      <Pressable style={({ pressed }) => [styles.primary, pressed && styles.pressed]} onPress={check} accessibilityRole="button">
        <Text style={styles.primaryText}>Check value</Text>
      </Pressable>

      {result && (
        <View style={styles.results}>
          <Text style={styles.note}>
            At {String(result.line)} the books say Higher {formatPct(result.fair.over)} / Lower {formatPct(result.fair.under)}
            {result.fair.approx ? ' (approximate)' : ''}.
            {result.fair.spread != null && result.fair.spread >= 0.04
              ? ` The two books differ by ${formatPct(result.fair.spread)}.`
              : ''}
          </Text>
          {result.sides.map((s) => (
            <View key={s.label} style={styles.sideCard}>
              <View style={styles.sideTop}>
                <Text style={styles.sideLabel}>{s.label} {String(result.line)}</Text>
                <ValueBadge value={s.value} />
              </View>
              <Text style={styles.sideDetail}>
                Underdog pays {s.mult.toFixed(2)}x, so it needs {formatPct(1 / s.mult)} to break even. The market says {formatPct(s.p)}.
              </Text>
              <Pressable style={({ pressed }) => [styles.logBtn, pressed && styles.pressed]} onPress={() => logSide(s)} accessibilityRole="button">
                <Text style={styles.logBtnText}>Log this line</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}

      <Text style={styles.disclaimer}>
        Value = fair chance x Underdog multiplier - 1, before any entry fee. It is an estimate for
        learning purposes, not betting advice.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  name: { color: colors.text, fontSize: fonts.title - 4, fontWeight: '800' },
  sub: { color: colors.muted, fontSize: fonts.body, marginTop: spacing.xs },
  section: { color: colors.text, fontSize: fonts.h2, fontWeight: '800', marginTop: spacing.xl, marginBottom: spacing.xs },
  note: { color: colors.muted, fontSize: fonts.small + 1, lineHeight: 18, marginBottom: spacing.md },
  table: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.card },
  tr: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border },
  th: { backgroundColor: colors.cardAlt, borderTopWidth: 0 },
  td: { flex: 1, color: colors.text, fontSize: fonts.body, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  thText: { color: colors.muted, fontSize: fonts.small + 1, fontWeight: '700' },
  lineCell: { fontWeight: '700' },
  pair: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1 },
  primary: { backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.lg, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: fonts.h3, fontWeight: '700' },
  pressed: { opacity: 0.7 },
  results: { marginTop: spacing.lg },
  sideCard: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.md, marginBottom: spacing.sm },
  sideTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sideLabel: { color: colors.text, fontSize: fonts.h3, fontWeight: '700' },
  sideDetail: { color: colors.muted, fontSize: fonts.small + 1, lineHeight: 18, marginTop: spacing.sm },
  logBtn: { alignSelf: 'flex-start', marginTop: spacing.md, borderWidth: 1, borderColor: colors.accent, borderRadius: radius.lg, paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 2 },
  logBtnText: { color: colors.accent, fontSize: fonts.small + 1, fontWeight: '700' },
  disclaimer: { color: colors.muted, fontSize: fonts.small, textAlign: 'center', marginTop: spacing.xl },
});
