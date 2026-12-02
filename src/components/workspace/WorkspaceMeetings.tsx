import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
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
import {
  createTeamMeeting,
  fetchTeamMeetings,
  joinMeetingParticipant,
  subscribeToTeamMeetings,
  updateMeetingStatus,
} from '../../services/meetings';
import { MeetingType, TeamMeeting } from '../../types/collaboration';
import { TeamRole } from '../../types/teams';

const TYPE_META: Record<MeetingType, { label: string; emoji: string }> = {
  video: { label: 'Video Call', emoji: '📹' },
  audio: { label: 'Audio Call', emoji: '🎙' },
  screen_share: { label: 'Screen Share', emoji: '🖥' },
};

interface Props {
  teamId: string;
  userId: string;
  myRole: TeamRole | null;
}

/**
 * Audio/Video Meetings & Screen Sharing module inside the Team Workspace (Step 11).
 */
export function WorkspaceMeetings({ teamId, userId, myRole }: Props) {
  const router = useRouter();
  const [meetings, setMeetings] = useState<TeamMeeting[]>([]);
  const [loading, setLoading] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [title, setTitle] = useState('');
  const [meetingType, setMeetingType] = useState<MeetingType>('video');
  const [agenda, setAgenda] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [scheduleDate, setScheduleDate] = useState('');
  const [saving, setSaving] = useState(false);

  const isLead = myRole === 'owner' || myRole === 'admin' || myRole === 'lead';

  const load = useCallback(async () => {
    const res = await fetchTeamMeetings(teamId);
    if (!res.error) setMeetings(res.data);
    setLoading(false);
  }, [teamId]);

  useEffect(() => {
    load();
    return subscribeToTeamMeetings(teamId, load);
  }, [teamId, load]);

  const openMeetingUrl = (url: string) => {
    Linking.openURL(url).catch(() =>
      Alert.alert('Cannot open link', 'Make sure the meeting URL is valid.')
    );
  };

  const handleQuickStart = async (type: MeetingType) => {
    setSaving(true);
    const defaultTitle =
      type === 'audio'
        ? 'Quick Audio Huddle'
        : type === 'screen_share'
          ? 'Screen Share Session'
          : 'Quick Video Sync';
    const res = await createTeamMeeting({
      teamId,
      createdBy: userId,
      title: defaultTitle,
      meetingType: type,
    });
    setSaving(false);
    if (res.error) Alert.alert('Error', res.error);
    else if (res.data) {
      load();
      openMeetingUrl(res.data.meeting_url);
    }
  };

  const handleCreateCustom = async () => {
    if (title.trim().length < 2) {
      Alert.alert('Invalid title', 'Enter a meeting title (at least 2 characters).');
      return;
    }
    let isoDate: string | null = null;
    if (scheduleDate.trim()) {
      const parsed = new Date(scheduleDate.trim());
      if (Number.isNaN(parsed.getTime())) {
        Alert.alert('Invalid date', 'Use YYYY-MM-DD HH:MM or YYYY-MM-DD.');
        return;
      }
      isoDate = parsed.toISOString();
    }

    setSaving(true);
    const res = await createTeamMeeting({
      teamId,
      createdBy: userId,
      title,
      meetingType,
      agenda,
      meetingUrl: customUrl,
      scheduledFor: isoDate,
    });
    setSaving(false);
    if (res.error) Alert.alert('Error', res.error);
    else {
      setTitle('');
      setAgenda('');
      setCustomUrl('');
      setScheduleDate('');
      setShowModal(false);
      load();
      if (res.data && res.data.status === 'live') {
        await joinMeetingParticipant(res.data.id, teamId, userId);
        openMeetingUrl(res.data.meeting_url);
      }
    }
  };

  const liveMeetings = meetings.filter((m) => m.status === 'live');
  const scheduledMeetings = meetings.filter((m) => m.status === 'scheduled');
  const pastMeetings = meetings.filter((m) => m.status === 'ended');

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
        {/* Quick Start Buttons */}
        <View style={styles.quickCard}>
          <Text style={Typography.sectionTitle}>Start Instant Meeting</Text>
          <Text style={Typography.caption}>
            Launches a private team room with audio, video & screen sharing.
          </Text>
          <View style={styles.quickRow}>
            {(['video', 'audio', 'screen_share'] as MeetingType[]).map((t) => (
              <Pressable
                key={t}
                onPress={() => handleQuickStart(t)}
                disabled={saving}
                style={({ pressed }) => [styles.quickBtn, pressed && styles.pressed]}
              >
                <Text style={styles.quickEmoji}>{TYPE_META[t].emoji}</Text>
                <Text style={styles.quickLabel}>{TYPE_META[t].label}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable
            onPress={() => setShowModal(true)}
            style={({ pressed }) => [styles.scheduleBtn, pressed && styles.pressed]}
          >
            <Text style={styles.scheduleBtnText}>📅 Schedule or Use Custom Link</Text>
          </Pressable>
        </View>

        {/* Live Meetings */}
        {liveMeetings.length > 0 && (
          <View style={styles.section}>
            <Text style={Typography.sectionTitle}>🟢 Live Now</Text>
            {liveMeetings.map((m) => {
              const canControl = isLead || m.created_by === userId;
              return (
                <Pressable
                  key={m.id}
                  onPress={() =>
                    router.push({
                      pathname: '/teams/meeting-detail',
                      params: { meetingId: m.id, myRole: myRole ?? 'member' },
                    })
                  }
                  style={styles.liveCard}
                >
                  <View style={styles.rowBetween}>
                    <View style={styles.liveBadge}>
                      <Text style={styles.liveBadgeText}>● LIVE · {TYPE_META[m.meeting_type].label}</Text>
                    </View>
                    <Text style={Typography.caption}>Host: {m.host_name}</Text>
                  </View>
                  <Text style={styles.title}>{m.title}</Text>
                  {m.agenda ? (
                    <Text style={Typography.caption} numberOfLines={2}>
                      Agenda: {m.agenda}
                    </Text>
                  ) : null}
                  <View style={styles.btnRow}>
                    <Pressable
                      onPress={async () => {
                        await joinMeetingParticipant(m.id, teamId, userId);
                        openMeetingUrl(m.meeting_url);
                      }}
                      style={({ pressed }) => [styles.joinBtn, pressed && styles.pressed]}
                    >
                      <Text style={styles.joinBtnText}>Join Now</Text>
                    </Pressable>
                    {canControl && (
                      <Pressable
                        onPress={async () => {
                          await updateMeetingStatus(m.id, 'ended');
                          load();
                        }}
                        style={({ pressed }) => [styles.endBtn, pressed && styles.pressed]}
                      >
                        <Text style={styles.endBtnText}>End</Text>
                      </Pressable>
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Scheduled */}
        {scheduledMeetings.length > 0 && (
          <View style={styles.section}>
            <Text style={Typography.sectionTitle}>Upcoming Scheduled</Text>
            {scheduledMeetings.map((m) => {
              const canControl = isLead || m.created_by === userId;
              return (
                <View key={m.id} style={styles.card}>
                  <Text style={styles.title}>
                    {TYPE_META[m.meeting_type].emoji} {m.title}
                  </Text>
                  {m.scheduled_for ? (
                    <Text style={Typography.caption}>
                      📅 {new Date(m.scheduled_for).toLocaleString()} · Host: {m.host_name}
                    </Text>
                  ) : null}
                  <View style={styles.btnRow}>
                    <Pressable
                      onPress={async () => {
                        if (canControl) await updateMeetingStatus(m.id, 'live');
                        openMeetingUrl(m.meeting_url);
                      }}
                      style={({ pressed }) => [styles.joinBtn, pressed && styles.pressed]}
                    >
                      <Text style={styles.joinBtnText}>Start / Join</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Past */}
        {pastMeetings.length > 0 && (
          <View style={styles.section}>
            <Text style={Typography.sectionTitle}>Past Meetings</Text>
            {pastMeetings.slice(0, 8).map((m) => (
              <Pressable
                key={m.id}
                onPress={() =>
                  router.push({
                    pathname: '/teams/meeting-detail',
                    params: { meetingId: m.id, myRole: myRole ?? 'member' },
                  })
                }
                style={styles.pastRow}
              >
                <Text style={styles.pastTitle}>
                  {TYPE_META[m.meeting_type].emoji} {m.title}
                </Text>
                <Text style={Typography.caption}>
                  {new Date(m.created_at).toLocaleDateString()} · {m.host_name} · Notes & Actions ›
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Schedule / Custom Modal */}
      <Modal visible={showModal} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalWrap}>
          <View style={styles.modalHeader}>
            <Text style={Typography.sectionTitle}>New Team Meeting</Text>
            <Pressable onPress={() => setShowModal(false)}>
              <Text style={styles.closeText}>Cancel</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
            <View style={styles.field}>
              <Text style={styles.label}>Meeting Title *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Sprint Planning, UI Review"
                placeholderTextColor={Colors.textMuted}
                value={title}
                onChangeText={setTitle}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Format</Text>
              <View style={styles.chipsWrap}>
                {(['video', 'audio', 'screen_share'] as MeetingType[]).map((t) => {
                  const active = meetingType === t;
                  return (
                    <Pressable
                      key={t}
                      onPress={() => setMeetingType(t)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {TYPE_META[t].emoji} {TYPE_META[t].label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Agenda (optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="Topics to discuss…"
                placeholderTextColor={Colors.textMuted}
                value={agenda}
                onChangeText={setAgenda}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Custom Link (optional — auto-creates Jitsi if blank)</Text>
              <TextInput
                style={styles.input}
                placeholder="https://meet.google.com/… or zoom.us/…"
                placeholderTextColor={Colors.textMuted}
                value={customUrl}
                onChangeText={setCustomUrl}
                autoCapitalize="none"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Schedule For (optional, YYYY-MM-DD HH:MM)</Text>
              <TextInput
                style={styles.input}
                placeholder="Leave blank to start live now"
                placeholderTextColor={Colors.textMuted}
                value={scheduleDate}
                onChangeText={setScheduleDate}
              />
            </View>

            <Pressable
              onPress={handleCreateCustom}
              disabled={saving}
              style={({ pressed }) => [styles.submitBtn, pressed && styles.pressed]}
            >
              {saving ? (
                <ActivityIndicator color={Colors.surface} />
              ) : (
                <Text style={styles.submitBtnText}>
                  {scheduleDate.trim() ? 'Schedule Meeting' : 'Start Meeting Now'}
                </Text>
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
  scroll: { padding: Spacing.xl, gap: Spacing.lg, paddingBottom: 80 },
  quickCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  quickRow: { flexDirection: 'row', gap: Spacing.sm, marginTop: 4 },
  quickBtn: {
    flex: 1,
    backgroundColor: Colors.primarySoft,
    borderRadius: Radii.md,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 4,
  },
  quickEmoji: { fontSize: 20 },
  quickLabel: { fontSize: 11.5, fontWeight: '700', color: Colors.primary },
  scheduleBtn: {
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 2,
  },
  scheduleBtnText: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
  section: { gap: Spacing.sm },
  liveCard: {
    backgroundColor: '#F0FDF4',
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: '#86EFAC',
    padding: Spacing.lg,
    gap: 8,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  liveBadge: {
    backgroundColor: '#166534',
    borderRadius: Radii.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  liveBadgeText: { fontSize: 10.5, fontWeight: '800', color: '#FFFFFF' },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: 6,
  },
  title: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  btnRow: { flexDirection: 'row', gap: Spacing.sm, marginTop: 4 },
  joinBtn: {
    flex: 1,
    backgroundColor: Colors.primary,
    borderRadius: Radii.sm,
    paddingVertical: 10,
    alignItems: 'center',
  },
  joinBtnText: { color: Colors.surface, fontSize: 13.5, fontWeight: '700' },
  endBtn: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    alignItems: 'center',
  },
  endBtnText: { color: '#991B1B', fontSize: 13.5, fontWeight: '700' },
  pastRow: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: 2,
  },
  pastTitle: { fontSize: 14, fontWeight: '600', color: Colors.textPrimary },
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
  },
  submitBtnText: { color: Colors.surface, fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.82 },
});
