// components/Banner.js
// A coloured message box: type = "error" | "success" | "info".
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radius, spacing } from '../theme';

const LOOK = {
  error: { icon: 'alert-circle', color: colors.bad },
  success: { icon: 'checkmark-circle', color: colors.good },
  info: { icon: 'information-circle', color: colors.accent },
};

export default function Banner({ type = 'info', text, style }) {
  if (!text) return null;
  const look = LOOK[type];
  return (
    <View style={[styles.box, { borderColor: look.color }, style]}>
      <Ionicons name={look.icon} size={20} color={look.color} />
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: colors.card, borderWidth: 1, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md },
  text: { color: colors.text, fontSize: fonts.body - 1, marginLeft: spacing.sm, flex: 1, lineHeight: 20 },
});
