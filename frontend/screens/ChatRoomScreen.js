// screens/ChatRoomScreen.js
// One chat room. Messages are refreshed every few seconds (polling). You can send a message
// (CREATE), edit or delete your own (long-press it: UPDATE / DELETE) and tap a shared entry card
// to open the entry. Entries are shared from the Entry detail screen ("Share to chat").

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import Banner from '../components/Banner';
import StatusPill from '../components/StatusPill';
import { colors, fonts, radius, spacing } from '../theme';
import { api } from '../utils/api';

const POLL_MS = 4000;

const timeOf = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
};

export default function ChatRoomScreen({ route, navigation }) {
  const { id, name } = route.params;
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState(null);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState(null); // the message being edited, or null
  const [sending, setSending] = useState(false);
  const listRef = useRef(null);
  const lastCount = useRef(0);

  useEffect(() => {
    navigation.setOptions({ title: name });
  }, [navigation, name]);

  const load = useCallback(async () => {
    try {
      setMessages(await api(`/rooms/${id}/messages`));
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  // Poll while this screen is in front.
  useFocusEffect(
    useCallback(() => {
      load();
      const timer = setInterval(load, POLL_MS);
      return () => clearInterval(timer);
    }, [load])
  );

  // Scroll down when a new message arrives.
  useEffect(() => {
    if (messages.length > lastCount.current && listRef.current) {
      setTimeout(() => listRef.current && listRef.current.scrollToEnd({ animated: true }), 50);
    }
    lastCount.current = messages.length;
  }, [messages]);

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setSending(true);
    try {
      if (editing) {
        await api(`/messages/${editing.id}`, { method: 'PUT', body: { text: body } });
        setEditing(null);
      } else {
        await api(`/rooms/${id}/messages`, { method: 'POST', body: { text: body } });
      }
      setText('');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const options = (message) =>
    Alert.alert('Your message', undefined, [
      {
        text: 'Edit',
        onPress: () => {
          setEditing(message);
          setText(message.text);
        },
      },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api(`/messages/${message.id}`, { method: 'DELETE' });
            await load();
          } catch (err) {
            setError(err.message);
          }
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);

  const renderMessage = ({ item }) => (
    <View style={[styles.bubbleRow, item.mine && styles.bubbleRowMine]}>
      <Pressable
        style={[styles.bubble, item.mine ? styles.bubbleMine : styles.bubbleOther]}
        onLongPress={item.mine ? () => options(item) : undefined}
        accessibilityRole="text"
      >
        {!item.mine ? <Text style={styles.author}>{item.username}</Text> : null}
        <Text style={styles.message}>{item.text}</Text>
        {item.entry ? (
          <Pressable style={styles.entryCard} onPress={() => navigation.navigate('EntryDetail', { id: item.entry.id })} accessibilityRole="button">
            <View style={{ flex: 1 }}>
              <Text style={styles.entryGame}>{item.entry.game}</Text>
              <Text style={styles.entryPick}>
                {item.entry.pick} · {item.entry.multiplier.toFixed(2)}x
              </Text>
            </View>
            <StatusPill status={item.entry.status} />
          </Pressable>
        ) : null}
        <Text style={styles.time}>
          {timeOf(item.created_at)}
          {item.edited_at ? ' · edited' : ''}
        </Text>
      </Pressable>
    </View>
  );

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      {error ? <Banner type="error" text={error} style={{ margin: spacing.md }} /> : null}
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        renderItem={renderMessage}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Text style={styles.empty}>No messages yet. Say hi, or share an entry from the Entries tab.</Text>}
      />
      {editing ? (
        <View style={styles.editing}>
          <Text style={styles.editingText}>Editing message</Text>
          <Pressable
            onPress={() => {
              setEditing(null);
              setText('');
            }}
            accessibilityRole="button"
          >
            <Text style={styles.cancel}>Cancel</Text>
          </Pressable>
        </View>
      ) : null}
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Type a message"
          placeholderTextColor={colors.muted}
          value={text}
          onChangeText={setText}
          maxLength={500}
          multiline
        />
        <Pressable style={[styles.sendBtn, (!text.trim() || sending) && { opacity: 0.5 }]} onPress={send} disabled={!text.trim() || sending} accessibilityRole="button" accessibilityLabel="Send">
          <Ionicons name={editing ? 'checkmark' : 'send'} size={20} color="#FFFFFF" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  list: { padding: spacing.md, paddingBottom: spacing.lg, flexGrow: 1 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: spacing.xl, fontSize: fonts.body },
  bubbleRow: { flexDirection: 'row', marginBottom: spacing.sm },
  bubbleRowMine: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '82%', borderRadius: radius.md, padding: spacing.md },
  bubbleMine: { backgroundColor: '#1E3A6E' },
  bubbleOther: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  author: { color: colors.accent, fontSize: fonts.small + 1, fontWeight: '700', marginBottom: 2 },
  message: { color: colors.text, fontSize: fonts.body },
  time: { color: colors.muted, fontSize: fonts.small - 1, marginTop: spacing.xs, alignSelf: 'flex-end' },
  entryCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bg, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.accent, padding: spacing.sm, marginTop: spacing.sm },
  entryGame: { color: colors.text, fontWeight: '700', fontSize: fonts.body - 1 },
  entryPick: { color: colors.muted, fontSize: fonts.small + 1 },
  editing: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: colors.cardAlt, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  editingText: { color: colors.muted },
  cancel: { color: colors.accent, fontWeight: '700' },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card },
  input: { flex: 1, maxHeight: 110, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, color: colors.text, fontSize: fonts.body, paddingHorizontal: spacing.md, paddingVertical: spacing.sm + 2 },
  sendBtn: { backgroundColor: colors.accent, borderRadius: 22, width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: spacing.sm },
});
