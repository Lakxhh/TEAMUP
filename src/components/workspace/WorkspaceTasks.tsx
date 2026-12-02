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
import { useRouter } from 'expo-router';

import { Colors, Radii, Spacing, Typography } from '../../constants/theme';
import { fetchTeamMilestones } from '../../services/milestones';
import { createTask, fetchTeamTasks } from '../../services/tasks';
import { TaskPriority, TaskStatus, TeamMilestone, TeamTask } from '../../types/collaboration';
import { TeamMember, TeamRole } from '../../types/teams';

const STATUS_META: Record<TaskStatus, { label: string; bg: string; text: string }> = {
  todo: { label: 'To Do', bg: Colors.surfaceMuted, text: Colors.textSecondary },
  in_progress: { label: 'In Progress', bg: '#DBEAFE', text: '#1E40AF' },
  in_review: { label: 'In Review', bg: '#FEF3C7', text: '#92400E' },
  completed: { label: 'Completed', bg: '#DCFCE7', text: '#166534' },
};

const PRIORITY_META: Record<TaskPriority, { label: string; color: string }> = {
  low: { label: 'Low', color: '#64748B' },
  medium: { label: 'Medium', color: '#1E40AF' },
  high: { label: 'High', color: '#D97706' },
  urgent: { label: 'Urgent', color: '#DC2626' },
};

interface Props {
  teamId: string;
  userId: string;
  myRole: TeamRole | null;
  members: TeamMember[];
}

/**
 * Task Management Dashboard & List inside the Team Workspace (Stage C).
 */
export function WorkspaceTasks({ teamId, userId, myRole, members }: Props) {
  const router = useRouter();
  const [tasks, setTasks] = useState<TeamTask[]>([]);
  const [milestones, setMilestones] = useState<TeamMilestone[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [filter, setFilter] = useState<TaskStatus | 'all'>('all');

  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [assignedTo, setAssignedTo] = useState<string | null>(null);
  const [milestoneId, setMilestoneId] = useState<string | null>(null);
  const [dueDateStr, setDueDateStr] = useState('');
  const [creating, setCreating] = useState(false);

  const canCreate = myRole === 'owner' || myRole === 'admin' || myRole === 'lead';

  const load = useCallback(async () => {
    setLoading(true);
    const [res, msRes] = await Promise.all([
      fetchTeamTasks(teamId),
      fetchTeamMilestones(teamId),
    ]);
    if (res.error) setErrorMsg(res.error);
    else {
      setErrorMsg(null);
      setTasks(res.data);
    }
    if (!msRes.error) setMilestones(msRes.data);
    setLoading(false);
  }, [teamId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async () => {
    if (title.trim().length < 2) {
      Alert.alert('Invalid title', 'Task title must be at least 2 characters.');
      return;
    }

    let isoDue: string | null = null;
    if (dueDateStr.trim()) {
      const parsed = new Date(dueDateStr.trim());
      if (Number.isNaN(parsed.getTime())) {
        Alert.alert('Invalid date', 'Use YYYY-MM-DD format (e.g. 2026-12-05).');
        return;
      }
      isoDue = parsed.toISOString();
    }

    setCreating(true);
    const res = await createTask({
      teamId,
      createdBy: userId,
      title,
      description,
      priority,
      assignedTo,
      dueDate: isoDue,
      milestoneId,
    });
    setCreating(false);

    if (res.error) {
      Alert.alert('Error', res.error);
      return;
    }

    setTitle('');
    setDescription('');
    setPriority('medium');
    setAssignedTo(null);
    setMilestoneId(null);
    setDueDateStr('');
    setShowCreate(false);
    load();
  };

  const now = Date.now();
  const counts = {
    total: tasks.length,
    todo: tasks.filter((t) => t.status === 'todo').length,
    in_progress: tasks.filter((t) => t.status === 'in_progress').length,
    in_review: tasks.filter((t) => t.status === 'in_review').length,
    completed: tasks.filter((t) => t.status === 'completed').length,
    overdue: tasks.filter(
      (t) =>
        t.status !== 'completed' &&
        t.due_date &&
        new Date(t.due_date).getTime() < now
    ).length,
  };

  const filtered =
    filter === 'all' ? tasks : tasks.filter((t) => t.status === filter);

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
        {/* Dashboard Stats */}
        <View style={styles.statsGrid}>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>{counts.total}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statNum, { color: '#1E40AF' }]}>{counts.in_progress}</Text>
            <Text style={styles.statLabel}>Active</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statNum, { color: '#D97706' }]}>{counts.in_review}</Text>
            <Text style={styles.statLabel}>In Review</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statNum, { color: '#166534' }]}>{counts.completed}</Text>
            <Text style={styles.statLabel}>Done</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statNum, { color: '#DC2626' }]}>{counts.overdue}</Text>
            <Text style={styles.statLabel}>Overdue</Text>
          </View>
        </View>

        {/* Action row */}
        <View style={styles.actionRow}>
          <Text style={Typography.sectionTitle}>Tasks ({filtered.length})</Text>
          {canCreate && (
            <Pressable
              onPress={() => setShowCreate(true)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.createBtn, pressed && styles.pressed]}
            >
              <Text style={styles.createBtnText}>+ New Task</Text>
            </Pressable>
          )}
        </View>

        {/* Filter pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'todo', label: `To Do (${counts.todo})` },
              { key: 'in_progress', label: `In Progress (${counts.in_progress})` },
              { key: 'in_review', label: `In Review (${counts.in_review})` },
              { key: 'completed', label: `Completed (${counts.completed})` },
            ] as const
          ).map((f) => {
            const active = filter === f.key;
            return (
              <Pressable
                key={f.key}
                onPress={() => setFilter(f.key)}
                style={[styles.filterPill, active && styles.filterPillActive]}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

        {filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>✅</Text>
            <Text style={Typography.sectionTitle}>No Tasks Here</Text>
            <Text style={[Typography.body, styles.centered]}>
              {canCreate
                ? 'Create a task and assign it to a teammate to get started.'
                : 'Tasks assigned to your team will appear here.'}
            </Text>
          </View>
        ) : (
          filtered.map((task) => {
            const st = STATUS_META[task.status];
            const pr = PRIORITY_META[task.priority];
            const isOverdue =
              task.status !== 'completed' &&
              task.due_date &&
              new Date(task.due_date).getTime() < now;

            return (
              <Pressable
                key={task.id}
                onPress={() =>
                  router.push({
                    pathname: '/teams/task-detail',
                    params: { taskId: task.id, teamId, myRole: myRole ?? 'member' },
                  })
                }
                accessibilityRole="button"
                style={({ pressed }) => [styles.taskCard, pressed && styles.pressed]}
              >
                <View style={styles.taskTop}>
                  <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
                    <Text style={[styles.statusText, { color: st.text }]}>{st.label}</Text>
                  </View>
                  <Text style={[styles.priorityText, { color: pr.color }]}>● {pr.label}</Text>
                </View>

                <Text style={styles.taskTitle}>{task.title}</Text>
                {task.description ? (
                  <Text style={Typography.body} numberOfLines={2}>
                    {task.description}
                  </Text>
                ) : null}

                <View style={styles.taskFooter}>
                  <Text style={Typography.caption}>
                    {task.assignee_name ? `👤 ${task.assignee_name}` : 'Unassigned'}
                    {task.milestone_id
                      ? ` · 🎯 ${milestones.find((m) => m.id === task.milestone_id)?.title ?? 'Milestone'}`
                      : ''}
                  </Text>
                  {task.due_date ? (
                    <Text style={[Typography.caption, isOverdue && styles.overdueText]}>
                      {isOverdue ? '⚠ Overdue · ' : '📅 '}
                      {new Date(task.due_date).toLocaleDateString()}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>

      {/* Create Task Modal */}
      <Modal visible={showCreate} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalWrap}>
          <View style={styles.modalHeader}>
            <Text style={Typography.sectionTitle}>Create Task</Text>
            <Pressable onPress={() => setShowCreate(false)}>
              <Text style={styles.closeText}>Cancel</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
            <View style={styles.field}>
              <Text style={styles.label}>Title *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Build Login API"
                placeholderTextColor={Colors.textMuted}
                value={title}
                onChangeText={setTitle}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Requirements & acceptance criteria…"
                placeholderTextColor={Colors.textMuted}
                value={description}
                onChangeText={setDescription}
                multiline
                textAlignVertical="top"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Priority</Text>
              <View style={styles.chipsWrap}>
                {(['low', 'medium', 'high', 'urgent'] as TaskPriority[]).map((p) => {
                  const active = priority === p;
                  return (
                    <Pressable
                      key={p}
                      onPress={() => setPriority(p)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {PRIORITY_META[p].label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Assign To</Text>
              <View style={styles.chipsWrap}>
                <Pressable
                  onPress={() => setAssignedTo(null)}
                  style={[styles.chip, assignedTo === null && styles.chipActive]}
                >
                  <Text style={[styles.chipText, assignedTo === null && styles.chipTextActive]}>
                    Unassigned
                  </Text>
                </Pressable>
                {members.map((m) => {
                  const active = assignedTo === m.user_id;
                  return (
                    <Pressable
                      key={m.user_id}
                      onPress={() => setAssignedTo(m.user_id)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {m.full_name || 'Member'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {milestones.length > 0 && (
              <View style={styles.field}>
                <Text style={styles.label}>Link to Milestone (optional)</Text>
                <View style={styles.chipsWrap}>
                  <Pressable
                    onPress={() => setMilestoneId(null)}
                    style={[styles.chip, milestoneId === null && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, milestoneId === null && styles.chipTextActive]}>
                      None
                    </Text>
                  </Pressable>
                  {milestones.map((m) => {
                    const active = milestoneId === m.id;
                    return (
                      <Pressable
                        key={m.id}
                        onPress={() => setMilestoneId(m.id)}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>
                          🎯 {m.title}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            <View style={styles.field}>
              <Text style={styles.label}>Deadline (optional, YYYY-MM-DD)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 2026-12-10"
                placeholderTextColor={Colors.textMuted}
                value={dueDateStr}
                onChangeText={setDueDateStr}
              />
            </View>

            <Pressable
              onPress={handleCreate}
              disabled={creating}
              style={({ pressed }) => [styles.submitBtn, (creating || pressed) && styles.pressed]}
            >
              {creating ? (
                <ActivityIndicator color={Colors.surface} />
              ) : (
                <Text style={styles.submitBtnText}>Create Task</Text>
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
  statsGrid: { flexDirection: 'row', gap: 6 },
  statBox: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statNum: { fontSize: 17, fontWeight: '800', color: Colors.textPrimary },
  statLabel: { fontSize: 10.5, fontWeight: '600', color: Colors.textMuted },
  actionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  createBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  createBtnText: { color: Colors.surface, fontSize: 12.5, fontWeight: '700' },
  filterRow: { gap: 8 },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceMuted,
  },
  filterPillActive: { backgroundColor: Colors.primary },
  filterText: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary },
  filterTextActive: { color: Colors.surface },
  errorText: { fontSize: 13, color: '#B91C1C' },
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
  taskCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: 6,
  },
  taskTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statusBadge: { borderRadius: Radii.full, paddingHorizontal: 8, paddingVertical: 2 },
  statusText: { fontSize: 11, fontWeight: '700' },
  priorityText: { fontSize: 11.5, fontWeight: '700' },
  taskTitle: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  taskFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  overdueText: { color: '#DC2626', fontWeight: '700' },
  modalWrap: { flex: 1, backgroundColor: Colors.background },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.lg,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  closeText: { fontSize: 15, fontWeight: '600', color: Colors.primary },
  modalBody: { padding: Spacing.xl, gap: Spacing.md, paddingBottom: 60 },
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
  pressed: { opacity: 0.82 },
});
