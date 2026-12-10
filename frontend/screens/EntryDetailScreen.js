// screens/EntryDetailScreen.js
// One entry (READ). If it is yours you can settle it (UPDATE), edit it, share it to a chat room
// or delete it (DELETE). If a friend shared it in a chat room it opens read-only.

import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Banner from '../components/Banner';
import Button from '../components/Button';
import StatusPill, { formatUnits } from '../components/StatusPill';
import { colors, fonts, radius, spacing } from '../theme';
import { api } from '../utils/api';
import { formatPct } from '../utils/odds';

function Row({ label, value }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

export default function EntryDetailScreen({ route, navigation }) {
  const { id } = route.params;
  const [entry, setEntry] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pickRoom, setPickRoom] = useState(null); // null = closed, otherwise the list of rooms

  const load = useCallback(async () => {
    try {
      setEntry(await api(`/entries/${id}`));
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const settle = async (status) => {
    setBusy(true);
    setNotice(null);
    try {
      setEntry({ ...entry, ...(await api(`/entries/${id}/result`, { method: 'PATCH', body: { status } })) });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = () =>
    Alert.alert('Delete this entry?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api(`/entries/${id}`, { method: 'DELETE' });
            navigation.goBack();
          } catch (err) {
            setError(err.message);
          }
        },
      },
    ]);

  const openShare = async () => {
    try {
      const rooms = await api('/rooms');
      if (rooms.length === 0) {
        setNotice('Create or join a room on the Chat tab first, then share this entry there.');
        return;
      }
      setPickRoom(rooms);
    } catch (err) {
      setError(err.message);
    }
  };

  const shareTo = async (room) => {
    setPickRoom(null);
    try {
      await api(`/rooms/${room.id}/messages`, { method: 'POST', body: { text: 'Shared an entry', entry_id: id } });
      setNotice(`Shared to ${room.name}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  if (!entry) {
    return (
      <View style={styles.center}>
        {error ? (
          <>
            <Text style={styles.centerText}>{error}</Text>
            <Button title="Try again" onPress={load} style={{ alignSelf: 'stretch', marginTop: spacing.lg }} />
          </>
        ) : (
          <ActivityIndicator size="large" color={colors.accent} />
        )}
      </View>
    );
  }

  const mine = entry.mine;
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Banner type="error" text={error} />
      <Banner type="success" text={notice} />

      <View style={styles.headRow}>
        <Text style={styles.title}>{entry.game}</Text>
        <StatusPill status={entry.status} />
      </View>
      {!mine ? <Text style={styles.by}>Shared by {entry.owner}</Text> : null}

      <View style={styles.card}>
        <Row label="Pick" value={entry.pick} />
        <Row label="Market" value={entry.market} />
        {entry.line !== null && entry.line !== undefined ? <Row label="Line" value={String(entry.line)} /> : null}
        <Row label="Multiplier" value={`${entry.multiplier.toFixed(2)}x`} />
        <Row label="Break-even" value={formatPct(1 / entry.multiplier)} />
        {entry.stake ? <Row label="Stake" value={`$${entry.stake.toFixed(2)}`} /> : null}
        {typeof entry.fair_prob === 'number' ? <Row label="Fair chance" value={formatPct(entry.fair_prob)} /> : null}
        {typeof entry.value_pct === 'number' ? <Row label="Value when logged" value={`${entry.value_pct.toFixed(1)}%`} /> : null}
        {entry.status !== 'pending' ? <Row label="Result" value={formatUnits(entry.units)} /> : null}
        {entry.notes ? <Row label="Notes" value={entry.notes} /> : null}
      </View>

      {mine ? (
        <>
          <Text style={styles.section}>Mark the result</Text>
          <View style={styles.settleRow}>
            {['won', 'lost', 'push', 'pending'].map((s) => (
              <Pressable
                key={s}
                disabled={busy}
                style={[styles.settleBtn, entry.status === s && styles.settleActive]}
                onPress={() => settle(s)}
                accessibilityRole="button"
              >
                <Text style={[styles.settleText, entry.status === s && { color: '#FFFFFF' }]}>
                  {s === 'pending' ? 'Reset' : s[0].toUpperCase() + s.slice(1)}
                </Text>
              </Pressable>
            ))}
          </View>
          <Button title="Edit" onPress={() => navigation.navigate('EditEntry', { entry })} />
          <Button title="Share to chat" kind="secondary" onPress={openShare} />
          <Button title="Delete entry" kind="danger" onPress={confirmDelete} />
        </>
      ) : null}

      <Modal visible={!!pickRoom} transparent animationType="fade" onRequestClose={() => setPickRoom(null)}>
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Share to which room?</Text>
            <FlatList
              data={pickRoom || []}
              keyExtractor={(r) => r.id}
              renderItem={({ item }) => (
                <Pressable style={styles.roomRow} onPress={() => shareTo(item)} accessibilityRole="button">
                  <Text style={styles.roomName}>{item.name}</Text>
                </Pressable>
              )}
            />
            <Button title="Cancel" kind="secondary" onPress={() => setPickRoom(null)} style={{ marginTop: spacing.md }} />
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  center: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  centerText: { color: colors.muted, fontSize: fonts.body, textAlign: 'center' },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs },
  title: { color: colors.text, fontSize: fonts.h2 + 4, fontWeight: '800', flex: 1, marginRight: spacing.md },
  by: { color: colors.accent, fontSize: fonts.body - 1, marginBottom: spacing.md },
  card: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, marginVertical: spacing.md },
  row: { flexDirection: 'row', marginBottom: spacing.sm },
  rowLabel: { color: colors.muted, width: 130, fontSize: fonts.body },
  rowValue: { color: colors.text, flex: 1, fontSize: fonts.body },
  section: { color: colors.text, fontSize: fonts.h3, fontWeight: '700', marginBottom: spacing.sm },
  settleRow: { flexDirection: 'row', marginBottom: spacing.lg },
  settleBtn: { flex: 1, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', marginRight: spacing.sm },
  settleActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  settleText: { color: colors.muted, fontWeight: '700' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: spacing.xl },
  sheet: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, maxHeight: '70%' },
  sheetTitle: { color: colors.text, fontSize: fonts.h3, fontWeight: '700', marginBottom: spacing.md },
  roomRow: { paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  roomName: { color: colors.text, fontSize: fonts.body },
});
