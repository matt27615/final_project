// components/EntryForm.js
// The form used to create an entry (Log screen) and to edit one (Edit screen). It validates every
// field, shows an error under each invalid one and sends the result to the parent's onSubmit.

import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Button from './Button';
import Banner from './Banner';
import Chip from './Chip';
import FormField from './FormField';
import { colors, fonts, spacing } from '../theme';
import { MARKETS, MARKET_LABELS } from '../utils/odds';
import { parseNumber, validateEntry } from '../utils/validation';

const FORM_MARKETS = [...MARKETS, 'prop'];
const FORM_LABELS = { ...MARKET_LABELS, prop: 'Player prop' };

export const EMPTY_FORM = { game: '', market: 'spread', pick: '', line: '', multiplier: '', stake: '', notes: '' };

// Turn the text fields into the JSON the server expects.
export function toPayload(values, extras = {}) {
  const payload = {
    kind: values.market === 'prop' ? 'prop' : 'game',
    game: values.game.trim(),
    market: values.market,
    pick: values.pick.trim(),
    line: values.line.trim() === '' ? null : parseNumber(values.line),
    multiplier: parseNumber(values.multiplier),
    stake: parseNumber(values.stake),
    notes: values.notes.trim(),
  };
  if (typeof extras.fair_prob === 'number' && !Number.isNaN(extras.fair_prob)) payload.fair_prob = extras.fair_prob;
  if (typeof extras.value_pct === 'number' && !Number.isNaN(extras.value_pct)) {
    payload.value_pct = Math.round(extras.value_pct * 100) / 100;
  }
  return payload;
}

// props: initial (text values), extras (fair_prob / value_pct to keep), submitLabel,
//        onSubmit(payload) -> Promise (may throw), onSaved(payload, result) called on success
export default function EntryForm({ initial = EMPTY_FORM, extras, submitLabel, onSubmit, onSaved, resetOnSave }) {
  const [values, setValues] = useState({ ...EMPTY_FORM, ...initial });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState(null); // { type, text }
  const [busy, setBusy] = useState(false);

  const setField = (key) => (text) => {
    setValues((prev) => ({ ...prev, [key]: text }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const submit = async () => {
    const found = validateEntry({ ...values, email: '' });
    if (values.notes.length > 500) found.notes = 'Notes can be at most 500 characters.';
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setStatus({ type: 'error', text: 'Please fix the highlighted fields.' });
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const payload = toPayload(values, extras);
      const result = await onSubmit(payload);
      if (resetOnSave) setValues({ ...EMPTY_FORM, market: values.market });
      if (onSaved) onSaved(payload, result);
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <Banner type={status?.type} text={status?.text} />
      <FormField label="Game" placeholder="PHI @ DET" value={values.game} onChangeText={setField('game')} error={errors.game} />

      <Text style={styles.chipLabel}>Market</Text>
      <View style={styles.chipRow}>
        {FORM_MARKETS.map((m) => (
          <Chip key={m} label={FORM_LABELS[m]} active={values.market === m} onPress={() => setValues((prev) => ({ ...prev, market: m }))} />
        ))}
      </View>

      <FormField label="Pick" placeholder="DET -1.5" value={values.pick} onChangeText={setField('pick')} error={errors.pick} />
      <FormField
        label="Line (optional for moneylines)"
        placeholder="-1.5"
        keyboardType="numbers-and-punctuation"
        value={values.line}
        onChangeText={setField('line')}
        error={errors.line}
      />
      <FormField
        label="Underdog multiplier"
        placeholder="1.93"
        keyboardType="decimal-pad"
        value={values.multiplier}
        onChangeText={setField('multiplier')}
        error={errors.multiplier}
        hint="The number shown on the button, such as 1.93x. Enter 1.93."
      />
      <FormField label="Stake ($)" placeholder="5" keyboardType="decimal-pad" value={values.stake} onChangeText={setField('stake')} error={errors.stake} />
      <FormField
        label="Notes (optional)"
        placeholder="Why this pick?"
        value={values.notes}
        onChangeText={setField('notes')}
        error={errors.notes}
        multiline
      />
      <Button title={submitLabel} onPress={submit} busy={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  chipLabel: { color: colors.text, fontSize: fonts.small + 1, fontWeight: '600', marginBottom: spacing.xs },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.sm, marginBottom: spacing.md },
});
