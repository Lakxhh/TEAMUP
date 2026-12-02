import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, ThemeColors, Typography } from '../../src/constants/theme';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/hooks/useAuth';
import { TeamCard } from '../../src/components/TeamCard';
import { GuestAuthModal } from '../../src/components/GuestAuthModal';
import { NotificationBellButton } from '../../src/components/NotificationBellButton';
import {
  cancelInvitation,
  fetchMyTeams,
  fetchPendingInvitations,
  respondToInvitation,
} from '../../src/services/teams';
import { MyTeam, TeamInvitation } from '../../src/types/teams';

type Tab = 'teams' | 'invitations';

export default function TeamsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [tab, setTab] = useState<Tab>('teams');
  const [teams, setTeams] = useState<MyTeam[]>([]);
  const [invitations, setInvitations] = useState<TeamInvitation[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [responding, setResponding] = useState<string | null>(null);
  const [showGuestModal, setShowGuestModal] = useState(false);

  const loadTeams = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setErrorMsg(null);
    const result = await fetchMyTeams();
    if (result.error) setErrorMsg(result.error);
    else setTeams(result.data);
    setLoading(false);
  }, [user]);

  const loadInvitations = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setErrorMsg(null);
    const result = await fetchPendingInvitations();
    if (result.error) setErrorMsg(result.error);
    else setInvitations(result.data);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (tab === 'teams') loadTeams();
    else loadInvitations();
  }, [tab, loadTeams, loadInvitations]);

  const handleRespond = async (inv: TeamInvitation, accept: boolean) => {
    if (!user) return;
    setResponding(inv.id);
    const result = await respondToInvitation(inv.id, user.id, accept);
    setResponding(null);
    if (result.error) {
      Alert.alert('Error', result.error);
    } else {
      setInvitations((prev) => prev.filter((i) => i.id !== inv.id));
      if (accept) {
        Alert.alert('Joined!', `You joined "${inv.team_name}".`, [
          { text: 'View Team', onPress: () => router.push({ pathname: '/teams/[id]', params: { id: inv.team_id } }) },
          { text: 'OK' },
        ]);
        loadTeams();
      }
    }
  };

  const handleCancel = async (inv: TeamInvitation) => {
    Alert.alert('Cancel Invitation', 'Cancel this invitation?', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Cancel Invitation',
        style: 'destructive',
        onPress: async () => {
          const result = await cancelInvitation(inv.id);
          if (result.error) Alert.alert('Error', result.error);
          else setInvitations((prev) => prev.filter((i) => i.id !== inv.id));
        },
      },
    ]);
  };

  // ── Guest state ──────────────────────────────────────────
  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.guestContainer}>
          <Text style={styles.guestIcon}>🤝</Text>
          <Text style={Typography.pageTitle}>My Teams</Text>
          <Text style={[Typography.pageSubtitle, styles.centeredText]}>
            Create teams, invite collaborators and manage your projects together.
          </Text>
          <Pressable
            onPress={() => setShowGuestModal(true)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.signInBtn, pressed && styles.pressed]}
          >
            <Text style={styles.signInBtnText}>Sign In to Continue</Text>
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

  // ── Tabs header ──────────────────────────────────────────
  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Text style={styles.pageTitle} numberOfLines={1}>My Teams</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <NotificationBellButton />
          <Pressable
            onPress={() => router.push('/teams/create')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.createBtn, pressed && styles.pressed]}
          >
            <Text style={styles.createBtnText}>+ Create</Text>
          </Pressable>
        </View>
      </View>

      {/* Tab pills */}
      <View style={styles.tabRow}>
        {(['teams', 'invitations'] as Tab[]).map((t) => {
          const labels: Record<Tab, string> = { teams: 'My Teams', invitations: 'Invitations' };
          const isActive = tab === t;
          return (
            <Pressable
              key={t}
              onPress={() => setTab(t)}
              accessibilityRole="tab"
              style={[styles.tabPill, isActive && styles.tabPillActive]}
            >
              <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
                {labels[t]}
                {t === 'invitations' && invitations.length > 0 ? ` (${invitations.length})` : ''}
              </Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => router.push('/showcase')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.tabPill, pressed && styles.pressed]}
        >
          <Text style={styles.tabLabel}>🚀 Showcase</Text>
        </Pressable>
      </View>
    </View>
  );

  // ── Invitation card ──────────────────────────────────────
  const renderInvitation = ({ item }: { item: TeamInvitation }) => {
    const isBusy = responding === item.id;
    const inviterLabel = item.inviter_name || item.inviter_username || 'Someone';
    const initials = item.team_name.slice(0, 2).toUpperCase();

    return (
      <View style={styles.card}>
        <View style={styles.invRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={styles.invMeta}>
            <Text style={styles.teamName}>{item.team_name}</Text>
            <Text style={Typography.caption}>Invited by {inviterLabel}</Text>
            {item.team_description ? (
              <Text style={[Typography.body, { marginTop: 2 }]} numberOfLines={2}>
                {item.team_description}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.invActions}>
          <Pressable
            onPress={() => handleRespond(item, true)}
            disabled={isBusy}
            accessibilityRole="button"
            style={({ pressed }) => [styles.acceptBtn, (isBusy || pressed) && styles.pressed]}
          >
            <Text style={styles.acceptBtnText}>{isBusy ? '…' : 'Accept'}</Text>
          </Pressable>
          <Pressable
            onPress={() => handleRespond(item, false)}
            disabled={isBusy}
            accessibilityRole="button"
            style={({ pressed }) => [styles.declineBtn, (isBusy || pressed) && styles.pressed]}
          >
            <Text style={styles.declineBtnText}>{isBusy ? '…' : 'Decline'}</Text>
          </Pressable>
          <Pressable
            onPress={() => handleCancel(item)}
            disabled={isBusy}
            accessibilityRole="button"
            style={({ pressed }) => [styles.cancelBtn, (isBusy || pressed) && styles.pressed]}
          >
            <Text style={styles.cancelBtnText}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {tab === 'teams' ? (
        <FlatList
          data={teams}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={renderHeader}
          renderItem={({ item }) => (
            <TeamCard
              team={item}
              onPress={() =>
                router.push({ pathname: '/teams/[id]', params: { id: item.id } })
              }
            />
          )}
          onRefresh={loadTeams}
          refreshing={loading}
          ListEmptyComponent={
            loading ? undefined : (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyIcon}>🚀</Text>
                <Text style={Typography.sectionTitle}>No Teams Yet</Text>
                <Text style={[Typography.body, styles.centeredText]}>
                  Create your first team to start collaborating with others.
                </Text>
                <Pressable
                  onPress={() => router.push('/teams/create')}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.signInBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.signInBtnText}>Create a Team</Text>
                </Pressable>
              </View>
            )
          }
        />
      ) : (
        <FlatList
          data={invitations}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={renderHeader}
          renderItem={renderInvitation}
          onRefresh={loadInvitations}
          refreshing={loading}
          ListEmptyComponent={
            loading ? undefined : (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyIcon}>📬</Text>
                <Text style={Typography.sectionTitle}>No Invitations</Text>
                <Text style={[Typography.body, styles.centeredText]}>
                  You'll see team invitations here when someone invites you.
                </Text>
              </View>
            )
          }
        />
      )}

      {errorMsg ? (
        <View style={styles.errorBar}>
          <Text style={styles.errorText}>{errorMsg}</Text>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const createStyles = (Colors: ThemeColors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  listContent: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.md, paddingBottom: 100, gap: Spacing.md },
  header: { gap: Spacing.md, marginBottom: Spacing.sm, paddingTop: Spacing.lg, paddingHorizontal: Spacing.xl, backgroundColor: Colors.surface, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border, paddingBottom: Spacing.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pageTitle: { fontSize: 30, fontWeight: '800', letterSpacing: -0.7, color: Colors.textPrimary, lineHeight: 36 },
  tabRow: { flexDirection: 'row', gap: Spacing.sm },
  tabPill: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceMuted,
  },
  tabPillActive: { backgroundColor: Colors.primary },
  tabLabel: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
  tabLabelActive: { color: Colors.surface },
  createBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
  },
  createBtnText: { color: Colors.surface, fontSize: 13, fontWeight: '700' },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  invRow: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: Radii.md,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 15, fontWeight: '800', color: Colors.primary },
  invMeta: { flex: 1, gap: 2 },
  teamName: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  invActions: { flexDirection: 'row', gap: Spacing.sm },
  acceptBtn: {
    flex: 1,
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
    borderWidth: 1,
    borderRadius: Radii.sm,
    paddingVertical: 9,
    alignItems: 'center',
  },
  acceptBtnText: { fontSize: 13, fontWeight: '700', color: '#166534' },
  declineBtn: {
    flex: 1,
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: Radii.sm,
    paddingVertical: 9,
    alignItems: 'center',
  },
  declineBtnText: { fontSize: 13, fontWeight: '700', color: '#991B1B' },
  cancelBtn: {
    paddingVertical: 9,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xxl,
    alignItems: 'center',
    gap: Spacing.md,
  },
  emptyIcon: { fontSize: 36 },
  centeredText: { textAlign: 'center' },
  guestContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xxl,
    gap: Spacing.lg,
  },
  guestIcon: { fontSize: 48 },
  signInBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: 12,
  },
  signInBtnText: { color: Colors.surface, fontSize: 14, fontWeight: '700' },
  errorBar: {
    position: 'absolute',
    bottom: 90,
    left: Spacing.xl,
    right: Spacing.xl,
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: Spacing.md,
  },
  errorText: { fontSize: 13, color: '#991B1B', textAlign: 'center' },
  pressed: { opacity: 0.82 },
});
