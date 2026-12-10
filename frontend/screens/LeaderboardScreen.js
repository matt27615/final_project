// screens/LeaderboardScreen.js
// Leaderboard (READ): ranks users who opted in by unit profit. Each settled entry is one unit
// (a win pays multiplier - 1, a loss costs 1), so results are comparable without real money.

import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import Button from '../components/Button';
import Chip from '../components/Chip';
import { formatUnits } from '../components/StatusPill';
import { useAuth } from '../context/AuthContext';
import { colors, fonts, radius, spacing } from '../theme';
import { api } from '../utils/api';

const RANGES = [
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'all', label: 'All time' },
];

export default function LeaderboardScreen({ navigation }) {
  const { user } = useAuth();
  const [range, setRange] = useState('all');
  const [board, setBoard] = useState(null); // { rows, min_settled }
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        setBoard(await api(`/leaderboard?range=${range}`));
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [range]
  );

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const header = (
    <View>
      <Text style={styles.title}>Leaderboard</Text>
      <Text style={styles.subtitle}>Ranked by unit profit. One unit per settled entry; not real money.</Text>
      <View style={styles.chips}>
        {RANGES.map((r) => (
          <Chip key={r.key} label={r.label} active={range === r.key} onPress={() => setRange(r.key)} />
        ))}
      </View>
      {!user.is_public ? (
        <View style={styles.optIn}>
          <Text style={styles.optInText}>You are hidden from the leaderboard. Turn it on in Account to be ranked.</Text>
          <Button title="Open Account" kind="secondary" onPress={() => navigation.navigate('Home', { screen: 'Account' })} />
        </View>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {loading && !board ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.centerText}>Loading the leaderboard...</Text>
        </View>
      ) : error && !board ? (
        <View style={styles.center}>
          <Text style={styles.centerText}>{error}</Text>
          <Button title="Try again" onPress={() => load()} style={{ alignSelf: 'stretch', marginTop: spacing.lg }} />
        </View>
      ) : (
        <FlatList
          data={board ? board.rows : []}
          keyExtractor={(r) => r.user_id}
          ListHeaderComponent={header}
          contentContainerStyle={styles.list}
          refreshing={refreshing}
          onRefresh={() => load(true)}
          ListEmptyComponent={
            <Text style={styles.empty}>
              Nobody is ranked yet. Users need {board ? board.min_settled : 5} settled entries and must opt in on the Account screen.
            </Text>
          }
          renderItem={({ item }) => {
            const me = item.user_id === user.id;
            return (
              <Pressable
                style={({ pressed }) => [styles.row, me && styles.rowMe, pressed && { opacity: 0.7 }]}
                onPress={() => navigation.navigate('UserEntries', { id: item.user_id, username: item.username })}
                accessibilityRole="button"
              >
                <Text style={styles.rank}>{item.rank}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>
                    {item.username}
                    {me ? ' (you)' : ''}
                  </Text>
                  <Text style={styles.stats}>
                    {item.won}-{item.lost}
                    {item.push ? `-${item.push}` : ''} · {Math.round(item.win_rate * 100)}% wins · {item.settled} settled
                  </Text>
                </View>
                <Text style={[styles.units, { color: item.units > 0 ? colors.good : item.units < 0 ? colors.bad : colors.muted }]}>
                  {formatUnits(item.units)}
                </Text>
              </Pressable>
            );
          }}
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
  title: { color: colors.text, fontSize: fonts.title, fontWeight: '800' },
  subtitle: { color: colors.muted, fontSize: fonts.body - 1, marginTop: spacing.xs, marginBottom: spacing.lg },
  chips: { flexDirection: 'row', marginBottom: spacing.lg },
  optIn: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, marginBottom: spacing.lg },
  optInText: { color: colors.muted, fontSize: fonts.body - 1, marginBottom: spacing.md, lineHeight: 20 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: spacing.xl, fontSize: fonts.body, lineHeight: 22 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.lg, marginBottom: spacing.md },
  rowMe: { borderColor: colors.accent },
  rank: { color: colors.accent, fontSize: fonts.h2, fontWeight: '800', width: 36 },
  name: { color: colors.text, fontSize: fonts.h3, fontWeight: '700' },
  stats: { color: colors.muted, fontSize: fonts.small + 1, marginTop: 2 },
  units: { fontSize: fonts.h3, fontWeight: '800', marginLeft: spacing.md },
});
