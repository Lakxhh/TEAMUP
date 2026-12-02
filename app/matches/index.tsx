import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '../../src/constants/theme';
import { useAuth } from '../../src/hooks/useAuth';
import { recordDiscoverDecision } from '../../src/services/discover';
import {
  analyzeTeamBalanceAndGaps,
  extractRequirementsFromText,
  fetchSavedRecommendations,
  fetchSmartMatchCandidates,
  fetchTeamMemberProfilesForMatching,
  RankedMatch,
  SavedRecommendation,
  saveOrDismissRecommendation,
  scoreCandidateForProject,
  scoreCandidateForUser,
  SmartCandidate,
  TeamMemberProfileSummary,
} from '../../src/services/matching';
import { fetchOpportunities } from '../../src/services/opportunities';
import { fetchMyProfile } from '../../src/services/profiles';
import { fetchMyTeams, inviteToTeam } from '../../src/services/teams';
import { Opportunity } from '../../src/types/opportunities';
import { UserProfile } from '../../src/types/profile';
import { MyTeam } from '../../src/types/teams';

type DashTab = 'for_you' | 'project' | 'balance' | 'saved';

export default function SmartMatchesDashboardScreen() {
  const { tab: initialTab, teamId: initialTeamId } = useLocalSearchParams<{
    tab?: string;
    teamId?: string;
  }>();
  const router = useRouter();
  const { user } = useAuth();

  const [tab, setTab] = useState<DashTab>(
    initialTab === 'balance'
      ? 'balance'
      : initialTab === 'project'
        ? 'project'
        : initialTab === 'saved'
          ? 'saved'
          : 'for_you'
  );

  const [loading, setLoading] = useState(true);
  const [myProfile, setMyProfile] = useState<UserProfile | null>(null);
  const [candidates, setCandidates] = useState<SmartCandidate[]>([]);
  const [myTeams, setMyTeams] = useState<MyTeam[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [savedList, setSavedList] = useState<SavedRecommendation[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Project-based matching inputs
  const [projectDesc, setProjectDesc] = useState('');
  const [reqSkillsText, setReqSkillsText] = useState('');
  const [reqRolesText, setReqRolesText] = useState('');
  const [selectedOppId, setSelectedOppId] = useState<string | null>(null);

  // Team balance & skill gap state
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(
    initialTeamId ?? null
  );
  const [teamMemberProfiles, setTeamMemberProfiles] = useState<
    TeamMemberProfileSummary[]
  >([]);
  const [loadingTeam, setLoadingTeam] = useState(false);

  const loadAll = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [profRes, candRes, teamsRes, oppRes, savedRes] = await Promise.all([
      fetchMyProfile(user.id),
      fetchSmartMatchCandidates(60),
      fetchMyTeams(),
      fetchOpportunities('all'),
      fetchSavedRecommendations(user.id),
    ]);

    if (profRes.data) setMyProfile(profRes.data);
    if (!candRes.error) setCandidates(candRes.data);
    if (!teamsRes.error) {
      setMyTeams(teamsRes.data);
      if (!selectedTeamId && teamsRes.data.length > 0) {
        setSelectedTeamId(teamsRes.data[0].id);
      }
    }
    if (!oppRes.error) setOpportunities(oppRes.data);
    if (!savedRes.error) setSavedList(savedRes.data);
    setLoading(false);
  }, [user, selectedTeamId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!selectedTeamId || !user) {
      setTeamMemberProfiles([]);
      return;
    }
    setLoadingTeam(true);
    fetchTeamMemberProfilesForMatching(selectedTeamId).then((res) => {
      if (!res.error) setTeamMemberProfiles(res.data);
      setLoadingTeam(false);
    });
  }, [selectedTeamId, user]);

  // 1. For You Ranked Matches
  const forYouMatches = useMemo<RankedMatch[]>(() => {
    if (!myProfile) return [];
    return candidates
      .map((candidate) => ({
        candidate,
        breakdown: scoreCandidateForUser(myProfile, candidate),
      }))
      .sort((a, b) => b.breakdown.total - a.breakdown.total);
  }, [myProfile, candidates]);

  // 2. Project-Based Ranked Matches
  const projectMatches = useMemo<RankedMatch[]>(() => {
    const manualSkills = reqSkillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const manualRoles = reqRolesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const extracted = extractRequirementsFromText(projectDesc);
    const requiredSkills = Array.from(new Set([...manualSkills, ...extracted.skills]));
    const requiredRoles = Array.from(new Set([...manualRoles, ...extracted.roles]));

    return candidates
      .map((candidate) => ({
        candidate,
        breakdown: scoreCandidateForProject(
          {
            description: projectDesc,
            requiredSkills,
            requiredRoles,
          },
          candidate
        ),
      }))
      .sort((a, b) => b.breakdown.total - a.breakdown.total);
  }, [candidates, projectDesc, reqSkillsText, reqRolesText]);

  // 3. Team Balance & Skill Gap Analysis
  const selectedTeam = myTeams.find((t) => t.id === selectedTeamId) ?? null;
  const teamAnalysis = useMemo(() => {
    if (!selectedTeam) return null;
    return analyzeTeamBalanceAndGaps({
      projectInfo: `${selectedTeam.name} ${selectedTeam.description} ${selectedTeam.project_info}`,
      openRoles: selectedTeam.open_roles ?? [],
      memberProfiles: teamMemberProfiles,
      candidates,
    });
  }, [selectedTeam, teamMemberProfiles, candidates]);

  const handleApplyOpportunity = (opp: Opportunity) => {
    setSelectedOppId(opp.id);
    setProjectDesc(`${opp.title}. ${opp.description}`);
    setReqSkillsText((opp.skills_required ?? []).join(', '));
    setReqRolesText((opp.roles_needed ?? []).join(', '));
  };

  const handleSave = async (m: RankedMatch) => {
    if (!user) return;
    const res = await saveOrDismissRecommendation({
      userId: user.id,
      targetUserId: m.candidate.id,
      status: 'saved',
      matchScore: m.breakdown.total,
      matchReasons: m.breakdown.reasons,
      teamId: selectedTeamId,
    });
    if (res.error) Alert.alert('Error', res.error);
    else {
      Alert.alert('Saved', `${m.candidate.full_name} added to Saved recommendations.`);
      loadAll();
    }
  };

  const handleDismiss = async (m: RankedMatch) => {
    if (!user) return;
    setCandidates((prev) => prev.filter((c) => c.id !== m.candidate.id));
    await saveOrDismissRecommendation({
      userId: user.id,
      targetUserId: m.candidate.id,
      status: 'dismissed',
      matchScore: m.breakdown.total,
      matchReasons: m.breakdown.reasons,
    });
  };

  const handleDecision = async (
    candidate: SmartCandidate,
    decision: 'shortlisted' | 'interested'
  ) => {
    if (!user) return;
    const res = await recordDiscoverDecision(user.id, candidate.id, decision);
    if (!res.ok) Alert.alert('Error', res.error ?? 'Could not save decision.');
    else if (res.isMutualConnection) {
      Alert.alert('Mutual Match!', `You and ${candidate.full_name} are now connected.`);
    } else {
      Alert.alert(
        decision === 'shortlisted' ? 'Shortlisted' : 'Interest Sent',
        `Recorded for ${candidate.full_name}.`
      );
    }
  };

  const handleInviteToTeam = (candidate: SmartCandidate) => {
    if (!user) return;
    const invitableTeams = myTeams.filter(
      (t) => t.my_role === 'owner' || t.my_role === 'admin' || t.my_role === 'lead'
    );
    if (invitableTeams.length === 0) {
      Alert.alert(
        'No Team Available',
        'Create a team or become a team lead to invite teammates.'
      );
      return;
    }
    Alert.alert('Invite to Team', `Choose a team to invite ${candidate.full_name} to:`, [
      ...invitableTeams.slice(0, 4).map((t) => ({
        text: t.name,
        onPress: async () => {
          const res = await inviteToTeam(t.id, user.id, candidate.id);
          Alert.alert(
            res.error ? 'Invitation Note' : 'Invited!',
            res.error || `Invitation sent to ${candidate.full_name}.`
          );
        },
      })),
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const renderMatchCard = (m: RankedMatch) => {
    const { candidate, breakdown } = m;
    const expanded = expandedId === candidate.id;

    return (
      <View key={candidate.id} style={styles.card}>
        <View style={styles.rowBetween}>
          <Pressable
            onPress={() =>
              router.push({ pathname: '/discover/[id]', params: { id: candidate.id } })
            }
            style={{ flex: 1 }}
          >
            <Text style={styles.name}>{candidate.full_name}</Text>
            <Text style={Typography.caption}>
              {candidate.role || 'Builder'}
              {candidate.organization ? ` · ${candidate.organization}` : ''}
            </Text>
          </Pressable>
          <View style={styles.scoreBadge}>
            <Text style={styles.scoreText}>✨ {breakdown.total}/100</Text>
          </View>
        </View>

        {/* Match Explanations */}
        {breakdown.reasons.length > 0 && (
          <View style={styles.reasonsBox}>
            {breakdown.reasons.map((r) => (
              <Text key={r} style={styles.reasonLine}>
                • {r}
              </Text>
            ))}
          </View>
        )}

        {/* Skills */}
        {candidate.skills.length > 0 && (
          <View style={styles.chipsWrap}>
            {candidate.skills.slice(0, 5).map((s) => {
              const isMatched = breakdown.matchedSkills.includes(s);
              return (
                <View
                  key={s}
                  style={[styles.skillChip, isMatched && styles.skillChipMatched]}
                >
                  <Text
                    style={[
                      styles.skillChipText,
                      isMatched && styles.skillChipMatchedText,
                    ]}
                  >
                    {isMatched ? '✓ ' : ''}
                    {s}
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        {/* Expandable Compatibility Breakdown */}
        <Pressable
          onPress={() => setExpandedId(expanded ? null : candidate.id)}
        >
          <Text style={styles.explainLink}>
            {expanded ? 'Hide score breakdown ▲' : 'Why this match? ▼'}
          </Text>
        </Pressable>

        {expanded && (
          <View style={styles.breakdownBox}>
            <Text style={Typography.caption}>
              Skills: {breakdown.skillPts}/35 · Role: {breakdown.rolePts}/20 · Interests:{' '}
              {breakdown.interestPts}/15
            </Text>
            <Text style={Typography.caption}>
              Availability: {breakdown.availabilityPts}/15 · Experience:{' '}
              {breakdown.experiencePts}/10 · Languages: {breakdown.languagePts}/5
            </Text>
          </View>
        )}

        {/* Explicit User Actions (No Auto-Connect) */}
        <View style={styles.actionsRow}>
          <Pressable
            onPress={() => handleDecision(candidate, 'shortlisted')}
            style={styles.actionBtn}
          >
            <Text style={styles.actionBtnText}>Shortlist</Text>
          </Pressable>
          <Pressable
            onPress={() => handleDecision(candidate, 'interested')}
            style={[styles.actionBtn, styles.primaryActionBtn]}
          >
            <Text style={styles.primaryActionBtnText}>Interested</Text>
          </Pressable>
          <Pressable
            onPress={() => handleInviteToTeam(candidate)}
            style={styles.actionBtn}
          >
            <Text style={styles.actionBtnText}>Invite</Text>
          </Pressable>
          <Pressable onPress={() => handleSave(m)} style={styles.iconBtn}>
            <Text>🔖</Text>
          </Pressable>
          <Pressable onPress={() => handleDismiss(m)} style={styles.iconBtn}>
            <Text>✕</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.center}>
          <Text style={Typography.sectionTitle}>Sign In for Smart Matches</Text>
          <Text style={[Typography.body, { textAlign: 'center' }]}>
            Sign in to get personalized teammate recommendations and team skill-gap analysis.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      {/* Top Sub-Navigation */}
      <View style={styles.topBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabRow}
        >
          {(
            [
              { key: 'for_you', label: '✨ For You' },
              { key: 'project', label: '🎯 By Project' },
              { key: 'balance', label: '⚖️ Team Balance' },
              { key: 'saved', label: `🔖 Saved (${savedList.length})` },
            ] as const
          ).map((t) => (
            <Pressable
              key={t.key}
              onPress={() => setTab(t.key)}
              style={[styles.tabPill, tab === t.key && styles.tabPillActive]}
            >
              <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>
                {t.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          {tab === 'for_you' && (
            <>
              <View style={styles.rowBetween}>
                <Text style={Typography.sectionTitle}>Recommended For You</Text>
                <Pressable onPress={loadAll}>
                  <Text style={styles.refreshLink}>↻ Refresh</Text>
                </Pressable>
              </View>
              {forYouMatches.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={Typography.body}>
                    No public candidates available right now. Complete your profile skills for better matches!
                  </Text>
                </View>
              ) : (
                forYouMatches.slice(0, 20).map(renderMatchCard)
              )}
            </>
          )}

          {tab === 'project' && (
            <>
              <View style={styles.card}>
                <Text style={styles.sectionLabel}>Project-Based Matching</Text>
                {opportunities.length > 0 && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 8 }}
                  >
                    {opportunities.slice(0, 6).map((opp) => (
                      <Pressable
                        key={opp.id}
                        onPress={() => handleApplyOpportunity(opp)}
                        style={[
                          styles.oppPill,
                          selectedOppId === opp.id && styles.oppPillActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.oppPillText,
                            selectedOppId === opp.id && { color: Colors.primary },
                          ]}
                        >
                          {opp.title}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                )}

                <TextInput
                  style={[styles.input, { minHeight: 70 }]}
                  placeholder="Describe your project (e.g. Build an AI-powered React Native campus app)…"
                  placeholderTextColor={Colors.textMuted}
                  value={projectDesc}
                  onChangeText={setProjectDesc}
                  multiline
                  textAlignVertical="top"
                />
                <TextInput
                  style={styles.input}
                  placeholder="Required skills (comma-separated, e.g. React Native, Python)"
                  placeholderTextColor={Colors.textMuted}
                  value={reqSkillsText}
                  onChangeText={setReqSkillsText}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Needed roles (comma-separated, e.g. Mobile Dev, UI/UX Designer)"
                  placeholderTextColor={Colors.textMuted}
                  value={reqRolesText}
                  onChangeText={setReqRolesText}
                />
              </View>

              <Text style={Typography.sectionTitle}>
                Best Fits for This Project ({projectMatches.length})
              </Text>
              {projectMatches.slice(0, 20).map(renderMatchCard)}
            </>
          )}

          {tab === 'balance' && (
            <>
              {myTeams.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={Typography.body}>
                    Join or create a team to run Skill Gap & Team Balance analysis.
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
                          styles.tabPill,
                          selectedTeamId === t.id && styles.tabPillActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.tabText,
                            selectedTeamId === t.id && styles.tabTextActive,
                          ]}
                        >
                          {t.name}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>

                  {loadingTeam || !teamAnalysis ? (
                    <ActivityIndicator size="small" color={Colors.primary} />
                  ) : (
                    <>
                      <View style={styles.card}>
                        <Text style={styles.sectionLabel}>Team Balance & Skill Gaps</Text>
                        {teamAnalysis.strengths.map((s) => (
                          <Text key={s} style={styles.strengthLine}>
                            ✅ {s}
                          </Text>
                        ))}
                        {teamAnalysis.weaknesses.map((w) => (
                          <Text key={w} style={styles.weaknessLine}>
                            ⚠️ {w}
                          </Text>
                        ))}
                      </View>

                      <Text style={Typography.sectionTitle}>
                        Candidates Who Fill Your Gaps
                      </Text>
                      {teamAnalysis.gapMatches.map(renderMatchCard)}
                    </>
                  )}
                </>
              )}
            </>
          )}

          {tab === 'saved' && (
            <>
              <Text style={Typography.sectionTitle}>Saved Recommendations</Text>
              {savedList.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={Typography.body}>
                    Tap 🔖 on any recommendation to save candidates for later.
                  </Text>
                </View>
              ) : (
                savedList.map((s) => (
                  <View key={s.id} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Pressable
                        onPress={() =>
                          router.push({
                            pathname: '/discover/[id]',
                            params: { id: s.target_user_id },
                          })
                        }
                      >
                        <Text style={styles.name}>
                          {s.candidate?.full_name ?? 'Collaborator'}
                        </Text>
                        <Text style={Typography.caption}>
                          {s.candidate?.role || 'Builder'}
                        </Text>
                      </Pressable>
                      <View style={styles.scoreBadge}>
                        <Text style={styles.scoreText}>✨ {s.match_score}/100</Text>
                      </View>
                    </View>
                    {s.match_reasons.length > 0 && (
                      <Text style={Typography.caption}>
                        {s.match_reasons.join(' · ')}
                      </Text>
                    )}
                    {s.candidate && (
                      <View style={styles.actionsRow}>
                        <Pressable
                          onPress={() => handleInviteToTeam(s.candidate!)}
                          style={[styles.actionBtn, styles.primaryActionBtn]}
                        >
                          <Text style={styles.primaryActionBtnText}>Invite to Team</Text>
                        </Pressable>
                        <Pressable
                          onPress={() =>
                            router.push({
                              pathname: '/discover/[id]',
                              params: { id: s.target_user_id },
                            })
                          }
                          style={styles.actionBtn}
                        >
                          <Text style={styles.actionBtnText}>View Profile</Text>
                        </Pressable>
                      </View>
                    )}
                  </View>
                ))
              )}
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl, gap: 8 },
  topBar: {
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
    paddingVertical: Spacing.sm,
  },
  tabRow: { paddingHorizontal: Spacing.xl, gap: 8 },
  tabPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceMuted,
  },
  tabPillActive: { backgroundColor: Colors.primary },
  tabText: { fontSize: 12.5, fontWeight: '600', color: Colors.textSecondary },
  tabTextActive: { color: Colors.surface },
  scroll: { padding: Spacing.xl, gap: Spacing.md, paddingBottom: 60 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  refreshLink: { fontSize: 13, fontWeight: '700', color: Colors.primary },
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
    letterSpacing: 0.5,
  },
  name: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  scoreBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  scoreText: { fontSize: 12, fontWeight: '800', color: '#059669' },
  reasonsBox: { backgroundColor: Colors.surfaceMuted, borderRadius: Radii.md, padding: Spacing.sm, gap: 2 },
  reasonLine: { fontSize: 12.5, color: Colors.textPrimary },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  skillChip: {
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.sm,
  },
  skillChipMatched: { backgroundColor: Colors.primarySoft },
  skillChipText: { fontSize: 11.5, fontWeight: '600', color: Colors.textSecondary },
  skillChipMatchedText: { color: Colors.primary },
  explainLink: { fontSize: 12, fontWeight: '600', color: Colors.primary },
  breakdownBox: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.sm,
    padding: Spacing.sm,
    gap: 2,
  },
  actionsRow: { flexDirection: 'row', gap: 6, marginTop: 2 },
  actionBtn: {
    flex: 1,
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.md,
    paddingVertical: 8,
    alignItems: 'center',
  },
  actionBtnText: { fontSize: 12, fontWeight: '700', color: Colors.textPrimary },
  primaryActionBtn: { backgroundColor: Colors.primary },
  primaryActionBtnText: { fontSize: 12, fontWeight: '700', color: Colors.surface },
  iconBtn: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.md,
    paddingHorizontal: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  input: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  oppPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  oppPillActive: { borderColor: Colors.primary, backgroundColor: Colors.primarySoft },
  oppPillText: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary },
  strengthLine: { fontSize: 13, color: '#065F46' },
  weaknessLine: { fontSize: 13, color: '#B45309' },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xl,
  },
});
