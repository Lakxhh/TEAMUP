import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GuestAuthModal } from '../../src/components/GuestAuthModal';
import { LearningPortfolioCard } from '../../src/components/LearningPortfolioCard';
import { ReputationCard } from '../../src/components/ReputationCard';
import { UserPortfolioSection } from '../../src/components/UserPortfolioSection';
import { resolveAvatarSource } from '../../src/constants/demoAvatars';
import { Radii, Spacing, ThemeColors } from '../../src/constants/theme';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/hooks/useAuth';
import {
  fetchPublicProfileById,
  getAvailabilityLabel,
  recordDiscoverDecision,
} from '../../src/services/discover';
import {
  followUser,
  FollowStats,
  getFollowStats,
  unfollowUser,
} from '../../src/services/follows';
import { blockUser, submitContentReport } from '../../src/services/safety';
import { DiscoverDecision, DiscoverProfile } from '../../src/types/discover';

/**
 * Full public profile screen opened from a Discover card before deciding.
 */
export default function DiscoverProfileDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [profile, setProfile] = useState<DiscoverProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mutualNotice, setMutualNotice] = useState(false);
  const [guestModalAction, setGuestModalAction] = useState<DiscoverDecision | null>(null);
  const [followStats, setFollowStats] = useState<FollowStats>({
    followersCount: 0,
    followingCount: 0,
    isFollowing: false,
    isFollowedBy: false,
  });
  const [togglingFollow, setTogglingFollow] = useState(false);

  useEffect(() => {
    let active = true;
    const targetId = typeof id === 'string' ? id : '';

    if (!targetId) {
      setErrorMessage('Invalid profile identifier.');
      setLoading(false);
      return;
    }

    Promise.all([
      fetchPublicProfileById(targetId),
      getFollowStats(targetId, user?.id),
    ]).then(([result, stats]) => {
      if (!active) {
        return;
      }
      if (result.error) {
        setErrorMessage(result.error);
      } else if (!result.data) {
        setErrorMessage('This profile is no longer available.');
      } else {
        setProfile(result.data);
        setFollowStats(stats);
      }
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [id]);

  const handleDecision = async (decision: DiscoverDecision) => {
    if (!profile || submitting) {
      return;
    }

    if (!user) {
      if (decision === 'skipped') {
        router.back();
      } else {
        setGuestModalAction(decision);
      }
      return;
    }

    setErrorMessage(null);
    setSubmitting(true);

    try {
      const result = await recordDiscoverDecision(user.id, profile.id, decision);
      if (!result.ok) {
        setErrorMessage(result.error ?? 'Could not save decision.');
        return;
      }
      if (result.isMutualConnection) {
        setMutualNotice(true);
        return;
      }
      router.back();
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleFollow = async () => {
    if (!profile || togglingFollow) return;
    if (!user) {
      setGuestModalAction('interested');
      return;
    }
    const nextFollowing = !followStats.isFollowing;
    setFollowStats((prev) => ({
      ...prev,
      isFollowing: nextFollowing,
      followersCount: Math.max(0, prev.followersCount + (nextFollowing ? 1 : -1)),
    }));
    setTogglingFollow(true);
    const res = nextFollowing
      ? await followUser(user.id, profile.id)
      : await unfollowUser(user.id, profile.id);
    setTogglingFollow(false);
    if (!res.ok) {
      // Revert optimistic update
      setFollowStats((prev) => ({
        ...prev,
        isFollowing: !nextFollowing,
        followersCount: Math.max(0, prev.followersCount + (nextFollowing ? -1 : 1)),
      }));
      Alert.alert('Follow', res.error ?? 'Could not update follow status.');
    }
  };

  const handleDirectMessage = () => {
    if (!profile) return;
    if (!user) {
      setGuestModalAction('interested');
      return;
    }
    router.push({
      pathname: '/messages/[userId]',
      params: { userId: profile.id, name: profile.full_name },
    });
  };

  const handleOpenLink = async (rawUrl: string) => {
    if (!/^https?:\/\//i.test(rawUrl)) {
      return;
    }
    const supported = await Linking.canOpenURL(rawUrl);
    if (supported) {
      await Linking.openURL(rawUrl);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!profile) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.centered}>
          <Text style={[styles.name, styles.centeredText]}>Profile Unavailable</Text>
          <Text style={[styles.bodyText, styles.centeredText]}>
            {errorMessage ?? 'Unable to load this profile.'}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const initials = (profile.full_name || 'TU').slice(0, 2).toUpperCase();
  const links = [
    { label: 'GitHub', url: profile.github_url },
    { label: 'LinkedIn', url: profile.linkedin_url },
    { label: 'Portfolio', url: profile.portfolio_url },
  ].filter((item) => Boolean(item.url));

  const isOwnProfile = Boolean(user && user.id === profile.id);

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {mutualNotice ? (
          <View style={styles.mutualBanner}>
            <Text style={styles.mutualTitle}>Mutual Interest Recorded</Text>
            <Text style={styles.mutualBody}>
              Both you and {profile.full_name} expressed interest in collaborating.
            </Text>
            <Pressable
              onPress={() => router.back()}
              accessibilityRole="button"
              style={styles.mutualButton}
            >
              <Text style={styles.mutualButtonText}>Back to Discover</Text>
            </Pressable>
          </View>
        ) : null}

        {errorMessage ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        ) : null}

        <View style={styles.headerCard}>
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
          <View style={styles.headerText}>
            <Text style={styles.name}>{profile.full_name}</Text>
            {profile.username ? (
              <Text style={styles.captionText}>@{profile.username}</Text>
            ) : null}
            {profile.role ? <Text style={styles.role}>{profile.role}</Text> : null}
            {profile.organization ? (
              <Text style={styles.bodyText}>{profile.organization}</Text>
            ) : null}
            {profile.course_branch || (profile.cgpa !== null && profile.cgpa !== undefined) ? (
              <Text style={styles.captionText}>
                {[
                  profile.course_branch || null,
                  profile.cgpa !== null && profile.cgpa !== undefined
                    ? `CGPA ${profile.cgpa}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            ) : null}
          </View>
          <View style={styles.badgeRow}>
            <View style={styles.availabilityBadge}>
              <Text style={styles.availabilityText}>
                {getAvailabilityLabel(profile.availability)}
              </Text>
            </View>
            {followStats.isFollowing && followStats.isFollowedBy ? (
              <View style={styles.mutualFollowBadge}>
                <Text style={styles.mutualFollowText}>🤝 Mutual</Text>
              </View>
            ) : followStats.isFollowedBy ? (
              <View style={styles.mutualFollowBadge}>
                <Text style={styles.mutualFollowText}>Follows you</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.followStatsRow}>
            <Text style={styles.followStatText}>
              <Text style={styles.followStatNum}>{followStats.followersCount}</Text> Followers
            </Text>
            <Text style={styles.followStatDot}>•</Text>
            <Text style={styles.followStatText}>
              <Text style={styles.followStatNum}>{followStats.followingCount}</Text> Following
            </Text>
          </View>

          {!isOwnProfile ? (
            <View style={styles.socialActionsRow}>
              <Pressable
                onPress={handleToggleFollow}
                disabled={togglingFollow}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.socialBtn,
                  followStats.isFollowing ? styles.followingBtn : styles.followBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={
                    followStats.isFollowing
                      ? styles.followingBtnText
                      : styles.followBtnText
                  }
                >
                  {followStats.isFollowing ? '✓ Following' : '+ Follow'}
                </Text>
              </Pressable>

              <Pressable
                onPress={handleDirectMessage}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.socialBtn,
                  styles.messageBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.messageBtnText}>💬 Message</Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        {profile.experience ? (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Experience</Text>
            <Text style={styles.bodyText}>{profile.experience}</Text>
          </View>
        ) : null}

        {profile.bio ? (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>About</Text>
            <Text style={styles.bodyText}>{profile.bio}</Text>
          </View>
        ) : null}

        {profile.skills.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Skills</Text>
            <View style={styles.chipsWrap}>
              {profile.skills.map((skill) => (
                <View key={skill} style={styles.skillChip}>
                  <Text style={styles.skillChipText}>{skill}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {profile.interests.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Interests</Text>
            <View style={styles.chipsWrap}>
              {profile.interests.map((interest) => (
                <View key={interest} style={styles.interestChip}>
                  <Text style={styles.interestChipText}>{interest}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {profile.languages && profile.languages.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Languages</Text>
            <View style={styles.chipsWrap}>
              {profile.languages.map((lang) => (
                <View key={lang} style={styles.skillChip}>
                  <Text style={styles.skillChipText}>{lang}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        <ReputationCard targetUserId={profile.id} profileSkills={profile.skills} />

        <LearningPortfolioCard userId={profile.id} />

        <Pressable
          onPress={() => {
            Share.share({
              message: `Check out ${profile.full_name} (${profile.role || 'Builder'}) on TeamUp: teamup://discover/${profile.id}`,
            }).catch(() => {});
          }}
          style={styles.card}
        >
          <Text style={{ fontSize: 14, fontWeight: '700', color: colors.primary, textAlign: 'center' }}>
            📤 Share Public Creator Profile
          </Text>
        </Pressable>

        <UserPortfolioSection profileUserId={profile.id} viewerUserId={user?.id} />

        {links.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Links</Text>
            <View style={styles.linksList}>
              {links.map((item) => (
                <Pressable
                  key={item.label}
                  onPress={() => handleOpenLink(item.url)}
                  accessibilityRole="link"
                  style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
                >
                  <Text style={styles.linkLabel}>{item.label}</Text>
                  <Text style={styles.linkUrl} numberOfLines={1}>
                    {item.url}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {!isOwnProfile && user ? (
          <Pressable
            onPress={() => {
              Alert.alert('Safety Options', `Take action on ${profile.full_name || 'this user'}:`, [
                {
                  text: '🚩 Report Spam / Harassment',
                  onPress: async () => {
                    const res = await submitContentReport({
                      reporterId: user.id,
                      targetType: 'user',
                      targetId: profile.id,
                      reason: 'inappropriate',
                    });
                    Alert.alert(res.error ? 'Error' : 'Reported', res.error || 'Thank you. Our team will review this report.');
                  },
                },
                {
                  text: '🚫 Block User',
                  style: 'destructive',
                  onPress: async () => {
                    const res = await blockUser(user.id, profile.id);
                    if (res.error) Alert.alert('Error', res.error);
                    else {
                      Alert.alert('Blocked', 'You have blocked this user.');
                      router.back();
                    }
                  },
                },
                { text: 'Cancel', style: 'cancel' },
              ]);
            }}
            style={({ pressed }) => [
              { alignItems: 'center', paddingVertical: 10 },
              pressed && styles.pressed,
            ]}
          >
            <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textMuted }}>
              🚩 Report or Block User
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>

      {!isOwnProfile && !mutualNotice ? (
        <View style={styles.footerBar}>
          <Pressable
            onPress={() => handleDecision('skipped')}
            disabled={submitting}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.actionButton,
              styles.skipButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.skipText}>Skip</Text>
          </Pressable>

          <Pressable
            onPress={() => handleDecision('shortlisted')}
            disabled={submitting}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.actionButton,
              styles.shortlistButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.shortlistText}>Shortlist</Text>
          </Pressable>

          <Pressable
            onPress={() => handleDecision('interested')}
            disabled={submitting}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.actionButton,
              styles.interestedButton,
              pressed && styles.pressed,
            ]}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.interestedText}>Interested</Text>
            )}
          </Pressable>
        </View>
      ) : null}

      <GuestAuthModal
        visible={guestModalAction !== null}
        pendingAction={guestModalAction}
        onClose={() => setGuestModalAction(null)}
      />
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    gap: Spacing.sm,
  },
  centeredText: {
    textAlign: 'center',
  },
  bodyText: {
    fontSize: 14.5,
    color: colors.textSecondary,
    lineHeight: 21,
  },
  captionText: {
    fontSize: 12.5,
    color: colors.textMuted,
  },
  container: {
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  mutualBanner: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  mutualTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#065F46',
  },
  mutualBody: {
    fontSize: 14,
    color: '#047857',
    lineHeight: 20,
  },
  mutualButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#059669',
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  mutualButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: Radii.sm,
    padding: Spacing.md,
  },
  errorText: {
    fontSize: 13,
    color: '#991B1B',
  },
  headerCard: {
    backgroundColor: colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: Spacing.lg,
    gap: Spacing.md,
    alignItems: 'flex-start',
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: Radii.full,
    backgroundColor: colors.primarySoft,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: 72,
    height: 72,
    borderRadius: Radii.full,
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.primary,
  },
  headerText: {
    gap: 4,
  },
  name: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  role: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primary,
  },
  availabilityBadge: {
    backgroundColor: colors.primarySoft,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
  },
  availabilityText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  mutualFollowBadge: {
    backgroundColor: colors.successSoft,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
  },
  mutualFollowText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.success,
  },
  followStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  followStatText: {
    fontSize: 13.5,
    color: colors.textSecondary,
  },
  followStatNum: {
    fontWeight: '800',
    color: colors.textPrimary,
  },
  followStatDot: {
    color: colors.textMuted,
  },
  socialActionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    width: '100%',
    marginTop: 2,
  },
  socialBtn: {
    flex: 1,
    borderRadius: Radii.full,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  followBtn: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  followBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  followingBtn: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
  },
  followingBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  messageBtn: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
  },
  messageBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  skillChip: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
  },
  skillChipText: {
    fontSize: 12.5,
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
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.success,
  },
  linksList: {
    gap: Spacing.sm,
  },
  linkRow: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: Radii.md,
    padding: Spacing.md,
    gap: 2,
  },
  linkLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  linkUrl: {
    fontSize: 13,
    color: colors.primary,
  },
  footerBar: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  actionButton: {
    flex: 1,
    borderRadius: Radii.full,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  skipButton: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  skipText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  shortlistButton: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
  },
  shortlistText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  interestedButton: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  interestedText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.8,
  },
});
