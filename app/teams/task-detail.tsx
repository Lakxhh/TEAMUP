import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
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
  addTaskComment,
  deleteTask,
  fetchTaskById,
  fetchTaskComments,
  fetchTaskSubmissions,
  reviewTaskSubmission,
  submitTaskForReview,
  updateTaskStatus,
} from '../../src/services/tasks';
import {
  TaskComment,
  TaskStatus,
  TaskSubmission,
  TeamTask,
} from '../../src/types/collaboration';

const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  in_review: 'In Review',
  completed: 'Completed',
};

export default function TaskDetailScreen() {
  const { taskId, teamId, myRole } = useLocalSearchParams<{
    taskId: string;
    teamId: string;
    myRole?: string;
  }>();
  const router = useRouter();
  const { user } = useAuth();

  const [task, setTask] = useState<TeamTask | null>(null);
  const [comments, setComments] = useState<TaskComment[]>([]);
  const [submissions, setSubmissions] = useState<TaskSubmission[]>([]);
  const [loading, setLoading] = useState(true);

  const [subNotes, setSubNotes] = useState('');
  const [subUrl, setSubUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [reviewFeedback, setReviewFeedback] = useState('');
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const [commentText, setCommentText] = useState('');
  const [commenting, setCommenting] = useState(false);

  const isLead = myRole === 'owner' || myRole === 'admin' || myRole === 'lead';

  const load = useCallback(async () => {
    if (!taskId) return;
    setLoading(true);
    const [tRes, cRes, sRes] = await Promise.all([
      fetchTaskById(taskId),
      fetchTaskComments(taskId),
      fetchTaskSubmissions(taskId),
    ]);
    if (tRes.data) setTask(tRes.data);
    setComments(cRes.data);
    setSubmissions(sRes.data);
    setLoading(false);
  }, [taskId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleStatusChange = async (newStatus: TaskStatus) => {
    if (!task || !user) return;
    const res = await updateTaskStatus(task.id, task.team_id, user.id, newStatus, task.title);
    if (res.error) Alert.alert('Error', res.error);
    else load();
  };

  const handleSubmitWork = async () => {
    if (!task || !user) return;
    if (!subNotes.trim() && !subUrl.trim()) {
      Alert.alert('Add details', 'Include submission notes or a link to your work.');
      return;
    }
    setSubmitting(true);
    const res = await submitTaskForReview({
      taskId: task.id,
      teamId: task.team_id,
      submittedBy: user.id,
      taskTitle: task.title,
      notes: subNotes,
      submissionUrl: subUrl,
    });
    setSubmitting(false);
    if (res.error) Alert.alert('Error', res.error);
    else {
      setSubNotes('');
      setSubUrl('');
      Alert.alert('Submitted!', 'Task moved to In Review.');
      load();
    }
  };

  const handleReview = async (sub: TaskSubmission, approve: boolean) => {
    if (!task || !user) return;
    setReviewingId(sub.id);
    const res = await reviewTaskSubmission({
      submissionId: sub.id,
      taskId: task.id,
      teamId: task.team_id,
      reviewerId: user.id,
      submitterId: sub.submitted_by,
      taskTitle: task.title,
      approve,
      feedback: reviewFeedback,
    });
    setReviewingId(null);
    if (res.error) Alert.alert('Error', res.error);
    else {
      setReviewFeedback('');
      load();
    }
  };

  const handleAddComment = async () => {
    if (!task || !user || !commentText.trim()) return;
    setCommenting(true);
    const res = await addTaskComment({
      taskId: task.id,
      teamId: task.team_id,
      userId: user.id,
      content: commentText,
    });
    setCommenting(false);
    if (res.error) Alert.alert('Error', res.error);
    else {
      setCommentText('');
      load();
    }
  };

  const handleDelete = () => {
    if (!task) return;
    Alert.alert('Delete Task', 'Permanently delete this task?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteTask(task.id);
          if (res.error) Alert.alert('Error', res.error);
          else router.back();
        },
      },
    ]);
  };

  if (loading || !task) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const canWork = isLead || task.assigned_to === user?.id;
  const pendingSub = submissions.find((s) => s.status === 'pending_review');

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Header info */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={styles.statusPill}>
              <Text style={styles.statusPillText}>{STATUS_LABELS[task.status]}</Text>
            </View>
            {isLead && (
              <Pressable onPress={handleDelete}>
                <Text style={styles.deleteText}>Delete</Text>
              </Pressable>
            )}
          </View>

          <Text style={styles.title}>{task.title}</Text>
          {task.description ? <Text style={Typography.body}>{task.description}</Text> : null}

          <View style={styles.metaList}>
            <Text style={Typography.caption}>
              Assignee: {task.assignee_name || 'Unassigned'}
            </Text>
            <Text style={Typography.caption}>Priority: {task.priority.toUpperCase()}</Text>
            {task.due_date ? (
              <Text style={Typography.caption}>
                Due: {new Date(task.due_date).toLocaleDateString()}
              </Text>
            ) : null}
          </View>

          {/* Status buttons */}
          {canWork && (
            <View style={styles.statusRow}>
              {(['todo', 'in_progress', 'in_review', 'completed'] as TaskStatus[]).map((st) => {
                const active = task.status === st;
                return (
                  <Pressable
                    key={st}
                    onPress={() => handleStatusChange(st)}
                    style={[styles.stBtn, active && styles.stBtnActive]}
                  >
                    <Text style={[styles.stBtnText, active && styles.stBtnTextActive]}>
                      {STATUS_LABELS[st]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {/* Review pending submission (Leaders) */}
        {isLead && pendingSub && (
          <View style={styles.reviewCard}>
            <Text style={styles.sectionHeader}>Pending Submission Review</Text>
            <Text style={Typography.caption}>By {pendingSub.submitter_name}</Text>
            {pendingSub.notes ? <Text style={Typography.body}>{pendingSub.notes}</Text> : null}
            {pendingSub.submission_url ? (
              <Pressable onPress={() => Linking.openURL(pendingSub.submission_url).catch(() => {})}>
                <Text style={styles.linkText}>🔗 {pendingSub.submission_url}</Text>
              </Pressable>
            ) : null}

            <TextInput
              style={styles.input}
              placeholder="Review feedback (optional)…"
              placeholderTextColor={Colors.textMuted}
              value={reviewFeedback}
              onChangeText={setReviewFeedback}
            />

            <View style={styles.reviewActions}>
              <Pressable
                onPress={() => handleReview(pendingSub, true)}
                disabled={reviewingId === pendingSub.id}
                style={({ pressed }) => [styles.approveBtn, pressed && styles.pressed]}
              >
                <Text style={styles.approveText}>✅ Approve</Text>
              </Pressable>
              <Pressable
                onPress={() => handleReview(pendingSub, false)}
                disabled={reviewingId === pendingSub.id}
                style={({ pressed }) => [styles.changesBtn, pressed && styles.pressed]}
              >
                <Text style={styles.changesText}>🔁 Request Changes</Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Submit Work (Assignee or Lead, when not completed) */}
        {canWork && task.status !== 'completed' && (
          <View style={styles.card}>
            <Text style={styles.sectionHeader}>Submit Work for Review</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Describe what you completed…"
              placeholderTextColor={Colors.textMuted}
              value={subNotes}
              onChangeText={setSubNotes}
              multiline
              textAlignVertical="top"
            />
            <TextInput
              style={styles.input}
              placeholder="Link to PR / Doc / Figma / Drive (optional)…"
              placeholderTextColor={Colors.textMuted}
              value={subUrl}
              onChangeText={setSubUrl}
              autoCapitalize="none"
            />
            <Pressable
              onPress={handleSubmitWork}
              disabled={submitting}
              style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
            >
              {submitting ? (
                <ActivityIndicator color={Colors.surface} />
              ) : (
                <Text style={styles.primaryBtnText}>Submit for Review</Text>
              )}
            </Pressable>
          </View>
        )}

        {/* Submission History */}
        {submissions.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.sectionHeader}>Submission History ({submissions.length})</Text>
            {submissions.map((s) => (
              <View key={s.id} style={styles.subRow}>
                <Text style={styles.subStatus}>
                  {s.status === 'approved'
                    ? '✅ Approved'
                    : s.status === 'changes_requested'
                      ? '🔁 Changes Requested'
                      : '⏳ Pending Review'}{' '}
                  · {s.submitter_name}
                </Text>
                {s.notes ? <Text style={Typography.body}>{s.notes}</Text> : null}
                {s.review_feedback ? (
                  <Text style={Typography.caption}>Feedback: {s.review_feedback}</Text>
                ) : null}
              </View>
            ))}
          </View>
        )}

        {/* Comments */}
        <View style={styles.card}>
          <Text style={styles.sectionHeader}>Comments ({comments.length})</Text>
          {comments.map((c) => (
            <View key={c.id} style={styles.commentRow}>
              <Text style={styles.commentAuthor}>{c.author_name}</Text>
              <Text style={Typography.body}>{c.content}</Text>
            </View>
          ))}
          <View style={styles.commentComposer}>
            <TextInput
              style={[styles.input, styles.flex]}
              placeholder="Add a comment…"
              placeholderTextColor={Colors.textMuted}
              value={commentText}
              onChangeText={setCommentText}
            />
            <Pressable
              onPress={handleAddComment}
              disabled={commenting || !commentText.trim()}
              style={styles.sendBtn}
            >
              <Text style={styles.sendBtnText}>{commenting ? '…' : 'Post'}</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: Spacing.xl, gap: Spacing.md, paddingBottom: 80 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  reviewCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statusPill: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radii.full,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  statusPillText: { fontSize: 11.5, fontWeight: '700', color: Colors.primary },
  deleteText: { fontSize: 13, fontWeight: '600', color: '#DC2626' },
  title: { fontSize: 19, fontWeight: '800', color: Colors.textPrimary },
  metaList: { gap: 2, marginTop: 2 },
  statusRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  stBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceMuted,
  },
  stBtnActive: { backgroundColor: Colors.primary },
  stBtnText: { fontSize: 11.5, fontWeight: '600', color: Colors.textSecondary },
  stBtnTextActive: { color: Colors.surface },
  sectionHeader: { fontSize: 14, fontWeight: '700', color: Colors.textPrimary },
  input: {
    backgroundColor: Colors.background,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  textArea: { minHeight: 72 },
  primaryBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: Colors.surface, fontSize: 14, fontWeight: '700' },
  linkText: { fontSize: 13, color: Colors.primary, fontWeight: '600' },
  reviewActions: { flexDirection: 'row', gap: Spacing.sm },
  approveBtn: {
    flex: 1,
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
    borderWidth: 1,
    borderRadius: Radii.sm,
    paddingVertical: 10,
    alignItems: 'center',
  },
  approveText: { fontSize: 13, fontWeight: '700', color: '#166534' },
  changesBtn: {
    flex: 1,
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: Radii.sm,
    paddingVertical: 10,
    alignItems: 'center',
  },
  changesText: { fontSize: 13, fontWeight: '700', color: '#991B1B' },
  subRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: 8,
    gap: 2,
  },
  subStatus: { fontSize: 12.5, fontWeight: '700', color: Colors.textPrimary },
  commentRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: 8,
    gap: 2,
  },
  commentAuthor: { fontSize: 12, fontWeight: '700', color: Colors.primary },
  commentComposer: { flexDirection: 'row', gap: Spacing.sm, marginTop: 4 },
  sendBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    justifyContent: 'center',
  },
  sendBtnText: { color: Colors.surface, fontSize: 13, fontWeight: '700' },
  pressed: { opacity: 0.82 },
});
