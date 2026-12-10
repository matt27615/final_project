// screens/PropsScreen.js
// Live player props. Downloads tonight's NBA games and the player lines from SharpAPI with
// fetch() + async/await, then lists the players with the DraftKings and FanDuel main lines.
// Tapping a player opens the detail screen where you compare an Underdog line.

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Chip from '../components/Chip';
import { colors, fonts, radius, spacing } from '../theme';
import { useAuth } from '../context/AuthContext';
import { fetchEvents, fetchMarket, getKey, saveKey, setKey } from '../utils/sharp';
import { STATS, buildPlayers } from '../utils/props';

const SORTS = [
  { key: 'name', label: 'Name' },
  { key: 'line', label: 'Highest line' },
];

// The line shown for a player: DraftKings if available, otherwise FanDuel.
const headlineLine = (p) => p.mainLines.draftkings ?? p.mainLines.fanduel;

export default function PropsScreen({ navigation }) {
  const { setUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const [hasKey, setHasKey] = useState(!!getKey());
  const [keyText, setKeyText] = useState('');
  const [events, setEvents] = useState([]);
  const [eventId, setEventId] = useState(null);
  const [statKey, setStatKey] = useState('points');
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('name');

  const stat = STATS.find((s) => s.key === statKey);
  const event = events.find((e) => e.id === eventId);

  // Load the list of games (once the key is known).
  const loadEvents = useCallback(async (force = false) => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchEvents(force);
      if (list.length === 0) throw new Error('No NBA games were found right now.');
      setEvents(list);
      setEventId((current) => current ?? list[0].id);
    } catch (err) {
      setLoading(false);
      if (err.code === 'auth') {
        // Wrong key: go back to the key screen so it can be re-entered.
        setKey('');
        setHasKey(false);
      }
      setError(err.message || 'Something went wrong while loading games.');
    }
  }, []);

  // Load the players for the selected game and stat.
  const loadPlayers = useCallback(async (id, market, force = false) => {
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchMarket(id, market, force);
      setPlayers(buildPlayers(rows));
    } catch (err) {
      setPlayers([]);
      if (err.code === 'auth') {
        setKey('');
        setHasKey(false);
      }
      setError(err.message || 'Something went wrong while loading players.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (hasKey) loadEvents();
  }, [hasKey, loadEvents]);

  useEffect(() => {
    if (hasKey && eventId) loadPlayers(eventId, stat.market);
  }, [hasKey, eventId, stat.market, loadPlayers]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = players.filter((p) => !q || p.name.toLowerCase().includes(q));
    if (sortBy === 'line') list.sort((a, b) => (headlineLine(b) ?? 0) - (headlineLine(a) ?? 0));
    return list;
  }, [players, query, sortBy]);

  // Send the key to our server (it verifies and stores it encrypted), then load the games.
  const connect = async () => {
    if (keyText.trim().length < 8) {
      setError('That key looks too short. Paste the full SharpAPI key.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setUser(await saveKey(keyText));
      setKeyText('');
      setHasKey(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  // The key is managed on the Account screen now.
  const openAccount = () => navigation.navigate('Home', { screen: 'Account' });

  // ---- step 1: ask for the API key ----
  if (!hasKey) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Player Props</Text>
          <Text style={styles.subtitle}>Live NBA player lines from DraftKings and FanDuel.</Text>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Connect to the live feed</Text>
            <Text style={styles.body}>
              Paste your free SharpAPI key. It is sent over HTTPS to the LineCompare server, which stores
              it encrypted. The key is never saved on this phone or shown again.
            </Text>
            <TextInput
              style={styles.input}
              placeholder="SharpAPI key"
              placeholderTextColor={colors.muted}
              value={keyText}
              onChangeText={setKeyText}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
            />
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            <Pressable style={styles.primary} onPress={connect} disabled={busy} accessibilityRole="button">
              <Text style={styles.primaryText}>{busy ? 'Checking the key...' : 'Connect'}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ---- header: game picker, stat chips, search and sort ----
  const header = (
    <View>
      <View style={styles.titleRow}>
        <Text style={styles.title}>Player Props</Text>
        <Pressable onPress={openAccount} accessibilityLabel="Account and API key" hitSlop={10}>
          <Ionicons name="settings-outline" size={22} color={colors.muted} />
        </Pressable>
      </View>
      <Text style={styles.subtitle}>
        Live lines. The free plan allows about 12 requests a minute, so loading can take a few seconds.
      </Text>

      {events.length > 0 && <Text style={styles.groupLabel}>Game</Text>}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
        {events.map((e) => (
          <Chip key={e.id} label={`${abbr(e.away)} @ ${abbr(e.home)}`} active={e.id === eventId} onPress={() => setEventId(e.id)} />
        ))}
      </ScrollView>

      <Text style={styles.groupLabel}>Stat</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
        {STATS.map((s) => (
          <Chip key={s.key} label={s.label} active={s.key === statKey} onPress={() => setStatKey(s.key)} />
        ))}
      </ScrollView>

      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search a player"
          placeholderTextColor={colors.muted}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          autoCapitalize="none"
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery('')} accessibilityLabel="Clear search">
            <Ionicons name="close-circle" size={18} color={colors.muted} />
          </Pressable>
        )}
      </View>

      <Text style={styles.groupLabel}>Sort by</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
        {SORTS.map((s) => (
          <Chip key={s.key} label={s.label} active={s.key === sortBy} onPress={() => setSortBy(s.key)} />
        ))}
      </ScrollView>

      {!loading && !error && (
        <Text style={styles.count}>
          {visible.length} {visible.length === 1 ? 'player' : 'players'}
        </Text>
      )}
    </View>
  );

  const body = loading ? (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.accent} />
      <Text style={styles.centerText}>Loading live lines...</Text>
    </View>
  ) : error ? (
    <View style={styles.center}>
      <Ionicons name="cloud-offline-outline" size={44} color={colors.bad} />
      <Text style={styles.errorTitle}>Could not load props</Text>
      <Text style={styles.centerText}>{error}</Text>
      <Pressable
        style={styles.primary}
        onPress={() => (events.length ? loadPlayers(eventId, stat.market, true) : loadEvents(true))}
        accessibilityRole="button"
      >
        <Text style={styles.primaryText}>Try again</Text>
      </Pressable>
    </View>
  ) : (
    <View style={styles.center}>
      <Ionicons name="search-outline" size={40} color={colors.muted} />
      <Text style={styles.centerText}>No players match.</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <FlatList
        data={loading || error ? [] : visible}
        keyExtractor={(item) => item.key}
        ListHeaderComponent={header}
        ListEmptyComponent={body}
        contentContainerStyle={styles.pad}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            onPress={() =>
              navigation.navigate('PropDetail', {
                player: item,
                stat: stat.label,
                statKey: stat.key,
                game: event ? `${abbr(event.away)} @ ${abbr(event.home)}` : '',
              })
            }
            accessibilityRole="button"
          >
            <View style={styles.rowText}>
              <Text style={styles.playerName}>{item.name}</Text>
              <Text style={styles.playerMeta}>
                DraftKings {fmt(item.mainLines.draftkings)}   FanDuel {fmt(item.mainLines.fanduel)}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

// Prop lines are plain numbers (24.5), unlike spreads, so no + sign.
const fmt = (n) => (n == null ? '-' : String(n));

// "Philadelphia 76ers" -> "76ers" fallback; the feed may also send abbreviations already.
function abbr(team) {
  const t = String(team || '');
  return t.length <= 4 ? t : t.split(' ').slice(-1)[0];
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  pad: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: colors.text, fontSize: fonts.title, fontWeight: '800' },
  subtitle: { color: colors.muted, fontSize: fonts.small + 1, marginTop: spacing.xs, lineHeight: 17 },
  groupLabel: { color: colors.muted, fontSize: fonts.small, fontWeight: '700', marginTop: spacing.md, marginBottom: spacing.xs, textTransform: 'uppercase' },
  chipRow: { flexGrow: 0 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    marginTop: spacing.lg,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: fonts.body, paddingVertical: spacing.md, marginLeft: spacing.sm },
  count: { color: colors.muted, fontSize: fonts.small, marginVertical: spacing.md },
  card: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, marginTop: spacing.lg },
  cardTitle: { color: colors.text, fontSize: fonts.h3, fontWeight: '700', marginBottom: spacing.sm },
  body: { color: colors.muted, fontSize: fonts.body, lineHeight: 21, marginBottom: spacing.md },
  input: { backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, color: colors.text, fontSize: fonts.body, padding: spacing.md },
  errorText: { color: colors.bad, fontSize: fonts.small + 1, marginTop: spacing.sm },
  primary: { backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, paddingHorizontal: spacing.xl, alignItems: 'center', marginTop: spacing.lg },
  primaryText: { color: '#FFFFFF', fontWeight: '700', fontSize: fonts.body },
  center: { alignItems: 'center', padding: spacing.xl },
  centerText: { color: colors.muted, fontSize: fonts.body, textAlign: 'center', marginTop: spacing.md, lineHeight: 21 },
  errorTitle: { color: colors.text, fontSize: fonts.h2, fontWeight: '700', marginTop: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.md, marginBottom: spacing.sm },
  rowText: { flex: 1 },
  playerName: { color: colors.text, fontSize: fonts.h3, fontWeight: '700' },
  playerMeta: { color: colors.muted, fontSize: fonts.small + 1, marginTop: 2 },
  pressed: { opacity: 0.7 },
});
