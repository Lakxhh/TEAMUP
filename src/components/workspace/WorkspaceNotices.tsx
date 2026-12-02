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
  acknowledgeNotice,
  createTeamNotice,
  deleteTeamNotice,
  fetchTeamNotices,
  togglePinNotice,
} from '../../services/notices';
import { TeamNotice } from '../../types/collaboration';
import { TeamRole } from '../../types/teams';

interface Props {
  teamId: string;
  userId: string;
  myRole: TeamRole | null;
}

/**
 * Team Notice Board module (Stage E).
 */
export function WorkspaceNotices({ teamId, userId, myRole }: Props) {
  const [notices, setNotices] = useState<TeamNotice[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [saving, setSaving] = useState(false);

  const canManage = myRole === 'owner' || myRole === 'admin' || myRole === 'lead';

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetchTeamNotices(teamId, userId);
    if (!res.error) setNotices(res.data);
    setLoading(false);
  }, [teamId, userId]);

  useEffect(() => {
    load();
  }, [load]);

  const handlePublish = async () => {
    if (title.trim().length < 2) {
      Alert.alert('Invalid title', 'Notice title must be at least 2 characters.');
      return;
    }
    setSaving(true);
    const res = await createTeamNotice({
      teamId,
      authorId: userId,
      title,
      body,
      isPinned,
    });
    setSaving(false);
    if (res.error) Alert.alert('Error', res.error);
    else {
      setTitle('');
      setBody('');
      setIsPinned(false);
      setShowCreate(false);
      load();
    }
  };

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
        <View style={styles.topRow}>
          <Text style={Typography.sectionTitle}>Notice Board ({notices.length})</Text>
          {canManage && (
            <Pressable
              onPress={() => setShowCreate(true)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}
            >
              <Text style={styles.addBtnText}>+ Post Notice</Text>
            </Pressable>
          )}
        </View>

        {notices.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>📢</Text>
            <Text style={Typography.sectionTitle}>No Announcements Yet</Text>
            <Text style={[Typography.body, styles.centered]}>
              Important team announcements and pinned updates will appear here.
            </Text>
          </View>
        ) : (
          notices.map((n) => (
            <View key={n.id} style={[styles.card, n.is_pinned && styles.pinnedCard]}>
              <View style={styles.cardTop}>
                {n.is_pinned ? (
                  <View style={styles.pinBadge}>
                    <Text style={styles.pinText}>📌 Pinned</Text>
                  </View>
                ) : (
                  <View />
                )}
                <Text style={Typography.caption}>
                  {n.author_name} · {new Date(n.created_at).toLocaleDateString()}
                </Text>
              </View>

              <Text style={styles.title}>{n.title}</Text>
              {n.body ? <Text style={Typography.body}>{n.body}</Text> : null}

              <View style={styles.footerRow}>
                <Pressable
                  onPress={async () => {
                    await acknowledgeNotice(n.id, teamId, userId);
                    load();
                  }}
                  disabled={n.acknowledged_by_me}
                  style={[
                    styles.ackBtn,
                    n.acknowledged_by_me && styles.ackBtnDone,
                  ]}
                >
                  <Text
                    style={[
                      styles.ackText,
                      n.acknowledged_by_me && styles.ackTextDone,
                    ]}
                  >
                    {n.acknowledged_by_me ? '✓ Acknowledged' : 'Acknowledge'} ({n.ack_count ?? 0})
                  </Text>
                </Pressable>

                {canManage && (
                  <View style={styles.manageRow}>
                    <Pressable
                      onPress={async () => {
                        await togglePinNotice(n.id, n.is_pinned);
                        load();
                      }}
                      style={styles.smallBtn}
                    >
                      <Text style={styles.smallBtnText}>
                        {n.is_pinned ? 'Unpin' : 'Pin'}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        Alert.alert('Delete Notice', 'Remove this announcement?', [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Delete',
                            style: 'destructive',
                            onPress: async () => {
                              await deleteTeamNotice(n.id);
                              load();
                            },
                          },
                        ])
                      }
                      style={[styles.smallBtn, styles.delBtn]}
                    >
                      <Text style={styles.delBtnText}>Delete</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <Modal visible={showCreate} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalWrap}>
          <View style={styles.modalHeader}>
            <Text style={Typography.sectionTitle}>New Announcement</Text>
            <Pressable onPress={() => setShowCreate(false)}>
              <Text style={styles.closeText}>Cancel</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
            <View style={styles.field}>
              <Text style={styles.label}>Title *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Demo Day Submission Deadline"
                placeholderTextColor={Colors.textMuted}
                value={title}
                onChangeText={setTitle}
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Details</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Write announcement details…"
                placeholderTextColor={Colors.textMuted}
                value={body}
                onChangeText={setBody}
                multiline
                textAlignVertical="top"
              />
            </View>
            <Pressable
              onPress={() => setIsPinned((v) => !v)}
              style={[styles.pinToggle, isPinned && styles.pinToggleActive]}
            >
              <Text style={[styles.pinToggleText, isPinned && styles.pinToggleTextActive]}>
                {isPinned ? '📌 Pinned to top' : 'Pin this announcement to top'}
              </Text>
            </Pressable>

            <Pressable
              onPress={handlePublish}
              disabled={saving}
              style={({ pressed }) => [styles.submitBtn, pressed && styles.pressed]}
            >
              {saving ? (
                <ActivityIndicator color={Colors.surface} />
              ) : (
                <Text style={styles.submitBtnText}>Publish Notice</Text>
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
    gap: 8,
  },
  pinnedCard: { borderColor: Colors.primary, backgroundColor: '#F8FAFF' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pinBadge: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radii.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  pinText: { fontSize: 11, fontWeight: '700', color: Colors.primary },
  title: { fontSize: 16, fontWeight: '800', color: Colors.textPrimary },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    flexWrap: 'wrap',
    gap: 8,
  },
  ackBtn: {
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  ackBtnDone: { backgroundColor: '#F0FDF4', borderColor: '#86EFAC' },
  ackText: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary },
  ackTextDone: { color: '#166534' },
  manageRow: { flexDirection: 'row', gap: 6 },
  smallBtn: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  smallBtnText: { fontSize: 11.5, fontWeight: '600', color: Colors.textSecondary },
  delBtn: { borderColor: '#FECACA' },
  delBtnText: { fontSize: 11.5, fontWeight: '600', color: '#B91C1C' },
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
  textArea: { minHeight: 100 },
  pinToggle: {
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    padding: Spacing.md,
    alignItems: 'center',
  },
  pinToggleActive: { borderColor: Colors.primary, backgroundColor: Colors.primarySoft },
  pinToggleText: { fontSize: 13.5, fontWeight: '600', color: Colors.textSecondary },
  pinToggleTextActive: { color: Colors.primary, fontWeight: '700' },
  submitBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  submitBtnText: { color: Colors.surface, fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.82 },
});
