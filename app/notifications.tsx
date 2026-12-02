import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '../src/constants/theme';
import { useAuth } from '../src/hooks/useAuth';
import {
  DEFAULT_NOTIF_PREFS,
  NotificationPreferences,
  checkTaskDeadlineReminders,
  deleteNotification,
  fetchMyNotifications,
  getNotificationPrefs,
  markAllNotificationsRead,
  markNotificationRead,
  registerPushToken,
  saveNotificationPrefs,
  subscribeToNotifications,
} from '../src/services/notifications';
import { AppNotification } from '../src/types/collaboration';

type NotifFilter = 'all' | 'unread' | 'read' | 'network' | 'tasks' | 'teams' | 'messages';

const FILTERS: ReadonlyArray<{ key: NotifFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
  { key: 'network', label: 'Network' },
  { key: 'messages', label: 'Messages' },
  { key: 'tasks', label: 'Tasks' },
  { key: 'teams', label: 'Teams' },
  { key: 'read', label: 'Read' },
];

function matchesFilter(n: AppNotification, filter: NotifFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'unread') return !n.read_at;
  if (filter === 'read') return Boolean(n.read_at);
  if (filter === 'network') return n.type === 'follow' || n.type === 'profile_update' || n.type === 'mutual_match';
  if (filter === 'messages') return n.type === 'team_message' || n.type === 'direct_message';
  if (filter === 'tasks') return n.type.startsWith('task_');
  if (filter === 'teams') {
    return (
      n.type.startsWith('team_') ||
      n.type.startsWith('milestone_') ||
      n.type.startsWith('meeting_') ||
      n.type.startsWith('notice_')
    );
  }
  return true;
}

function isEnabledByPrefs(
  n: AppNotification,
  prefs: NotificationPreferences
): boolean {
  if (n.type === 'team_message' || n.type === 'direct_message') return prefs.messages;
  if (n.type.startsWith('task_')) return prefs.tasks;
  if (n.type.startsWith('notice_')) return prefs.notices;
  if (
    n.type.startsWith('team_') ||
    n.type.startsWith('milestone_') ||
    n.type.startsWith('meeting_')
  ) {
    return prefs.teams;
  }
  if (n.type.startsWith('application_')) return prefs.opportunities;
  if (n.type === 'mutual_match') return prefs.matches;
  return true;
}

export default function NotificationsScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<NotifFilter>('all');
  const [prefs, setPrefs] = useState<NotificationPreferences>(DEFAULT_NOTIF_PREFS);
  const [showPrefs, setShowPrefs] = useState(false);
  const [pushStatus, setPushStatus] = useState<string>('');

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    await checkTaskDeadlineReminders(user.id);
    const [res, loadedPrefs] = await Promise.all([
      fetchMyNotifications(user.id),
      getNotificationPrefs(),
    ]);
    if (!res.error) setItems(res.data);
    setPrefs(loadedPrefs);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
    if (!user) return;
    return subscribeToNotifications(user.id, load);
  }, [load, user]);

  const handleTap = async (item: AppNotification) => {
    if (!item.read_at) {
      await markNotificationRead(item.id);
      setItems((prev) =>
        prev.map((n) =>
          n.id === item.id ? { ...n, read_at: new Date().toISOString() } : n
        )
      );
    }

    if (item.type === 'direct_message' && item.reference_id) {
      router.push({ pathname: '/messages/[userId]', params: { userId: item.reference_id } });
      return;
    }
    if ((item.type === 'follow' || item.type === 'profile_update') && item.reference_id) {
      router.push({ pathname: '/discover/[id]', params: { id: item.reference_id } });
      return;
    }
    if (item.type === 'team_invitation') {
      router.push('/(tabs)/teams');
      return;
    }
    if (item.type.startsWith('application_')) {
      router.push('/my-applications');
      return;
    }
    if (item.type === 'mutual_match') {
      router.push('/connections');
      return;
    }
    if (item.team_id) {
      const tab =
        item.type === 'team_message'
          ? 'chat'
          : item.type.startsWith('task_')
            ? 'tasks'
            : item.type.startsWith('meeting_')
              ? 'meetings'
              : item.type.startsWith('notice_')
                ? 'notices'
                : item.type.startsWith('milestone_')
                  ? 'milestones'
                  : 'overview';
      router.push({
        pathname: '/teams/[id]',
        params: { id: item.team_id, tab },
      });
    }
  };

  const handleDelete = async (notificationId: string) => {
    const res = await deleteNotification(notificationId);
    if (res.error) Alert.alert('Error', res.error);
    else setItems((prev) => prev.filter((n) => n.id !== notificationId));
  };

  const handleMarkAll = async () => {
    if (!user) return;
    await markAllNotificationsRead(user.id);
    setItems((prev) =>
      prev.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() }))
    );
  };

  const togglePref = async (key: keyof NotificationPreferences) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    await saveNotificationPrefs(next);
  };

  const handleRegisterPush = async () => {
    if (!user) return;
    const res = await registerPushToken(user.id);
    if (res.status === 'registered') {
      setPushStatus('Registered for push notifications ✅');
    } else if (res.status === 'denied') {
      setPushStatus('Permission denied in device settings.');
    } else {
      setPushStatus('In-app & local notifications active (remote APNs requires Dev Build).');
    }
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.center}>
          <Text style={Typography.body}>Sign in to view notifications.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const visibleItems = items.filter(
    (n) => isEnabledByPrefs(n, prefs) && matchesFilter(n, filter)
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <View style={styles.topBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {FILTERS.map((f) => {
            const active = filter === f.key;
            return (
              <Pressable
                key={f.key}
                onPress={() => setFilter(f.key)}
                style={[styles.filterPill, active && styles.filterPillActive]}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.actionsRow}>
          {items.some((i) => !i.read_at) && (
            <Pressable onPress={handleMarkAll}>
              <Text style={styles.actionLink}>Mark all read</Text>
            </Pressable>
          )}
          <Pressable onPress={() => setShowPrefs(true)}>
            <Text style={styles.actionLink}>⚙ Preferences</Text>
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <FlatList
          data={visibleItems}
          keyExtractor={(i) => i.id}
          contentContainerStyle={styles.listContent}
          refreshing={loading}
          onRefresh={load}
          renderItem={({ item }) => {
            const unread = !item.read_at;
            return (
              <Pressable
                onPress={() => handleTap(item)}
                style={({ pressed }) => [
                  styles.card,
                  unread && styles.cardUnread,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.rowTop}>
                  <Text style={styles.title}>{item.title}</Text>
                  <View style={styles.rowRight}>
                    {unread && <View style={styles.dot} />}
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        handleDelete(item.id);
                      }}
                      hitSlop={8}
                    >
                      <Text style={styles.deleteBtn}>✕</Text>
                    </Pressable>
                  </View>
                </View>
                {item.body ? <Text style={Typography.body}>{item.body}</Text> : null}
                <Text style={Typography.caption}>
                  {new Date(item.created_at).toLocaleString()}
                </Text>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>🔔</Text>
              <Text style={Typography.sectionTitle}>All Caught Up</Text>
              <Text style={[Typography.body, styles.centered]}>
                Notifications for messages, tasks, deadlines, notices, invites, and matches appear here.
              </Text>
            </View>
          }
        />
      )}

      {/* Preferences Modal */}
      <Modal visible={showPrefs} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalWrap}>
          <View style={styles.modalHeader}>
            <Text style={Typography.sectionTitle}>Notification Preferences</Text>
            <Pressable onPress={() => setShowPrefs(false)}>
              <Text style={styles.actionLink}>Done</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody}>
            <View style={styles.pushBox}>
              <Text style={styles.prefTitle}>Device Push Notifications</Text>
              <Text style={Typography.caption}>
                {pushStatus || 'Register this device to receive push alerts.'}
              </Text>
              <Pressable onPress={handleRegisterPush} style={styles.pushBtn}>
                <Text style={styles.pushBtnText}>Register This Device</Text>
              </Pressable>
            </View>

            {(
              [
                { key: 'pushEnabled', label: 'Push Notifications', desc: 'Send alerts when outside the app' },
                { key: 'messages', label: 'Messages', desc: 'Team chat & direct messages' },
                { key: 'tasks', label: 'Tasks, Deadlines & Reviews', desc: 'Assignments, reminders & approvals' },
                { key: 'notices', label: 'Notice Board', desc: 'Team announcements & pinned updates' },
                { key: 'teams', label: 'Teams, Meetings & Milestones', desc: 'Invites, live calls & milestones' },
                { key: 'opportunities', label: 'Opportunities', desc: 'Application acceptance & updates' },
                { key: 'matches', label: 'Discover Matches', desc: 'New mutual teammate matches' },
              ] as const
            ).map((row) => (
              <View key={row.key} style={styles.prefRow}>
                <View style={styles.prefMeta}>
                  <Text style={styles.prefTitle}>{row.label}</Text>
                  <Text style={Typography.caption}>{row.desc}</Text>
                </View>
                <Switch
                  value={prefs[row.key]}
                  onValueChange={() => togglePref(row.key)}
                  trackColor={{ true: Colors.primary }}
                />
              </View>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  topBar: {
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
    gap: Spacing.sm,
  },
  filterRow: { paddingHorizontal: Spacing.xl, gap: 8 },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceMuted,
  },
  filterPillActive: { backgroundColor: Colors.primary },
  filterText: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary },
  filterTextActive: { color: Colors.surface },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.lg,
    paddingHorizontal: Spacing.xl,
  },
  actionLink: { fontSize: 13, fontWeight: '700', color: Colors.primary },
  listContent: { padding: Spacing.xl, gap: Spacing.sm },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: 4,
  },
  cardUnread: { borderColor: Colors.primary, backgroundColor: '#F8FAFF' },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontSize: 14.5, fontWeight: '700', color: Colors.textPrimary, flex: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.primary },
  deleteBtn: { fontSize: 13, fontWeight: '700', color: Colors.textMuted },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xxl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emptyIcon: { fontSize: 36 },
  centered: { textAlign: 'center' },
  modalWrap: { flex: 1, backgroundColor: Colors.background },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.lg,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  modalBody: { padding: Spacing.xl, gap: Spacing.sm },
  pushBox: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radii.md,
    padding: Spacing.md,
    gap: 6,
    marginBottom: 4,
  },
  pushBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.sm,
    paddingVertical: 9,
    alignItems: 'center',
    marginTop: 4,
  },
  pushBtnText: { color: Colors.surface, fontSize: 13, fontWeight: '700' },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  prefMeta: { flex: 1, gap: 2 },
  prefTitle: { fontSize: 14.5, fontWeight: '700', color: Colors.textPrimary },
  pressed: { opacity: 0.82 },
});
