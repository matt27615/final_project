// screens/EditEntryScreen.js
// Form screen (UPDATE): change the fields of an entry you logged (PUT /entries/{id}).

import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import EntryForm from '../components/EntryForm';
import { colors, spacing } from '../theme';
import { api } from '../utils/api';

export default function EditEntryScreen({ route, navigation }) {
  const { entry } = route.params;
  const initial = {
    game: entry.game,
    market: entry.market,
    pick: entry.pick,
    line: entry.line === null || entry.line === undefined ? '' : String(entry.line),
    multiplier: String(entry.multiplier),
    stake: entry.stake === null || entry.stake === undefined ? '' : String(entry.stake),
    notes: entry.notes || '',
  };
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <EntryForm
          initial={initial}
          extras={{ fair_prob: entry.fair_prob, value_pct: entry.value_pct }}
          submitLabel="Save changes"
          onSubmit={(payload) => api(`/entries/${entry.id}`, { method: 'PUT', body: payload })}
          onSaved={() => navigation.goBack()}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
});
