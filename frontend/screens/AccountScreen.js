// screens/AccountScreen.js
// Account: profile, the SharpAPI key stored on the server (save / replace = UPDATE, remove =
// DELETE), the leaderboard opt-in, log out and delete account.

import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import Banner from '../components/Banner';
import Button from '../components/Button';
import { useAuth } from '../context/AuthContext';
import { colors, fonts, radius, spacing } from '../theme';
import { api } from '../utils/api';
import { saveKey } from '../utils/sharp';

export default function AccountScreen() {
  const { user, setUser, logout } = useAuth();
  const [keyText, setKeyText] = useState('');
  const [message, setMessage] = useState(null); // { type, text }
  const [busy, setBusy] = useState(null); // which action is running

  const run = async (name, action, okText) => {
    setBusy(name);
    setMessage(null);
    try {
      await action();
      if (okText) setMessage({ type: 'success', text: okText });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setBusy(null);
    }
  };

  const save = () => {
    if (keyText.trim().length < 8) {
      setMessage({ type: 'error', text: 'That key looks too short. Paste the full SharpAPI key.' });
      return;
    }
    run(
      'save',
      async () => {
        setUser(await saveKey(keyText));
        setKeyText('');
      },
      'Key verified and saved (encrypted on the server).'
    );
  };

  const removeKey = () =>
    Alert.alert('Remove your API key?', 'Live lines and props will stop working until you add a key again.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () =>
          run('remove', async () => setUser(await api('/me/api-key', { method: 'DELETE' })), 'Your key was removed from the server.'),
      },
    ]);

  const togglePublic = (value) =>
    run('public', async () => setUser(await api('/me', { method: 'PATCH', body: { is_public: value } })));

  const deleteAccount = () =>
    Alert.alert('Delete your account?', 'Your entries, messages and rooms will be deleted permanently.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete account',
        style: 'destructive',
        onPress: () =>
          run('delete', async () => {
            await api('/me', { method: 'DELETE' });
            await logout();
          }),
      },
    ]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Banner type={message?.type} text={message?.text} />

      <View style={styles.card}>
        <Text style={styles.name}>{user.username}</Text>
        <Text style={styles.muted}>{user.email}</Text>
      </View>

      <Text style={styles.section}>SharpAPI key</Text>
      <View style={styles.card}>
        <Text style={styles.body}>
          {user.has_key ? `Saved on the server: ••••••••${user.key_last4}` : 'No key saved yet. Live lines and props need one.'}
        </Text>
        <Text style={styles.small}>
          Your key is sent over HTTPS, checked with SharpAPI and stored encrypted. The server uses it to fetch odds for you, and it is
          never sent back to this phone.
        </Text>
        <TextInput
          style={styles.input}
          placeholder={user.has_key ? 'Paste a new key to replace it' : 'Paste your SharpAPI key'}
          placeholderTextColor={colors.muted}
          value={keyText}
          onChangeText={setKeyText}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
        />
        <Button title={user.has_key ? 'Replace key' : 'Save key'} onPress={save} busy={busy === 'save'} />
        {user.has_key ? <Button title="Remove key" kind="danger" onPress={removeKey} busy={busy === 'remove'} /> : null}
      </View>

      <Text style={styles.section}>Leaderboard</Text>
      <View style={[styles.card, styles.switchRow]}>
        <View style={{ flex: 1, marginRight: spacing.md }}>
          <Text style={styles.body}>Show me on the leaderboard</Text>
          <Text style={styles.small}>Other users can see your username, results and the entries you log. You need 5 settled entries to be ranked.</Text>
        </View>
        <Switch value={user.is_public} onValueChange={togglePublic} disabled={busy === 'public'} />
      </View>

      <Button title="Log out" kind="secondary" onPress={logout} style={{ marginTop: spacing.lg }} />
      <Button title="Delete account" kind="danger" onPress={deleteAccount} busy={busy === 'delete'} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  card: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, marginBottom: spacing.md },
  name: { color: colors.text, fontSize: fonts.h2, fontWeight: '800' },
  muted: { color: colors.muted, fontSize: fonts.body, marginTop: 2 },
  section: { color: colors.text, fontSize: fonts.h3, fontWeight: '700', marginTop: spacing.md, marginBottom: spacing.sm },
  body: { color: colors.text, fontSize: fonts.body },
  small: { color: colors.muted, fontSize: fonts.small + 1, lineHeight: 18, marginTop: spacing.xs, marginBottom: spacing.md },
  input: { backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, color: colors.text, fontSize: fonts.body, padding: spacing.md, marginBottom: spacing.md },
  switchRow: { flexDirection: 'row', alignItems: 'center' },
});
