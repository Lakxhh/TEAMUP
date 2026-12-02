import React, { useCallback, useEffect, useState } from 'react';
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
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '../../src/constants/theme';
import { useAuth } from '../../src/hooks/useAuth';
import {
  answerLearningQuestion,
  createTeamLearningGoal,
  fetchAssessments,
  fetchLearningPaths,
  fetchMentors,
  fetchMyAttempts,
  fetchMyMentorshipRequests,
  fetchPracticalChallenges,
  fetchTeamLearningGoals,
  LearningPathItem,
  MentorProfile,
  MentorshipRequest,
  PracticalChallenge,
  respondMentorshipRequest,
  sendMentorshipRequest,
  SkillAssessment,
  TeamLearningGoal,
  toggleTeamLearningGoal,
  upsertMyMentorProfile,
} from '../../src/services/learning';
import { fetchMyProfile } from '../../src/services/profiles';
import { fetchMyTeams } from '../../src/services/teams';
import { MyTeam } from '../../src/types/teams';

type HubTab = 'explore' | 'paths' | 'challenges' | 'mentors' | 'tutor';

export default function LearningHubScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [tab, setTab] = useState<HubTab>('explore');
  const [loading, setLoading] = useState(true);

  const [paths, setPaths] = useState<LearningPathItem[]>([]);
  const [assessments, setAssessments] = useState<SkillAssessment[]>([]);
  const [challenges, setChallenges] = useState<PracticalChallenge[]>([]);
  const [mentors, setMentors] = useState<MentorProfile[]>([]);
  const [incomingReqs, setIncomingReqs] = useState<MentorshipRequest[]>([]);
  const [outgoingReqs, setOutgoingReqs] = useState<MentorshipRequest[]>([]);
  const [myTeams, setMyTeams] = useState<MyTeam[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [teamGoals, setTeamGoals] = useState<TeamLearningGoal[]>([]);

  const [userSkills, setUserSkills] = useState<string[]>([]);
  const [userInterests, setUserInterests] = useState<string[]>([]);
  const [passedCount, setPassedCount] = useState(0);

  // Mentor signup & Team goal inputs
  const [mentorExpertise, setMentorExpertise] = useState('');
  const [mentorBio, setMentorBio] = useState('');
  const [goalTitle, setGoalTitle] = useState('');
  const [goalSkill, setGoalSkill] = useState('');

  // AI Tutor
  const [tutorQuestion, setTutorQuestion] = useState('');
  const [tutorReply, setTutorReply] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const [pRes, aList, cList, mList] = await Promise.all([
      fetchLearningPaths(user?.id),
      fetchAssessments(),
      fetchPracticalChallenges(user?.id),
      fetchMentors(),
    ]);
    if (!pRes.error) setPaths(pRes.data);
    setAssessments(aList);
    setChallenges(cList);
    setMentors(mList);

    if (user) {
      const [profRes, attList, reqs, teamsRes] = await Promise.all([
        fetchMyProfile(user.id),
        fetchMyAttempts(user.id),
        fetchMyMentorshipRequests(user.id),
        fetchMyTeams(),
      ]);
      const skills = profRes.data?.skills ?? [];
      const interests = profRes.data?.interests ?? [];
      setUserSkills(skills);
      setUserInterests(interests);
      setPassedCount(attList.filter((a) => a.passed).length);
      setIncomingReqs(reqs.incoming);
      setOutgoingReqs(reqs.outgoing);
      if (!teamsRes.error) {
        setMyTeams(teamsRes.data);
        if (!selectedTeamId && teamsRes.data.length > 0) {
          setSelectedTeamId(teamsRes.data[0].id);
        }
      }
      setTutorReply(
        answerLearningQuestion({
          question: 'overview',
          userSkills: skills,
          userInterests: interests,
        })
      );
    }
    setLoading(false);
  }, [user, selectedTeamId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!selectedTeamId) {
      setTeamGoals([]);
      return;
    }
    fetchTeamLearningGoals(selectedTeamId).then(setTeamGoals);
  }, [selectedTeamId]);

  const completedPaths = paths.filter((p) => p.my_status === 'completed').length;
  const completedChallenges = challenges.filter((c) => Boolean(c.my_submission)).length;
  const recommendedPaths = paths.filter((p) =>
    userInterests.some((i) => p.skill_tag.toLowerCase().includes(i.toLowerCase()))
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <View style={styles.topBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabRow}
        >
          {(
            [
              { key: 'explore', label: '🎓 Explore' },
              { key: 'paths', label: '📘 Paths & Quizzes' },
              { key: 'challenges', label: '🛠 Challenges' },
              { key: 'mentors', label: '🤝 Mentors & Teams' },
              { key: 'tutor', label: '🤖 AI Tutor' },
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
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {tab === 'explore' && (
            <>
              <View style={styles.card}>
                <Text style={styles.sectionLabel}>Your Learning Progress</Text>
                <View style={styles.statsRow}>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>{completedPaths}</Text>
                    <Text style={Typography.caption}>Paths Done</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>{passedCount}</Text>
                    <Text style={Typography.caption}>Quizzes Passed</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>{completedChallenges}</Text>
                    <Text style={Typography.caption}>Challenges</Text>
                  </View>
                </View>
              </View>

              <Text style={Typography.sectionTitle}>
                {recommendedPaths.length > 0
                  ? 'Recommended for Your Interests'
                  : 'Popular Learning Paths'}
              </Text>
              {(recommendedPaths.length > 0 ? recommendedPaths : paths.slice(0, 4)).map(
                (p) => (
                  <Pressable
                    key={p.id}
                    onPress={() =>
                      router.push({ pathname: '/learning/path', params: { id: p.id } })
                    }
                    style={styles.card}
                  >
                    <View style={styles.rowBetween}>
                      <Text style={styles.badge}>
                        {p.skill_tag} · {p.level}
                      </Text>
                      <Text style={Typography.caption}>⏱ {p.duration}</Text>
                    </View>
                    <Text style={styles.title}>{p.title}</Text>
                    <Text style={Typography.body}>{p.summary}</Text>
                  </Pressable>
                )
              )}
            </>
          )}

          {tab === 'paths' && (
            <>
              <Text style={Typography.sectionTitle}>Skill Assessments (Quizzes)</Text>
              {assessments.map((a) => (
                <Pressable
                  key={a.id}
                  onPress={() =>
                    router.push({ pathname: '/learning/quiz', params: { id: a.id } })
                  }
                  style={styles.card}
                >
                  <View style={styles.rowBetween}>
                    <Text style={styles.badge}>
                      {a.skill_tag} · {a.difficulty}
                    </Text>
                    <Text style={styles.actionLink}>Start Quiz ›</Text>
                  </View>
                  <Text style={styles.title}>{a.title}</Text>
                  <Text style={Typography.caption}>
                    {a.questions.length} questions · Pass {a.pass_score}%+
                  </Text>
                </Pressable>
              ))}

              <Text style={Typography.sectionTitle}>All Learning Paths ({paths.length})</Text>
              {paths.map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() =>
                    router.push({ pathname: '/learning/path', params: { id: p.id } })
                  }
                  style={styles.card}
                >
                  <View style={styles.rowBetween}>
                    <Text style={styles.badge}>
                      {p.skill_tag} · {p.level}
                    </Text>
                    <Text style={Typography.caption}>
                      {p.completed_modules.length}/{p.modules.length} done
                    </Text>
                  </View>
                  <Text style={styles.title}>{p.title}</Text>
                  <Text style={Typography.caption}>{p.summary}</Text>
                </Pressable>
              ))}
            </>
          )}

          {tab === 'challenges' && (
            <>
              <Text style={Typography.sectionTitle}>Practical Challenges</Text>
              {challenges.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() =>
                    router.push({ pathname: '/learning/challenge', params: { id: c.id } })
                  }
                  style={styles.card}
                >
                  <View style={styles.rowBetween}>
                    <Text style={styles.badge}>
                      {c.skill_tag} · {c.difficulty}
                    </Text>
                    <Text style={styles.actionLink}>
                      {c.my_submission ? '✓ Submitted' : 'Submit ›'}
                    </Text>
                  </View>
                  <Text style={styles.title}>{c.title}</Text>
                  <Text style={Typography.body}>{c.prompt}</Text>
                </Pressable>
              ))}
            </>
          )}

          {tab === 'mentors' && (
            <>
              {/* Team Learning Goals */}
              {myTeams.length > 0 && (
                <View style={styles.card}>
                  <Text style={styles.sectionLabel}>Team Learning Goals</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                    {myTeams.map((t) => (
                      <Pressable
                        key={t.id}
                        onPress={() => setSelectedTeamId(t.id)}
                        style={[styles.pill, selectedTeamId === t.id && styles.pillActive]}
                      >
                        <Text style={[styles.pillText, selectedTeamId === t.id && styles.pillTextActive]}>
                          {t.name}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                  <TextInput
                    style={styles.input}
                    placeholder="New team learning goal (e.g. Complete RLS Lab)"
                    value={goalTitle}
                    onChangeText={setGoalTitle}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Skill tag (e.g. Supabase)"
                    value={goalSkill}
                    onChangeText={setGoalSkill}
                  />
                  <Pressable
                    onPress={async () => {
                      if (!user || !selectedTeamId || !goalTitle.trim()) return;
                      await createTeamLearningGoal({
                        teamId: selectedTeamId,
                        userId: user.id,
                        title: goalTitle,
                        skillTag: goalSkill,
                      });
                      setGoalTitle('');
                      setGoalSkill('');
                      fetchTeamLearningGoals(selectedTeamId).then(setTeamGoals);
                    }}
                    style={styles.primaryBtn}
                  >
                    <Text style={styles.primaryBtnText}>+ Add Team Learning Goal</Text>
                  </Pressable>
                  {teamGoals.map((g) => (
                    <Pressable
                      key={g.id}
                      onPress={async () => {
                        await toggleTeamLearningGoal(
                          g.id,
                          g.status === 'completed' ? 'active' : 'completed'
                        );
                        if (selectedTeamId) {
                          fetchTeamLearningGoals(selectedTeamId).then(setTeamGoals);
                        }
                      }}
                      style={styles.goalRow}
                    >
                      <Text>{g.status === 'completed' ? '✅' : '⬜'}</Text>
                      <Text style={{ flex: 1, fontSize: 13.5, color: Colors.textPrimary }}>
                        {g.title} ({g.skill_tag})
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}

              {/* Volunteer as Mentor */}
              {user && (
                <View style={styles.card}>
                  <Text style={styles.sectionLabel}>Become a Mentor</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Expertise (comma-separated, e.g. React Native, Python)"
                    value={mentorExpertise}
                    onChangeText={setMentorExpertise}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Short mentor bio & how you can help"
                    value={mentorBio}
                    onChangeText={setMentorBio}
                  />
                  <Pressable
                    onPress={async () => {
                      const exp = mentorExpertise
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean);
                      const res = await upsertMyMentorProfile({
                        userId: user.id,
                        expertise: exp,
                        bio: mentorBio,
                        availability: 'Weekends',
                        isActive: true,
                      });
                      Alert.alert(res.error ? 'Error' : 'Saved!', res.error || 'You are now listed as a mentor.');
                      load();
                    }}
                    style={styles.primaryBtn}
                  >
                    <Text style={styles.primaryBtnText}>Save Mentor Profile</Text>
                  </Pressable>
                </View>
              )}

              {/* Incoming Mentorship Requests */}
              {incomingReqs.length > 0 && (
                <View style={styles.card}>
                  <Text style={styles.sectionLabel}>Incoming Mentorship Requests</Text>
                  {incomingReqs.map((r) => (
                    <View key={r.id} style={styles.goalRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontWeight: '700', color: Colors.textPrimary }}>
                          {r.peer_name} · {r.skill_tag}
                        </Text>
                        <Text style={Typography.caption}>{r.goal} ({r.status})</Text>
                      </View>
                      {r.status === 'pending' && (
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                          <Pressable
                            onPress={async () => {
                              await respondMentorshipRequest(r.id, 'accepted');
                              load();
                            }}
                          >
                            <Text style={{ color: '#059669', fontWeight: '700' }}>Accept</Text>
                          </Pressable>
                          <Pressable
                            onPress={async () => {
                              await respondMentorshipRequest(r.id, 'declined');
                              load();
                            }}
                          >
                            <Text style={{ color: '#DC2626', fontWeight: '700' }}>Decline</Text>
                          </Pressable>
                        </View>
                      )}
                    </View>
                  ))}
                </View>
              )}

              <Text style={Typography.sectionTitle}>Available Mentors ({mentors.length})</Text>
              {mentors.map((m) => {
                const alreadyRequested = outgoingReqs.some((o) => o.mentor_id === m.user_id);
                return (
                  <View key={m.user_id} style={styles.card}>
                    <Text style={styles.title}>{m.full_name}</Text>
                    <Text style={Typography.caption}>
                      {m.role} · {m.availability}
                    </Text>
                    <Text style={Typography.body}>{m.bio}</Text>
                    <Text style={styles.badge}>{m.expertise.join(' · ')}</Text>
                    {user && m.user_id !== user.id && (
                      <Pressable
                        disabled={alreadyRequested}
                        onPress={async () => {
                          const res = await sendMentorshipRequest({
                            mentorId: m.user_id,
                            learnerId: user.id,
                            skillTag: m.expertise[0] || 'General',
                            goal: 'Looking for project guidance and code feedback.',
                          });
                          Alert.alert(res.error ? 'Error' : 'Requested!', res.error || 'Mentorship request sent.');
                          load();
                        }}
                        style={styles.primaryBtn}
                      >
                        <Text style={styles.primaryBtnText}>
                          {alreadyRequested ? '✓ Request Sent' : 'Request Mentorship'}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                );
              })}
            </>
          )}

          {tab === 'tutor' && (
            <View style={styles.card}>
              <Text style={styles.sectionLabel}>AI Learning Assistant</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {['Personalized Study Plan', 'Practice Question', 'Explain Supabase RLS', 'React Native Tips'].map(
                  (q) => (
                    <Pressable
                      key={q}
                      onPress={() =>
                        setTutorReply(
                          answerLearningQuestion({
                            question: q,
                            userSkills,
                            userInterests,
                          })
                        )
                      }
                      style={styles.pill}
                    >
                      <Text style={styles.pillText}>{q}</Text>
                    </Pressable>
                  )
                )}
              </ScrollView>
              <View style={styles.replyBox}>
                <Text style={styles.replyText}>{tutorReply}</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="Ask a learning question…"
                  value={tutorQuestion}
                  onChangeText={setTutorQuestion}
                />
                <Pressable
                  onPress={() => {
                    if (!tutorQuestion.trim()) return;
                    setTutorReply(
                      answerLearningQuestion({
                        question: tutorQuestion,
                        userSkills,
                        userInterests,
                      })
                    );
                    setTutorQuestion('');
                  }}
                  style={styles.askBtn}
                >
                  <Text style={styles.primaryBtnText}>Ask</Text>
                </Pressable>
              </View>
            </View>
          )}
        </ScrollView>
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
  },
  tabRow: { paddingHorizontal: Spacing.xl, gap: 8 },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceMuted,
  },
  pillActive: { backgroundColor: Colors.primary },
  pillText: { fontSize: 12.5, fontWeight: '600', color: Colors.textSecondary },
  pillTextActive: { color: Colors.surface },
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
    letterSpacing: 0.5,
  },
  statsRow: { flexDirection: 'row', gap: 8 },
  statBox: {
    flex: 1,
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.md,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statVal: { fontSize: 20, fontWeight: '800', color: Colors.primary },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badge: { fontSize: 12, fontWeight: '700', color: Colors.primary },
  actionLink: { fontSize: 12.5, fontWeight: '700', color: Colors.primary },
  title: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  input: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  primaryBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 11,
    alignItems: 'center',
  },
  primaryBtnText: { fontSize: 13.5, fontWeight: '700', color: Colors.surface },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: 8,
  },
  replyBox: { backgroundColor: Colors.surfaceMuted, borderRadius: Radii.md, padding: Spacing.md },
  replyText: { fontSize: 13.5, lineHeight: 20, color: Colors.textPrimary },
  askBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
});
