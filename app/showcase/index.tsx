import React, { useCallback, useEffect, useState } from 'react';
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

import { ShowcaseCard } from '../../src/components/ShowcaseCard';
import { Colors, Radii, Spacing, Typography } from '../../src/constants/theme';
import { useAuth } from '../../src/hooks/useAuth';
import { fetchPublicShowcases, toggleShowcaseLike } from '../../src/services/showcase';
import {
  ProjectShowcase,
  SHOWCASE_CATEGORIES,
  SHOWCASE_STATUSES,
  ShowcaseCategory,
  ShowcaseStatus,
} from '../../src/types/showcase';

export default function ShowcaseFeedScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [items, setItems] = useState<ProjectShowcase[]>([]);
  const [category, setCategory] = useState<ShowcaseCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<ShowcaseStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetchPublicShowcases({
      userId: user?.id,
      category,
      status: statusFilter,
      search,
    });
    if (!res.error) setItems(res.data);
    setLoading(false);
  }, [user?.id, category, statusFilter, search]);

  useEffect(() => {
    const timer = setTimeout(load, search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [load, search]);

  const handleLike = async (item: ProjectShowcase) => {
    if (!user) {
      router.push('/(auth)/sign-in');
      return;
    }
    const nextLiked = !item.liked_by_me;
    setItems((prev) =>
      prev.map((s) =>
        s.id === item.id
          ? {
              ...s,
              liked_by_me: nextLiked,
              like_count: Math.max(0, s.like_count + (nextLiked ? 1 : -1)),
            }
          : s
      )
    );
    await toggleShowcaseLike(item.id, user.id, item.liked_by_me);
  };

  const featuredItems = items.filter((i) => i.is_featured);

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <View style={styles.topBar}>
        {/* Search by project name, technology, category, or skill */}
        <View style={styles.searchRow}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search projects, React Native, AI, skills…"
            placeholderTextColor={Colors.textMuted}
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
          />
          {user && (
            <Pressable
              onPress={() => router.push('/showcase/create')}
              style={({ pressed }) => [styles.publishBtn, pressed && styles.pressed]}
            >
              <Text style={styles.publishBtnText}>+ Publish</Text>
            </Pressable>
          )}
        </View>

        {/* Category Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <Pressable
            onPress={() => setCategory('all')}
            style={[styles.pill, category === 'all' && styles.pillActive]}
          >
            <Text style={[styles.pillText, category === 'all' && styles.pillTextActive]}>
              All Categories
            </Text>
          </Pressable>
          {SHOWCASE_CATEGORIES.map((c) => {
            const active = category === c.value;
            return (
              <Pressable
                key={c.value}
                onPress={() => setCategory(c.value)}
                style={[styles.pill, active && styles.pillActive]}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>
                  {c.emoji} {c.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Status Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <Pressable
            onPress={() => setStatusFilter('all')}
            style={[styles.statusPill, statusFilter === 'all' && styles.statusPillActive]}
          >
            <Text
              style={[
                styles.statusPillText,
                statusFilter === 'all' && styles.statusPillTextActive,
              ]}
            >
              Any Status
            </Text>
          </Pressable>
          {SHOWCASE_STATUSES.map((s) => {
            const active = statusFilter === s.value;
            return (
              <Pressable
                key={s.value}
                onPress={() => setStatusFilter(s.value)}
                style={[styles.statusPill, active && styles.statusPillActive]}
              >
                <Text style={[styles.statusPillText, active && styles.statusPillTextActive]}>
                  {s.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => i.id}
          contentContainerStyle={styles.listContent}
          refreshing={loading}
          onRefresh={load}
          ListHeaderComponent={
            featuredItems.length > 0 ? (
              <View style={styles.featuredSection}>
                <Text style={styles.sectionLabel}>★ FEATURED PROJECTS</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.featuredScroll}
                >
                  {featuredItems.map((item) => (
                    <ShowcaseCard
                      key={`feat_${item.id}`}
                      item={item}
                      compact
                      onPress={() =>
                        router.push({ pathname: '/showcase/[id]', params: { id: item.id } })
                      }
                      onLike={() => handleLike(item)}
                    />
                  ))}
                </ScrollView>
              </View>
            ) : undefined
          }
          renderItem={({ item }) => (
            <ShowcaseCard
              item={item}
              onPress={() =>
                router.push({ pathname: '/showcase/[id]', params: { id: item.id } })
              }
              onLike={() => handleLike(item)}
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>🚀</Text>
              <Text style={Typography.sectionTitle}>No Matching Projects</Text>
              <Text style={[Typography.body, styles.centered]}>
                Try clearing filters or be the first to publish a project!
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  topBar: {
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  publishBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  publishBtnText: { fontSize: 13, fontWeight: '700', color: Colors.surface },
  filterRow: { paddingHorizontal: Spacing.xl, gap: 8 },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceMuted,
  },
  pillActive: { backgroundColor: Colors.primary },
  pillText: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary },
  pillTextActive: { color: Colors.surface },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  statusPillActive: { borderColor: Colors.primary, backgroundColor: Colors.primarySoft },
  statusPillText: { fontSize: 11, fontWeight: '600', color: Colors.textSecondary },
  statusPillTextActive: { color: Colors.primary },
  listContent: { padding: Spacing.xl, gap: Spacing.md, paddingBottom: 60 },
  featuredSection: { gap: 8, marginBottom: 4 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#B45309',
    letterSpacing: 0.6,
  },
  featuredScroll: { gap: Spacing.md },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xxl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emptyIcon: { fontSize: 34 },
  centered: { textAlign: 'center' },
  pressed: { opacity: 0.82 },
});
