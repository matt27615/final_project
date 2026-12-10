// components/UnderdogEntry.js
// For live games: three small inputs where the user types the numbers shown on Underdog for
// one market. The parent turns them into an "underdog" book so the normal value maths runs.

import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fonts, radius, spacing } from '../theme';
import { parseNumber } from '../utils/validation';

// Convert the typed text into { line?, <side1>, <side2> } or null if it is not complete yet.
// Also returns an error message when something typed is invalid.
export function parseUnderdog(market, v = {}) {
  const num = (t) => parseNumber(String(t ?? '').trim().replace(/^\+/, ''));
  const a = num(v.a);
  const b = num(v.b);
  const typed = [v.line, v.a, v.b].some((t) => String(t ?? '').trim() !== '');
  if (!typed) return { entry: null, error: null };
  const bad = (n) => Number.isNaN(n) || n <= 1 || n > 100;
  if (market !== 'moneyline' && Number.isNaN(num(v.line))) {
    return { entry: null, error: 'Enter the line as a number, e.g. 2.5 or -3.5.' };
  }
  if (String(v.a ?? '').trim() === '' || String(v.b ?? '').trim() === '') {
    return { entry: null, error: 'Enter both multipliers, e.g. 1.93.' };
  }
  if (bad(a) || bad(b)) return { entry: null, error: 'Multipliers must be numbers above 1, e.g. 1.93.' };
  if (market === 'spread') return { entry: { line: num(v.line), away: a, home: b }, error: null };
  if (market === 'total') return { entry: { line: num(v.line), over: a, under: b }, error: null };
  return { entry: { away: a, home: b }, error: null };
}

export default function UnderdogEntry({ market, game, value, onChange, error }) {
  const labels =
    market === 'spread'
      ? { line: `${game.away.abbr} line`, a: `${game.away.abbr} mult.`, b: `${game.home.abbr} mult.` }
      : market === 'total'
      ? { line: 'Total', a: 'Over mult.', b: 'Under mult.' }
      : { a: `${game.away.abbr} mult.`, b: `${game.home.abbr} mult.` };
  const set = (key) => (text) => onChange({ ...value, [key]: text });

  const field = (key, placeholder, keyboard) => (
    <View style={styles.field}>
      <Text style={styles.label}>{labels[key]}</Text>
      <TextInput
        style={styles.input}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        value={value?.[key] ?? ''}
        onChangeText={set(key)}
        keyboardType={keyboard}
        autoCorrect={false}
      />
    </View>
  );

  return (
    <View style={styles.box}>
      <Text style={styles.title}>Compare with Underdog</Text>
      <Text style={styles.hint}>Type what Underdog shows to score each side against the market.</Text>
      <View style={styles.row}>
        {market !== 'moneyline' && field('line', market === 'spread' ? '+2.5' : '219.5', 'numbers-and-punctuation')}
        {field('a', '1.93', 'decimal-pad')}
        {field('b', '1.86', 'decimal-pad')}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.md, marginBottom: spacing.sm },
  title: { color: colors.accent, fontSize: fonts.body, fontWeight: '700' },
  hint: { color: colors.muted, fontSize: fonts.small, marginTop: 2, marginBottom: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  field: { flex: 1 },
  label: { color: colors.muted, fontSize: fonts.small, marginBottom: 2 },
  input: { backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, color: colors.text, fontSize: fonts.body, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  error: { color: colors.bad, fontSize: fonts.small, marginTop: spacing.xs },
});
