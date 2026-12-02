import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Radii, Spacing, ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { MyTeam, TEAM_CATEGORIES, TeamRole } from '../types/teams';

const ROLE_LABELS: Record<TeamRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  lead: 'Lead',
  member: 'Member',
};

interface Props {
  team: MyTeam;
  onPress: () => void;
}

/**
 * Card displaying a team with category, visibility, open positions, and role.
 */
export function TeamCard({ team, onPress }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const roleColors: Record<TeamRole, { bg: string; text: string }> = {
    owner: { bg: '#FEF3C7', text: '#92400E' },
    admin: { bg: '#EDE9FE', text: '#5B21B6' },
    lead: { bg: '#DCFCE7', text: '#14532D' },
    member: { bg: colors.surfaceMuted, text: colors.textMuted },
  };

  const role = team.my_role;
  const roleStyle = role ? roleColors[role] : null;
  const catMeta = TEAM_CATEGORIES.find((c) => c.value === team.category);
  const openRoles = team.open_roles ?? [];

  const initials = team.name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.row}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>

        <View style={styles.meta}>
          <View style={styles.nameLine}>
            <Text style={styles.teamName} numberOfLines={1}>
              {team.name}
            </Text>
            {team.visibility === 'private' && (
              <View style={styles.privateBadge}>
                <Text style={styles.privateText}>🔒 Private</Text>
              </View>
            )}
            {team.status === 'archived' && (
              <View style={styles.archivedBadge}>
                <Text style={styles.archivedText}>Archived</Text>
              </View>
            )}
          </View>

          {team.description ? (
            <Text style={styles.description} numberOfLines={2}>
              {team.description}
            </Text>
          ) : null}

          {openRoles.length > 0 && (
            <View style={styles.openRolesRow}>
              {openRoles.slice(0, 3).map((r) => (
                <View key={r} style={styles.openRoleChip}>
                  <Text style={styles.openRoleText}>+ {r}</Text>
                </View>
              ))}
              {openRoles.length > 3 && (
                <Text style={styles.caption}>+{openRoles.length - 3} more</Text>
              )}
            </View>
          )}

          <View style={styles.footerRow}>
            {catMeta && (
              <View style={styles.catBadge}>
                <Text style={styles.catText}>
                  {catMeta.emoji} {catMeta.label}
                </Text>
              </View>
            )}
            {role && roleStyle && (
              <View style={[styles.roleBadge, { backgroundColor: roleStyle.bg }]}>
                <Text style={[styles.roleText, { color: roleStyle.text }]}>
                  {ROLE_LABELS[role]}
                </Text>
              </View>
            )}
            <Text style={styles.caption}>
              {team.member_count} member{team.member_count === 1 ? '' : 's'}
            </Text>
          </View>
        </View>

        <Text style={styles.chevron}>›</Text>
      </View>
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: Spacing.lg,
  },
  pressed: { opacity: 0.82 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: Radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarText: { fontSize: 17, fontWeight: '800', color: colors.primary },
  meta: { flex: 1, gap: 6 },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, flexWrap: 'wrap' },
  teamName: { fontSize: 16, fontWeight: '800', color: colors.textPrimary, flex: 1 },
  description: { fontSize: 13.5, color: colors.textSecondary, lineHeight: 19 },
  caption: { fontSize: 12, fontWeight: '500', color: colors.textMuted },
  openRolesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  openRoleChip: {
    backgroundColor: colors.successSoft,
    borderColor: colors.success,
    borderWidth: 1,
    borderRadius: Radii.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  openRoleText: { fontSize: 11, fontWeight: '700', color: colors.success },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flexWrap: 'wrap' },
  catBadge: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: Radii.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  catText: { fontSize: 11, fontWeight: '600', color: colors.textSecondary },
  roleBadge: {
    borderRadius: Radii.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  roleText: { fontSize: 11, fontWeight: '700' },
  privateBadge: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: Radii.full,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  privateText: { fontSize: 10, fontWeight: '600', color: colors.textSecondary },
  archivedBadge: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: Radii.full,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  archivedText: { fontSize: 10, fontWeight: '600', color: colors.textMuted },
  chevron: { fontSize: 20, color: colors.textMuted, alignSelf: 'center' },
});
