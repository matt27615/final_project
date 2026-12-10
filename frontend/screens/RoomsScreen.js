// screens/RoomsScreen.js
// Chat rooms: list (READ), create a room (CREATE), join with an invite code, leave a room or
// delete one you created (DELETE, long-press a row).

import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import Banner from '../components/Banner';
import Button from '../components/Button';
import FormField from '../components/FormField';
import { colors, fonts, radius, spacing } from '../theme';
import { api } from '../utils/api';

export default function RoomsScreen({ navigation }) {
  const [rooms, setRooms] = useState(null);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      setRooms(await api('/rooms'));
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const create = async () => {
    if (name.trim().length < 2) {
      setMessage({ type: 'error', text: 'Give the room a name (at least 2 characters).' });
      return;
    }
    setBusy('create');
    setMessage(null);
    try {
      const room = await api('/rooms', { method: 'POST', body: { name: name.trim() } });
      setName('');
      await load();
      setMessage({ type: 'success', text: `Room created. Invite friends with the code ${room.invite_code}.` });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setBusy(null);
    }
  };

  const join = async () => {
    if (code.trim().length < 4) {
      setMessage({ type: 'error', text: 'Enter the invite code you were given.' });
      return;
    }
    setBusy('join');
    setMessage(null);
    try {
      const room = await api('/rooms/join', { method: 'POST', body: { invite_code: code.trim() } });
      setCode('');
      await load();
      setMessage({ type: 'success', text: `Joined ${room.name}.` });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setBusy(null);
    }
  };

  const manage = (room) => {
    const title = room.is_owner ? `Delete "${room.name}"?` : `Leave "${room.name}"?`;
    const text = room.is_owner ? 'The room and all of its messages will be deleted for everyone.' : 'You can rejoin later with the invite code.';
    Alert.alert(title, text, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: room.is_owner ? 'Delete' : 'Leave',
        style: 'destructive',
        onPress: async () => {
          try {
            await api(room.is_owner ? `/rooms/${room.id}` : `/rooms/${room.id}/members/me`, { method: 'DELETE' });
            await load();
          } catch (err) {
            setMessage({ type: 'error', text: err.message });
          }
        },
      },
    ]);
  };

  const header = (
    <View>
      <Text style={styles.title}>Chat</Text>
      <Text style={styles.subtitle}>Compare picks with friends. Long-press a room to leave or delete it.</Text>
      <Banner type={message?.type} text={message?.text} />
      <View style={styles.card}>
        <FormField label="Create a room" placeholder="NBA Friends" value={name} onChangeText={setName} />
        <Button title="Create room" onPress={create} busy={busy === 'create'} />
        <FormField label="Join with an invite code" placeholder="AB12CD" autoCapitalize="characters" value={code} onChangeText={setCode} />
        <Button title="Join" kind="secondary" onPress={join} busy={busy === 'join'} />
      </View>
      <Text style={styles.section}>Your rooms</Text>
    </View>
  );

  if (!rooms && !error) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]} edges={['top']}>
        <ActivityIndicator size="large" color={colors.accent} />
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <FlatList
        data={rooms || []}
        keyExtractor={(r) => r.id}
        ListHeaderComponent={header}
        contentContainerStyle={styles.list}
        refreshing={refreshing}
        onRefresh={() => load(true)}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Text style={styles.empty}>{error || 'No rooms yet. Create one or join with a code.'}</Text>}
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
            onPress={() => navigation.navigate('ChatRoom', { id: item.id, name: item.name })}
            onLongPress={() => manage(item)}
            accessibilityRole="button"
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.roomName}>{item.name}</Text>
              <Text style={styles.meta}>
                {item.member_count} {item.member_count === 1 ? 'member' : 'members'} · code {item.invite_code}
              </Text>
              {item.last_message ? (
                <Text style={styles.last} numberOfLines={1}>
                  {item.last_message.username}: {item.last_message.text}
                </Text>
              ) : null}
            </View>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  list: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  title: { color: colors.text, fontSize: fonts.title, fontWeight: '800' },
  subtitle: { color: colors.muted, fontSize: fonts.body - 1, marginTop: spacing.xs, marginBottom: spacing.lg },
  card: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, marginBottom: spacing.lg },
  section: { color: colors.text, fontSize: fonts.h3, fontWeight: '700', marginBottom: spacing.sm },
  empty: { color: colors.muted, textAlign: 'center', marginTop: spacing.md, fontSize: fonts.body },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.lg, marginBottom: spacing.md },
  roomName: { color: colors.text, fontSize: fonts.h3, fontWeight: '700' },
  meta: { color: colors.muted, fontSize: fonts.small + 1, marginTop: 2 },
  last: { color: colors.muted, fontSize: fonts.body - 1, marginTop: spacing.xs },
});
