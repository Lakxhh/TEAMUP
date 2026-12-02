import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GuestAuthModal } from '../../src/components/GuestAuthModal';
import { Colors, Radii, Spacing, ThemeColors, Typography } from '../../src/constants/theme';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/hooks/useAuth';
import {
  DmThreadPreview,
  fetchDmThreads,
  fetchUnreadTeamCounts,
  subscribeToDirectMessages,
} from '../../src/services/chat';
import { fetchMyTeams } from '../../src/services/teams';
import { MyTeam } from '../../src/types/teams';

type MsgTab = 'teams' | 'direct';

export default function MessagesScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [tab, setTab] = useState<MsgTab>('teams');
  const [teams, setTeams] = useState<MyTeam[]>([]);
  const [unreadByTeam, setUnreadByTeam] = useState<Record<string, number>>({});
  const [dmThreads, setDmThreads] = useState<DmThreadPreview[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showGuestModal, setShowGuestModal] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setErrorMsg(null);

    const [teamsRes, dmRes] = await Promise.all([
      fetchMyTeams(),
      fetchDmThreads(user.id),
    ]);

    if (teamsRes.error) {
      setErrorMsg(teamsRes.error);
    } else {
      setTeams(teamsRes.data);
      const counts = await fetchUnreadTeamCounts(
        user.id,
        teamsRes.data.map((t) => t.id)
      );
      setUnreadByTeam(counts);
    }

    if (dmRes.error) {
      setErrorMsg((prev) => prev ?? dmRes.error);
    } else {
      setDmThreads(dmRes.data);
    }

    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
    if (!user) return;
    const unsub = subscribeToDirectMessages(user.id, () => {
      load();
    });
    return unsub;
  }, [load, user]);

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.guestWrap}>
          <Text style={styles.guestIcon}>💬</Text>
          <Text style={Typography.pageTitle}>Messages</Text>
          <Text style={[Typography.pageSubtitle, styles.centered]}>
            Chat in real time with your teams and direct mutual matches.
          </Text>
          <Pressable
            onPress={() => setShowGuestModal(true)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.signInBtn, pressed && styles.pressed]}
          >
            <Text style={styles.signInBtnText}>Sign In to Message</Text>
          </Pressable>
        </View>
        <GuestAuthModal
          visible={showGuestModal}
          onClose={() => setShowGuestModal(false)}
          pendingAction={null}
        />
      </SafeAreaView>
    );
  }

  const totalTeamUnread = Object.values(unreadByTeam).reduce((a, b) => a + b, 0);
  const totalDmUnread = dmThreads.reduce((a, b) => a + b.unreadCount, 0);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Text style={[Typography.pageTitle, { color: colors.textPrimary }]}>Messages</Text>
        <Text style={[Typography.pageSubtitle, { color: colors.textSecondary }]}>Team channels and private conversations</Text>

        <View style={styles.tabRow}>
          <Pressable
            onPress={() => setTab('teams')}
            accessibilityRole="tab"
            style={[styles.tabPill, tab === 'teams' && styles.tabPillActive]}
          >
            <Text style={[styles.tabLabel, tab === 'teams' && styles.tabLabelActive]}>
              Team Chats{totalTeamUnread > 0 ? ` (${totalTeamUnread})` : ''}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTab('direct')}
            accessibilityRole="tab"
            style={[styles.tabPill, tab === 'direct' && styles.tabPillActive]}
          >
            <Text style={[styles.tabLabel, tab === 'direct' && styles.tabLabelActive]}>
              Direct{totalDmUnread > 0 ? ` (${totalDmUnread})` : ''}
            </Text>
          </Pressable>
        </View>
      </View>

      {errorMsg ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{errorMsg}</Text>
        </View>
      ) : null}

      {tab === 'teams' ? (
        <FlatList
          data={teams}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshing={loading}
          onRefresh={load}
          renderItem={({ item }) => {
            const unread = unreadByTeam[item.id] ?? 0;
            const initials = item.name
              .split(' ')
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() ?? '')
              .join('');

            return (
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/teams/[id]',
                    params: { id: item.id, tab: 'chat' },
                  })
                }
                accessibilityRole="button"
                style={({ pressed }) => [styles.rowCard, pressed && styles.pressed]}
              >
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{initials}</Text>
                </View>
                <View style={styles.meta}>
                  <Text style={styles.name} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={Typography.caption}>
                    {item.member_count} member{item.member_count === 1 ? '' : 's'} · Team Chat
                  </Text>
                </View>
                {unread > 0 && (
                  <View style={styles.unreadBadge}>
                    <Text style={styles.unreadText}>{unread}</Text>
                  </View>
                )}
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            loading ? (
              <View style={styles.center}>
                <ActivityIndicator color={Colors.primary} />
              </View>
            ) : (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyIcon}>💬</Text>
                <Text style={styles.emptyTitle}>No Team Chats Yet</Text>
                <Text style={[Typography.body, styles.centered]}>
                  Create or join a team in My Teams to unlock team chat.
                </Text>
              </View>
            )
          }
        />
      ) : (
        <FlatList
          data={dmThreads}
          keyExtractor={(item) => item.peerId}
          contentContainerStyle={styles.listContent}
          refreshing={loading}
          onRefresh={load}
          renderItem={({ item }) => {
            const initials = item.peerName.slice(0, 2).toUpperCase();
            return (
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/messages/[userId]',
                    params: { userId: item.peerId, name: item.peerName },
                  })
                }
                accessibilityRole="button"
                style={({ pressed }) => [styles.rowCard, pressed && styles.pressed]}
              >
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarText}>{initials}</Text>
                </View>
                <View style={styles.meta}>
                  <Text style={styles.name} numberOfLines={1}>
                    {item.peerName}
                  </Text>
                  <Text style={Typography.caption} numberOfLines={1}>
                    {item.lastMessage || item.peerRole || 'Tap to start chatting'}
                  </Text>
                </View>
                {item.unreadCount > 0 && (
                  <View style={styles.unreadBadge}>
                    <Text style={styles.unreadText}>{item.unreadCount}</Text>
                  </View>
                )}
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            loading ? (
              <View style={styles.center}>
                <ActivityIndicator color={Colors.primary} />
              </View>
            ) : (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyIcon}>✉️</Text>
                <Text style={styles.emptyTitle}>No Direct Messages Yet</Text>
                <Text style={[Typography.body, styles.centered]}>
                  Match with teammates on Discover to start a private conversation.
                </Text>
              </View>
            )
          }
        />
      )}
    </SafeAreaView>
  );
}

const createStyles = (Colors: ThemeColors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  header: {
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
    gap: 6,
  },
  tabRow: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm },
  tabPill: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceMuted,
  },
  tabPillActive: { backgroundColor: Colors.primary },
  tabLabel: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
  tabLabelActive: { color: Colors.surface },
  listContent: { padding: Spacing.xl, gap: Spacing.sm, paddingBottom: 100 },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: Radii.md,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: Radii.full,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 15, fontWeight: '800', color: Colors.primary },
  meta: { flex: 1, gap: 2 },
  name: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  unreadBadge: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.full,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadText: { color: Colors.surface, fontSize: 11, fontWeight: '700' },
  chevron: { fontSize: 20, color: Colors.textMuted },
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
  centered: { textAlign: 'center' },
  center: { paddingVertical: 40, alignItems: 'center' },
  guestWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xxl,
    gap: Spacing.md,
  },
  guestIcon: { fontSize: 48 },
  signInBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: 12,
    marginTop: Spacing.sm,
  },
  signInBtnText: { color: Colors.surface, fontSize: 14, fontWeight: '700' },
  errorBanner: { backgroundColor: '#FEF2F2', padding: Spacing.sm, alignItems: 'center' },
  errorText: { fontSize: 12.5, color: '#991B1B' },
  pressed: { opacity: 0.82 },
});
