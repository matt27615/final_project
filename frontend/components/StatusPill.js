// components/StatusPill.js
// Small coloured label for an entry's result (pending / won / lost / push).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing } from '../theme';

const LOOK = {
  pending: { label: 'Pending', color: colors.warn },
  won: { label: 'Won', color: colors.good },
  lost: { label: 'Lost', color: colors.bad },
  push: { label: 'Push', color: colors.muted },
};

export default function StatusPill({ status }) {
  const look = LOOK[status] || LOOK.pending;
  return (
    <View style={[styles.pill, { borderColor: look.color }]}>
      <Text style={[styles.text, { color: look.color }]}>{look.label}</Text>
    </View>
  );
}

// "+0.93u" / "-1.00u"
export const formatUnits = (u) => `${u > 0 ? '+' : ''}${Number(u).toFixed(2)}u`;

const styles = StyleSheet.create({
  pill: { borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: spacing.sm + 2, paddingVertical: 2 },
  text: { fontSize: fonts.small, fontWeight: '700' },
});
