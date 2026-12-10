// components/ValueBadge.js
// Coloured pill showing the estimated value of a side, e.g. "-3.5%".
//   green  = value of +2% or more (priced in your favour)
//   yellow = between -2% and +2% (roughly fair)
//   red    = below -2% (the fee costs more than any edge)

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing } from '../theme';
import { formatValue } from '../utils/odds';

export default function ValueBadge({ value }) {
  if (value === null || value === undefined) return null;
  const tone = value >= 0.02 ? colors.good : value > -0.02 ? colors.warn : colors.bad;
  return (
    <View style={[styles.pill, { borderColor: tone }]}>
      <Text style={[styles.text, { color: tone }]}>{formatValue(value)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    minWidth: 62,
    alignItems: 'center',
  },
  text: { fontSize: fonts.small + 1, fontWeight: '700' },
});
