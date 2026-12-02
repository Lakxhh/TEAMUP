import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MutualMatchModal } from '../src/components/MutualMatchModal';
import { resolveAvatarSource } from '../src/constants/demoAvatars';
import { Radii, Spacing, ThemeColors } from '../src/constants/theme';
import { useTheme } from '../src/context/ThemeContext';
import { useAuth } from '../src/hooks/useAuth';
import {
  fetchShortlistedProfiles,
  getAvailabilityLabel,
  recordDiscoverDecision,
  subscribeToDiscoverDecisions,
} from '../src/services/discover';
import { DiscoverDecision, DiscoverProfile } from '../src/types/discover';

/**
 * Screen for reviewing shortlisted teammates and deciding Interested or Skip.
 */
export default function ShortlistScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [profiles, setProfiles] = useState<DiscoverProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [matchedProfile, setMatchedProfile] = useState<DiscoverProfile | null>(null);

  const loadShortlist = useCallback(async () => {
    if (!user) {
      setProfiles([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    const result = await fetchShortlistedProfiles(user.id);
    if (result.error) {
      setErrorMessage(result.error);
      setProfiles([]);
    } else {
      setProfiles(result.data);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    loadShortlist();
  }, [loadShortlist]);

  useEffect(() => {
    return subscribeToDiscoverDecisions((targetId, decision) => {
      if (decision !== 'shortlisted') {
        setProfiles((prev) => prev.filter((item) => item.id !== targetId));
      }
    });
  }, []);

  const handleDecision = async (
    profile: DiscoverProfile,
    decision: Extract<DiscoverDecision, 'interested' | 'skipped'>
  ) => {
    if (!user) {
      return;
    }

    setErrorMessage(null);
    setStatusNotice(null);
    setProfiles((prev) => prev.filter((item) => item.id !== profile.id));

    const result = await recordDiscoverDecision(user.id, profile.id, decision);
    if (!result.ok) {
      setErrorMessage(result.error ?? 'Could not update shortlist.');
      setProfiles((prev) => [profile, ...prev]);
      return;
    }

    if (result.isMutualConnection) {
      setMatchedProfile(profile);
    } else if (decision === 'interested') {
      setStatusNotice(`Expressed interest in ${profile.full_name}.`);
    }
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.centered}>
          <Text style={styles.emptyTitle}>Sign In to View Shortlist</Text>
          <Text style={[styles.emptyBody, styles.centeredText]}>
            Create an account or sign in to save and review shortlisted teammates.
          </Text>
          <Pressable
            onPress={() => router.push('/(auth)/sign-in')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
          >
            <Text style={styles.primaryButtonText}>Sign In</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {statusNotice ? (
          <View style={styles.statusBanner}>
            <Text style={styles.statusText}>{statusNotice}</Text>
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
            <Text style={styles.emptyBody}>Loading shortlisted teammates...</Text>
          </View>
        ) : profiles.length === 0 ? (
          <View style={styles.stateCard}>
            <Text style={styles.emptyTitle}>No Shortlisted Profiles Yet</Text>
            <Text style={[styles.emptyBody, styles.centeredText]}>
              Tap Shortlist on any teammate in Discover to save them here for later.
            </Text>
          </View>
        ) : (
          profiles.map((profile) => {
            const initials = (profile.full_name || 'TU').slice(0, 2).toUpperCase();
            return (
              <View key={profile.id} style={styles.card}>
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/discover/[id]',
                      params: { id: profile.id },
                    })
                  }
                  style={({ pressed }) => [styles.cardTop, pressed && styles.pressed]}
                >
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
                    <Text style={styles.name}>{profile.full_name}</Text>
                    {profile.role ? (
                      <Text style={styles.role}>{profile.role}</Text>
                    ) : null}
                    {profile.organization ? (
                      <Text style={styles.captionText}>{profile.organization}</Text>
                    ) : null}
                  </View>
                  <View style={styles.availabilityBadge}>
                    <Text style={styles.availabilityText}>
                      {getAvailabilityLabel(profile.availability)}
                    </Text>
                  </View>
                </Pressable>

                {profile.skills.length > 0 ? (
                  <View style={styles.chipsWrap}>
                    {profile.skills.slice(0, 4).map((skill) => (
                      <View key={skill} style={styles.skillChip}>
                        <Text style={styles.skillChipText}>{skill}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                <View style={styles.actionsRow}>
                  <Pressable
                    onPress={() => handleDecision(profile, 'skipped')}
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
                    onPress={() => handleDecision(profile, 'interested')}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.actionButton,
                      styles.interestedButton,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.interestedText}>Interested</Text>
                  </Pressable>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <MutualMatchModal
        profile={matchedProfile}
        onViewProfile={(matched) => {
          setMatchedProfile(null);
          router.push({
            pathname: '/discover/[id]',
            params: { id: matched.id },
          });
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
  flex: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  centeredText: {
    textAlign: 'center',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  emptyBody: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  captionText: {
    fontSize: 12.5,
    color: colors.textMuted,
  },
  container: {
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  statusBanner: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: Spacing.md,
  },
  statusText: {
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
  },
  stateCard: {
    backgroundColor: colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: Radii.full,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: 46,
    height: 46,
    borderRadius: Radii.full,
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.primary,
  },
  identity: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  role: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  availabilityBadge: {
    backgroundColor: colors.primarySoft,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  availabilityText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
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
    paddingVertical: 4,
  },
  skillChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.badgeText,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  actionButton: {
    flex: 1,
    borderRadius: Radii.full,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
  },
  skipButton: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  skipText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  interestedButton: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  interestedText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.xl,
    paddingVertical: 12,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.82,
  },
});
