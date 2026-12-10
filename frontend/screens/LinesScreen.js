// screens/LinesScreen.js
// Screen 2 (data screen): downloads the odds JSON with fetch() and async/await, shows one
// card per game in a FlatList, and lets the user search, filter by market and sort.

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
import GameCard from '../components/GameCard';
import Chip from '../components/Chip';
import KeyCard from '../components/KeyCard';
import { useAuth } from '../context/AuthContext';
import { fetchLiveGames, getKey, saveKey, setKey } from '../utils/sharp';
import { DATA_URL } from '../config';
import { colors, fonts, radius, spacing } from '../theme';
import { MARKET_LABELS, MARKETS, analyzeGame, bestValueFor, maxGapFor } from '../utils/odds';

// Copy of the data that ships inside the app (assets/lines.json). Used as a fallback.
const bundledData = require('../assets/lines.json');

// Download the data. Returns { data, notice }.
//  - Live source: downloads DraftKings and FanDuel lines from SharpAPI (needs the user's key).
//  - If DATA_URL is set, fetch() it. If the download fails, fall back to the bundled copy.
//  - If DATA_URL is empty, use the bundled copy.
async function loadData(source, force) {
  if (source === 'live') {
    const games = await fetchLiveGames(force);
    if (games.length === 0) throw new Error('No upcoming NBA games with lines were found right now.');
    const time = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    return {
      data: { snapshot: `Live DraftKings and FanDuel lines, updated ${time}`, games },
      notice: 'Underdog numbers are not in the feed. Open a game and type them in to see the value.',
    };
  }
  if (DATA_URL) {
    try {
      const response = await fetch(DATA_URL);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      return { data, notice: null };
    } catch (err) {
      return {
        data: bundledData,
        notice: `Could not download the latest data (${err.message}). Showing the saved snapshot.`,
      };
    }
  }
  // Short pause so the loading spinner is visible, like a real network call.
  await new Promise((resolve) => setTimeout(resolve, 350));
  return { data: bundledData, notice: 'Showing the saved snapshot that ships with the app.' };
}

const SORTS = [
  { key: 'tip', label: 'Tip-off' },
  { key: 'value', label: 'Best value' },
  { key: 'gap', label: 'Biggest line gap' },
];

export default function LinesScreen({ navigation }) {
  const { setUser } = useAuth();
  // ---- state ----
  const [snapshot, setSnapshot] = useState(null); // { snapshot, note, games }
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');
  const [marketFilter, setMarketFilter] = useState('all');
  const [sortBy, setSortBy] = useState('tip');
  const [source, setSource] = useState('saved'); // 'saved' snapshot or 'live'
  const [needKey, setNeedKey] = useState(false);
  const [keyError, setKeyError] = useState(null);

  // Fetch the data and update state. Wrapped in useCallback so useEffect can call it safely.
  const fetchGames = useCallback(async (isRefresh = false) => {
    if (source === 'live' && !getKey()) {
      setNeedKey(true);
      setLoading(false);
      return;
    }
    setNeedKey(false);
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const { data, notice: msg } = await loadData(source, isRefresh);
      if (!data || !Array.isArray(data.games)) throw new Error('The data file is not in the expected format.');
      setSnapshot(data);
      setNotice(msg);
    } catch (err) {
      if (err.code === 'auth') {
        // Wrong key: ask for it again.
        setKey('');
        setKeyError(err.message);
        setNeedKey(true);
      } else {
        setError(err.message || 'Something went wrong while loading the data.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [source]);

  // useEffect with [] runs once when the screen first appears.
  useEffect(() => {
    fetchGames();
  }, [fetchGames]);

  // Work out the maths once per data load (not on every keystroke).
  const analyzed = useMemo(
    () => (snapshot ? snapshot.games.map((game) => ({ game, analysis: analyzeGame(game) })) : []),
    [snapshot]
  );

  // Apply search text and sort order.
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = analyzed.filter(({ game }) =>
      !q ||
      [game.away.abbr, game.away.name, game.home.abbr, game.home.name]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
    const sorted = [...matches];
    if (sortBy === 'value') {
      sorted.sort((a, b) => {
        const av = bestValueFor(a.analysis, marketFilter)?.value ?? -1;
        const bv = bestValueFor(b.analysis, marketFilter)?.value ?? -1;
        return bv - av;
      });
    } else if (sortBy === 'gap') {
      sorted.sort((a, b) => maxGapFor(b.analysis, marketFilter) - maxGapFor(a.analysis, marketFilter));
    }
    return sorted; // 'tip' keeps the original order (the file is already in tip-off order)
  }, [analyzed, query, sortBy, marketFilter]);

  // ---- loading, key and error states ----
  if (needKey) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Lines</Text>
          <Text style={styles.subtitle}>Live lines need your SharpAPI key.</Text>
          <KeyCard
            error={keyError}
            onConnect={async (key) => {
              setUser(await saveKey(key)); // throws a readable error if the server rejects the key
              setKeyError(null);
              fetchGames();
            }}
          >
            <Pressable style={styles.linkBtn} onPress={() => { setNeedKey(false); setSource('saved'); }} accessibilityRole="button">
              <Text style={styles.linkText}>Use the saved snapshot instead</Text>
            </Pressable>
          </KeyCard>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]} edges={['top']}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.centerText}>
          {source === 'live' ? 'Loading live lines (the free plan spaces requests out)...' : 'Loading lines...'}
        </Text>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]} edges={['top']}>
        <Ionicons name="cloud-offline-outline" size={48} color={colors.bad} />
        <Text style={styles.errorTitle}>Could not load lines</Text>
        <Text style={styles.centerText}>{error}</Text>
        <Pressable style={styles.retry} onPress={() => fetchGames()} accessibilityRole="button">
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
        {source === 'live' && (
          <Pressable style={styles.linkBtn} onPress={() => setSource('saved')} accessibilityRole="button">
            <Text style={styles.linkText}>Use the saved snapshot instead</Text>
          </Pressable>
        )}
      </SafeAreaView>
    );
  }

  // ---- header shown above the list: title, search, filter and sort controls ----
  const header = (
    <View>
      <Text style={styles.title}>Lines</Text>
      <Text style={styles.subtitle}>{snapshot.snapshot}</Text>
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}

      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search a team (e.g. Knicks, MIA)"
          placeholderTextColor={colors.muted}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery('')} accessibilityLabel="Clear search">
            <Ionicons name="close-circle" size={18} color={colors.muted} />
          </Pressable>
        )}
      </View>

      <Text style={styles.groupLabel}>Source</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
        <Chip label="Saved snapshot" active={source === 'saved'} onPress={() => setSource('saved')} />
        <Chip label="Live" active={source === 'live'} onPress={() => setSource('live')} />
      </ScrollView>

      <Text style={styles.groupLabel}>Market</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
        <Chip label="All" active={marketFilter === 'all'} onPress={() => setMarketFilter('all')} />
        {MARKETS.map((m) => (
          <Chip key={m} label={MARKET_LABELS[m]} active={marketFilter === m} onPress={() => setMarketFilter(m)} />
        ))}
      </ScrollView>

      <Text style={styles.groupLabel}>Sort by</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
        {SORTS.map((s) => (
          <Chip key={s.key} label={s.label} active={sortBy === s.key} onPress={() => setSortBy(s.key)} />
        ))}
      </ScrollView>

      <Text style={styles.count}>
        {visible.length} {visible.length === 1 ? 'game' : 'games'}
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <FlatList
        data={visible}
        keyExtractor={(item) => item.game.id}
        renderItem={({ item }) => (
          <GameCard
            game={item.game}
            analysis={item.analysis}
            marketFilter={marketFilter}
            onPress={() => navigation.navigate('GameDetail', { game: item.game })}
          />
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="search-outline" size={40} color={colors.muted} />
            <Text style={styles.centerText}>No games match "{query}".</Text>
          </View>
        }
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        refreshing={refreshing}
        onRefresh={() => fetchGames(true)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  centerText: { color: colors.muted, fontSize: fonts.body, textAlign: 'center', marginTop: spacing.md },
  errorTitle: { color: colors.text, fontSize: fonts.h2, fontWeight: '700', marginTop: spacing.md },
  retry: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    marginTop: spacing.lg,
  },
  retryText: { color: '#FFFFFF', fontWeight: '700', fontSize: fonts.body },
  linkBtn: { alignItems: 'center', marginTop: spacing.lg },
  linkText: { color: colors.accent, fontWeight: '600', fontSize: fonts.body },
  list: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  title: { color: colors.text, fontSize: fonts.title, fontWeight: '800' },
  subtitle: { color: colors.muted, fontSize: fonts.small + 1, marginTop: spacing.xs },
  notice: {
    color: colors.warn,
    fontSize: fonts.small,
    marginTop: spacing.sm,
    lineHeight: 17,
  },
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
  groupLabel: { color: colors.muted, fontSize: fonts.small, fontWeight: '700', marginTop: spacing.md, marginBottom: spacing.xs, textTransform: 'uppercase' },
  chipRow: { flexGrow: 0 },
  count: { color: colors.muted, fontSize: fonts.small, marginVertical: spacing.md },
  empty: { alignItems: 'center', padding: spacing.xl },
});
