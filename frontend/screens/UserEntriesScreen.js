// screens/UserEntriesScreen.js
// The entries another (public) user has logged. Opened by tapping a name on the leaderboard.

import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import StatusPill, { formatUnits } from '../components/StatusPill';
import { colors, fonts, radius, spacing } from '../theme';
import { api } from '../utils/api';

export default function UserEntriesScreen({ route, navigation }) {
  const { id, username } = route.params;
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);

  useFocusEffect(
    useCallback(() => {
      navigation.setOptions({ title: `${username}'s entries` });
      (async () => {
        try {
          setItems((await api(`/users/${id}/entries`)).items);
          setError(null);
        } catch (err) {
          setError(err.message);
        }
      })();
    }, [id, username, navigation])
  );

  if (!items) {
    return (
      <View style={styles.center}>
        {error ? <Text style={styles.centerText}>{error}</Text> : <ActivityIndicator size="large" color={colors.accent} />}
      </View>
    );
  }
  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.list}
      data={items}
      keyExtractor={(e) => e.id}
      ListEmptyComponent={<Text style={styles.centerText}>No entries yet.</Text>}
      renderItem={({ item }) => (
        <Pressable style={styles.row} onPress={() => navigation.navigate('EntryDetail', { id: item.id })} accessibilityRole="button">
          <View style={{ flex: 1 }}>
            <Text style={styles.game}>{item.game}</Text>
            <Text style={styles.pick}>
              {item.pick} · {item.multiplier.toFixed(2)}x
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <StatusPill status={item.status} />
            {item.status !== 'pending' ? <Text style={styles.units}>{formatUnits(item.units)}</Text> : null}
          </View>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  list: { padding: spacing.lg },
  center: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  centerText: { color: colors.muted, fontSize: fonts.body, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.lg, marginBottom: spacing.md },
  game: { color: colors.text, fontSize: fonts.h3, fontWeight: '700' },
  pick: { color: colors.muted, fontSize: fonts.body - 1, marginTop: 2 },
  units: { color: colors.text, fontSize: fonts.small + 1, fontWeight: '700', marginTop: spacing.xs },
});
