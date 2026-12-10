// screens/EntriesScreen.js
// My Entries (READ): everything the user logged, with search, a result filter, pull to refresh
// and loading / error / empty states. Tap a row to open it; "+ New" opens the Log form.

import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import Button from '../components/Button';
import Chip from '../components/Chip';
import StatusPill, { formatUnits } from '../components/StatusPill';
import { colors, fonts, radius, spacing } from '../theme';
import { api } from '../utils/api';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'won', label: 'Won' },
  { key: 'lost', label: 'Lost' },
  { key: 'push', label: 'Push' },
];

export default function EntriesScreen({ navigation }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const data = await api(`/entries?page_size=100${status === 'all' ? '' : `&status=${status}`}`);
        setItems(data.items);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [status]
  );

  // Reload every time the screen comes into view (after logging, editing or deleting).
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((e) => !q || `${e.game} ${e.pick}`.toLowerCase().includes(q));
  }, [items, query]);

  const header = (
    <View>
      <View style={styles.titleRow}>
        <Text style={styles.title}>My Entries</Text>
        <Pressable style={styles.newBtn} onPress={() => navigation.navigate('LogForm')} accessibilityRole="button">
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text style={styles.newText}>New</Text>
        </Pressable>
      </View>
      <View style={styles.search}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search game or pick"
          placeholderTextColor={colors.muted}
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>
      <View style={styles.chips}>
        {FILTERS.map((f) => (
          <Chip key={f.key} label={f.label} active={status === f.key} onPress={() => setStatus(f.key)} />
        ))}
      </View>
      <Text style={styles.count}>{visible.length} {visible.length === 1 ? 'entry' : 'entries'}</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {loading && items.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.centerText}>Loading your entries...</Text>
        </View>
      ) : error && items.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="cloud-offline-outline" size={40} color={colors.bad} />
          <Text style={styles.centerText}>{error}</Text>
          <Button title="Try again" onPress={() => load()} style={{ alignSelf: 'stretch', marginTop: spacing.lg }} />
        </View>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(e) => e.id}
          ListHeaderComponent={header}
          contentContainerStyle={styles.list}
          refreshing={refreshing}
          onRefresh={() => load(true)}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <Text style={styles.empty}>
              {items.length === 0 ? 'Nothing logged yet. Tap New to save your first line.' : 'No entries match your search.'}
            </Text>
          }
          renderItem={({ item }) => (
            <Pressable
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
              onPress={() => navigation.navigate('EntryDetail', { id: item.id })}
              accessibilityRole="button"
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.game}>{item.game}</Text>
                <Text style={styles.pick}>
                  {item.pick} · {item.multiplier.toFixed(2)}x
                </Text>
              </View>
              <View style={styles.right}>
                <StatusPill status={item.status} />
                {item.status !== 'pending' ? (
                  <Text style={[styles.units, { color: item.units > 0 ? colors.good : item.units < 0 ? colors.bad : colors.muted }]}>
                    {formatUnits(item.units)}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  list: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  centerText: { color: colors.muted, fontSize: fonts.body, textAlign: 'center', marginTop: spacing.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  title: { color: colors.text, fontSize: fonts.title, fontWeight: '800' },
  newBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.accent, borderRadius: radius.lg, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  newText: { color: '#FFFFFF', fontWeight: '700', marginLeft: 2 },
  search: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, marginBottom: spacing.md },
  searchInput: { flex: 1, color: colors.text, fontSize: fonts.body, paddingVertical: spacing.md, marginLeft: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.sm, marginBottom: spacing.md },
  count: { color: colors.muted, fontSize: fonts.small + 1, marginBottom: spacing.sm },
  empty: { color: colors.muted, textAlign: 'center', marginTop: spacing.xl, fontSize: fonts.body },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.lg, marginBottom: spacing.md },
  game: { color: colors.text, fontSize: fonts.h3, fontWeight: '700' },
  pick: { color: colors.muted, fontSize: fonts.body - 1, marginTop: 2 },
  right: { alignItems: 'flex-end', marginLeft: spacing.md },
  units: { fontSize: fonts.small + 1, fontWeight: '700', marginTop: spacing.xs },
});
