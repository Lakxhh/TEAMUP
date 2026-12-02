import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';

import { Colors, Radii, Spacing, Typography } from '../../constants/theme';
import { updateOpenRoles } from '../../services/teams';
import { TEAM_CATEGORIES, TeamDetailResult, TeamRole } from '../../types/teams';

const ROLE_LABELS: Record<TeamRole, string> = {
  owner: '👑 Owner',
  admin: '🛡 Admin',
  lead: '⭐ Lead',
  member: 'Member',
};

function activityIcon(type: string): string {
  if (type.includes('created')) return '🎉';
  if (type.includes('joined')) return '👋';
  if (type.includes('removed')) return '❌';
  if (type.includes('left')) return '🚪';
  if (type.includes('ownership')) return '👑';
  if (type.includes('invitation')) return '📨';
  if (type.includes('roles')) return '🧩';
  return '📌';
}

interface Props {
  detail: TeamDetailResult;
  userId?: string;
  onRefresh: () => void;
}

/**
 * Overview section inside the Team Workspace.
 */
export function WorkspaceOverview({ detail, userId, onRefresh }: Props) {
  const router = useRouter();
  const [newRoleText, setNewRoleText] = useState('');
  const [savingRole, setSavingRole] = useState(false);

  const { team, my_role, is_member, activity } = detail;
  const catMeta = TEAM_CATEGORIES.find((c) => c.value === team.category);
  const openRoles = team.open_roles ?? [];
  const canEditRoles =
    my_role === 'owner' || my_role === 'admin' || my_role === 'lead';

  const handleAddOpenRole = async () => {
    if (!userId) return;
    const trimmed = newRoleText.trim();
    if (!trimmed) return;
    if (openRoles.some((r) => r.toLowerCase() === trimmed.toLowerCase())) {
      setNewRoleText('');
      return;
    }
    setSavingRole(true);
    const res = await updateOpenRoles(team.id, [...openRoles, trimmed], userId);
    setSavingRole(false);
    if (res.error) Alert.alert('Error', res.error);
    else {
      setNewRoleText('');
      onRefresh();
    }
  };

  const handleRemoveOpenRole = (roleToRemove: string) => {
    if (!userId || !canEditRoles) return;
    Alert.alert('Mark Position Filled?', `Remove "${roleToRemove}" from open positions?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        onPress: async () => {
          const updated = openRoles.filter((r) => r !== roleToRemove);
          const res = await updateOpenRoles(team.id, updated, userId);
          if (res.error) Alert.alert('Error', res.error);
          else onRefresh();
        },
      },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      {/* Badges & Description */}
      <View style={styles.badgeRow}>
        {catMeta && (
          <View style={styles.metaBadge}>
            <Text style={styles.metaBadgeText}>
              {catMeta.emoji} {catMeta.label}
            </Text>
          </View>
        )}
        <View style={styles.metaBadge}>
          <Text style={styles.metaBadgeText}>
            {team.visibility === 'private' ? '🔒 Private' : '🌐 Public'}
          </Text>
        </View>
        {team.status === 'archived' && (
          <View style={styles.metaBadge}>
            <Text style={styles.metaBadgeText}>Archived</Text>
          </View>
        )}
        {is_member && my_role && (
          <View style={styles.myRoleBadge}>
            <Text style={styles.myRoleText}>{ROLE_LABELS[my_role]}</Text>
          </View>
        )}
      </View>

      {team.description ? <Text style={Typography.body}>{team.description}</Text> : null}
      <Text style={Typography.caption}>
        Created {new Date(team.created_at).toLocaleDateString()}
      </Text>

      {/* Public visitor banner */}
      {!is_member && (
        <View style={styles.visitorCard}>
          <Text style={styles.visitorTitle}>Public Team Overview</Text>
          <Text style={Typography.body}>
            You're viewing this public team. Check their open positions below or reach out to the team creator.
          </Text>
          <Pressable
            onPress={() =>
              router.push({ pathname: '/discover/[id]', params: { id: team.created_by } })
            }
            accessibilityRole="button"
            style={({ pressed }) => [styles.creatorBtn, pressed && styles.pressed]}
          >
            <Text style={styles.creatorBtnText}>View Team Creator Profile ›</Text>
          </Pressable>
        </View>
      )}

      {/* Project Info */}
      {team.project_info ? (
        <View style={styles.infoCard}>
          <Text style={styles.infoLabel}>PROJECT INFO & STACK</Text>
          <Text style={styles.infoBody}>{team.project_info}</Text>
        </View>
      ) : null}

      {is_member && canEditRoles && (
        <Pressable
          onPress={() =>
            router.push({ pathname: '/showcase/create', params: { teamId: team.id } })
          }
          accessibilityRole="button"
          style={({ pressed }) => [styles.creatorBtn, pressed && styles.pressed]}
        >
          <Text style={styles.creatorBtnText}>🚀 Publish Project to Showcase ›</Text>
        </Pressable>
      )}

      {/* Open Positions */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={Typography.sectionTitle}>Open Positions ({openRoles.length})</Text>
          {canEditRoles && (
            <Pressable
              onPress={() => router.push('/opportunities/create')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.postOppBtn, pressed && styles.pressed]}
            >
              <Text style={styles.postOppBtnText}>Post Role</Text>
            </Pressable>
          )}
        </View>

        {openRoles.length > 0 ? (
          <View style={styles.rolesWrap}>
            {openRoles.map((r) => (
              <Pressable
                key={r}
                onPress={() => canEditRoles && handleRemoveOpenRole(r)}
                disabled={!canEditRoles}
                style={styles.openRoleChip}
              >
                <Text style={styles.openRoleText}>
                  🟢 {r}
                  {canEditRoles ? '  ✕' : ''}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <Text style={Typography.caption}>No open positions listed right now.</Text>
        )}

        {canEditRoles && (
          <View style={styles.addRoleRow}>
            <TextInput
              style={styles.addRoleInput}
              placeholder="Add open position (e.g. ML Engineer)…"
              placeholderTextColor={Colors.textMuted}
              value={newRoleText}
              onChangeText={setNewRoleText}
              returnKeyType="done"
              onSubmitEditing={handleAddOpenRole}
            />
            <Pressable
              onPress={handleAddOpenRole}
              disabled={savingRole}
              accessibilityRole="button"
              style={({ pressed }) => [styles.addRoleBtn, pressed && styles.pressed]}
            >
              <Text style={styles.addRoleBtnText}>{savingRole ? '…' : '+ Add'}</Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* Activity */}
      {is_member && activity.length > 0 && (
        <View style={styles.section}>
          <Text style={Typography.sectionTitle}>Recent Activity</Text>
          {activity.slice(0, 12).map((act) => (
            <View key={act.id} style={styles.activityRow}>
              <Text style={styles.activityIcon}>{activityIcon(act.activity_type)}</Text>
              <View style={styles.activityMeta}>
                <Text style={styles.activityDesc}>{act.description}</Text>
                <Text style={Typography.caption}>
                  {new Date(act.created_at).toLocaleDateString()}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: Spacing.xl, gap: Spacing.lg, paddingBottom: 80 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  metaBadge: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.full,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  metaBadgeText: { fontSize: 11.5, fontWeight: '600', color: Colors.textSecondary },
  myRoleBadge: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radii.full,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  myRoleText: { fontSize: 11.5, fontWeight: '700', color: Colors.badgeText },
  visitorCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  visitorTitle: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  creatorBtn: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radii.md,
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
    alignItems: 'center',
    marginTop: 4,
  },
  creatorBtnText: { fontSize: 13.5, fontWeight: '700', color: Colors.primary },
  infoCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: 4,
  },
  infoLabel: { fontSize: 11, fontWeight: '700', color: Colors.textMuted, letterSpacing: 0.4 },
  infoBody: { fontSize: 14, color: Colors.textPrimary, lineHeight: 20 },
  section: { gap: Spacing.md },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  postOppBtn: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  postOppBtnText: { color: Colors.primary, fontSize: 12, fontWeight: '700' },
  rolesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  openRoleChip: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
    borderWidth: 1,
    borderRadius: Radii.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  openRoleText: { fontSize: 12.5, fontWeight: '700', color: '#166534' },
  addRoleRow: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'center' },
  addRoleInput: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  addRoleBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  addRoleBtnText: { color: Colors.surface, fontSize: 13, fontWeight: '700' },
  activityRow: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' },
  activityIcon: { fontSize: 16, lineHeight: 22 },
  activityMeta: { flex: 1, gap: 2 },
  activityDesc: { fontSize: 13, color: Colors.textPrimary, lineHeight: 19 },
  pressed: { opacity: 0.82 },
});
