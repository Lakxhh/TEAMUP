import React, { useMemo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { resolveAvatarSource } from '../constants/demoAvatars';
import { Radii, Spacing, ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { getAvailabilityLabel } from '../services/discover';
import { DiscoverProfile } from '../types/discover';

interface SearchResultCardProps {
  profile: DiscoverProfile;
  onPress: () => void;
}

/**
 * Compact collaborator card rendered in Global Search results.
 */
export function SearchResultCard({ profile, onPress }: SearchResultCardProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const initials = (profile.full_name || 'TU').slice(0, 2).toUpperCase();
  const skills = (profile.skills ?? []).slice(0, 4);
  const extraSkills = Math.max(0, (profile.skills ?? []).length - skills.length);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`View profile for ${profile.full_name}`}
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
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {profile.full_name}
            </Text>
            {profile.username ? (
              <Text style={styles.usernameText} numberOfLines={1}>
                @{profile.username}
              </Text>
            ) : null}
          </View>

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

      <View style={styles.metaRow}>
        <View style={styles.availabilityBadge}>
          <Text style={styles.availabilityText}>
            {getAvailabilityLabel(profile.availability)}
          </Text>
        </View>
        {profile.experience ? (
          <Text style={styles.experience} numberOfLines={1}>
            {profile.experience}
          </Text>
        ) : null}
      </View>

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
    gap: Spacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: Radii.full,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: 48,
    height: 48,
    borderRadius: Radii.full,
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primary,
  },
  identity: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  name: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
    flexShrink: 1,
  },
  usernameText: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textMuted,
  },
  role: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.primary,
  },
  organization: {
    fontSize: 12.5,
    color: colors.textSecondary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flexWrap: 'wrap',
  },
  availabilityBadge: {
    backgroundColor: colors.primarySoft,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  availabilityText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.primary,
  },
  experience: {
    flex: 1,
    fontSize: 12.5,
    color: colors.textMuted,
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
