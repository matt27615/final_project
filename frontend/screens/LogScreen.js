// screens/LogScreen.js
// Form screen (CREATE): log a line you are tracking. Validates every field, shows a success or
// error message and saves the entry on the server (POST /entries). Opened from the Home screen,
// the Entries screen ("+ New") or a game / player screen ("Log this line", which pre-fills it).

import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';
import Banner from '../components/Banner';
import Button from '../components/Button';
import EntryForm, { EMPTY_FORM } from '../components/EntryForm';
import { colors, fonts, spacing } from '../theme';
import { formatPct } from '../utils/odds';
import { api } from '../utils/api';

export default function LogScreen({ route, navigation }) {
  const [initial, setInitial] = useState(EMPTY_FORM);
  const [extras, setExtras] = useState({});
  const [formKey, setFormKey] = useState(0); // changing the key rebuilds the form with new values
  const [saved, setSaved] = useState(null);

  // Arrived from "Log this line": pre-fill the form (once).
  useEffect(() => {
    const prefill = route.params?.prefill;
    if (prefill) {
      const { fair_prob, value_pct, ...text } = prefill;
      setInitial({ ...EMPTY_FORM, ...text });
      setExtras({ fair_prob, value_pct });
      setFormKey((k) => k + 1);
      setSaved(null);
      navigation.setParams({ prefill: undefined });
    }
  }, [route.params, navigation]);

  const onSaved = (payload) => {
    setSaved(
      `Saved! A $${payload.stake.toFixed(2)} stake at ${payload.multiplier.toFixed(2)}x pays $${(
        payload.stake * (payload.multiplier - 1)
      ).toFixed(2)} profit and needs ${formatPct(1 / payload.multiplier)} wins to break even.`
    );
    setInitial(EMPTY_FORM);
    setExtras({});
    setFormKey((k) => k + 1);
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Log a Line</Text>
        <Text style={styles.subtitle}>Save a line you want to keep track of.</Text>

        <Banner type="success" text={saved} />
        {saved ? <Button title="View my entries" kind="secondary" onPress={() => navigation.navigate('EntriesList')} /> : null}

        <EntryForm
          key={formKey}
          initial={initial}
          extras={extras}
          submitLabel="Save Entry"
          onSubmit={(payload) => api('/entries', { method: 'POST', body: payload })}
          onSaved={onSaved}
        />
        <Text style={styles.disclaimer}>Entries are tracked for learning only. No wagers are placed in this app.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  title: { color: colors.text, fontSize: fonts.title, fontWeight: '800' },
  subtitle: { color: colors.muted, fontSize: fonts.body, marginBottom: spacing.lg, marginTop: spacing.xs },
  disclaimer: { color: colors.muted, fontSize: fonts.small, textAlign: 'center', marginTop: spacing.md },
});
