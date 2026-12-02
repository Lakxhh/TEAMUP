import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Radii, Spacing, ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { Opportunity, OPPORTUNITY_CATEGORIES, COMMITMENT_OPTIONS } from '../types/opportunities';

interface OpportunityCardProps {
  opportunity: Opportunity;
  matchScore?: number;
  matchReason?: string;
  onPress: () => void;
}

function getCategoryLabel(category: string): { label: string; emoji: string } {
  const found = OPPORTUNITY_CATEGORIES.find((c) => c.value === category);
  return found ?? { label: 'Other', emoji: '✨' };
}

function getCommitmentLabel(commitment: string): string {
  const found = COMMITMENT_OPTIONS.find((c) => c.value === commitment);
  return found?.label ?? '';
}

function formatRelativeDate(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

/**
 * Opportunity card for the hub list view.
 */
export function OpportunityCard({
  opportunity,
  matchScore,
  matchReason,
  onPress,
}: OpportunityCardProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const cat = getCategoryLabel(opportunity.category);
  const skills = (opportunity.skills_required ?? []).slice(0, 3);
  const extraSkills = Math.max(0, (opportunity.skills_required ?? []).length - skills.length);
  const roles = (opportunity.roles_needed ?? []).slice(0, 3);
  const commitment = getCommitmentLabel(opportunity.commitment);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`View opportunity: ${opportunity.title}`}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.topRow}>
        <View style={styles.topBadges}>
          <View style={styles.categoryBadge}>
            <Text style={styles.categoryText}>
              {cat.emoji} {cat.label}
            </Text>
          </View>
          {matchScore !== undefined && (
            <View style={styles.matchBadge}>
              <Text style={styles.matchBadgeText}>
                ✨ {matchScore}%{matchReason ? ` · ${matchReason}` : ''}
              </Text>
            </View>
          )}
        </View>
        <Text style={styles.dateText}>{formatRelativeDate(opportunity.created_at)}</Text>
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {opportunity.title}
      </Text>

      {opportunity.description ? (
        <Text style={styles.description} numberOfLines={2}>
          {opportunity.description}
        </Text>
      ) : null}

      <View style={styles.metaRow}>
        {opportunity.is_remote ? (
          <View style={styles.metaBadge}>
            <Text style={styles.metaBadgeText}>🌐 Remote</Text>
          </View>
        ) : null}
        {opportunity.location ? (
          <View style={styles.metaBadge}>
            <Text style={styles.metaBadgeText}>📍 {opportunity.location}</Text>
          </View>
        ) : null}
        {commitment ? (
          <View style={styles.metaBadge}>
            <Text style={styles.metaBadgeText}>⏰ {commitment}</Text>
          </View>
        ) : null}
      </View>

      {roles.length > 0 ? (
        <View style={styles.rolesRow}>
          <Text style={styles.rolesLabel}>Looking for:</Text>
          {roles.map((role) => (
            <Text key={role} style={styles.roleText}>
              {role}
            </Text>
          ))}
        </View>
      ) : null}

      {skills.length > 0 ? (
        <View style={styles.chipsWrap}>
          {skills.map((skill) => (
            <View key={skill} style={styles.skillChip}>
              <Text style={styles.skillChipText}>{skill}</Text>
            </View>
          ))}
          {extraSkills > 0 ? (
            <View style={styles.moreChip}>
              <Text style={styles.moreChipText}>+{extraSkills}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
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
    gap: Spacing.sm,
  },
  cardPressed: {
    opacity: 0.88,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  topBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    flexWrap: 'wrap',
  },
  categoryBadge: {
    backgroundColor: colors.primarySoft,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  categoryText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.primary,
  },
  matchBadge: {
    backgroundColor: colors.successSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  matchBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.success,
  },
  dateText: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textMuted,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  description: {
    fontSize: 13.5,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  metaBadge: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  metaBadgeText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  rolesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  rolesLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
  },
  roleText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  skillChip: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
  },
  skillChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.badgeText,
  },
  moreChip: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  moreChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
  },
});
