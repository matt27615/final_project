// screens/LoginScreen.js
// Login / Register (CREATE an account). Shown while nobody is logged in.

import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Banner from '../components/Banner';
import Button from '../components/Button';
import Chip from '../components/Chip';
import FormField from '../components/FormField';
import { useAuth } from '../context/AuthContext';
import { APP_INFO } from '../config';
import { colors, fonts, radius, spacing } from '../theme';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginScreen() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [values, setValues] = useState({ username: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const setField = (key) => (text) => {
    setValues((prev) => ({ ...prev, [key]: text }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = () => {
    const found = {};
    if (mode === 'register' && !/^[A-Za-z0-9_]{3,20}$/.test(values.username.trim())) {
      found.username = 'Use 3-20 letters, numbers or underscores.';
    }
    if (!EMAIL_PATTERN.test(values.email.trim())) found.email = 'Enter a valid email address.';
    if (mode === 'register' && values.password.length < 8) found.password = 'Password must be at least 8 characters.';
    if (mode === 'login' && values.password.length === 0) found.password = 'Enter your password.';
    return found;
  };

  const submit = async () => {
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setMessage('Please fix the highlighted fields.');
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      if (mode === 'login') await login(values.email, values.password);
      else await register(values.username, values.email, values.password);
      // On success the app switches to the main tabs by itself.
    } catch (err) {
      setMessage(err.message);
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.hero}>
            <View style={styles.logo}>
              <Ionicons name="stats-chart" size={36} color="#FFFFFF" />
            </View>
            <Text style={styles.title}>{APP_INFO.title}</Text>
            <Text style={styles.tagline}>{APP_INFO.tagline}</Text>
          </View>

          <View style={styles.chips}>
            <Chip label="Log in" active={mode === 'login'} onPress={() => { setMode('login'); setErrors({}); setMessage(null); }} />
            <Chip label="Create account" active={mode === 'register'} onPress={() => { setMode('register'); setErrors({}); setMessage(null); }} />
          </View>

          <Banner type="error" text={message} />
          {mode === 'register' ? (
            <FormField label="Username" placeholder="matthew_s" autoCapitalize="none" value={values.username} onChangeText={setField('username')} error={errors.username} />
          ) : null}
          <FormField label="Email" placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" value={values.email} onChangeText={setField('email')} error={errors.email} />
          <FormField
            label="Password"
            placeholder="At least 8 characters"
            secureTextEntry
            autoCapitalize="none"
            value={values.password}
            onChangeText={setField('password')}
            error={errors.password}
          />
          <Button title={mode === 'login' ? 'Log in' : 'Create account'} onPress={submit} busy={busy} />
          <Text style={styles.note}>The server is on a free plan, so the first request after a pause can take up to a minute.</Text>
          <Text style={styles.note}>For education and information only. No wagers are placed in this app.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  hero: { alignItems: 'center', marginVertical: spacing.xl },
  logo: { width: 72, height: 72, borderRadius: 20, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  title: { color: colors.text, fontSize: fonts.title, fontWeight: '800' },
  tagline: { color: colors.accent, fontSize: fonts.body, marginTop: spacing.xs, fontWeight: '600' },
  chips: { flexDirection: 'row', marginBottom: spacing.lg },
  note: { color: colors.muted, fontSize: fonts.small, textAlign: 'center', marginTop: spacing.sm },
});
