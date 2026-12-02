import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';

import { Colors, Radii, Spacing, Typography } from '../../constants/theme';
import {
  cancelInvitation,
  removeMember,
  updateMemberRole,
} from '../../services/teams';
import {
  SentTeamInvitation,
  TeamDetailResult,
  TeamMember,
  TeamRole,
} from '../../types/teams';

const ROLE_LABELS: Record<TeamRole, string> = {
  owner: '👑 Owner',
  admin: '🛡 Admin',
  lead: '⭐ Lead',
  member: 'Member',
};

const ROLE_OPTIONS: TeamRole[] = ['admin', 'lead', 'member'];

interface Props {
  detail: TeamDetailResult;
  userId?: string;
  onRefresh: () => void;
}

/**
 * Members & Pending Invitations section inside the Team Workspace.
 */
export function WorkspaceMembers({ detail, userId, onRefresh }: Props) {
  const router = useRouter();
  const [updatingMember, setUpdatingMember] = useState<string | null>(null);

  const { team, members, my_role, pending_invitations } = detail;
  const canManage = my_role === 'owner' || my_role === 'admin';
  const canInvite = my_role === 'owner' || my_role === 'admin' || my_role === 'lead';

  const handleRoleChange = (member: TeamMember) => {
    if (!canManage) return;
    if (member.role === 'owner') {
      Alert.alert('Cannot change', 'Use Transfer Ownership in Team Settings.');
      return;
    }
    Alert.alert('Change Role', `Choose a new role for ${member.full_name ?? 'this member'}:`, [
      ...ROLE_OPTIONS.filter((r) => r !== member.role).map((r) => ({
        text: ROLE_LABELS[r],
        onPress: async () => {
          setUpdatingMember(member.id);
          const res = await updateMemberRole(member.id, r);
          setUpdatingMember(null);
          if (res.error) Alert.alert('Error', res.error);
          else onRefresh();
        },
      })),
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const handleRemoveMember = (member: TeamMember) => {
    if (!canManage || !userId) return;
    if (member.user_id === userId) {
      Alert.alert('Cannot remove yourself', 'Use Leave Team in Team Settings.');
      return;
    }
    Alert.alert('Remove Member', `Remove ${member.full_name ?? 'this member'} from the team?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setUpdatingMember(member.id);
          const res = await removeMember(member.id, team.id, userId);
          setUpdatingMember(null);
          if (res.error) Alert.alert('Error', res.error);
          else onRefresh();
        },
      },
    ]);
  };

  const handleCancelInvitation = (inv: SentTeamInvitation) => {
    Alert.alert('Cancel Invitation', `Cancel invitation for ${inv.invited_name}?`, [
      { text: 'No', style: 'cancel' },
      {
        text: 'Cancel Invitation',
        style: 'destructive',
        onPress: async () => {
          const res = await cancelInvitation(inv.id);
          if (res.error) Alert.alert('Error', res.error);
          else onRefresh();
        },
      },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <View style={styles.sectionHeader}>
        <Text style={Typography.sectionTitle}>Members ({members.length})</Text>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/matches',
                params: { tab: 'balance', teamId: team.id },
              })
            }
            style={({ pressed }) => [
              styles.inviteBtn,
              { backgroundColor: Colors.primarySoft },
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.inviteBtnText, { color: Colors.primary }]}>⚖️ Gaps</Text>
          </Pressable>
          {canInvite && (
            <Pressable
              onPress={() => router.push({ pathname: '/teams/invite', params: { id: team.id } })}
              accessibilityRole="button"
              style={({ pressed }) => [styles.inviteBtn, pressed && styles.pressed]}
            >
              <Text style={styles.inviteBtnText}>+ Invite</Text>
            </Pressable>
          )}
        </View>
      </View>

      {members.map((member) => {
        const isBusy = updatingMember === member.id;
        const isMe = member.user_id === userId;
        return (
          <Pressable
            key={member.id}
            onPress={() =>
              router.push({ pathname: '/discover/[id]', params: { id: member.user_id } })
            }
            accessibilityRole="button"
            style={({ pressed }) => [styles.memberRow, pressed && styles.pressed]}
          >
            <View style={styles.memberAvatar}>
              <Text style={styles.memberAvatarText}>{member.avatar_initials ?? '?'}</Text>
            </View>
            <View style={styles.memberMeta}>
              <Text style={styles.memberName}>
                {member.full_name || 'Unknown'}
                {isMe ? ' (You)' : ''}
              </Text>
              {member.username ? (
                <Text style={Typography.caption}>@{member.username}</Text>
              ) : null}
            </View>
            <View style={styles.memberRight}>
              {isBusy ? (
                <ActivityIndicator size="small" color={Colors.primary} />
              ) : (
                <Text style={styles.roleLabel}>{ROLE_LABELS[member.role]}</Text>
              )}
              {canManage && !isMe && member.role !== 'owner' && (
                <View style={styles.memberActions}>
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      handleRoleChange(member);
                    }}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.memberActionBtn, pressed && styles.pressed]}
                  >
                    <Text style={styles.memberActionText}>Role</Text>
                  </Pressable>
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      handleRemoveMember(member);
                    }}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.memberActionBtn,
                      styles.removeBtn,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.removeBtnText}>Remove</Text>
                  </Pressable>
                </View>
              )}
            </View>
          </Pressable>
        );
      })}

      {canInvite && pending_invitations.length > 0 && (
        <View style={styles.pendingSection}>
          <Text style={Typography.sectionTitle}>
            Pending Invitations ({pending_invitations.length})
          </Text>
          {pending_invitations.map((inv) => (
            <View key={inv.id} style={styles.pendingRow}>
              <View style={styles.memberMeta}>
                <Text style={styles.memberName}>{inv.invited_name}</Text>
                {inv.invited_username ? (
                  <Text style={Typography.caption}>@{inv.invited_username}</Text>
                ) : null}
              </View>
              <Pressable
                onPress={() => handleCancelInvitation(inv)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.cancelInvBtn, pressed && styles.pressed]}
              >
                <Text style={styles.cancelInvText}>Cancel</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: Spacing.xl, gap: Spacing.md, paddingBottom: 80 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  inviteBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  inviteBtnText: { color: Colors.surface, fontSize: 12, fontWeight: '700' },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  memberAvatar: {
    width: 38,
    height: 38,
    borderRadius: Radii.full,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberAvatarText: { fontSize: 13, fontWeight: '700', color: Colors.primary },
  memberMeta: { flex: 1, gap: 2 },
  memberName: { fontSize: 14, fontWeight: '700', color: Colors.textPrimary },
  memberRight: { gap: 4, alignItems: 'flex-end' },
  roleLabel: { fontSize: 11, fontWeight: '700', color: Colors.textMuted },
  memberActions: { flexDirection: 'row', gap: 4 },
  memberActionBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  memberActionText: { fontSize: 11, fontWeight: '600', color: Colors.textSecondary },
  removeBtn: { borderColor: '#FECACA' },
  removeBtnText: { fontSize: 11, fontWeight: '600', color: '#B91C1C' },
  pendingSection: { gap: Spacing.sm, marginTop: Spacing.md },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  cancelInvBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
  },
  cancelInvText: { fontSize: 12, fontWeight: '600', color: '#B91C1C' },
  pressed: { opacity: 0.82 },
});
