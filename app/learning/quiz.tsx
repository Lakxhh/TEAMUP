import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '../../src/constants/theme';
import { useAuth } from '../../src/hooks/useAuth';
import {
  AssessmentAttempt,
  fetchAssessments,
  fetchMyAttempts,
  SkillAssessment,
  submitAssessmentAttempt,
} from '../../src/services/learning';

export default function SkillQuizScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();

  const [assessment, setAssessment] = useState<SkillAssessment | null>(null);
  const [attempts, setAttempts] = useState<AssessmentAttempt[]>([]);
  const [answers, setAnswers] = useState<number[]>([]);
  const [result, setResult] = useState<{ score: number; passed: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const list = await fetchAssessments();
    const found = list.find((a) => a.id === id) ?? list[0] ?? null;
    setAssessment(found);
    if (found) setAnswers(new Array(found.questions.length).fill(-1));
    if (user) {
      const att = await fetchMyAttempts(user.id);
      setAttempts(found ? att.filter((x) => x.assessment_id === found.id) : att);
    }
    setLoading(false);
  }, [id, user]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async () => {
    if (!assessment || !user) {
      Alert.alert('Sign in required', 'Sign in to submit an assessment.');
      return;
    }
    if (answers.some((a) => a < 0)) {
      Alert.alert('Answer all questions', 'Please select an answer for every question.');
      return;
    }
    setSubmitting(true);
    const res = await submitAssessmentAttempt(assessment.id, answers);
    setSubmitting(false);
    if (res.error) {
      Alert.alert('Error', res.error);
      return;
    }
    setResult({ score: res.score, passed: res.passed });
    load();
  };

  if (loading || !assessment) {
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
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <Text style={styles.badge}>
            {assessment.skill_tag} · {assessment.difficulty} · Pass: {assessment.pass_score}%
          </Text>
          <Text style={Typography.pageTitle}>{assessment.title}</Text>
          <Text style={Typography.caption}>
            Graded securely on the server · Time guide: {assessment.time_limit_minutes} min
          </Text>
        </View>

        {result && (
          <View
            style={[
              styles.card,
              { backgroundColor: result.passed ? '#ECFDF5' : '#FEF2F2' },
            ]}
          >
            <Text style={styles.resultTitle}>
              {result.passed ? '✅ Passed!' : 'Keep Practicing'} — Score: {result.score}%
            </Text>
            <Text style={Typography.body}>
              {result.passed
                ? 'Verified TeamUp Skill Assessment achievement unlocked on your profile.'
                : `Score ${assessment.pass_score}%+ to earn the verified skill achievement.`}
            </Text>
          </View>
        )}

        {assessment.questions.map((q, qIdx) => (
          <View key={qIdx} style={styles.card}>
            <Text style={styles.qText}>
              {qIdx + 1}. {q.question}
            </Text>
            {q.options.map((opt, oIdx) => {
              const selected = answers[qIdx] === oIdx;
              const isCorrect = result && oIdx === q.correctIndex;
              return (
                <Pressable
                  key={oIdx}
                  onPress={() =>
                    setAnswers((prev) => prev.map((v, i) => (i === qIdx ? oIdx : v)))
                  }
                  style={[
                    styles.optBtn,
                    selected && styles.optBtnSelected,
                    isCorrect && styles.optBtnCorrect,
                  ]}
                >
                  <Text
                    style={[
                      styles.optText,
                      selected && styles.optTextSelected,
                    ]}
                  >
                    {opt}
                  </Text>
                </Pressable>
              );
            })}
            {result && q.explanation ? (
              <Text style={styles.explainText}>💡 {q.explanation}</Text>
            ) : null}
          </View>
        ))}

        <Pressable
          onPress={handleSubmit}
          disabled={submitting}
          style={styles.submitBtn}
        >
          {submitting ? (
            <ActivityIndicator color={Colors.surface} />
          ) : (
            <Text style={styles.submitBtnText}>Submit Assessment</Text>
          )}
        </Pressable>

        {attempts.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Attempt History</Text>
            {attempts.slice(0, 5).map((a) => (
              <Text key={a.id} style={Typography.caption}>
                {a.passed ? '✅' : '•'} {a.score}% —{' '}
                {new Date(a.created_at).toLocaleDateString()}
              </Text>
            ))}
          </View>
        )}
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
  resultTitle: { fontSize: 17, fontWeight: '800', color: Colors.textPrimary },
  qText: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  optBtn: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  optBtnSelected: { backgroundColor: Colors.primarySoft, borderColor: Colors.primary },
  optBtnCorrect: { borderColor: '#059669', borderWidth: 2 },
  optText: { fontSize: 14, color: Colors.textPrimary },
  optTextSelected: { fontWeight: '700', color: Colors.primary },
  explainText: { fontSize: 12.5, color: '#065F46', marginTop: 4 },
  submitBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  submitBtnText: { fontSize: 15, fontWeight: '700', color: Colors.surface },
  sectionLabel: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary, textTransform: 'uppercase' },
});
