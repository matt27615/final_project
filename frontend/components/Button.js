// components/Button.js
// One button component for the whole app: kind = "primary" | "secondary" | "danger".
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { colors, fonts, radius, spacing } from '../theme';

export default function Button({ title, onPress, kind = 'primary', busy = false, disabled = false, style }) {
  const off = busy || disabled;
  return (
    <Pressable
      onPress={off ? undefined : onPress}
      style={({ pressed }) => [styles.base, styles[kind], (pressed || off) && styles.dim, style]}
      accessibilityRole="button"
      accessibilityState={{ disabled: off }}
    >
      {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={[styles.text, kind === 'secondary' && styles.textSecondary, kind === 'danger' && styles.textDanger]}>{title}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.md, paddingVertical: spacing.md + 2, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  primary: { backgroundColor: colors.accent },
  secondary: { borderWidth: 1.5, borderColor: colors.accent },
  danger: { borderWidth: 1.5, borderColor: colors.bad },
  dim: { opacity: 0.6 },
  text: { color: '#FFFFFF', fontSize: fonts.body, fontWeight: '700' },
  textSecondary: { color: colors.accent },
  textDanger: { color: colors.bad },
});
