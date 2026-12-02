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
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '../../src/constants/theme';
import { useAuth } from '../../src/hooks/useAuth';
import {
  addMeetingActionItem,
  convertActionItemToTask,
  fetchMeetingActionItems,
  fetchMeetingById,
  fetchMeetingParticipants,
  joinMeetingParticipant,
  leaveMeetingParticipant,
  toggleActionItemDone,
  updateMeetingNotes,
  updateMeetingStatus,
} from '../../src/services/meetings';
import {
  MeetingActionItem,
  MeetingParticipant,
  TeamMeeting,
} from '../../src/types/collaboration';

export default function MeetingDetailScreen() {
  const { meetingId, myRole } = useLocalSearchParams<{
    meetingId: string;
    myRole?: string;
  }>();
  const { user } = useAuth();

  const [meeting, setMeeting] = useState<TeamMeeting | null>(null);
  const [participants, setParticipants] = useState<MeetingParticipant[]>([]);
  const [actionItems, setActionItems] = useState<MeetingActionItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [agenda, setAgenda] = useState('');
  const [notes, setNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  const [newAction, setNewAction] = useState('');
  const [addingAction, setAddingAction] = useState(false);

  const isLead = myRole === 'owner' || myRole === 'admin' || myRole === 'lead';

  const load = useCallback(async () => {
    if (!meetingId) return;
    const [mRes, pList, aList] = await Promise.all([
      fetchMeetingById(meetingId),
      fetchMeetingParticipants(meetingId),
      fetchMeetingActionItems(meetingId),
    ]);
    if (mRes.data) {
      setMeeting(mRes.data);
      setAgenda(mRes.data.agenda);
      setNotes(mRes.data.notes);
    }
    setParticipants(pList);
    setActionItems(aList);
    setLoading(false);
  }, [meetingId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleJoin = async () => {
    if (!meeting || !user) return;
    await joinMeetingParticipant(meeting.id, meeting.team_id, user.id);
    if (meeting.status === 'scheduled' && (isLead || meeting.created_by === user.id)) {
      await updateMeetingStatus(meeting.id, 'live');
    }
    load();
    Linking.openURL(meeting.meeting_url).catch(() =>
      Alert.alert('Cannot open call', 'Invalid meeting link.')
    );
  };

  const handleLeave = async () => {
    if (!meeting || !user) return;
    await leaveMeetingParticipant(meeting.id, user.id);
    load();
  };

  const handleSaveNotes = async () => {
    if (!meeting) return;
    setSavingNotes(true);
    const res = await updateMeetingNotes(meeting.id, agenda, notes);
    setSavingNotes(false);
    if (res.error) Alert.alert('Error', res.error);
    else Alert.alert('Saved', 'Meeting agenda and notes updated.');
  };

  const handleAddAction = async () => {
    if (!meeting || !user || newAction.trim().length < 2) return;
    setAddingAction(true);
    const res = await addMeetingActionItem({
      meetingId: meeting.id,
      teamId: meeting.team_id,
      createdBy: user.id,
      title: newAction,
    });
    setAddingAction(false);
    if (res.error) Alert.alert('Error', res.error);
    else {
      setNewAction('');
      load();
    }
  };

  const handleConvert = async (item: MeetingActionItem) => {
    if (!user) return;
    const res = await convertActionItemToTask({ item, actorId: user.id });
    if (res.error) Alert.alert('Could not convert', res.error);
    else {
      Alert.alert('Task Created', `"${item.title}" added to Team Tasks.`);
      load();
    }
  };

  if (loading || !meeting) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const canControl = isLead || meeting.created_by === user?.id;

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Header Card */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={[styles.statusBadge, meeting.status === 'live' && styles.liveBadge]}>
              <Text style={[styles.statusText, meeting.status === 'live' && styles.liveText]}>
                {meeting.status === 'live' ? '● LIVE' : meeting.status.toUpperCase()}
              </Text>
            </View>
            <Text style={Typography.caption}>Host: {meeting.host_name}</Text>
          </View>

          <Text style={styles.title}>{meeting.title}</Text>
          {meeting.scheduled_for ? (
            <Text style={Typography.caption}>
              📅 {new Date(meeting.scheduled_for).toLocaleString()}
            </Text>
          ) : null}

          <View style={styles.btnRow}>
            {meeting.status !== 'ended' && (
              <Pressable
                onPress={handleJoin}
                style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
              >
                <Text style={styles.primaryBtnText}>📹 Join Call</Text>
              </Pressable>
            )}
            <Pressable
              onPress={handleLeave}
              style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryBtnText}>Leave</Text>
            </Pressable>
            {canControl && meeting.status !== 'ended' && (
              <Pressable
                onPress={async () => {
                  await updateMeetingStatus(meeting.id, 'ended');
                  load();
                }}
                style={({ pressed }) => [styles.endBtn, pressed && styles.pressed]}
              >
                <Text style={styles.endBtnText}>End</Text>
              </Pressable>
            )}
          </View>
        </View>

        {/* Participants */}
        <View style={styles.card}>
          <Text style={styles.sectionHeader}>Participants ({participants.length})</Text>
          {participants.length === 0 ? (
            <Text style={Typography.caption}>No participants recorded yet.</Text>
          ) : (
            participants.map((p) => (
              <View key={p.user_id} style={styles.partRow}>
                <Text style={styles.partName}>{p.full_name}</Text>
                <Text style={Typography.caption}>
                  {p.status === 'joined' ? '🟢 Joined' : 'Left'}
                </Text>
              </View>
            ))
          )}
        </View>

        {/* Agenda & Notes */}
        <View style={styles.card}>
          <Text style={styles.sectionHeader}>Agenda & Meeting Notes</Text>
          <Text style={styles.label}>Agenda</Text>
          <TextInput
            style={[styles.input, styles.areaSmall]}
            placeholder="Topics to cover…"
            placeholderTextColor={Colors.textMuted}
            value={agenda}
            onChangeText={setAgenda}
            multiline
            textAlignVertical="top"
          />
          <Text style={styles.label}>Notes & Decisions</Text>
          <TextInput
            style={[styles.input, styles.areaLarge]}
            placeholder="Key decisions, discussion notes…"
            placeholderTextColor={Colors.textMuted}
            value={notes}
            onChangeText={setNotes}
            multiline
            textAlignVertical="top"
          />
          <Pressable
            onPress={handleSaveNotes}
            disabled={savingNotes}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          >
            {savingNotes ? (
              <ActivityIndicator color={Colors.surface} />
            ) : (
              <Text style={styles.primaryBtnText}>Save Agenda & Notes</Text>
            )}
          </Pressable>
        </View>

        {/* Action Items */}
        <View style={styles.card}>
          <Text style={styles.sectionHeader}>Action Items ({actionItems.length})</Text>
          {actionItems.map((item) => (
            <View key={item.id} style={styles.actionRow}>
              <Pressable
                onPress={async () => {
                  await toggleActionItemDone(item.id, item.is_done);
                  load();
                }}
                style={styles.actionMain}
              >
                <Text style={styles.check}>{item.is_done ? '☑' : '☐'}</Text>
                <Text style={[styles.actionText, item.is_done && styles.actionDone]}>
                  {item.title}
                </Text>
              </Pressable>
              {isLead && !item.linked_task_id && (
                <Pressable onPress={() => handleConvert(item)} style={styles.taskBtn}>
                  <Text style={styles.taskBtnText}>→ Task</Text>
                </Pressable>
              )}
              {item.linked_task_id && (
                <Text style={Typography.caption}>✅ Task</Text>
              )}
            </View>
          ))}

          <View style={styles.addRow}>
            <TextInput
              style={[styles.input, styles.flex]}
              placeholder="Add action item…"
              placeholderTextColor={Colors.textMuted}
              value={newAction}
              onChangeText={setNewAction}
            />
            <Pressable
              onPress={handleAddAction}
              disabled={addingAction}
              style={styles.addBtn}
            >
              <Text style={styles.addBtnText}>{addingAction ? '…' : '+ Add'}</Text>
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
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statusBadge: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.full,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  liveBadge: { backgroundColor: '#166534' },
  statusText: { fontSize: 11, fontWeight: '700', color: Colors.textSecondary },
  liveText: { color: '#FFFFFF' },
  title: { fontSize: 20, fontWeight: '800', color: Colors.textPrimary },
  btnRow: { flexDirection: 'row', gap: Spacing.sm, marginTop: 4 },
  primaryBtn: {
    flex: 1,
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 11,
    alignItems: 'center',
  },
  primaryBtnText: { color: Colors.surface, fontSize: 13.5, fontWeight: '700' },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    alignItems: 'center',
  },
  secondaryBtnText: { fontSize: 13.5, fontWeight: '600', color: Colors.textSecondary },
  endBtn: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    alignItems: 'center',
  },
  endBtnText: { fontSize: 13.5, fontWeight: '700', color: '#991B1B' },
  sectionHeader: { fontSize: 14.5, fontWeight: '700', color: Colors.textPrimary },
  partRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  partName: { fontSize: 13.5, fontWeight: '600', color: Colors.textPrimary },
  label: { fontSize: 11.5, fontWeight: '700', color: Colors.textMuted, textTransform: 'uppercase' },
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
  areaSmall: { minHeight: 60 },
  areaLarge: { minHeight: 96 },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 4,
  },
  actionMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  check: { fontSize: 17, color: Colors.primary },
  actionText: { fontSize: 14, color: Colors.textPrimary, flex: 1 },
  actionDone: { textDecorationLine: 'line-through', color: Colors.textMuted },
  taskBtn: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radii.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  taskBtnText: { fontSize: 11.5, fontWeight: '700', color: Colors.primary },
  addRow: { flexDirection: 'row', gap: Spacing.sm, marginTop: 4 },
  addBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    justifyContent: 'center',
  },
  addBtnText: { color: Colors.surface, fontSize: 13, fontWeight: '700' },
  pressed: { opacity: 0.82 },
});
