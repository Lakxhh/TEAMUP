import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Colors, Radii, Spacing, Typography } from '../../constants/theme';
import {
  createTeamMilestone,
  deleteMilestone,
  fetchTeamMilestones,
  updateMilestoneStatus,
} from '../../services/milestones';
import { MilestoneStatus, TeamMilestone } from '../../types/collaboration';
import { TeamRole } from '../../types/teams';

const STATUS_LABEL: Record<MilestoneStatus, string> = {
  planned: 'Planned',
  in_progress: 'In Progress',
  completed: 'Completed',
};

interface Props {
  teamId: string;
  userId: string;
  myRole: TeamRole | null;
}

/**
 * Milestones & Overall Project Progress module (Stage G).
 */
export function WorkspaceMilestones({ teamId, userId, myRole }: Props) {
  const [milestones, setMilestones] = useState<TeamMilestone[]>([]);
  const [loading, setLoading] = useState(true);

  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [targetDateStr, setTargetDateStr] = useState('');
  const [saving, setSaving] = useState(false);

  const canManage = myRole === 'owner' || myRole === 'admin' || myRole === 'lead';

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetchTeamMilestones(teamId);
    if (!res.error) setMilestones(res.data);
    setLoading(false);
  }, [teamId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async () => {
    if (title.trim().length < 2) {
      Alert.alert('Invalid title', 'Milestone title must be at least 2 characters.');
      return;
    }
    let isoDate: string | null = null;
    if (targetDateStr.trim()) {
      const parsed = new Date(targetDateStr.trim());
      if (Number.isNaN(parsed.getTime())) {
        Alert.alert('Invalid date', 'Use YYYY-MM-DD format.');
        return;
      }
      isoDate = parsed.toISOString();
    }

    setSaving(true);
    const res = await createTeamMilestone({
      teamId,
      createdBy: userId,
      title,
      description,
      targetDate: isoDate,
    });
    setSaving(false);
    if (res.error) Alert.alert('Error', res.error);
    else {
      setTitle('');
      setDescription('');
      setTargetDateStr('');
      setShowAdd(false);
      load();
    }
  };

  const completedCount = milestones.filter((m) => m.status === 'completed').length;
  const progressPct =
    milestones.length > 0 ? Math.round((completedCount / milestones.length) * 100) : 0;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Project Progress Card */}
        <View style={styles.progressCard}>
          <View style={styles.progressTop}>
            <Text style={Typography.sectionTitle}>Project Progress</Text>
            <Text style={styles.pctText}>{progressPct}%</Text>
          </View>
          <View style={styles.barTrack}>
            <View style={[styles.barFill, { width: `${progressPct}%` }]} />
          </View>
          <Text style={Typography.caption}>
            {completedCount} of {milestones.length} milestone
            {milestones.length === 1 ? '' : 's'} completed
          </Text>
        </View>

        <View style={styles.topRow}>
          <Text style={Typography.sectionTitle}>Milestones</Text>
          {canManage && (
            <Pressable
              onPress={() => setShowAdd(true)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}
            >
              <Text style={styles.addBtnText}>+ Milestone</Text>
            </Pressable>
          )}
        </View>

        {milestones.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>🎯</Text>
            <Text style={Typography.sectionTitle}>No Milestones Yet</Text>
            <Text style={[Typography.body, styles.centered]}>
              Break your project into major goals and track completion progress here.
            </Text>
          </View>
        ) : (
          milestones.map((m) => (
            <View key={m.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View
                  style={[
                    styles.statusPill,
                    m.status === 'completed' && styles.statusDone,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      m.status === 'completed' && styles.statusDoneText,
                    ]}
                  >
                    {m.status === 'completed' ? '✅ ' : ''}
                    {STATUS_LABEL[m.status]}
                  </Text>
                </View>
                {m.target_date ? (
                  <Text style={Typography.caption}>
                    Target: {new Date(m.target_date).toLocaleDateString()}
                  </Text>
                ) : null}
              </View>

              <Text style={styles.title}>{m.title}</Text>
              {m.description ? <Text style={Typography.body}>{m.description}</Text> : null}
              {(m.task_total ?? 0) > 0 ? (
                <Text style={Typography.caption}>
                  ✅ {m.task_completed ?? 0}/{m.task_total} linked tasks completed
                </Text>
              ) : null}

              {canManage && (
                <View style={styles.actionsRow}>
                  {(['planned', 'in_progress', 'completed'] as MilestoneStatus[]).map((st) => {
                    const active = m.status === st;
                    return (
                      <Pressable
                        key={st}
                        onPress={async () => {
                          await updateMilestoneStatus(m.id, teamId, userId, m.title, st);
                          load();
                        }}
                        style={[styles.stBtn, active && styles.stBtnActive]}
                      >
                        <Text style={[styles.stBtnText, active && styles.stBtnTextActive]}>
                          {STATUS_LABEL[st]}
                        </Text>
                      </Pressable>
                    );
                  })}
                  <Pressable
                    onPress={() =>
                      Alert.alert('Delete Milestone', `Delete "${m.title}"?`, [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete',
                          style: 'destructive',
                          onPress: async () => {
                            await deleteMilestone(m.id);
                            load();
                          },
                        },
                      ])
                    }
                    style={styles.delBtn}
                  >
                    <Text style={styles.delText}>✕</Text>
                  </Pressable>
                </View>
              )}
            </View>
          ))
        )}
      </ScrollView>

      <Modal visible={showAdd} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalWrap}>
          <View style={styles.modalHeader}>
            <Text style={Typography.sectionTitle}>New Milestone</Text>
            <Pressable onPress={() => setShowAdd(false)}>
              <Text style={styles.closeText}>Cancel</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
            <View style={styles.field}>
              <Text style={styles.label}>Title *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. MVP Launch, Beta Testing"
                placeholderTextColor={Colors.textMuted}
                value={title}
                onChangeText={setTitle}
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Key deliverables for this milestone…"
                placeholderTextColor={Colors.textMuted}
                value={description}
                onChangeText={setDescription}
                multiline
                textAlignVertical="top"
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Target Date (optional, YYYY-MM-DD)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 2026-12-15"
                placeholderTextColor={Colors.textMuted}
                value={targetDateStr}
                onChangeText={setTargetDateStr}
              />
            </View>
            <Pressable
              onPress={handleCreate}
              disabled={saving}
              style={({ pressed }) => [styles.submitBtn, pressed && styles.pressed]}
            >
              {saving ? (
                <ActivityIndicator color={Colors.surface} />
              ) : (
                <Text style={styles.submitBtnText}>Create Milestone</Text>
              )}
            </Pressable>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: Spacing.xl, gap: Spacing.md, paddingBottom: 80 },
  progressCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: 8,
  },
  progressTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pctText: { fontSize: 18, fontWeight: '800', color: Colors.primary },
  barTrack: {
    height: 10,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceMuted,
    overflow: 'hidden',
  },
  barFill: { height: '100%', backgroundColor: Colors.primary, borderRadius: Radii.full },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  addBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  addBtnText: { color: Colors.surface, fontSize: 12.5, fontWeight: '700' },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xxl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emptyIcon: { fontSize: 36 },
  centered: { textAlign: 'center' },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: 6,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statusPill: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  statusDone: { backgroundColor: '#DCFCE7' },
  statusText: { fontSize: 11, fontWeight: '700', color: Colors.textSecondary },
  statusDoneText: { color: '#166534' },
  title: { fontSize: 15.5, fontWeight: '700', color: Colors.textPrimary },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4, alignItems: 'center' },
  stBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceMuted,
  },
  stBtnActive: { backgroundColor: Colors.primary },
  stBtnText: { fontSize: 11, fontWeight: '600', color: Colors.textSecondary },
  stBtnTextActive: { color: Colors.surface },
  delBtn: { marginLeft: 'auto', padding: 4 },
  delText: { fontSize: 14, fontWeight: '700', color: '#B91C1C' },
  modalWrap: { flex: 1, backgroundColor: Colors.background },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.lg,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  closeText: { fontSize: 15, fontWeight: '600', color: Colors.primary },
  modalBody: { padding: Spacing.xl, gap: Spacing.md },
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
  textArea: { minHeight: 84 },
  submitBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  submitBtnText: { color: Colors.surface, fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.82 },
});
