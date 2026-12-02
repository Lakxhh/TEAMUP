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

import { Colors, Radii, Spacing, Typography } from '../../constants/theme';
import {
  analyzeProgressAndRisks,
  answerAssistantQuestion,
  approveTaskAssignment,
  buildProjectPlanDraft,
  extractLatestMeetingIntelligence,
  fetchTeamDocuments,
  fetchUnassignedTasks,
  fetchWorkspaceAnalytics,
  GeneratedPlanDraft,
  generateDocumentDraft,
  PlanTemplate,
  recommendAssigneesForTask,
  saveEditedProjectPlan,
  saveTeamDocument,
  TeamDocType,
  TeamDocument,
  UnassignedTaskItem,
  WorkspaceAnalytics,
} from '../../services/assistant';
import {
  fetchTeamMemberProfilesForMatching,
  TeamMemberProfileSummary,
} from '../../services/matching';
import { TeamMember } from '../../types/teams';

interface Props {
  teamId: string;
  teamName: string;
  userId: string;
  members: TeamMember[];
}

type AssistantMode = 'chat' | 'planner' | 'assign' | 'risks' | 'docs';

const MODES: ReadonlyArray<{ key: AssistantMode; label: string }> = [
  { key: 'chat', label: '🤖 Chat' },
  { key: 'planner', label: '🗺 Planner' },
  { key: 'assign', label: '👤 Assign' },
  { key: 'risks', label: '📊 Risks' },
  { key: 'docs', label: '📄 Docs' },
];

const QUICK_PROMPTS = [
  'What is our current status?',
  'Which tasks are delayed?',
  'What should we work on next?',
  'Who has capacity?',
  'Upcoming milestones?',
];

const TEMPLATES: ReadonlyArray<{ key: PlanTemplate; label: string }> = [
  { key: 'hackathon', label: '⚡ Hackathon' },
  { key: 'product', label: '🚀 Product' },
  { key: 'research', label: '🔬 Research' },
];

const DOC_TYPES: ReadonlyArray<{ key: TeamDocType; label: string }> = [
  { key: 'readme', label: 'README' },
  { key: 'weekly_report', label: 'Weekly Report' },
  { key: 'technical', label: 'Tech Docs' },
  { key: 'api', label: 'API Draft' },
  { key: 'final_report', label: 'Final Report' },
];

export function WorkspaceAssistant({ teamId, teamName, userId, members }: Props) {
  const router = useRouter();
  const [mode, setMode] = useState<AssistantMode>('chat');
  const [analytics, setAnalytics] = useState<WorkspaceAnalytics | null>(null);
  const [memberProfiles, setMemberProfiles] = useState<TeamMemberProfileSummary[]>([]);
  const [unassigned, setUnassigned] = useState<UnassignedTaskItem[]>([]);
  const [docs, setDocs] = useState<TeamDocument[]>([]);
  const [loading, setLoading] = useState(true);

  // Chat state
  const [question, setQuestion] = useState('');
  const [reply, setReply] = useState('');

  // Editable Planner state
  const [idea, setIdea] = useState('');
  const [template, setTemplate] = useState<PlanTemplate>('hackathon');
  const [planDraft, setPlanDraft] = useState<GeneratedPlanDraft | null>(null);
  const [savingPlan, setSavingPlan] = useState(false);

  // Editable Docs & Meeting Summary state
  const [docTitle, setDocTitle] = useState('');
  const [docContent, setDocContent] = useState('');
  const [docType, setDocType] = useState<TeamDocType>('readme');
  const [savingDoc, setSavingDoc] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [aRes, mRes, uList, dList] = await Promise.all([
      fetchWorkspaceAnalytics(teamId, members),
      fetchTeamMemberProfilesForMatching(teamId),
      fetchUnassignedTasks(teamId),
      fetchTeamDocuments(teamId),
    ]);

    if (aRes.data) {
      setAnalytics(aRes.data);
      setReply(answerAssistantQuestion('status', teamName, aRes.data));
    }
    if (!mRes.error) setMemberProfiles(mRes.data);
    setUnassigned(uList);
    setDocs(dList);
    setLoading(false);
  }, [teamId, teamName, members]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAsk = (q: string) => {
    if (!analytics || !q.trim()) return;
    setReply(answerAssistantQuestion(q, teamName, analytics));
    setQuestion('');
  };

  const handleGenerateDraftPlan = () => {
    if (idea.trim().length < 3) {
      Alert.alert('Describe Idea', 'Enter a short project idea first.');
      return;
    }
    setPlanDraft(buildProjectPlanDraft(idea, template));
  };

  const handleSavePlan = async () => {
    if (!planDraft) return;
    setSavingPlan(true);
    const res = await saveEditedProjectPlan({ teamId, userId, plan: planDraft });
    setSavingPlan(false);
    if (res.error) {
      Alert.alert('Error', res.error);
      return;
    }
    setPlanDraft(null);
    setIdea('');
    Alert.alert(
      'Roadmap Saved!',
      `Created ${res.createdMilestones} milestones and ${res.createdTasks} tasks.`
    );
    load();
  };

  const handleApproveAssign = async (
    taskId: string,
    assigneeId: string,
    assigneeName: string
  ) => {
    const res = await approveTaskAssignment({
      taskId,
      assigneeId,
      assigneeName,
      teamId,
      actorId: userId,
    });
    if (res.error) Alert.alert('Error', res.error);
    else {
      Alert.alert('Assigned', `Task assigned to ${assigneeName}.`);
      load();
    }
  };

  const handleGenerateDoc = (type: TeamDocType) => {
    if (!analytics) return;
    setDocType(type);
    const draft = generateDocumentDraft({
      docType: type,
      teamName,
      projectInfo: '',
      analytics,
    });
    setDocTitle(draft.title);
    setDocContent(draft.content);
  };

  const handleExtractMeeting = async () => {
    const res = await extractLatestMeetingIntelligence(teamId);
    if (res.error || !res.data) {
      Alert.alert('Meeting Intelligence', res.error || 'No meeting notes available.');
      return;
    }
    setDocType('meeting_summary');
    setDocTitle(`Summary: ${res.data.meetingTitle}`);
    setDocContent(res.data.markdownSummary);
  };

  const handleSaveDoc = async () => {
    if (docTitle.trim().length < 2 || !docContent.trim()) {
      Alert.alert('Missing fields', 'Generate or enter a document title and content.');
      return;
    }
    setSavingDoc(true);
    const res = await saveTeamDocument({
      teamId,
      userId,
      docType,
      title: docTitle,
      content: docContent,
    });
    setSavingDoc(false);
    if (res.error) Alert.alert('Error', res.error);
    else {
      Alert.alert('Saved!', 'Document saved to Team Documents.');
      load();
    }
  };

  if (loading || !analytics) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  const riskReport = analyzeProgressAndRisks(teamName, analytics);

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {/* 5-Mode Bar */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.modeRow}
      >
        {MODES.map((m) => (
          <Pressable
            key={m.key}
            onPress={() => setMode(m.key)}
            style={[styles.modePill, mode === m.key && styles.modePillActive]}
          >
            <Text style={[styles.modeText, mode === m.key && styles.modeTextActive]}>
              {m.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* 1. AI PROJECT CHAT */}
      {mode === 'chat' && (
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>AI Project Chat (Live DB Grounded)</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {QUICK_PROMPTS.map((p) => (
              <Pressable key={p} onPress={() => handleAsk(p)} style={styles.promptChip}>
                <Text style={styles.promptChipText}>{p}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <View style={styles.replyBox}>
            <Text style={styles.replyText}>{reply}</Text>
          </View>
          <View style={styles.askRow}>
            <TextInput
              style={styles.askInput}
              placeholder="Ask about tasks, delays, milestones…"
              placeholderTextColor={Colors.textMuted}
              value={question}
              onChangeText={setQuestion}
              onSubmitEditing={() => handleAsk(question)}
            />
            <Pressable onPress={() => handleAsk(question)} style={styles.askBtn}>
              <Text style={styles.askBtnText}>Ask</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* 2. EDITABLE AI PROJECT PLANNER */}
      {mode === 'planner' && (
        <>
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>AI Project Planner</Text>
            <View style={styles.chipsWrap}>
              {TEMPLATES.map((t) => (
                <Pressable
                  key={t.key}
                  onPress={() => setTemplate(t.key)}
                  style={[styles.tplChip, template === t.key && styles.tplChipActive]}
                >
                  <Text style={[styles.tplText, template === t.key && styles.tplTextActive]}>
                    {t.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              style={[styles.input, { minHeight: 70 }]}
              placeholder="Describe your project idea (e.g. Campus ride-sharing app with live map)…"
              placeholderTextColor={Colors.textMuted}
              value={idea}
              onChangeText={setIdea}
              multiline
              textAlignVertical="top"
            />
            <Pressable onPress={handleGenerateDraftPlan} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>✨ Generate Editable Plan</Text>
            </Pressable>
          </View>

          {planDraft && (
            <View style={styles.card}>
              <Text style={styles.sectionLabel}>Review & Edit Plan Before Saving</Text>
              <Text style={Typography.body}>{planDraft.overview}</Text>
              <Text style={Typography.caption}>
                Tech: {planDraft.technologies.join(', ')} · Roles: {planDraft.roles.join(', ')}
              </Text>

              <Text style={styles.subTitle}>Tasks ({planDraft.tasks.length})</Text>
              {planDraft.tasks.map((t, idx) => (
                <View key={t.id} style={styles.draftRow}>
                  <TextInput
                    style={styles.draftInput}
                    value={t.title}
                    onChangeText={(txt) =>
                      setPlanDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              tasks: prev.tasks.map((x, i) =>
                                i === idx ? { ...x, title: txt } : x
                              ),
                            }
                          : prev
                      )
                    }
                  />
                  <View style={styles.rowBetween}>
                    <Text style={Typography.caption}>
                      {t.milestoneTitle} · {t.suggestedRole} · {t.estimatedEffort} · Due +
                      {t.suggestedDeadlineDays}d
                    </Text>
                    <Pressable
                      onPress={() =>
                        setPlanDraft((prev) =>
                          prev
                            ? {
                                ...prev,
                                tasks: prev.tasks.filter((_, i) => i !== idx),
                              }
                            : prev
                        )
                      }
                    >
                      <Text style={{ color: '#DC2626', fontSize: 12, fontWeight: '700' }}>
                        Remove
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ))}

              <Pressable
                onPress={handleSavePlan}
                disabled={savingPlan}
                style={styles.primaryBtn}
              >
                {savingPlan ? (
                  <ActivityIndicator color={Colors.surface} />
                ) : (
                  <Text style={styles.primaryBtnText}>Save Milestones & Tasks</Text>
                )}
              </Pressable>
            </View>
          )}
        </>
      )}

      {/* 3. SMART TASK ASSIGNMENT SUGGESTIONS */}
      {mode === 'assign' && (
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>
            Smart Task Assignment ({unassigned.length} Unassigned)
          </Text>
          <Text style={Typography.caption}>
            Recommendations require your explicit approval before assigning.
          </Text>
          {unassigned.length === 0 ? (
            <Text style={Typography.body}>All active tasks currently have owners!</Text>
          ) : (
            unassigned.slice(0, 8).map((task) => {
              const recs = recommendAssigneesForTask(task, memberProfiles, analytics);
              const top = recs[0];
              return (
                <View key={task.id} style={styles.draftRow}>
                  <Text style={styles.memberName}>{task.title}</Text>
                  {top ? (
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1 }}>
                        <Text style={Typography.caption}>
                          Suggested: {top.fullName} ({top.score}/100)
                        </Text>
                        <Text style={Typography.caption}>{top.reason}</Text>
                      </View>
                      <Pressable
                        onPress={() =>
                          handleApproveAssign(task.id, top.userId, top.fullName)
                        }
                        style={styles.approveBtn}
                      >
                        <Text style={styles.approveBtnText}>Approve & Assign</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              );
            })
          )}
        </View>
      )}

      {/* 4. PROGRESS INTELLIGENCE, RISKS & TEAM INSIGHTS */}
      {mode === 'risks' && (
        <>
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Delivery Velocity</Text>
            <View style={styles.rowBetween}>
              <Text style={styles.bigMetric}>{analytics.completionRate}%</Text>
              <Text style={Typography.caption}>
                {analytics.completedTasks}/{analytics.totalTasks} tasks ·{' '}
                {analytics.completedMilestones}/{analytics.totalMilestones} milestones
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${analytics.completionRate}%` }]} />
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Detected Risks & Next Actions</Text>
            {riskReport.risks.map((r) => (
              <Text key={r} style={styles.riskLine}>
                ⚠️ {r}
              </Text>
            ))}
            {riskReport.nextActions.map((a) => (
              <Text key={a} style={styles.actionLine}>
                🎯 {a}
              </Text>
            ))}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Member Workload</Text>
            {analytics.memberWorkloads.map((m) => (
              <View key={m.userId} style={styles.memberRow}>
                <Text style={[styles.memberName, { flex: 1 }]}>{m.fullName}</Text>
                <Text style={Typography.caption}>
                  ✅ {m.completedTasks} done · ⏳ {m.activeTasks} active
                </Text>
              </View>
            ))}
          </View>
        </>
      )}

      {/* 5. DOCUMENTATION GENERATOR, WEEKLY REPORTS & MEETING SUMMARY */}
      {mode === 'docs' && (
        <>
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Docs, Weekly Reports & Meeting Notes</Text>
            <View style={styles.chipsWrap}>
              {DOC_TYPES.map((d) => (
                <Pressable
                  key={d.key}
                  onPress={() => handleGenerateDoc(d.key)}
                  style={styles.promptChip}
                >
                  <Text style={styles.promptChipText}>+ {d.label}</Text>
                </Pressable>
              ))}
              <Pressable onPress={handleExtractMeeting} style={styles.promptChip}>
                <Text style={styles.promptChipText}>🎙 Meeting Summary</Text>
              </Pressable>
            </View>

            <TextInput
              style={styles.input}
              placeholder="Document Title"
              value={docTitle}
              onChangeText={setDocTitle}
            />
            <TextInput
              style={[styles.input, { minHeight: 140 }]}
              placeholder="Generated markdown draft (editable before saving)…"
              value={docContent}
              onChangeText={setDocContent}
              multiline
              textAlignVertical="top"
            />
            <Pressable
              onPress={handleSaveDoc}
              disabled={savingDoc}
              style={styles.primaryBtn}
            >
              {savingDoc ? (
                <ActivityIndicator color={Colors.surface} />
              ) : (
                <Text style={styles.primaryBtnText}>Save to Team Documents</Text>
              )}
            </Pressable>
          </View>

          {docs.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.sectionLabel}>Saved Team Documents ({docs.length})</Text>
              {docs.map((d) => (
                <Pressable
                  key={d.id}
                  onPress={() => {
                    setDocType(d.doc_type);
                    setDocTitle(d.title);
                    setDocContent(d.content);
                  }}
                  style={styles.draftRow}
                >
                  <Text style={styles.memberName}>{d.title}</Text>
                  <Text style={Typography.caption}>
                    {d.doc_type.replace('_', ' ')} · {new Date(d.updated_at).toLocaleDateString()}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          <Pressable
            onPress={() =>
              router.push({ pathname: '/showcase/create', params: { teamId } })
            }
            style={styles.secondaryBtn}
          >
            <Text style={styles.secondaryBtnText}>🚀 Draft Team Project Showcase ›</Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: Spacing.xl, gap: Spacing.md, paddingBottom: 60 },
  modeRow: { gap: 8 },
  modePill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceMuted,
  },
  modePillActive: { backgroundColor: Colors.primary },
  modeText: { fontSize: 12.5, fontWeight: '600', color: Colors.textSecondary },
  modeTextActive: { color: Colors.surface },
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
  subTitle: { fontSize: 13, fontWeight: '700', color: Colors.textPrimary, marginTop: 4 },
  chipsRow: { gap: 8 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  promptChip: {
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.full,
  },
  promptChipText: { fontSize: 12, fontWeight: '700', color: Colors.primary },
  replyBox: { backgroundColor: Colors.surfaceMuted, borderRadius: Radii.md, padding: Spacing.md },
  replyText: { fontSize: 13.5, lineHeight: 20, color: Colors.textPrimary },
  askRow: { flexDirection: 'row', gap: 8 },
  askInput: {
    flex: 1,
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  askBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  askBtnText: { fontSize: 13.5, fontWeight: '700', color: Colors.surface },
  tplChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceMuted,
  },
  tplChipActive: { backgroundColor: Colors.primary },
  tplText: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary },
  tplTextActive: { color: Colors.surface },
  input: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  primaryBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: { fontSize: 14, fontWeight: '700', color: Colors.surface },
  secondaryBtn: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.primary,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryBtnText: { fontSize: 14, fontWeight: '700', color: Colors.primary },
  draftRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: 8,
    gap: 4,
  },
  draftInput: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 13.5,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  approveBtn: {
    backgroundColor: '#ECFDF5',
    borderRadius: Radii.md,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  approveBtnText: { fontSize: 12, fontWeight: '700', color: '#059669' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  bigMetric: { fontSize: 26, fontWeight: '800', color: Colors.primary },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.surfaceMuted,
    overflow: 'hidden',
  },
  progressFill: { height: 8, backgroundColor: '#059669' },
  riskLine: { fontSize: 13, color: '#B45309' },
  actionLine: { fontSize: 13, color: '#065F46' },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: 8,
  },
  memberName: { fontSize: 14, fontWeight: '600', color: Colors.textPrimary },
});
