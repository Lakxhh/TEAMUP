import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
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
  fetchLearningPathById,
  LearningPathItem,
  toggleLearningModule,
} from '../../src/services/learning';

export default function LearningPathDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [path, setPath] = useState<LearningPathItem | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    const res = await fetchLearningPathById(id, user?.id);
    if (!res.error) setPath(res.data);
    setLoading(false);
  }, [id, user?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggleModule = async (moduleId: string) => {
    if (!path || !user) {
      Alert.alert('Sign in required', 'Sign in to track lesson completion.');
      return;
    }
    const res = await toggleLearningModule({
      userId: user.id,
      resourceId: path.id,
      moduleId,
      currentCompleted: path.completed_modules,
      totalModules: path.modules.length,
    });
    if (res.error) {
      Alert.alert('Error', res.error);
      return;
    }
    setPath({
      ...path,
      completed_modules: res.nextCompleted,
      my_status: res.nextStatus,
    });
  };

  if (loading || !path) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const total = path.modules.length;
  const doneCount = path.completed_modules.length;
  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>
              {path.skill_tag} · {path.level} · {path.duration}
            </Text>
          </View>
          <Text style={Typography.pageTitle}>{path.title}</Text>
          <Text style={Typography.body}>{path.summary}</Text>

          {path.prerequisites.length > 0 && (
            <Text style={Typography.caption}>
              Prerequisites: {path.prerequisites.join(', ')}
            </Text>
          )}

          <View style={styles.progressRow}>
            <Text style={styles.progressLabel}>Progress: {pct}%</Text>
            <Text style={Typography.caption}>
              {doneCount}/{total} modules
            </Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${pct}%` }]} />
          </View>

          {path.url ? (
            <Pressable
              onPress={() => Linking.openURL(path.url).catch(() => {})}
              style={styles.docBtn}
            >
              <Text style={styles.docBtnText}>📖 Open Official Reference Docs ↗</Text>
            </Pressable>
          ) : null}
        </View>

        <Text style={Typography.sectionTitle}>Modules & Exercises</Text>
        {path.modules.map((m, idx) => {
          const done = path.completed_modules.includes(m.id);
          return (
            <View key={m.id} style={styles.card}>
              <View style={styles.modHeader}>
                <Text style={styles.modTitle}>
                  {idx + 1}. {m.title}
                </Text>
                <Pressable
                  onPress={() => handleToggleModule(m.id)}
                  style={[styles.checkBtn, done && styles.checkBtnDone]}
                >
                  <Text style={[styles.checkText, done && styles.checkTextDone]}>
                    {done ? '✓ Done' : 'Mark Done'}
                  </Text>
                </Pressable>
              </View>
              <Text style={Typography.body}>{m.summary}</Text>
              <View style={styles.exerciseBox}>
                <Text style={styles.exerciseLabel}>🛠 Practical Exercise</Text>
                <Text style={Typography.caption}>{m.exercise}</Text>
              </View>
            </View>
          );
        })}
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
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  badgeText: { fontSize: 11.5, fontWeight: '700', color: Colors.primary },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  progressLabel: { fontSize: 13, fontWeight: '700', color: Colors.textPrimary },
  track: { height: 8, borderRadius: 4, backgroundColor: Colors.surfaceMuted, overflow: 'hidden' },
  fill: { height: 8, backgroundColor: '#059669' },
  docBtn: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.md,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 4,
  },
  docBtnText: { fontSize: 13, fontWeight: '700', color: Colors.primary },
  modHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  modTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  checkBtn: {
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.full,
  },
  checkBtnDone: { backgroundColor: '#ECFDF5' },
  checkText: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary },
  checkTextDone: { color: '#059669' },
  exerciseBox: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.md,
    padding: Spacing.sm,
    gap: 2,
  },
  exerciseLabel: { fontSize: 11.5, fontWeight: '700', color: Colors.textPrimary },
});
