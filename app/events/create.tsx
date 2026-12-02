import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '../../src/constants/theme';
import { useAuth } from '../../src/hooks/useAuth';
import { createEvent, EVENT_TYPES, EventMode, EventType } from '../../src/services/events';

export default function CreateEventScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [title, setTitle] = useState('');
  const [organizer, setOrganizer] = useState('');
  const [description, setDescription] = useState('');
  const [eventType, setEventType] = useState<EventType>('hackathon');
  const [mode, setMode] = useState<EventMode>('online');
  const [prizePool, setPrizePool] = useState('');
  const [maxTeamSize, setMaxTeamSize] = useState('4');
  const [externalUrl, setExternalUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    if (!user) return;
    if (title.trim().length < 3) {
      Alert.alert('Invalid title', 'Event title must be at least 3 characters.');
      return;
    }
    setSaving(true);
    const res = await createEvent({
      creatorId: user.id,
      title,
      organizer,
      description,
      eventType,
      mode,
      prizePool,
      maxTeamSize: Math.max(1, Number(maxTeamSize) || 4),
      externalUrl,
    });
    setSaving(false);
    if (res.error) Alert.alert('Error', res.error);
    else router.replace('/events');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={Typography.pageTitle}>Host an Event</Text>
          <Text style={Typography.pageSubtitle}>
            Launch a hackathon, competition, or demo day for TeamUp builders.
          </Text>

          <View style={styles.field}>
            <Text style={styles.label}>Event Title *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Campus AI Buildathon 2026"
              value={title}
              onChangeText={setTitle}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Organizer</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. ACM Student Chapter"
              value={organizer}
              onChangeText={setOrganizer}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Event Type</Text>
            <View style={styles.chipsWrap}>
              {EVENT_TYPES.map((t) => (
                <Pressable
                  key={t.value}
                  onPress={() => setEventType(t.value)}
                  style={[styles.chip, eventType === t.value && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, eventType === t.value && styles.chipTextActive]}
                  >
                    {t.emoji} {t.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Mode</Text>
            <View style={styles.chipsWrap}>
              {(['online', 'in_person', 'hybrid'] as EventMode[]).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setMode(m)}
                  style={[styles.chip, mode === m && styles.chipActive]}
                >
                  <Text style={[styles.chipText, mode === m && styles.chipTextActive]}>
                    {m.replace('_', ' ')}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, { minHeight: 90 }]}
              placeholder="Tracks, themes, eligibility, and schedule…"
              value={description}
              onChangeText={setDescription}
              multiline
              textAlignVertical="top"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Prize Pool (optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. ₹50,000 + Cloud Credits"
              value={prizePool}
              onChangeText={setPrizePool}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Max Team Size</Text>
            <TextInput
              style={styles.input}
              keyboardType="number-pad"
              value={maxTeamSize}
              onChangeText={setMaxTeamSize}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Registration / Info URL (optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="https://…"
              value={externalUrl}
              onChangeText={setExternalUrl}
              autoCapitalize="none"
            />
          </View>

          <Pressable onPress={handleSubmit} disabled={saving} style={styles.submitBtn}>
            {saving ? (
              <ActivityIndicator color={Colors.surface} />
            ) : (
              <Text style={styles.submitBtnText}>Publish Event</Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  content: { padding: Spacing.xl, gap: Spacing.md, paddingBottom: 60 },
  field: { gap: 6 },
  label: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary, textTransform: 'uppercase' },
  input: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipActive: { backgroundColor: Colors.primarySoft, borderColor: Colors.primary },
  chipText: { fontSize: 12.5, fontWeight: '600', color: Colors.textSecondary },
  chipTextActive: { color: Colors.primary },
  submitBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  submitBtnText: { color: Colors.surface, fontSize: 15, fontWeight: '700' },
});
