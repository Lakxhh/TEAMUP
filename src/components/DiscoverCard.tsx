import React, { useMemo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { resolveAvatarSource } from '../constants/demoAvatars';
import { Radii, Spacing, ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { getAvailabilityLabel } from '../services/discover';
import { DiscoverProfile } from '../types/discover';

interface DiscoverCardProps {
  profile: DiscoverProfile;
  matchScore?: number;
  matchReason?: string;
  onPress: () => void;
}

/**
 * Modern collaborator profile card for the Discover deck.
 * Supports dynamic Light/Dark theme and avatar images.
 */
export function DiscoverCard({
  profile,
  matchScore,
  matchReason,
  onPress,
}: DiscoverCardProps) {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const initials = (profile.full_name || 'TU').slice(0, 2).toUpperCase();
  const isActiveRecently =
    Boolean(profile.updated_at) &&
    Date.now() - new Date(profile.updated_at).getTime() < 7 * 24 * 60 * 60 * 1000;
  const visibleSkills = (profile.skills ?? []).slice(0, 4);
  const extraSkills = Math.max(0, (profile.skills ?? []).length - visibleSkills.length);
  const visibleInterests = (profile.interests ?? []).slice(0, 3);
  const extraInterests = Math.max(
    0,
    (profile.interests ?? []).length - visibleInterests.length
  );

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open full profile for ${profile.full_name}`}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.topRow}>
        <View style={styles.avatar}>
          {resolveAvatarSource(profile.avatar_url) ? (
            <Image
              source={resolveAvatarSource(profile.avatar_url)!}
              style={styles.avatarImg}
            />
          ) : (
            <Text style={styles.avatarText}>{initials}</Text>
          )}
        </View>

        <View style={styles.identity}>
          <Text style={styles.name} numberOfLines={1}>
            {profile.full_name}
          </Text>
          {profile.role ? (
            <Text style={styles.role} numberOfLines={1}>
              {profile.role}
            </Text>
          ) : null}
          {profile.organization ? (
            <Text style={styles.organization} numberOfLines={1}>
              {profile.organization}
              {profile.course_branch ? ` · ${profile.course_branch}` : ''}
            </Text>
          ) : profile.course_branch ? (
            <Text style={styles.organization} numberOfLines={1}>
              {profile.course_branch}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.availabilityRow}>
        <View style={styles.availabilityBadge}>
          <Text style={styles.availabilityText}>
            {getAvailabilityLabel(profile.availability)}
          </Text>
        </View>
        {isActiveRecently ? (
          <View style={styles.matchBadge}>
            <Text style={styles.matchBadgeText}>🟢 Active</Text>
          </View>
        ) : null}
        {matchScore !== undefined && (
          <View style={styles.matchBadge}>
            <Text style={styles.matchBadgeText} numberOfLines={1}>
              ✨ {matchScore}%{matchReason ? ` · ${matchReason}` : ''}
            </Text>
          </View>
        )}
        {profile.username ? (
          <Text style={styles.username}>@{profile.username}</Text>
        ) : null}
      </View>

      {profile.experience ? (
        <View style={styles.experienceBox}>
          <Text style={styles.sectionLabel}>Experience</Text>
          <Text style={styles.experienceText} numberOfLines={2}>
            {profile.experience}
          </Text>
        </View>
      ) : null}

      {profile.bio ? (
        <Text style={styles.bio} numberOfLines={3}>
          {profile.bio}
        </Text>
      ) : null}

      {visibleSkills.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Skills</Text>
          <View style={styles.chipsWrap}>
            {visibleSkills.map((skill) => (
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
        </View>
      ) : null}

      {visibleInterests.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Interests</Text>
          <View style={styles.chipsWrap}>
            {visibleInterests.map((interest) => (
              <View key={interest} style={styles.interestChip}>
                <Text style={styles.interestChipText}>{interest}</Text>
              </View>
            ))}
            {extraInterests > 0 ? (
              <View style={styles.moreChip}>
                <Text style={styles.moreChipText}>+{extraInterests}</Text>
              </View>
            ) : null}
          </View>
        </View>
      ) : null}

      <View style={styles.footer}>
        <Text style={styles.footerText}>Tap card to view full profile →</Text>
      </View>
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) => StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: Radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: Spacing.lg,
    justifyContent: 'space-between',
    gap: Spacing.md,
    shadowColor: isDark ? '#7C3AED' : '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: isDark ? 0.18 : 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
  cardPressed: {
    opacity: 0.97,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: Radii.full,
    backgroundColor: colors.primarySoft,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: 60,
    height: 60,
    borderRadius: Radii.full,
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.primary,
  },
  identity: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
    color: colors.textPrimary,
  },
  role: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  organization: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  availabilityRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  availabilityBadge: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radii.full,
  },
  availabilityText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  matchBadge: {
    backgroundColor: colors.successSoft,
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radii.full,
    flexShrink: 1,
  },
  matchBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.success,
  },
  username: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
  },
  experienceBox: {
    backgroundColor: colors.background,
    borderRadius: Radii.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 3,
  },
  experienceText: {
    fontSize: 13,
    color: colors.textPrimary,
    lineHeight: 18,
  },
  bio: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  section: {
    gap: 6,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  skillChip: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
  },
  skillChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.badgeText,
  },
  interestChip: {
    backgroundColor: colors.successSoft,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
  },
  interestChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.success,
  },
  moreChip: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
  },
  moreChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: Spacing.sm,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.primary,
  },
});
