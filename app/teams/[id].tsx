import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { WorkspaceChat } from '../../src/components/workspace/WorkspaceChat';
import { WorkspaceFiles } from '../../src/components/workspace/WorkspaceFiles';
import { WorkspaceMeetings } from '../../src/components/workspace/WorkspaceMeetings';
import { WorkspaceMembers } from '../../src/components/workspace/WorkspaceMembers';
import { WorkspaceMilestones } from '../../src/components/workspace/WorkspaceMilestones';
import { WorkspaceNotices } from '../../src/components/workspace/WorkspaceNotices';
import { WorkspaceOverview } from '../../src/components/workspace/WorkspaceOverview';
import { WorkspaceAssistant } from '../../src/components/workspace/WorkspaceAssistant';
import { WorkspacePortfolio } from '../../src/components/workspace/WorkspacePortfolio';
import { WorkspaceTasks } from '../../src/components/workspace/WorkspaceTasks';
import { Colors, Radii, Spacing } from '../../src/constants/theme';
import { useAuth } from '../../src/hooks/useAuth';
import { fetchUnreadTeamCounts } from '../../src/services/chat';
import { fetchTeamById } from '../../src/services/teams';
import { WORKSPACE_TABS, WorkspaceTab } from '../../src/types/collaboration';
import { TeamDetailResult } from '../../src/types/teams';

export default function TeamWorkspaceScreen() {
  const { id, tab: initialTab } = useLocalSearchParams<{ id: string; tab?: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const [detail, setDetail] = useState<TeamDetailResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [chatUnread, setChatUnread] = useState(0);

  useEffect(() => {
    if (initialTab && WORKSPACE_TABS.some((t) => t.key === initialTab)) {
      setActiveTab(initialTab as WorkspaceTab);
    }
  }, [initialTab]);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setErrorMsg(null);
    const result = await fetchTeamById(id, user?.id);
    if (result.error) setErrorMsg(result.error);
    else {
      setDetail(result.data);
      if (result.data?.is_member && user?.id) {
        const counts = await fetchUnreadTeamCounts(user.id, [id]);
        setChatUnread(counts[id] ?? 0);
      }
    }
    setLoading(false);
  }, [user?.id, id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (errorMsg || !detail) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.centerState}>
          <Text style={styles.errorText}>{errorMsg ?? 'Team not found.'}</Text>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Text style={styles.backText}>‹ Go Back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const { team, is_member } = detail;
  const teamInitials = team.name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* ── Workspace Header ── */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            style={styles.backBtn}
          >
            <Text style={styles.backText}>‹ Back</Text>
          </Pressable>

          <View style={styles.headerTitleWrap}>
            <View style={styles.miniAvatar}>
              <Text style={styles.miniAvatarText}>{teamInitials}</Text>
            </View>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {team.name}
            </Text>
          </View>

          {is_member ? (
            <Pressable
              onPress={() =>
                router.push({ pathname: '/teams/settings', params: { id: team.id } })
              }
              accessibilityRole="button"
              style={({ pressed }) => [styles.settingsBtn, pressed && styles.pressed]}
            >
              <Text style={styles.settingsBtnText}>Settings</Text>
            </Pressable>
          ) : (
            <View style={styles.spacer} />
          )}
        </View>

        {is_member && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabsRow}
          >
            {WORKSPACE_TABS.map((t) => {
              const selected = activeTab === t.key;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => setActiveTab(t.key)}
                  accessibilityRole="tab"
                  style={[styles.tabPill, selected && styles.tabPillActive]}
                >
                  <Text style={[styles.tabText, selected && styles.tabTextActive]}>
                    {t.icon} {t.label}
                    {t.key === 'chat' && chatUnread > 0 ? ` (${chatUnread})` : ''}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* ── Active Section Body ── */}
      <View style={styles.body}>
        {activeTab === 'overview' || !is_member ? (
          <WorkspaceOverview detail={detail} userId={user?.id} onRefresh={load} />
        ) : activeTab === 'chat' && user ? (
          <WorkspaceChat
            teamId={team.id}
            userId={user.id}
            onRead={() => setChatUnread(0)}
          />
        ) : activeTab === 'tasks' && user ? (
          <WorkspaceTasks
            teamId={team.id}
            userId={user.id}
            myRole={detail.my_role}
            members={detail.members}
          />
        ) : activeTab === 'meetings' && user ? (
          <WorkspaceMeetings
            teamId={team.id}
            userId={user.id}
            myRole={detail.my_role}
          />
        ) : activeTab === 'portfolio' ? (
          <WorkspacePortfolio
            teamId={team.id}
            userId={user?.id}
            isMember={is_member}
            canPublish={
              detail.my_role === 'owner' ||
              detail.my_role === 'admin' ||
              detail.my_role === 'lead'
            }
          />
        ) : activeTab === 'assistant' && user ? (
          <WorkspaceAssistant
            teamId={team.id}
            teamName={team.name}
            userId={user.id}
            members={detail.members}
          />
        ) : activeTab === 'notices' && user ? (
          <WorkspaceNotices
            teamId={team.id}
            userId={user.id}
            myRole={detail.my_role}
          />
        ) : activeTab === 'files' && user ? (
          <WorkspaceFiles
            teamId={team.id}
            userId={user.id}
            myRole={detail.my_role}
          />
        ) : activeTab === 'milestones' && user ? (
          <WorkspaceMilestones
            teamId={team.id}
            userId={user.id}
            myRole={detail.my_role}
          />
        ) : (
          <WorkspaceMembers detail={detail} userId={user?.id} onRefresh={load} />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  errorText: { fontSize: 14, color: '#B91C1C', textAlign: 'center' },
  header: {
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
    paddingTop: Spacing.xs,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  backBtn: { paddingVertical: 4, paddingRight: Spacing.sm },
  backText: { fontSize: 16, color: Colors.primary, fontWeight: '600' },
  headerTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    justifyContent: 'center',
  },
  miniAvatar: {
    width: 28,
    height: 28,
    borderRadius: Radii.sm,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniAvatarText: { fontSize: 11, fontWeight: '800', color: Colors.primary },
  headerTitle: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary, flexShrink: 1 },
  settingsBtn: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  settingsBtnText: { fontSize: 12.5, fontWeight: '600', color: Colors.textSecondary },
  spacer: { width: 64 },
  tabsRow: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
    gap: 8,
  },
  tabPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceMuted,
  },
  tabPillActive: { backgroundColor: Colors.primary },
  tabText: { fontSize: 12.5, fontWeight: '600', color: Colors.textSecondary },
  tabTextActive: { color: Colors.surface },
  body: { flex: 1 },
  pressed: { opacity: 0.82 },
});
