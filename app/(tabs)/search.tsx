import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OpportunityCard } from '../../src/components/OpportunityCard';
import { SearchResultCard } from '../../src/components/SearchResultCard';
import { ShowcaseCard } from '../../src/components/ShowcaseCard';
import { TeamCard } from '../../src/components/TeamCard';
import { Colors, Radii, Spacing, ThemeColors, Typography } from '../../src/constants/theme';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/hooks/useAuth';
import { searchOpportunities } from '../../src/services/opportunities';
import { AvailabilityFilter, searchPublicProfiles } from '../../src/services/search';
import { fetchPublicShowcases } from '../../src/services/showcase';
import { searchPublicTeams } from '../../src/services/teams';
import { DiscoverProfile } from '../../src/types/discover';
import { Opportunity, OpportunityCategory, OPPORTUNITY_CATEGORIES } from '../../src/types/opportunities';
import { AVAILABILITY_OPTIONS } from '../../src/types/profile';
import { ProjectShowcase } from '../../src/types/showcase';
import { MyTeam, TEAM_CATEGORIES, TeamCategory } from '../../src/types/teams';

type SearchScope = 'people' | 'opportunities' | 'teams' | 'projects';

const SEARCH_SCOPES: ReadonlyArray<{ value: SearchScope; label: string }> = [
  { value: 'people', label: 'People' },
  { value: 'opportunities', label: 'Opps' },
  { value: 'teams', label: 'Teams' },
  { value: 'projects', label: 'Projects' },
];

const AVAILABILITY_FILTERS: ReadonlyArray<{
  value: AvailabilityFilter;
  label: string;
}> = [{ value: 'all', label: 'All' }, ...AVAILABILITY_OPTIONS];

/**
 * Global search screen supporting live collaborator search across public profiles.
 */
export default function SearchScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [scope, setScope] = useState<SearchScope>('people');
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [availability, setAvailability] = useState<AvailabilityFilter>('all');

  const [oppCategory, setOppCategory] = useState<OpportunityCategory | 'all'>('all');
  const [teamCategory, setTeamCategory] = useState<TeamCategory | 'all'>('all');

  const [results, setResults] = useState<DiscoverProfile[]>([]);
  const [oppResults, setOppResults] = useState<Opportunity[]>([]);
  const [teamResults, setTeamResults] = useState<MyTeam[]>([]);
  const [projectResults, setProjectResults] = useState<ProjectShowcase[]>([]);
  const [loading, setLoading] = useState(true);
  const [migrationMissing, setMigrationMissing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  const runSearch = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);

    if (scope === 'people') {
      const response = await searchPublicProfiles({
        query: debouncedQuery,
        availability,
      });

      if (response.error) {
        setErrorMessage(response.error);
        setMigrationMissing(Boolean(response.migrationMissing));
        setResults([]);
      } else {
        setMigrationMissing(false);
        setResults(response.data);
      }
      setOppResults([]);
      setTeamResults([]);
    } else if (scope === 'opportunities') {
      const response = await searchOpportunities(debouncedQuery, oppCategory);

      if (response.error) {
        setErrorMessage(response.error);
        setMigrationMissing(Boolean(response.migrationMissing));
        setOppResults([]);
      } else {
        setMigrationMissing(false);
        setOppResults(response.data);
      }
      setResults([]);
      setTeamResults([]);
    } else if (scope === 'teams') {
      const response = await searchPublicTeams(debouncedQuery, teamCategory);
      if (response.error) {
        setErrorMessage(response.error);
        setTeamResults([]);
      } else {
        setMigrationMissing(false);
        setTeamResults(response.data);
      }
      setResults([]);
      setOppResults([]);
      setProjectResults([]);
    } else if (scope === 'projects') {
      const response = await fetchPublicShowcases({
        userId: user?.id,
        search: debouncedQuery,
      });
      if (response.error) {
        setErrorMessage(response.error);
        setProjectResults([]);
      } else {
        setMigrationMissing(false);
        setProjectResults(response.data);
      }
      setResults([]);
      setOppResults([]);
      setTeamResults([]);
    }

    setLoading(false);
  }, [scope, debouncedQuery, availability, oppCategory, teamCategory, user?.id]);

  useEffect(() => {
    runSearch();
  }, [runSearch]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Text style={[Typography.pageTitle, { color: colors.textPrimary }]}>Search</Text>
        <Text style={[Typography.pageSubtitle, styles.subtitle, { color: colors.textSecondary }]}>
          {scope === 'people'
            ? 'Find teammates by name, college, branch, skills, or languages'
            : scope === 'opportunities'
              ? 'Find projects, hackathons, startups, and open roles'
              : 'Search active teams and collaborative workspaces'}
        </Text>
      </View>

      <View style={styles.controlsContainer}>
        {/* Scope tabs — scrollable horizontal pills so long labels never wrap */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scopeScrollContent}
        >
          {SEARCH_SCOPES.map((item) => {
            const active = scope === item.value;
            return (
              <Pressable
                key={item.value}
                onPress={() => setScope(item.value)}
                accessibilityRole="button"
                style={[styles.scopeTab, active && styles.scopeTabActive]}
              >
                <Text
                  style={[styles.scopeText, active && styles.scopeTextActive]}
                  numberOfLines={1}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.searchBar}>
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder={
              scope === 'people'
                ? 'Search name, @username, college, skill...'
                : scope === 'opportunities'
                  ? 'Search hackathons, startups, projects...'
                  : 'Search your teams by name or description...'
            }
            placeholderTextColor={Colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => setQuery('')}
              accessibilityRole="button"
              style={styles.clearButton}
            >
              <Text style={styles.clearButtonText}>Clear</Text>
            </Pressable>
          ) : null}
        </View>

            {scope === 'people' ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filtersRow}
              >
                {AVAILABILITY_FILTERS.map((filter) => {
                  const selected = availability === filter.value;
                  return (
                    <Pressable
                      key={filter.value}
                      onPress={() => setAvailability(filter.value)}
                      accessibilityRole="button"
                      style={[
                        styles.filterPill,
                        selected && styles.filterPillSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterPillText,
                          selected && styles.filterPillTextSelected,
                        ]}
                      >
                        {filter.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : scope === 'opportunities' ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filtersRow}
              >
                <Pressable
                  onPress={() => setOppCategory('all')}
                  accessibilityRole="button"
                  style={[
                    styles.filterPill,
                    oppCategory === 'all' && styles.filterPillSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      oppCategory === 'all' && styles.filterPillTextSelected,
                    ]}
                  >
                    All
                  </Text>
                </Pressable>
                {OPPORTUNITY_CATEGORIES.map((cat) => {
                  const selected = oppCategory === cat.value;
                  return (
                    <Pressable
                      key={cat.value}
                      onPress={() => setOppCategory(cat.value)}
                      accessibilityRole="button"
                      style={[
                        styles.filterPill,
                        selected && styles.filterPillSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterPillText,
                          selected && styles.filterPillTextSelected,
                        ]}
                      >
                        {cat.emoji} {cat.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filtersRow}
              >
                <Pressable
                  onPress={() => setTeamCategory('all')}
                  accessibilityRole="button"
                  style={[
                    styles.filterPill,
                    teamCategory === 'all' && styles.filterPillSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      teamCategory === 'all' && styles.filterPillTextSelected,
                    ]}
                  >
                    All
                  </Text>
                </Pressable>
                {TEAM_CATEGORIES.map((cat) => {
                  const selected = teamCategory === cat.value;
                  return (
                    <Pressable
                      key={cat.value}
                      onPress={() => setTeamCategory(cat.value)}
                      accessibilityRole="button"
                      style={[
                        styles.filterPill,
                        selected && styles.filterPillSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterPillText,
                          selected && styles.filterPillTextSelected,
                        ]}
                      >
                        {cat.emoji} {cat.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={Typography.body}>
            {scope === 'people'
              ? 'Searching collaborators...'
              : scope === 'opportunities'
                ? 'Searching opportunities...'
                : 'Searching your teams...'}
          </Text>
        </View>
      ) : migrationMissing ? (
        <View style={styles.placeholderWrap}>
          <View style={styles.noticeBox}>
            <Text style={styles.noticeTitle}>Database Update Needed</Text>
            <Text style={styles.noticeBody}>
              {scope === 'people'
                ? 'Run supabase/migrations/0003_search_profiles.sql in your Supabase SQL Editor, then tap Retry below.'
                : 'Run supabase/migrations/0004_opportunities.sql in your Supabase SQL Editor, then tap Retry below.'}
            </Text>
            <Pressable
              onPress={runSearch}
              accessibilityRole="button"
              style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
            >
              <Text style={styles.retryButtonText}>Retry Search</Text>
            </Pressable>
          </View>
        </View>
      ) : errorMessage ? (
        <View style={styles.placeholderWrap}>
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        </View>
      ) : scope === 'people' ? (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <SearchResultCard
              profile={item}
              onPress={() =>
                router.push({
                  pathname: '/discover/[id]',
                  params: { id: item.id },
                })
              }
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>👥</Text>
              <Text style={styles.emptyTitle}>No Matching Collaborators</Text>
              <Text style={[Typography.body, styles.centeredText]}>
                Try searching a different name, college, skill, or clearing your
                availability filter.
              </Text>
            </View>
          }
        />
      ) : scope === 'opportunities' ? (
        <FlatList
          data={oppResults}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <OpportunityCard
              opportunity={item}
              onPress={() =>
                router.push({
                  pathname: '/opportunities/[id]',
                  params: { id: item.id },
                })
              }
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>🎯</Text>
              <Text style={styles.emptyTitle}>No Matching Opportunities</Text>
              <Text style={[Typography.body, styles.centeredText]}>
                Try a different search term or clearing your category filter.
              </Text>
            </View>
          }
        />
      ) : scope === 'teams' ? (
        <FlatList
          data={teamResults}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <TeamCard
              team={item}
              onPress={() =>
                router.push({
                  pathname: '/teams/[id]',
                  params: { id: item.id },
                })
              }
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>🤝</Text>
              <Text style={styles.emptyTitle}>No Matching Teams</Text>
              <Text style={[Typography.body, styles.centeredText]}>
                {query.trim()
                  ? 'Try a different team name, open role, or category filter.'
                  : 'No public teams found yet. Create one in the My Teams tab!'}
              </Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={projectResults}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <ShowcaseCard
              item={item}
              onPress={() =>
                router.push({
                  pathname: '/showcase/[id]',
                  params: { id: item.id },
                })
              }
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>🚀</Text>
              <Text style={styles.emptyTitle}>No Matching Projects</Text>
              <Text style={[Typography.body, styles.centeredText]}>
                Try searching by project title, technology, or skill.
              </Text>
            </View>
          }
        />
      )}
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
    paddingBottom: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  subtitle: {
    marginTop: 2,
  },
  controlsContainer: {
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    gap: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  scopeScrollContent: {
    gap: Spacing.sm,
    paddingRight: Spacing.sm,
  },
  scopeTab: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  scopeTabActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  scopeText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  scopeTextActive: {
    color: '#FFFFFF',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 14.5,
    color: Colors.textPrimary,
  },
  clearButton: {
    paddingLeft: Spacing.sm,
    paddingVertical: 6,
  },
  clearButtonText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.primary,
  },
  filtersRow: {
    gap: Spacing.sm,
    paddingRight: Spacing.md,
  },
  filterPill: {
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  filterPillSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primarySoft,
  },
  filterPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  filterPillTextSelected: {
    color: Colors.primary,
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
  },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xxl,
    alignItems: 'center',
    gap: Spacing.sm,
    margin: Spacing.xl,
  },
  emptyIcon: { fontSize: 44, lineHeight: 52, marginBottom: Spacing.sm },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: Colors.textPrimary, textAlign: 'center' },
  centeredText: {
    textAlign: 'center',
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
});
