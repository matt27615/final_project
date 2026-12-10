// components/TeamLogo.js
// Shows a team logo loaded from the web. If the image cannot load (offline, bad link)
// it falls back to a round badge with the team abbreviation, so a card never looks broken.

import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

export default function TeamLogo({ team, size = 44 }) {
  // useState remembers whether the image failed to load
  const [failed, setFailed] = useState(false);

  if (failed || !team.logo) {
    return (
      <View style={[styles.badge, { width: size, height: size, borderRadius: size / 2 }]}>
        <Text style={[styles.badgeText, { fontSize: size * 0.32 }]}>{team.abbr}</Text>
      </View>
    );
  }

  return (
    <Image
      source={{ uri: team.logo }}
      style={{ width: size, height: size }}
      resizeMode="contain"
      onError={() => setFailed(true)}
      accessibilityLabel={`${team.name} logo`}
    />
  );
}

const styles = StyleSheet.create({
  badge: {
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: colors.text, fontWeight: '700' },
});
