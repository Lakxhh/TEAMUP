import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '../../src/constants/theme';
import { useAuth } from '../../src/hooks/useAuth';
import {
  fetchPracticalChallenges,
  PracticalChallenge,
  submitPracticalChallenge,
} from '../../src/services/learning';
import { pickDocumentAsset, PickedMedia } from '../../src/services/storage';

export default function ChallengeSubmitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const [challenge, setChallenge] = useState<PracticalChallenge | null>(null);
  const [repoUrl, setRepoUrl] = useState('');
  const [demoUrl, setDemoUrl] = useState('');
  const [explanation, setExplanation] = useState('');
  const [file, setFile] = useState<PickedMedia | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchPracticalChallenges(user?.id).then((list) => {
      const found = list.find((c) => c.id === id) ?? list[0] ?? null;
      setChallenge(found);
      if (found?.my_submission) {
        setRepoUrl(found.my_submission.repo_url);
        setDemoUrl(found.my_submission.demo_url);
        setExplanation(found.my_submission.explanation);
      }
      setLoading(false);
    });
  }, [id, user?.id]);

  const handleSubmit = async () => {
    if (!challenge || !user) return;
    if (!repoUrl.trim() && !demoUrl.trim() && !file && !explanation.trim()) {
      Alert.alert('Missing deliverable', 'Provide a repo URL, demo link, file, or explanation.');
      return;
    }
    setSaving(true);
    const res = await submitPracticalChallenge({
      challengeId: challenge.id,
      userId: user.id,
      repoUrl,
      demoUrl,
      explanation,
      file,
    });
    setSaving(false);
    if (res.error) Alert.alert('Error', res.error);
    else {
      Alert.alert('Submitted!', 'Your challenge solution has been recorded.');
      router.back();
    }
  };

  if (loading || !challenge) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.badge}>
            {challenge.skill_tag} · {challenge.difficulty}
          </Text>
          <Text style={Typography.pageTitle}>{challenge.title}</Text>
          <Text style={Typography.body}>{challenge.prompt}</Text>
          <Text style={Typography.caption}>Deliverable: {challenge.deliverable_hint}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>GitHub Repository URL</Text>
          <TextInput
            style={styles.input}
            placeholder="https://github.com/…"
            value={repoUrl}
            onChangeText={setRepoUrl}
            autoCapitalize="none"
          />

          <Text style={styles.label}>Live Demo URL</Text>
          <TextInput
            style={styles.input}
            placeholder="https://…"
            value={demoUrl}
            onChangeText={setDemoUrl}
            autoCapitalize="none"
          />

          <Text style={styles.label}>Attachment (optional)</Text>
          <Pressable
            onPress={async () => {
              const res = await pickDocumentAsset();
              if (res.asset) setFile(res.asset);
            }}
            style={styles.fileBtn}
          >
            <Text style={styles.fileBtnText}>
              {file ? `📎 ${file.fileName}` : '⬆ Upload File / Export'}
            </Text>
          </Pressable>

          <Text style={styles.label}>Solution Explanation</Text>
          <TextInput
            style={[styles.input, { minHeight: 90 }]}
            placeholder="Describe your approach, architecture, and key learnings…"
            value={explanation}
            onChangeText={setExplanation}
            multiline
            textAlignVertical="top"
          />

          <Pressable onPress={handleSubmit} disabled={saving} style={styles.submitBtn}>
            {saving ? (
              <ActivityIndicator color={Colors.surface} />
            ) : (
              <Text style={styles.submitBtnText}>Submit Challenge Solution</Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: Spacing.xl, gap: Spacing.md, paddingBottom: 60 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  badge: { fontSize: 12, fontWeight: '700', color: Colors.primary },
  label: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary, textTransform: 'uppercase' },
  input: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  fileBtn: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  fileBtnText: { fontSize: 13, fontWeight: '600', color: Colors.primary },
  submitBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  submitBtnText: { fontSize: 15, fontWeight: '700', color: Colors.surface },
});
