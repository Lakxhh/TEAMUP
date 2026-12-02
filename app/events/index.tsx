import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Radii, Spacing, ThemeColors } from '../../src/constants/theme';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/hooks/useAuth';
import {
  EVENT_TYPES,
  EventType,
  fetchEvents,
  TeamUpEvent,
  toggleEventRegistration,
} from '../../src/services/events';

export default function EventsHubScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [events, setEvents] = useState<TeamUpEvent[]>([]);
  const [filter, setFilter] = useState<EventType | 'all'>('all');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetchEvents({ userId: user?.id, eventType: filter });
    if (!res.error) setEvents(res.data);
    setLoading(false);
  }, [user?.id, filter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRegister = async (ev: TeamUpEvent) => {
    if (!user) {
      router.push('/(auth)/sign-in');
      return;
    }
    const next = !ev.registered_by_me;
    setEvents((prev) =>
      prev.map((e) =>
        e.id === ev.id
          ? {
              ...e,
              registered_by_me: next,
              registration_count: Math.max(0, e.registration_count + (next ? 1 : -1)),
            }
          : e
      )
    );
    const res = await toggleEventRegistration(ev.id, user.id, ev.registered_by_me);
    if (res.error) Alert.alert('Error', res.error);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <View style={styles.topBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <Pressable
            onPress={() => setFilter('all')}
            style={[styles.pill, filter === 'all' && styles.pillActive]}
          >
            <Text style={[styles.pillText, filter === 'all' && styles.pillTextActive]}>
              All Events
            </Text>
          </Pressable>
          {EVENT_TYPES.map((t) => {
            const active = filter === t.value;
            return (
              <Pressable
                key={t.value}
                onPress={() => setFilter(t.value)}
                style={[styles.pill, active && styles.pillActive]}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>
                  {t.emoji} {t.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {user && (
          <View style={styles.hostRow}>
            <Pressable
              onPress={() => router.push('/events/create')}
              style={styles.hostBtn}
            >
              <Text style={styles.hostBtnText}>+ Host Hackathon / Event</Text>
            </Pressable>
          </View>
        )}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={events}
          keyExtractor={(e) => e.id}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={5}
          removeClippedSubviews
          contentContainerStyle={styles.listContent}
          refreshing={loading}
          onRefresh={load}
          renderItem={({ item }) => {
            const meta = EVENT_TYPES.find((t) => t.value === item.event_type);
            return (
              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  {meta && (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>
                        {meta.emoji} {meta.label} · {item.mode}
                      </Text>
                    </View>
                  )}
                  <Text style={styles.dateText}>
                    {new Date(item.starts_at).toLocaleDateString()}
                  </Text>
                </View>

                <Text style={styles.title}>{item.title}</Text>
                {item.organizer ? (
                  <Text style={styles.organizerText}>Hosted by {item.organizer}</Text>
                ) : null}
                {item.description ? (
                  <Text style={styles.descriptionText}>{item.description}</Text>
                ) : null}

                <View style={styles.metaRow}>
                  {item.prize_pool ? (
                    <Text style={styles.metaChip}>🏆 {item.prize_pool}</Text>
                  ) : null}
                  <Text style={styles.metaChip}>👥 Max {item.max_team_size} / team</Text>
                  <Text style={styles.metaChip}>✅ {item.registration_count} joined</Text>
                </View>

                <View style={styles.actionsRow}>
                  <Pressable
                    onPress={() => handleRegister(item)}
                    style={[
                      styles.primaryBtn,
                      item.registered_by_me && styles.registeredBtn,
                    ]}
                  >
                    <Text
                      style={[
                        styles.primaryBtnText,
                        item.registered_by_me && styles.registeredBtnText,
                      ]}
                    >
                      {item.registered_by_me ? '✓ Registered' : 'Register'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: '/teams/create',
                        params: {
                          prefillName: `${item.title.slice(0, 36)} Squad`,
                          prefillDesc: `Looking for teammates for ${item.title}${item.prize_pool ? ` (${item.prize_pool})` : ''}.`,
                          prefillCategory: 'hackathon',
                        },
                      })
                    }
                    style={styles.secondaryBtn}
                  >
                    <Text style={styles.secondaryBtnText}>👥 Find Team</Text>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      Share.share({
                        message: `Check out ${item.title}${item.prize_pool ? ` (${item.prize_pool})` : ''} — looking for teammates on TeamUp! ${item.external_url || ''}`.trim(),
                      }).catch(() => {})
                    }
                    style={styles.secondaryBtn}
                  >
                    <Text style={styles.secondaryBtnText}>📤 Share</Text>
                  </Pressable>
                  {item.external_url ? (
                    <Pressable
                      onPress={() => Linking.openURL(item.external_url).catch(() => {})}
                      style={styles.secondaryBtn}
                    >
                      <Text style={styles.secondaryBtnText}>Devpost ↗</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>🏆</Text>
              <Text style={styles.emptyTitle}>No Events Listed Yet</Text>
              <Text style={styles.emptyBody}>
                Host a campus hackathon, design jam, or demo day to bring teams together!
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  topBar: {
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  filterRow: { paddingHorizontal: Spacing.xl, gap: 8 },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.full,
    backgroundColor: colors.surfaceMuted,
  },
  pillActive: { backgroundColor: colors.primary },
  pillText: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  pillTextActive: { color: '#FFFFFF' },
  hostRow: { paddingHorizontal: Spacing.xl },
  hostBtn: {
    backgroundColor: colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 10,
    alignItems: 'center',
  },
  hostBtnText: { fontSize: 13.5, fontWeight: '700', color: '#FFFFFF' },
  listContent: { padding: Spacing.xl, gap: Spacing.md, paddingBottom: 60 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badge: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  badgeText: { fontSize: 11, fontWeight: '700', color: colors.primary },
  dateText: { fontSize: 12, fontWeight: '500', color: colors.textMuted },
  title: { fontSize: 17, fontWeight: '800', color: colors.textPrimary },
  organizerText: { fontSize: 12.5, fontWeight: '600', color: colors.primary },
  descriptionText: { fontSize: 13.5, color: colors.textSecondary, lineHeight: 19 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metaChip: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radii.sm,
  },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  primaryBtn: {
    flex: 1,
    minWidth: 90,
    backgroundColor: colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 10,
    alignItems: 'center',
  },
  primaryBtnText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  registeredBtn: {
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: colors.success,
  },
  registeredBtnText: { color: colors.success },
  secondaryBtn: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: Radii.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  secondaryBtnText: { fontSize: 13, fontWeight: '600', color: colors.textPrimary },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: Spacing.xxl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emptyIcon: { fontSize: 34 },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: colors.textPrimary },
  emptyBody: { fontSize: 13.5, color: colors.textSecondary, textAlign: 'center', lineHeight: 19 },
});
