import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GuestAuthModal } from '../../src/components/GuestAuthModal';
import { OpportunityCard } from '../../src/components/OpportunityCard';
import { Colors, Radii, Spacing, ThemeColors, Typography } from '../../src/constants/theme';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/hooks/useAuth';
import { fetchOpportunities } from '../../src/services/opportunities';
import { computeOpportunityMatch } from '../../src/services/matching';
import { fetchMyProfile } from '../../src/services/profiles';
import { UserProfile } from '../../src/types/profile';
import {
  Opportunity,
  OpportunityCategory,
  OPPORTUNITY_CATEGORIES,
} from '../../src/types/opportunities';

type CategoryFilter = 'all' | OpportunityCategory;

const CATEGORY_FILTERS: ReadonlyArray<{ value: CategoryFilter; label: string }> = [
  { value: 'all', label: 'All' },
  ...OPPORTUNITY_CATEGORIES.map((c) => ({ value: c.value as CategoryFilter, label: `${c.emoji} ${c.label}` })),
];

/**
 * Opportunities Hub — browse hackathons, startups, open-source projects, and more.
 */
export default function OpportunitiesScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [category, setCategory] = useState<CategoryFilter>('all');
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [myProfile, setMyProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [migrationMissing, setMigrationMissing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const loadOpportunities = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    const [result, profRes] = await Promise.all([
      fetchOpportunities(category),
      user ? fetchMyProfile(user.id) : Promise.resolve({ data: null, error: null }),
    ]);
    const me = profRes.data;
    setMyProfile(me);
    if (result.error) {
      setErrorMessage(result.error);
      setMigrationMissing(Boolean(result.migrationMissing));
      setOpportunities([]);
    } else {
      setMigrationMissing(false);
      const sorted = me
        ? [...result.data].sort((a, b) => {
            const sa = computeOpportunityMatch(me, a)?.score ?? 0;
            const sb = computeOpportunityMatch(me, b)?.score ?? 0;
            return sb - sa;
          })
        : result.data;
      setOpportunities(sorted);
    }
    setLoading(false);
  }, [category, user]);

  useEffect(() => {
    loadOpportunities();
  }, [loadOpportunities]);

  const handlePostPress = () => {
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    router.push('/opportunities/create');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        {/* Row 1: Title (full width) */}
        <Text style={styles.pageTitle} numberOfLines={1} adjustsFontSizeToFit>
          Opportunities
        </Text>
        {/* Row 2: subtitle + action buttons */}
        <View style={styles.headerRow2}>
          <Text style={styles.subtitle} numberOfLines={1}>
            Hackathons, startups, open source & more
          </Text>
          <View style={styles.headerButtons}>
            <Pressable
              onPress={() => router.push('/events')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.eventsBtn, pressed && styles.pressed]}
            >
              <Text style={styles.eventsBtnText}>🏆 Events</Text>
            </Pressable>
            <Pressable
              onPress={handlePostPress}
              accessibilityRole="button"
              accessibilityLabel="Post new opportunity"
              style={({ pressed }) => [styles.postBtn, pressed && styles.pressed]}
            >
              <Text style={styles.postBtnText}>+ Post</Text>
            </Pressable>
          </View>
        </View>
      </View>

      {user ? (
        <View style={styles.myActionsRow}>
          <Pressable
            onPress={() => router.push('/my-applications')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.myPill, pressed && styles.pressed]}
          >
            <Text style={styles.myPillText}>📋 My Applications</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/opportunities/manage')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.myPill, pressed && styles.pressed]}
          >
            <Text style={styles.myPillText}>📝 My Postings</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.filtersContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersRow}
        >
          {CATEGORY_FILTERS.map((filter) => {
            const selected = category === filter.value;
            return (
              <Pressable
                key={filter.value}
                onPress={() => setCategory(filter.value)}
                accessibilityRole="button"
                style={[styles.filterPill, selected && styles.filterPillSelected]}
              >
                <Text style={[styles.filterPillText, selected && styles.filterPillTextSelected]}>
                  {filter.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={Typography.body}>Loading opportunities...</Text>
        </View>
      ) : migrationMissing ? (
        <View style={styles.placeholderWrap}>
          <View style={styles.noticeBox}>
            <Text style={styles.noticeTitle}>Database Update Needed</Text>
            <Text style={styles.noticeBody}>
              Run supabase/migrations/0004_opportunities.sql in your Supabase SQL Editor,
              then tap Retry below.
            </Text>
            <Pressable
              onPress={loadOpportunities}
              accessibilityRole="button"
              style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
            >
              <Text style={styles.retryButtonText}>Retry</Text>
            </Pressable>
          </View>
        </View>
      ) : errorMessage ? (
        <View style={styles.placeholderWrap}>
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        </View>
      ) : (
        <FlatList
          data={opportunities}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const match = computeOpportunityMatch(myProfile, item);
            return (
              <OpportunityCard
                opportunity={item}
                matchScore={match?.score}
                matchReason={match?.reasons[0]}
                onPress={() =>
                  router.push({
                    pathname: '/opportunities/[id]',
                    params: { id: item.id },
                  })
                }
              />
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyIcon}>🎯</Text>
              <Text style={styles.emptyTitle}>No Opportunities Yet</Text>
              <Text style={styles.emptyBody}>
                Be the first to post a hackathon, startup co-founder search, open-source project,
                or competition to the community.
              </Text>
              <Pressable
                onPress={handlePostPress}
                accessibilityRole="button"
                style={({ pressed }) => [styles.postBtn, { alignSelf: 'center' }, pressed && styles.pressed]}
              >
                <Text style={styles.postBtnText}>+ Post Opportunity</Text>
              </Pressable>
            </View>
          }
        />
      )}

      <GuestAuthModal
        visible={showAuthModal}
        pendingAction="post_opportunity"
        onClose={() => setShowAuthModal(false)}
      />
    </SafeAreaView>
  );
}

const createStyles = (Colors: ThemeColors) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
    gap: 4,
  },
  pageTitle: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.7,
    color: Colors.textPrimary,
    lineHeight: 36,
  },
  headerRow2: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  subtitle: {
    flex: 1,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  headerButtons: {
    flexDirection: 'row',
    gap: Spacing.sm,
    flexShrink: 0,
  },
  eventsBtn: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  eventsBtnText: {
    color: Colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  postBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  postBtnText: {
    color: Colors.surface,
    fontSize: 13,
    fontWeight: '700',
  },
  filtersContainer: {
    backgroundColor: Colors.surface,
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  filtersRow: {
    paddingHorizontal: Spacing.xl,
    gap: Spacing.sm,
  },
  filterPill: {
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  filterPillSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary,
  },
  filterPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  filterPillTextSelected: {
    color: '#FFFFFF',
  },
  placeholderWrap: {
    padding: Spacing.xl,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  listContent: {
    padding: Spacing.xl,
    gap: Spacing.md,
    paddingBottom: 100,
  },
  emptyWrap: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xxl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emptyIcon: { fontSize: 44, lineHeight: 52, marginBottom: Spacing.sm },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  emptyBody: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },
  noticeBox: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radii.md,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  noticeTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  noticeBody: {
    fontSize: 13,
    color: Colors.badgeText,
    lineHeight: 18,
  },
  retryButton: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.primary,
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  retryButtonText: {
    color: Colors.surface,
    fontSize: 13,
    fontWeight: '600',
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
  pressed: {
    opacity: 0.82,
  },
  myActionsRow: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  myPill: {
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  myPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
});