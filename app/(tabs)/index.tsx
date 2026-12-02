import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GuestAuthModal } from '../../src/components/GuestAuthModal';
import { MutualMatchModal } from '../../src/components/MutualMatchModal';
import { NotificationBellButton } from '../../src/components/NotificationBellButton';
import { ProfileAvatarButton } from '../../src/components/ProfileAvatarButton';
import { SwipeDeck } from '../../src/components/SwipeDeck';
import { Radii, Spacing, ThemeColors, Typography } from '../../src/constants/theme';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/hooks/useAuth';
import {
  fetchDiscoverProfiles,
  recordDiscoverDecision,
  resetSkippedDecisions,
  subscribeToDiscoverDecisions,
} from '../../src/services/discover';
import { computeTeammateMatch } from '../../src/services/matching';
import { fetchMyProfile } from '../../src/services/profiles';
import { DiscoverDecision, DiscoverProfile } from '../../src/types/discover';

/**
 * Home dashboard — Discover Teammates swipe deck.
 */
export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [profiles, setProfiles] = useState<DiscoverProfile[]>([]);
  const [myProfile, setMyProfile] = useState<import('../../src/types/profile').UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [resettingSkipped, setResettingSkipped] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [guestModalAction, setGuestModalAction] = useState<DiscoverDecision | null>(null);
  const [matchedProfile, setMatchedProfile] = useState<DiscoverProfile | null>(null);

  const loadProfiles = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    const [result, myProfRes] = await Promise.all([
      fetchDiscoverProfiles(30),
      user ? fetchMyProfile(user.id) : Promise.resolve({ data: null, error: null }),
    ]);

    if (result.error) {
      setErrorMessage(result.error);
      setProfiles([]);
    } else {
      const me = myProfRes.data;
      setMyProfile(me);
      const sorted = me
        ? [...result.data].sort((a, b) => {
            const sa = computeTeammateMatch(me, a)?.score ?? 0;
            const sb = computeTeammateMatch(me, b)?.score ?? 0;
            return sb - sa;
          })
        : result.data;
      setProfiles(sorted);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    loadProfiles();
  }, [loadProfiles, user?.id]);

  useEffect(() => {
    return subscribeToDiscoverDecisions((targetId) => {
      setProfiles((prev) => prev.filter((item) => item.id !== targetId));
    });
  }, []);

  const handleDecision = async (
    profile: DiscoverProfile,
    decision: DiscoverDecision
  ) => {
    setStatusNotice(null);
    setErrorMessage(null);

    if (!user) {
      if (decision === 'skipped') {
        setProfiles((prev) => prev.filter((item) => item.id !== profile.id));
      } else {
        setGuestModalAction(decision);
      }
      return;
    }

    setProfiles((prev) => prev.filter((item) => item.id !== profile.id));
    const result = await recordDiscoverDecision(user.id, profile.id, decision);
    if (!result.ok) {
      setErrorMessage(result.error ?? 'Could not save your decision.');
      setProfiles((prev) =>
        prev.some((item) => item.id === profile.id) ? prev : [profile, ...prev]
      );
      return;
    }

    if (result.isMutualConnection) {
      setMatchedProfile(profile);
    } else if (decision === 'shortlisted') {
      setStatusNotice(`${profile.full_name} added to your shortlist.`);
    }
  };

  const handleReviewSkipped = async () => {
    if (!user || resettingSkipped) return;
    setStatusNotice(null);
    setErrorMessage(null);
    setResettingSkipped(true);
    const res = await resetSkippedDecisions(user.id);
    setResettingSkipped(false);
    if (!res.ok) {
      setErrorMessage(res.error ?? 'Could not restore skipped profiles.');
      return;
    }
    if (res.count === 0) {
      setStatusNotice('No skipped profiles to restore — browse everyone in Search!');
    } else {
      setStatusNotice(`Restored ${res.count} skipped profile${res.count === 1 ? '' : 's'} to your deck.`);
    }
    await loadProfiles();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* ── Top Brand Bar (clean, never wraps or clips) ── */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.logoRow}>
            <View style={styles.logoDot} />
            <Text style={styles.logoText} numberOfLines={1}>TeamUp</Text>
          </View>
          <Text style={styles.subtitleText} numberOfLines={1}>
            Discover teammates
          </Text>
        </View>

        <View style={styles.headerRight}>
          <NotificationBellButton />
          <ProfileAvatarButton />
        </View>
      </View>

      {/* ── Quick Actions Strip ── */}
      <View style={styles.quickBarWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickBar}
        >
          <Pressable
            onPress={() => user ? router.push('/shortlist') : setGuestModalAction('shortlisted')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.pillBtn, pressed && styles.pressed]}
          >
            <Text style={styles.pillBtnText}>⭐ Shortlist</Text>
          </Pressable>

          {user ? (
            <>
              <Pressable
                onPress={() => router.push('/matches')}
                accessibilityRole="button"
                style={({ pressed }) => [styles.pillBtn, styles.pillBtnAccent, pressed && styles.pressed]}
              >
                <Text style={[styles.pillBtnText, { color: '#FFFFFF' }]}>✨ AI Match</Text>
              </Pressable>

              <Pressable
                onPress={() => router.push('/connections')}
                accessibilityRole="button"
                style={({ pressed }) => [styles.pillBtn, pressed && styles.pressed]}
              >
                <Text style={styles.pillBtnText}>🤝 Matches</Text>
              </Pressable>
            </>
          ) : null}

          <Pressable
            onPress={() => router.push('/events')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.pillBtn, pressed && styles.pressed]}
          >
            <Text style={styles.pillBtnText}>🎯 Events</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/showcase')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.pillBtn, pressed && styles.pressed]}
          >
            <Text style={styles.pillBtnText}>🚀 Showcase</Text>
          </Pressable>
        </ScrollView>
      </View>

      {/* ── Stats Row ── */}
      {user && !loading && profiles.length > 0 ? (
        <View style={styles.statsRow}>
          <View style={styles.statPill}>
            <Text style={styles.statNum}>{profiles.length}</Text>
            <Text style={styles.statLabel}>available</Text>
          </View>
          <View style={styles.statDivider} />
          <Text style={styles.swipeHint} numberOfLines={1}>
            ← Skip  •  Tap for details  •  Connect →
          </Text>
        </View>
      ) : null}

      {/* ── Body ── */}
      <View style={styles.body}>
        {!user ? (
          <View style={styles.guestBanner}>
            <Text style={styles.guestText}>
              👋 Browsing as guest — sign in to connect with teammates
            </Text>
            <Pressable
              onPress={() => router.push('/(auth)/sign-in')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.guestBtn, pressed && styles.pressed]}
            >
              <Text style={styles.guestBtnText}>Sign In</Text>
            </Pressable>
          </View>
        ) : !loading && myProfile && (!myProfile.is_public || (myProfile.skills ?? []).length === 0) ? (
          <View style={styles.guestBanner}>
            <Text style={styles.guestText}>
              ✨ Add skills {'&'} turn on Discover visibility so teammates can find you
            </Text>
            <Pressable
              onPress={() => router.push('/profile')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.guestBtn, pressed && styles.pressed]}
            >
              <Text style={styles.guestBtnText}>Setup →</Text>
            </Pressable>
          </View>
        ) : null}

        {statusNotice ? (
          <View style={styles.successBanner}>
            <Text style={styles.successText}>✅ {statusNotice}</Text>
          </View>
        ) : null}
        {errorMessage ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[Typography.body, { color: colors.textSecondary, marginTop: 8 }]}>
              Finding your people...
            </Text>
            <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center' }}>
              Matching by skills, interests {'&'} availability
            </Text>
          </View>
        ) : profiles.length === 0 ? (
          <View style={styles.stateCard}>
            <Text style={{ fontSize: 48 }}>🎉</Text>
            <Text style={[Typography.sectionTitle, { color: colors.textPrimary, textAlign: 'center' }]}>
              You've seen everyone!
            </Text>
            <Text style={[Typography.body, { color: colors.textSecondary, textAlign: 'center' }]}>
              New profiles are added daily. Review profiles you skipped or browse the full directory.
            </Text>
            <View style={styles.emptyActions}>
              <Pressable
                onPress={loadProfiles}
                accessibilityRole="button"
                style={({ pressed }) => [styles.refreshBtn, pressed && styles.pressed]}
              >
                <Text style={styles.refreshBtnText}>↻ Refresh Discover</Text>
              </Pressable>

              {user ? (
                <Pressable
                  onPress={handleReviewSkipped}
                  disabled={resettingSkipped}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.secondaryActionBtn, pressed && styles.pressed]}
                >
                  {resettingSkipped ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <Text style={styles.secondaryActionBtnText}>↺ Review Skipped Profiles</Text>
                  )}
                </Pressable>
              ) : null}

              <Pressable
                onPress={() => router.push('/(tabs)/search')}
                accessibilityRole="button"
                style={({ pressed }) => [styles.secondaryActionBtn, pressed && styles.pressed]}
              >
                <Text style={styles.secondaryActionBtnText}>🔍 Browse All in Search</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <SwipeDeck
            profiles={profiles}
            myProfile={myProfile}
            isAuthenticated={Boolean(user)}
            onDecision={handleDecision}
            onRequireAuth={(decision) => setGuestModalAction(decision)}
            onOpenProfile={(profile) =>
              router.push({
                pathname: '/discover/[id]',
                params: { id: profile.id },
              })
            }
          />
        )}
      </View>

      <GuestAuthModal
        visible={guestModalAction !== null}
        pendingAction={guestModalAction}
        onClose={() => setGuestModalAction(null)}
      />
      <MutualMatchModal
        profile={matchedProfile}
        onViewProfile={(matched) => {
          setMatchedProfile(null);
          router.push({ pathname: '/discover/[id]', params: { id: matched.id } });
        }}
        onClose={() => setMatchedProfile(null)}
      />
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },

  // ── Header ──
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
    backgroundColor: colors.surface,
  },
  headerLeft: {
    flex: 1,
    paddingRight: Spacing.md,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  logoText: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.7,
    color: colors.textPrimary,
  },
  subtitleText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textMuted,
    marginTop: 1,
    marginLeft: 18,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },

  // ── Quick actions strip ──
  quickBarWrap: {
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    paddingBottom: Spacing.md,
  },
  quickBar: {
    paddingHorizontal: Spacing.xl,
    gap: Spacing.sm,
    alignItems: 'center',
  },
  pillBtn: {
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: Radii.full,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  pillBtnAccent: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  pillBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },

  // ── Stats row ──
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    gap: Spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  statPill: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  statNum: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: -0.5,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textMuted,
  },
  statDivider: {
    width: 1,
    height: 14,
    backgroundColor: colors.border,
  },
  swipeHint: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '500',
    color: colors.textMuted,
    textAlign: 'center',
  },

  // ── Body ──
  body: {
    flex: 1,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },

  guestBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    backgroundColor: colors.primarySoft,
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  guestText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.primary,
  },
  guestBtn: {
    backgroundColor: colors.primary,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  guestBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },

  successBanner: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  successText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#065F46',
  },

  errorBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: Spacing.md,
  },
  errorText: {
    fontSize: 13,
    color: '#991B1B',
    lineHeight: 18,
  },

  stateCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: Radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  emptyActions: {
    width: '100%',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    alignItems: 'center',
  },
  refreshBtn: {
    width: '100%',
    maxWidth: 260,
    backgroundColor: colors.primary,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.xl,
    paddingVertical: 13,
    alignItems: 'center',
  },
  refreshBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  secondaryActionBtn: {
    width: '100%',
    maxWidth: 260,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.xl,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryActionBtnText: {
    color: colors.textPrimary,
    fontSize: 13.5,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.80,
  },
});
