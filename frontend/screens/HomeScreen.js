// screens/HomeScreen.js
// Screen 1: app title, welcome message, team member names, course information and
// buttons that move to the other screens.

import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { APP_INFO, COURSE, TEAM_MEMBERS } from '../config';
import { useAuth } from '../context/AuthContext';
import { api } from '../utils/api';
import { formatUnits } from '../components/StatusPill';
import { colors, fonts, radius, spacing } from '../theme';

// Small helper component: one "label: value" line in the info card.
function InfoRow({ label, value }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

// One number in the summary card.
function Stat({ label, value }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export default function HomeScreen({ navigation }) {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);

  // Load the user's record each time the Home tab comes into view (READ: GET /me/summary).
  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          setSummary(await api('/me/summary'));
        } catch (err) {
          setSummary(null); // the card simply stays hidden if the server is unreachable
        }
      })();
    }, [])
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Hero: logo, title and welcome message */}
        <View style={styles.hero}>
          <View style={styles.logo}>
            <Ionicons name="stats-chart" size={40} color="#FFFFFF" />
          </View>
          <Text style={styles.title}>{APP_INFO.title}</Text>
          <Text style={styles.tagline}>{APP_INFO.tagline}</Text>
          <Text style={styles.welcome}>
            Welcome! Sportsbooks often post slightly different lines for the same game. This app
            lines them up, removes each book's fee, and shows which side is priced best.
          </Text>
        </View>

        {/* Signed-in summary */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Welcome back, {user.username}</Text>
          {summary ? (
            <View style={styles.statRow}>
              <Stat label="Record" value={`${summary.won}-${summary.lost}${summary.push ? `-${summary.push}` : ''}`} />
              <Stat label="Units" value={formatUnits(summary.units)} />
              <Stat label="Pending" value={String(summary.pending)} />
              <Stat label="Rank" value={summary.rank ? `#${summary.rank}` : '-'} />
            </View>
          ) : (
            <Text style={styles.step}>Your record will show here once the server answers.</Text>
          )}
        </View>

        {/* Navigation buttons */}
        <Pressable
          style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          onPress={() => navigation.navigate('Lines')}
          accessibilityRole="button"
        >
          <Ionicons name="swap-horizontal" size={20} color="#FFFFFF" />
          <Text style={styles.primaryText}>Compare Lines</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
          onPress={() => navigation.navigate('Entries', { screen: 'LogForm' })}
          accessibilityRole="button"
        >
          <Ionicons name="create-outline" size={20} color={colors.accent} />
          <Text style={styles.secondaryText}>Log a Line</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
          onPress={() => navigation.navigate('Account')}
          accessibilityRole="button"
        >
          <Ionicons name="person-circle-outline" size={20} color={colors.accent} />
          <Text style={styles.secondaryText}>Account & API key</Text>
        </Pressable>

        {/* How it works */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>How it works</Text>
          <Text style={styles.step}>1. Save your SharpAPI key on the Account screen.</Text>
          <Text style={styles.step}>2. Compare lines on the Lines tab and player lines on Props.</Text>
          <Text style={styles.step}>3. Log a line you like, then mark it won or lost on Entries.</Text>
          <Text style={styles.step}>4. Check the Board to see who is ahead in units.</Text>
          <Text style={styles.step}>5. Open Chat to share entries with friends.</Text>
        </View>

        {/* Team and course information (required on the home screen) */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Team</Text>
          {TEAM_MEMBERS.map((m) => (
            <View key={m.email} style={styles.member}>
              <Text style={styles.memberName}>{m.name}</Text>
              <Text style={styles.memberRole}>{m.role}</Text>
            </View>
          ))}
          <Text style={[styles.cardTitle, styles.courseTitle]}>Course</Text>
          <InfoRow label="Course" value={`${COURSE.code} ${COURSE.name}`} />
          <InfoRow label="Project" value={COURSE.project} />
          <InfoRow label="Professor" value={COURSE.professor} />
          <InfoRow label="Semester" value={COURSE.semester} />
        </View>

        <Text style={styles.disclaimer}>
          For education and information only. Values are estimates, not betting advice.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  hero: { alignItems: 'center', marginVertical: spacing.xl },
  logo: {
    width: 84,
    height: 84,
    borderRadius: 24,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  title: { color: colors.text, fontSize: fonts.title, fontWeight: '800' },
  tagline: { color: colors.accent, fontSize: fonts.h3, marginTop: spacing.xs, fontWeight: '600' },
  welcome: {
    color: colors.muted,
    fontSize: fonts.body,
    textAlign: 'center',
    lineHeight: 22,
    marginTop: spacing.md,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: spacing.lg,
    marginBottom: spacing.md,
  },
  primaryText: { color: '#FFFFFF', fontSize: fonts.h3, fontWeight: '700', marginLeft: spacing.sm },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.accent,
    paddingVertical: spacing.lg,
    marginBottom: spacing.lg,
  },
  secondaryText: { color: colors.accent, fontSize: fonts.h3, fontWeight: '700', marginLeft: spacing.sm },
  pressed: { opacity: 0.7 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  cardTitle: { color: colors.text, fontSize: fonts.h3, fontWeight: '700', marginBottom: spacing.sm },
  statRow: { flexDirection: 'row', justifyContent: 'space-between' },
  stat: { alignItems: 'center', flex: 1 },
  statValue: { color: colors.text, fontSize: fonts.h2, fontWeight: '800' },
  statLabel: { color: colors.muted, fontSize: fonts.small + 1, marginTop: 2 },
  courseTitle: { marginTop: spacing.md },
  step: { color: colors.muted, fontSize: fonts.body, marginBottom: spacing.xs, lineHeight: 21 },
  member: { marginBottom: spacing.xs },
  memberName: { color: colors.text, fontSize: fonts.body, fontWeight: '600' },
  memberRole: { color: colors.muted, fontSize: fonts.small + 1 },
  infoRow: { flexDirection: 'row', marginBottom: spacing.xs },
  infoLabel: { color: colors.muted, width: 84, fontSize: fonts.body },
  infoValue: { color: colors.text, flex: 1, fontSize: fonts.body },
  disclaimer: { color: colors.muted, fontSize: fonts.small, textAlign: 'center', marginTop: spacing.md },
});
