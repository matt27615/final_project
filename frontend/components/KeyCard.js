// components/KeyCard.js
// Small card that asks for the SharpAPI key and sends it to OUR server, which stores it encrypted.

import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fonts, radius, spacing } from '../theme';

export default function KeyCard({ onConnect, error, children }) {
  const [text, setText] = useState('');
  const [localError, setLocalError] = useState(null);

  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (text.trim().length < 8) {
      setLocalError('That key looks too short. Paste the full SharpAPI key.');
      return;
    }
    setLocalError(null);
    setBusy(true);
    try {
      await onConnect(text.trim()); // the parent saves it on the server and throws if it fails
      setText('');
    } catch (err) {
      setLocalError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const shown = localError || error;
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Connect to the live feed</Text>
      <Text style={styles.body}>
        Paste your free SharpAPI key. It is sent over HTTPS to the LineCompare server, which stores it
        encrypted. The key is never saved on this phone or shown again.
      </Text>
      <TextInput
        style={styles.input}
        placeholder="SharpAPI key"
        placeholderTextColor={colors.muted}
        value={text}
        onChangeText={setText}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
      />
      {shown ? <Text style={styles.error}>{shown}</Text> : null}
      <Pressable style={styles.primary} onPress={submit} accessibilityRole="button">
        <Text style={styles.primaryText}>{busy ? 'Checking the key...' : 'Connect'}</Text>
      </Pressable>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, marginTop: spacing.lg },
  title: { color: colors.text, fontSize: fonts.h3, fontWeight: '700', marginBottom: spacing.sm },
  body: { color: colors.muted, fontSize: fonts.body, lineHeight: 21, marginBottom: spacing.md },
  input: { backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, color: colors.text, fontSize: fonts.body, padding: spacing.md },
  error: { color: colors.bad, fontSize: fonts.small + 1, marginTop: spacing.sm },
  primary: { backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', marginTop: spacing.lg },
  primaryText: { color: '#FFFFFF', fontWeight: '700', fontSize: fonts.body },
});
