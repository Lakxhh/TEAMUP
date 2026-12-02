import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TrendBarChart } from '../src/components/AnalyticsCharts';
import { Colors, Radii, Spacing, Typography } from '../src/constants/theme';
import { useAuth } from '../src/hooks/useAuth';
import {
  buildAnalyticsCsv,
  fetchPersonalAdvancedAnalytics,
  fetchTeamAdvancedAnalytics,
  PersonalAdvancedAnalytics,
  TeamAdvancedAnalytics,
  TIMEFRAMES,
  TimeframeKey,
} from '../src/services/analytics';
import { fetchMyTeams, fetchTeamById } from '../src/services/teams';
import { MyTeam } from '../src/types/teams';

type AnalyticsTab = 'personal' | 'team' | 'export';

export default function AnalyticsScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [tab, setTab] = useState<AnalyticsTab>('personal');
  const [timeframe, setTimeframe] = useState<TimeframeKey>('30d');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [personal, setPersonal] = useState<PersonalAdvancedAnalytics | null>(null);
  const [myTeams, setMyTeams] = useState<MyTeam[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [teamAnalytics, setTeamAnalytics] = useState<TeamAdvancedAnalytics | null>(null);

  const loadPersonal = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    const [pRes, tRes] = await Promise.all([
      fetchPersonalAdvancedAnalytics(user.id, timeframe),
      fetchMyTeams(),
    ]);
    if (pRes.error) setErrorMsg(pRes.error);
    else setPersonal(pRes.data);

    if (!tRes.error) {
      setMyTeams(tRes.data);
      if (!selectedTeamId && tRes.data.length > 0) {
        setSelectedTeamId(tRes.data[0].id);
      }
    }
    setLoading(false);
  }, [user, timeframe, selectedTeamId]);

  useEffect(() => {
    loadPersonal();
  }, [loadPersonal]);

  useEffect(() => {
    if (!user || !selectedTeamId) {
      setTeamAnalytics(null);
      return;
    }
    const team = myTeams.find((t) => t.id === selectedTeamId);
    if (!team) return;

    fetchTeamById(selectedTeamId, user.id).then((detailRes) => {
      const members = detailRes.data?.members ?? [];
      fetchTeamAdvancedAnalytics(selectedTeamId, team.name, timeframe, members).then(
        (res) => {
          if (!res.error) setTeamAnalytics(res.data);
        }
      );
    });
  }, [user, selectedTeamId, timeframe, myTeams]);

  const handleExportCsv = async () => {
    if (!personal) return;
    const csv = buildAnalyticsCsv(
      ['Metric', 'Value'],
      [
        ['Timeframe', timeframe],
        ['Tasks Completed', personal.summary.tasks_completed],
        ['Tasks Assigned', personal.summary.tasks_assigned],
        ['Avg Completion Time', personal.avgCompletionLabel],
        ['Active Teams', personal.summary.teams_joined],
        ['Showcases Owned', personal.summary.showcases_owned],
        ['Showcase Likes', personal.summary.showcase_likes],
        ['Reputation Score', personal.reputationScore],
        ['Skills Completed', personal.summary.learning_completed],
      ]
    );
    await Share.share({ title: 'TeamUp Analytics CSV', message: csv }).catch(() =>
      Alert.alert('Export Ready', csv)
    );
  };

  const handleExportTeamReport = async () => {
    const team = myTeams.find((t) => t.id === selectedTeamId);
    if (!team || !teamAnalytics) return;
    const report = [
      `TeamUp Analytics Report — ${team.name} (${timeframe})`,
      `Completion: ${teamAnalytics.completionPct}% (${teamAnalytics.completedTasks}/${teamAnalytics.totalTasks})`,
      `Avg Task Time: ${teamAnalytics.avgCompletionLabel}`,
      `Overdue Tasks: ${teamAnalytics.overdueTasks}`,
      `Milestones: ${teamAnalytics.doneMilestones}/${teamAnalytics.totalMilestones}`,
      `Meetings: ${teamAnalytics.meetingsCount} · Messages: ${teamAnalytics.messagesCount}`,
      '',
      'Insights:',
      ...teamAnalytics.aiInsights.map((i) => `- ${i}`),
    ].join('\n');

    await Share.share({ title: `${team.name} Report`, message: report }).catch(() =>
      Alert.alert('Report Ready', report)
    );
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.center}>
          <Text style={Typography.body}>Sign in to view your analytics.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      {/* Sub-navigation & Timeframe Bar */}
      <View style={styles.topBar}>
        <View style={styles.tabRow}>
          {(
            [
              { key: 'personal', label: '👤 Personal' },
              { key: 'team', label: '🤝 Team & Project' },
              { key: 'export', label: '🤖 AI & Export' },
            ] as const
          ).map((t) => (
            <Pressable
              key={t.key}
              onPress={() => setTab(t.key)}
              style={[styles.pill, tab === t.key && styles.pillActive]}
            >
              <Text style={[styles.pillText, tab === t.key && styles.pillTextActive]}>
                {t.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.tfRow}>
          {TIMEFRAMES.map((tf) => (
            <Pressable
              key={tf.key}
              onPress={() => setTimeframe(tf.key)}
              style={[styles.tfChip, timeframe === tf.key && styles.tfChipActive]}
            >
              <Text
                style={[styles.tfText, timeframe === tf.key && styles.tfTextActive]}
              >
                {tf.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : errorMsg ? (
        <View style={styles.center}>
          <Text style={{ color: '#DC2626' }}>{errorMsg}</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          {/* PERSONAL DASHBOARD */}
          {tab === 'personal' && personal && (
            <>
              <View style={styles.grid}>
                <View style={styles.statCard}>
                  <Text style={styles.statVal}>{personal.summary.tasks_completed}</Text>
                  <Text style={Typography.caption}>Tasks Done</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statVal}>{personal.avgCompletionLabel}</Text>
                  <Text style={Typography.caption}>Avg Task Time</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statVal}>{personal.summary.teams_joined}</Text>
                  <Text style={Typography.caption}>Active Teams</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statVal}>{personal.reputationScore}</Text>
                  <Text style={Typography.caption}>Reputation</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statVal}>{personal.summary.showcases_owned}</Text>
                  <Text style={Typography.caption}>Showcases</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statVal}>{personal.learning.passedAssessments.length}</Text>
                  <Text style={Typography.caption}>Quizzes Passed</Text>
                </View>
              </View>

              <TrendBarChart
                title={`Completed Tasks Trend (${timeframe.toUpperCase()})`}
                buckets={personal.completionTrend}
              />

              <View style={styles.card}>
                <Text style={styles.sectionLabel}>Recent Contributions</Text>
                {personal.recentActivity.length === 0 ? (
                  <Text style={Typography.caption}>No recent workspace activity logged.</Text>
                ) : (
                  personal.recentActivity.slice(0, 6).map((a) => (
                    <Text key={a.id} style={Typography.caption}>
                      • {a.description} ({new Date(a.created_at).toLocaleDateString()})
                    </Text>
                  ))
                )}
              </View>

              <Pressable onPress={() => router.push('/learning')} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>📚 Grow Skills in Learning Hub ›</Text>
              </Pressable>
            </>
          )}

          {/* TEAM & PROJECT ANALYTICS */}
          {tab === 'team' && (
            <>
              {myTeams.length === 0 ? (
                <View style={styles.card}>
                  <Text style={Typography.body}>
                    Join or create a team to view Team & Project Analytics.
                  </Text>
                </View>
              ) : (
                <>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 8 }}
                  >
                    {myTeams.map((t) => (
                      <Pressable
                        key={t.id}
                        onPress={() => setSelectedTeamId(t.id)}
                        style={[
                          styles.pill,
                          selectedTeamId === t.id && styles.pillActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.pillText,
                            selectedTeamId === t.id && styles.pillTextActive,
                          ]}
                        >
                          {t.name}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>

                  {teamAnalytics && (
                    <>
                      <View style={styles.card}>
                        <Text style={styles.sectionLabel}>Project Completion</Text>
                        <View style={styles.rowBetween}>
                          <Text style={styles.bigNum}>{teamAnalytics.completionPct}%</Text>
                          <Text style={Typography.caption}>
                            {teamAnalytics.completedTasks}/{teamAnalytics.totalTasks} tasks · Avg:{' '}
                            {teamAnalytics.avgCompletionLabel}
                          </Text>
                        </View>
                        <View style={styles.track}>
                          <View
                            style={[
                              styles.fill,
                              { width: `${teamAnalytics.completionPct}%` },
                            ]}
                          />
                        </View>
                      </View>

                      <View style={styles.grid}>
                        <View style={styles.statCard}>
                          <Text style={styles.statVal}>{teamAnalytics.inProgressTasks}</Text>
                          <Text style={Typography.caption}>In Progress</Text>
                        </View>
                        <View style={styles.statCard}>
                          <Text
                            style={[
                              styles.statVal,
                              teamAnalytics.overdueTasks > 0 && { color: '#DC2626' },
                            ]}
                          >
                            {teamAnalytics.overdueTasks}
                          </Text>
                          <Text style={Typography.caption}>Overdue</Text>
                        </View>
                        <View style={styles.statCard}>
                          <Text style={styles.statVal}>
                            {teamAnalytics.doneMilestones}/{teamAnalytics.totalMilestones}
                          </Text>
                          <Text style={Typography.caption}>Milestones</Text>
                        </View>
                        <View style={styles.statCard}>
                          <Text style={styles.statVal}>
                            {teamAnalytics.messagesCount} / {teamAnalytics.meetingsCount}
                          </Text>
                          <Text style={Typography.caption}>Msgs / Mtgs</Text>
                        </View>
                      </View>

                      <TrendBarChart
                        title="Team Task Completion Trend"
                        buckets={teamAnalytics.completionTrend}
                      />

                      <View style={styles.card}>
                        <Text style={styles.sectionLabel}>Member Contributions</Text>
                        {teamAnalytics.memberStats.map((m) => (
                          <View key={m.userId} style={styles.memberRow}>
                            <Text style={{ flex: 1, fontWeight: '600', color: Colors.textPrimary }}>
                              {m.fullName}
                            </Text>
                            <Text style={Typography.caption}>
                              ✅ {m.completed} done · ⏳ {m.active} active
                            </Text>
                          </View>
                        ))}
                      </View>
                    </>
                  )}
                </>
              )}
            </>
          )}

          {/* AI INSIGHTS & EXPORTS */}
          {tab === 'export' && (
            <>
              <View style={styles.card}>
                <Text style={styles.sectionLabel}>AI Bottleneck & Priority Insights</Text>
                {(teamAnalytics?.aiInsights ?? ['Select a team to generate team bottleneck insights.']).map(
                  (ins) => (
                    <Text key={ins} style={Typography.body}>
                      • {ins}
                    </Text>
                  )
                )}
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionLabel}>Export Authorized Reports</Text>
                <Pressable onPress={handleExportCsv} style={styles.primaryBtn}>
                  <Text style={styles.primaryBtnText}>📄 Export Personal Analytics (CSV)</Text>
                </Pressable>
                {teamAnalytics && (
                  <Pressable onPress={handleExportTeamReport} style={styles.secondaryBtn}>
                    <Text style={styles.secondaryBtnText}>📊 Share Team Progress Report</Text>
                  </Pressable>
                )}
              </View>
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  topBar: {
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    gap: 8,
  },
  tabRow: { flexDirection: 'row', gap: 8 },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceMuted,
  },
  pillActive: { backgroundColor: Colors.primary },
  pillText: { fontSize: 12.5, fontWeight: '600', color: Colors.textSecondary },
  pillTextActive: { color: Colors.surface },
  tfRow: { flexDirection: 'row', gap: 6 },
  tfChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.sm,
    backgroundColor: Colors.surfaceMuted,
  },
  tfChipActive: { backgroundColor: Colors.primarySoft },
  tfText: { fontSize: 11.5, fontWeight: '700', color: Colors.textSecondary },
  tfTextActive: { color: Colors.primary },
  scroll: { padding: Spacing.xl, gap: Spacing.md, paddingBottom: 60 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  bigNum: { fontSize: 28, fontWeight: '800', color: Colors.primary },
  track: { height: 8, borderRadius: 4, backgroundColor: Colors.surfaceMuted, overflow: 'hidden' },
  fill: { height: 8, backgroundColor: '#059669' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  statCard: {
    width: '48%',
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    alignItems: 'center',
    gap: 4,
  },
  statVal: { fontSize: 20, fontWeight: '800', color: Colors.textPrimary },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: 8,
  },
  primaryBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: { fontSize: 14, fontWeight: '700', color: Colors.surface },
  secondaryBtn: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.md,
    paddingVertical: 13,
    alignItems: 'center',
  },
  secondaryBtnText: { fontSize: 14, fontWeight: '700', color: Colors.textPrimary },
});
