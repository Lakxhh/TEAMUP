import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '../../src/constants/theme';
import { useAuth } from '../../src/hooks/useAuth';
import {
  fetchTeamMemberIds,
  inviteToTeam,
  searchProfileByUsername,
} from '../../src/services/teams';
import { fetchMyConnections } from '../../src/services/discover';
import { DiscoverProfile } from '../../src/types/discover';

type InviteTab = 'username' | 'connections';

export default function InviteScreen() {
  const { id: teamId } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const [tab, setTab] = useState<InviteTab>('username');
  const [usernameInput, setUsernameInput] = useState('');
  const [searchResult, setSearchResult] = useState<{
    id: string; full_name: string; username: string | null; role: string;
  } | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  const [connections, setConnections] = useState<DiscoverProfile[]>([]);
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [connectionsLoading, setConnectionsLoading] = useState(false);
  const [inviting, setInviting] = useState<string | null>(null);

  const loadConnections = useCallback(async () => {
    if (!user) return;
    setConnectionsLoading(true);
    const [connResult, membIds] = await Promise.all([
      fetchMyConnections(user.id),
      fetchTeamMemberIds(teamId),
    ]);
    if (!connResult.error) setConnections(connResult.data);
    setMemberIds(membIds);
    setConnectionsLoading(false);
  }, [user, teamId]);

  useEffect(() => {
    if (tab === 'connections') loadConnections();
  }, [tab, loadConnections]);

  const handleSearchUsername = async () => {
    if (!usernameInput.trim()) return;
    setSearching(true);
    setSearchResult(null);
    setSearchError('');
    const result = await searchProfileByUsername(usernameInput.trim());
    setSearching(false);
    if (result.error) { setSearchError(result.error); return; }
    if (!result.data) { setSearchError('No user found with that username.'); return; }
    if (result.data.id === user?.id) { setSearchError('You cannot invite yourself.'); return; }
    setSearchResult(result.data);
  };

  const handleInvite = async (targetUserId: string, displayName: string) => {
    if (!user || !teamId) return;
    setInviting(targetUserId);
    const result = await inviteToTeam(teamId, user.id, targetUserId);
    setInviting(null);
    if (result.error) {
      Alert.alert('Could not invite', result.error);
    } else {
      Alert.alert('Invitation sent!', `${displayName} has been invited to the team.`);
      setSearchResult(null);
      setUsernameInput('');
      // Reload member IDs so the already-member guard updates
      const updated = await fetchTeamMemberIds(teamId);
      setMemberIds(updated);
    }
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.centerState}>
          <Text style={Typography.body}>Sign in to invite members.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const renderConnectionItem = ({ item }: { item: DiscoverProfile }) => {
    const isAlreadyMember = memberIds.includes(item.id);
    const isBusy = inviting === item.id;
    const displayName = item.full_name || item.username || 'User';
    const initials = displayName.slice(0, 2).toUpperCase();

    return (
      <View style={styles.connectionRow}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <View style={styles.connectionMeta}>
          <Text style={styles.connectionName}>{displayName}</Text>
          {item.role ? <Text style={Typography.caption}>{item.role}</Text> : null}
        </View>
        {isAlreadyMember ? (
          <View style={styles.alreadyBadge}>
            <Text style={styles.alreadyText}>Member</Text>
          </View>
        ) : isBusy ? (
          <ActivityIndicator size="small" color={Colors.primary} />
        ) : (
          <Pressable
            onPress={() => handleInvite(item.id, displayName)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.inviteBtn, pressed && styles.pressed]}
          >
            <Text style={styles.inviteBtnText}>Invite</Text>
          </Pressable>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      {/* Tab switcher */}
      <View style={styles.tabRow}>
        {(['username', 'connections'] as InviteTab[]).map((t) => {
          const labels: Record<InviteTab, string> = { username: 'By Username', connections: 'Mutual Matches' };
          const isActive = tab === t;
          return (
            <Pressable
              key={t}
              onPress={() => setTab(t)}
              accessibilityRole="tab"
              style={[styles.tabPill, isActive && styles.tabPillActive]}
            >
              <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>{labels[t]}</Text>
            </Pressable>
          );
        })}
      </View>

      {/* ── Username search ── */}
      {tab === 'username' && (
        <View style={styles.usernameSection}>
          <Text style={Typography.pageSubtitle}>Search by username to invite anyone.</Text>
          <View style={styles.searchRow}>
            <TextInput
              style={styles.searchInput}
              placeholder="Enter username…"
              placeholderTextColor={Colors.textMuted}
              value={usernameInput}
              onChangeText={(t) => { setUsernameInput(t); setSearchError(''); setSearchResult(null); }}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              onSubmitEditing={handleSearchUsername}
            />
            <Pressable
              onPress={handleSearchUsername}
              disabled={searching}
              accessibilityRole="button"
              style={({ pressed }) => [styles.searchBtn, (searching || pressed) && styles.pressed]}
            >
              {searching ? (
                <ActivityIndicator size="small" color={Colors.surface} />
              ) : (
                <Text style={styles.searchBtnText}>Search</Text>
              )}
            </Pressable>
          </View>

          {searchError ? <Text style={styles.errorText}>{searchError}</Text> : null}

          {searchResult && (
            <View style={styles.resultCard}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{searchResult.full_name.slice(0, 2).toUpperCase()}</Text>
              </View>
              <View style={styles.connectionMeta}>
                <Text style={styles.connectionName}>{searchResult.full_name}</Text>
                {searchResult.username ? (
                  <Text style={Typography.caption}>@{searchResult.username}</Text>
                ) : null}
                {searchResult.role ? (
                  <Text style={[Typography.caption, { color: Colors.primary }]}>{searchResult.role}</Text>
                ) : null}
              </View>
              {memberIds.includes(searchResult.id) ? (
                <View style={styles.alreadyBadge}>
                  <Text style={styles.alreadyText}>Member</Text>
                </View>
              ) : inviting === searchResult.id ? (
                <ActivityIndicator size="small" color={Colors.primary} />
              ) : (
                <Pressable
                  onPress={() => handleInvite(searchResult!.id, searchResult!.full_name)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.inviteBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.inviteBtnText}>Invite</Text>
                </Pressable>
              )}
            </View>
          )}
        </View>
      )}

      {/* ── Connections list ── */}
      {tab === 'connections' && (
        <FlatList
          data={connections}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          onRefresh={loadConnections}
          refreshing={connectionsLoading}
          renderItem={renderConnectionItem}
          ListEmptyComponent={
            connectionsLoading ? (
              <View style={styles.centerState}>
                <ActivityIndicator color={Colors.primary} />
              </View>
            ) : (
              <View style={styles.emptyCard}>
                <Text style={Typography.sectionTitle}>No Mutual Matches</Text>
                <Text style={[Typography.body, styles.centeredText]}>
                  Match with people on Discover to invite them here.
                </Text>
              </View>
            )
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  tabRow: { flexDirection: 'row', gap: Spacing.sm, padding: Spacing.xl, paddingBottom: Spacing.md },
  tabPill: { paddingHorizontal: Spacing.lg, paddingVertical: 8, borderRadius: Radii.full, backgroundColor: Colors.surfaceMuted },
  tabPillActive: { backgroundColor: Colors.primary },
  tabLabel: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
  tabLabelActive: { color: Colors.surface },

  usernameSection: { padding: Spacing.xl, paddingTop: 0, gap: Spacing.md },
  searchRow: { flexDirection: 'row', gap: Spacing.sm },
  searchInput: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  searchBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.lg,
    justifyContent: 'center',
  },
  searchBtnText: { color: Colors.surface, fontSize: 14, fontWeight: '700' },
  errorText: { fontSize: 13, color: '#B91C1C' },

  resultCard: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    backgroundColor: Colors.surface, borderRadius: Radii.lg,
    borderWidth: 1, borderColor: Colors.border, padding: Spacing.md,
  },
  listContent: { padding: Spacing.xl, paddingTop: 0, gap: Spacing.sm },
  connectionRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    backgroundColor: Colors.surface, borderRadius: Radii.md,
    borderWidth: 1, borderColor: Colors.border, padding: Spacing.md,
  },
  avatar: {
    width: 40, height: 40, borderRadius: Radii.full,
    backgroundColor: Colors.primarySoft, alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { fontSize: 14, fontWeight: '700', color: Colors.primary },
  connectionMeta: { flex: 1, gap: 2 },
  connectionName: { fontSize: 14, fontWeight: '700', color: Colors.textPrimary },
  inviteBtn: { backgroundColor: Colors.primary, borderRadius: Radii.sm, paddingHorizontal: Spacing.md, paddingVertical: 6 },
  inviteBtnText: { color: Colors.surface, fontSize: 12, fontWeight: '700' },
  alreadyBadge: { backgroundColor: Colors.surfaceMuted, borderRadius: Radii.full, paddingHorizontal: 8, paddingVertical: 4 },
  alreadyText: { fontSize: 11, fontWeight: '600', color: Colors.textMuted },
  emptyCard: {
    backgroundColor: Colors.surface, borderRadius: Radii.lg,
    borderWidth: 1, borderColor: Colors.border, padding: Spacing.xxl,
    alignItems: 'center', gap: Spacing.sm,
  },
  centeredText: { textAlign: 'center' },
  pressed: { opacity: 0.82 },
});
