import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '../../src/constants/theme';
import { useAuth } from '../../src/hooks/useAuth';
import {
  fetchApplicationsForCreator,
  updateApplicationStatus,
} from '../../src/services/opportunities';
import { fetchMyTeams, inviteToTeam } from '../../src/services/teams';
import { ApplicationStatus, OpportunityApplication } from '../../src/types/opportunities';
import { MyTeam } from '../../src/types/teams';

function statusLabel(status: ApplicationStatus): string {
  const map: Record<ApplicationStatus, string> = {
    pending: '⏳ Pending',
    accepted: '✅ Accepted',
    rejected: '❌ Rejected',
    withdrawn: '↩️ Withdrawn',
  };
  return map[status] ?? status;
}

function statusColor(status: ApplicationStatus): string {
  if (status === 'accepted') return '#166534';
  if (status === 'rejected') return '#991B1B';
  if (status === 'withdrawn') return '#64748B';
  return '#92400E';
}

function statusBg(status: ApplicationStatus): string {
  if (status === 'accepted') return '#F0FDF4';
  if (status === 'rejected') return '#FEF2F2';
  if (status === 'withdrawn') return Colors.surfaceMuted;
  return '#FFFBEB';
}

/**
 * Applicants list for a specific opportunity — creator can inspect applicant profiles and accept/reject.
 */
export default function ApplicantsScreen() {
  const router = useRouter();
  const { id, title } = useLocalSearchParams<{ id: string; title: string }>();
  const { user } = useAuth();

  const [applications, setApplications] = useState<OpportunityApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [updating, setUpdating] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user || !id) {
      setApplications([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMessage(null);
    const result = await fetchApplicationsForCreator(user.id, id);
    if (result.error) {
      setErrorMessage(result.error);
      setApplications([]);
    } else {
      setApplications(result.data);
    }
    setLoading(false);
  }, [user, id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUpdateStatus = async (app: OpportunityApplication, newStatus: ApplicationStatus) => {
    setUpdating(app.id);
    const result = await updateApplicationStatus(app.id, newStatus);
    setUpdating(null);
    if (result.error) {
      Alert.alert('Error', result.error);
    } else {
      setApplications((prev) =>
        prev.map((a) => (a.id === app.id ? { ...a, status: newStatus } : a))
      );
      // After accepting, offer to add to a team
      if (newStatus === 'accepted' && user) {
        const applicantName = app.applicant_profile?.full_name || 'this person';
        const applicantId = app.applicant_id;
        Alert.alert(
          'Accepted!',
          `${applicantName} has been accepted. Would you like to invite them to a team?`,
          [
            { text: 'Not Now', style: 'cancel' },
            {
              text: 'Invite to Team',
              onPress: async () => {
                const teamsResult = await fetchMyTeams();
                if (teamsResult.error || teamsResult.data.length === 0) {
                  Alert.alert('No Teams', 'Create a team first from the My Teams tab.', [
                    { text: 'OK' },
                    { text: 'Create Team', onPress: () => router.push('/teams/create') },
                  ]);
                  return;
                }
                const myTeams: MyTeam[] = teamsResult.data.filter(
                  (t) => t.my_role === 'owner' || t.my_role === 'admin' || t.my_role === 'lead'
                );
                if (myTeams.length === 0) {
                  Alert.alert('No eligible teams', 'You need to be an owner, admin, or lead to invite members.');
                  return;
                }
                Alert.alert(
                  'Select a Team',
                  'Choose which team to invite them to:',
                  [
                    ...myTeams.map((team) => ({
                      text: team.name,
                      onPress: async () => {
                        const invResult = await inviteToTeam(team.id, user.id, applicantId);
                        if (invResult.error) Alert.alert('Could not invite', invResult.error);
                        else Alert.alert('Invitation sent!', `${applicantName} was invited to "${team.name}".`);
                      },
                    })),
                    { text: 'Cancel', style: 'cancel' as const },
                  ]
                );
              },
            },
          ]
        );
      }
    }
  };

  const confirmUpdate = (app: OpportunityApplication, newStatus: ApplicationStatus) => {
    const verb = newStatus === 'accepted' ? 'Accept' : 'Reject';
    const applicantName = app.applicant_profile?.full_name || 'this applicant';
    Alert.alert(
      `${verb} Applicant`,
      `${verb} ${applicantName}'s application?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: verb, onPress: () => handleUpdateStatus(app, newStatus) },
      ]
    );
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.centerState}>
          <Text style={Typography.body}>Sign in to review applicants.</Text>
          <Pressable
            onPress={() => router.push('/(auth)/sign-in')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.signInBtn, pressed && styles.pressed]}
          >
            <Text style={styles.signInBtnText}>Sign In</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <View style={styles.summaryBar}>
        <Text style={styles.summaryTitle} numberOfLines={1}>
          {title || 'Opportunity Applicants'}
        </Text>
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{applications.length}</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : errorMessage ? (
        <View style={styles.padded}>
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        </View>
      ) : (
        <FlatList
          data={applications}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const isUpdating = updating === item.id;
            const profile = item.applicant_profile;
            const displayName = profile?.full_name?.trim() || `Applicant ${item.applicant_id.slice(0, 8)}`;
            const initials = displayName.slice(0, 2).toUpperCase();

            return (
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={[styles.statusPill, { backgroundColor: statusBg(item.status) }]}>
                    <Text style={[styles.statusText, { color: statusColor(item.status) }]}>
                      {statusLabel(item.status)}
                    </Text>
                  </View>
                  <Text style={Typography.caption}>
                    {new Date(item.created_at).toLocaleDateString()}
                  </Text>
                </View>

                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/discover/[id]',
                      params: { id: item.applicant_id },
                    })
                  }
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.applicantRow, pressed && styles.pressed]}
                >
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{initials}</Text>
                  </View>
                  <View style={styles.applicantMeta}>
                    <Text style={styles.applicantName} numberOfLines={1}>
                      {displayName}
                    </Text>
                    {profile?.role ? (
                      <Text style={styles.applicantRole} numberOfLines={1}>
                        {profile.role}
                      </Text>
                    ) : null}
                    {profile?.organization || profile?.course_branch ? (
                      <Text style={Typography.caption} numberOfLines={1}>
                        {[profile.organization, profile.course_branch].filter(Boolean).join(' · ')}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={styles.viewProfileLink}>Profile ›</Text>
                </Pressable>

                {profile?.skills && profile.skills.length > 0 ? (
                  <View style={styles.chipsWrap}>
                    {profile.skills.slice(0, 4).map((skill) => (
                      <View key={skill} style={styles.skillChip}>
                        <Text style={styles.skillChipText}>{skill}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {item.message ? (
                  <View style={styles.messageBox}>
                    <Text style={styles.messageLabel}>Their message</Text>
                    <Text style={styles.messageText}>{item.message}</Text>
                  </View>
                ) : (
                  <Text style={Typography.caption}>No message provided.</Text>
                )}

                {item.status === 'pending' ? (
                  <View style={styles.actions}>
                    <Pressable
                      onPress={() => confirmUpdate(item, 'accepted')}
                      disabled={isUpdating}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.acceptBtn,
                        (isUpdating || pressed) && styles.pressed,
                      ]}
                    >
                      <Text style={styles.acceptBtnText}>
                        {isUpdating ? '…' : 'Accept'}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => confirmUpdate(item, 'rejected')}
                      disabled={isUpdating}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.rejectBtn,
                        (isUpdating || pressed) && styles.pressed,
                      ]}
                    >
                      <Text style={styles.rejectBtnText}>
                        {isUpdating ? '…' : 'Reject'}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={Typography.sectionTitle}>No Applications Yet</Text>
              <Text style={[Typography.body, styles.centeredText]}>
                Applications will appear here once people apply to your opportunity.
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    padding: Spacing.xl,
  },
  summaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
    gap: Spacing.sm,
  },
  summaryTitle: { flex: 1, fontSize: 14, fontWeight: '600', color: Colors.textSecondary },
  countBadge: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radii.full,
    minWidth: 32,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    alignItems: 'center',
  },
  countText: { fontSize: 13, fontWeight: '700', color: Colors.primary },
  padded: { padding: Spacing.xl },
  listContent: { padding: Spacing.xl, gap: Spacing.md },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusPill: {
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  statusText: { fontSize: 11.5, fontWeight: '700' },
  applicantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: 4,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: Radii.full,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 14, fontWeight: '700', color: Colors.primary },
  applicantMeta: { flex: 1, gap: 2 },
  applicantName: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  applicantRole: { fontSize: 13, fontWeight: '600', color: Colors.primary },
  viewProfileLink: { fontSize: 13, fontWeight: '600', color: Colors.primary },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  skillChip: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  skillChipText: { fontSize: 11.5, fontWeight: '600', color: Colors.badgeText },
  messageBox: {
    backgroundColor: Colors.background,
    borderRadius: Radii.sm,
    padding: Spacing.sm,
    gap: 4,
  },
  messageLabel: { fontSize: 11, fontWeight: '600', color: Colors.textMuted },
  messageText: { fontSize: 13.5, color: Colors.textPrimary, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: Spacing.sm, marginTop: 4 },
  acceptBtn: {
    flex: 1,
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
    borderWidth: 1,
    borderRadius: Radii.sm,
    paddingVertical: 9,
    alignItems: 'center',
  },
  acceptBtnText: { fontSize: 13, fontWeight: '700', color: '#166534' },
  rejectBtn: {
    flex: 1,
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: Radii.sm,
    paddingVertical: 9,
    alignItems: 'center',
  },
  rejectBtnText: { fontSize: 13, fontWeight: '700', color: '#991B1B' },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  centeredText: { textAlign: 'center' },
  signInBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: 11,
  },
  signInBtnText: { color: Colors.surface, fontSize: 14, fontWeight: '600' },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: Spacing.md,
  },
  errorText: { fontSize: 13, color: '#991B1B' },
  pressed: { opacity: 0.82 },
});
