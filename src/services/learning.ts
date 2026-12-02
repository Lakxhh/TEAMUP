/**
 * Service layer for Step 17: Full Learning & Skill Development Hub.
 * Covers Learning Paths, Server-Graded Skill Assessments, Practical Challenges,
 * Team Learning Goals, Mentorship, and AI Learning Assistant.
 */

import { createNotification } from './notifications';
import { PickedMedia, uploadToBucket } from './storage';
import { supabase } from './supabase';

export interface LearningModule {
  id: string;
  title: string;
  summary: string;
  exercise: string;
  resourceUrl?: string;
}

export interface LearningPathItem {
  id: string;
  title: string;
  skill_tag: string;
  level: 'beginner' | 'intermediate' | 'advanced';
  kind: 'track' | 'challenge' | 'guide';
  summary: string;
  url: string;
  duration: string;
  estimated_minutes: number;
  prerequisites: string[];
  modules: LearningModule[];
  my_status: 'none' | 'saved' | 'in_progress' | 'completed';
  completed_modules: string[];
}

export interface AssessmentQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface SkillAssessment {
  id: string;
  skill_tag: string;
  title: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  pass_score: number;
  time_limit_minutes: number;
  questions: AssessmentQuestion[];
}

export interface AssessmentAttempt {
  id: string;
  assessment_id: string;
  score: number;
  passed: boolean;
  created_at: string;
  assessment_title?: string;
  skill_tag?: string;
}

export interface PracticalChallenge {
  id: string;
  title: string;
  skill_tag: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  prompt: string;
  deliverable_hint: string;
  my_submission?: {
    id: string;
    status: string;
    repo_url: string;
    demo_url: string;
    explanation: string;
  } | null;
}

export interface TeamLearningGoal {
  id: string;
  team_id: string;
  title: string;
  skill_tag: string;
  resource_url: string;
  status: 'active' | 'completed';
  created_at: string;
}

export interface MentorProfile {
  user_id: string;
  full_name: string;
  role: string;
  expertise: string[];
  bio: string;
  availability: string;
  is_active: boolean;
}

export interface MentorshipRequest {
  id: string;
  mentor_id: string;
  learner_id: string;
  skill_tag: string;
  goal: string;
  status: 'pending' | 'accepted' | 'declined';
  created_at: string;
  peer_name?: string;
}

export interface UserLearningPortfolio {
  completedPaths: string[];
  passedAssessments: Array<{ title: string; skill_tag: string; score: number }>;
  completedChallenges: number;
  isMentor: boolean;
}

// ── 1. Learning Paths & Lesson Progress ─────────────────────────────────────

export async function fetchLearningPaths(
  userId?: string
): Promise<{ data: LearningPathItem[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };

  const [{ data: rows, error }, progRes] = await Promise.all([
    supabase
      .from('learning_resources')
      .select('*')
      .order('is_path', { ascending: false })
      .order('created_at', { ascending: true }),
    userId
      ? supabase
          .from('user_learning_progress')
          .select('resource_id, status, completed_modules')
          .eq('user_id', userId)
      : Promise.resolve({ data: [] }),
  ]);

  if (error) return { data: [], error: error.message };

  const progMap = new Map<
    string,
    { status: 'saved' | 'in_progress' | 'completed'; completed_modules: string[] }
  >();
  for (const p of (progRes.data as any[] | null) ?? []) {
    progMap.set(p.resource_id, {
      status: p.status,
      completed_modules: p.completed_modules ?? [],
    });
  }

  return {
    data: ((rows as any[]) ?? []).map((r) => {
      const prog = progMap.get(r.id);
      return {
        id: r.id,
        title: r.title,
        skill_tag: r.skill_tag,
        level: r.level,
        kind: r.kind,
        summary: r.summary ?? '',
        url: r.url ?? '',
        duration: r.duration ?? '45 min',
        estimated_minutes: r.estimated_minutes ?? 45,
        prerequisites: r.prerequisites ?? [],
        modules: Array.isArray(r.modules) ? r.modules : [],
        my_status: prog?.status ?? 'none',
        completed_modules: prog?.completed_modules ?? [],
      };
    }),
    error: null,
  };
}

export async function fetchLearningPathById(
  id: string,
  userId?: string
): Promise<{ data: LearningPathItem | null; error: string | null }> {
  const res = await fetchLearningPaths(userId);
  if (res.error) return { data: null, error: res.error };
  return { data: res.data.find((p) => p.id === id) ?? null, error: null };
}

export async function toggleLearningModule(params: {
  userId: string;
  resourceId: string;
  moduleId: string;
  currentCompleted: string[];
  totalModules: number;
}): Promise<{ nextCompleted: string[]; nextStatus: 'in_progress' | 'completed'; error: string | null }> {
  if (!supabase) {
    return { nextCompleted: params.currentCompleted, nextStatus: 'in_progress', error: 'Supabase is not configured.' };
  }

  const exists = params.currentCompleted.includes(params.moduleId);
  const nextCompleted = exists
    ? params.currentCompleted.filter((m) => m !== params.moduleId)
    : [...params.currentCompleted, params.moduleId];

  const nextStatus: 'in_progress' | 'completed' =
    params.totalModules > 0 && nextCompleted.length >= params.totalModules
      ? 'completed'
      : 'in_progress';

  const { error } = await supabase.from('user_learning_progress').upsert(
    {
      user_id: params.userId,
      resource_id: params.resourceId,
      completed_modules: nextCompleted,
      status: nextStatus,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,resource_id' }
  );

  return { nextCompleted, nextStatus, error: error?.message ?? null };
}

// ── 2. Skill Assessments (Server-Side Scoring) ──────────────────────────────

export async function fetchAssessments(): Promise<SkillAssessment[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('skill_assessments')
    .select('*')
    .order('created_at', { ascending: true });
  return ((data as any[]) ?? []).map((a) => ({
    id: a.id,
    skill_tag: a.skill_tag,
    title: a.title,
    difficulty: a.difficulty,
    pass_score: a.pass_score ?? 70,
    time_limit_minutes: a.time_limit_minutes ?? 10,
    questions: Array.isArray(a.questions) ? a.questions : [],
  }));
}

export async function fetchMyAttempts(userId: string): Promise<AssessmentAttempt[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('assessment_attempts')
    .select('id, assessment_id, score, passed, created_at, skill_assessments(title, skill_tag)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  return ((data as any[]) ?? []).map((r) => ({
    id: r.id,
    assessment_id: r.assessment_id,
    score: r.score,
    passed: Boolean(r.passed),
    created_at: r.created_at,
    assessment_title: r.skill_assessments?.title ?? 'Assessment',
    skill_tag: r.skill_assessments?.skill_tag ?? '',
  }));
}

export async function submitAssessmentAttempt(
  assessmentId: string,
  answers: number[]
): Promise<{ score: number; passed: boolean; error: string | null }> {
  if (!supabase) return { score: 0, passed: false, error: 'Supabase is not configured.' };
  const { data, error } = await supabase.rpc('submit_assessment_attempt', {
    p_assessment_id: assessmentId,
    p_answers: answers,
  });
  if (error) return { score: 0, passed: false, error: error.message };
  const row = ((data as any[]) ?? [])[0];
  return {
    score: Number(row?.score ?? 0),
    passed: Boolean(row?.passed),
    error: null,
  };
}

// ── 3. Practical Challenges & Submissions ───────────────────────────────────

export async function fetchPracticalChallenges(
  userId?: string
): Promise<PracticalChallenge[]> {
  if (!supabase) return [];
  const [{ data: challenges }, subsRes] = await Promise.all([
    supabase.from('learning_challenges').select('*').order('created_at', { ascending: true }),
    userId
      ? supabase.from('challenge_submissions').select('*').eq('user_id', userId)
      : Promise.resolve({ data: [] }),
  ]);

  const subMap = new Map<string, any>();
  for (const s of (subsRes.data as any[] | null) ?? []) {
    subMap.set(s.challenge_id, s);
  }

  return ((challenges as any[]) ?? []).map((c) => {
    const sub = subMap.get(c.id);
    return {
      id: c.id,
      title: c.title,
      skill_tag: c.skill_tag,
      difficulty: c.difficulty,
      prompt: c.prompt,
      deliverable_hint: c.deliverable_hint ?? '',
      my_submission: sub
        ? {
            id: sub.id,
            status: sub.status,
            repo_url: sub.repo_url ?? '',
            demo_url: sub.demo_url ?? '',
            explanation: sub.explanation ?? '',
          }
        : null,
    };
  });
}

export async function submitPracticalChallenge(params: {
  challengeId: string;
  userId: string;
  repoUrl?: string;
  demoUrl?: string;
  explanation: string;
  file?: PickedMedia | null;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };

  let filePath = '';
  if (params.file) {
    const clean = params.file.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const up = await uploadToBucket({
      bucket: 'learning-submissions',
      path: `${params.userId}/${params.challengeId}_${Date.now()}_${clean}`,
      uri: params.file.uri,
      mimeType: params.file.mimeType,
    });
    if (up.error) return { error: up.error };
    filePath = up.path ?? '';
  }

  const { error } = await supabase.from('challenge_submissions').upsert(
    {
      challenge_id: params.challengeId,
      user_id: params.userId,
      repo_url: (params.repoUrl ?? '').trim(),
      demo_url: (params.demoUrl ?? '').trim(),
      file_path: filePath,
      explanation: params.explanation.trim(),
      status: 'submitted',
    },
    { onConflict: 'challenge_id,user_id' }
  );

  return { error: error?.message ?? null };
}

// ── 4. Team Learning Goals ──────────────────────────────────────────────────

export async function fetchTeamLearningGoals(
  teamId: string
): Promise<TeamLearningGoal[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('team_learning_goals')
    .select('*')
    .eq('team_id', teamId)
    .order('created_at', { ascending: false });
  return (data as TeamLearningGoal[] | null) ?? [];
}

export async function createTeamLearningGoal(params: {
  teamId: string;
  userId: string;
  title: string;
  skillTag: string;
  resourceUrl?: string;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.from('team_learning_goals').insert({
    team_id: params.teamId,
    created_by: params.userId,
    title: params.title.trim(),
    skill_tag: params.skillTag.trim() || 'General',
    resource_url: (params.resourceUrl ?? '').trim(),
  });
  return { error: error?.message ?? null };
}

export async function toggleTeamLearningGoal(
  goalId: string,
  nextStatus: 'active' | 'completed'
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('team_learning_goals')
    .update({ status: nextStatus })
    .eq('id', goalId);
  return { error: error?.message ?? null };
}

// ── 5. Mentorship System ────────────────────────────────────────────────────

export async function fetchMentors(): Promise<MentorProfile[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('mentorship_profiles')
    .select('user_id, expertise, bio, availability, is_active, profile:profiles!mentorship_profiles_user_id_fkey(full_name, role)')
    .eq('is_active', true)
    .order('updated_at', { ascending: false });

  return ((data as any[]) ?? []).map((m) => ({
    user_id: m.user_id,
    full_name: m.profile?.full_name ?? 'Mentor',
    role: m.profile?.role ?? 'Experienced Builder',
    expertise: m.expertise ?? [],
    bio: m.bio ?? '',
    availability: m.availability ?? 'Weekends',
    is_active: Boolean(m.is_active),
  }));
}

export async function upsertMyMentorProfile(params: {
  userId: string;
  expertise: string[];
  bio: string;
  availability: string;
  isActive: boolean;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.from('mentorship_profiles').upsert(
    {
      user_id: params.userId,
      expertise: params.expertise,
      bio: params.bio.trim(),
      availability: params.availability.trim() || 'Weekends',
      is_active: params.isActive,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
  return { error: error?.message ?? null };
}

export async function sendMentorshipRequest(params: {
  mentorId: string;
  learnerId: string;
  skillTag: string;
  goal: string;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.from('mentorship_requests').upsert(
    {
      mentor_id: params.mentorId,
      learner_id: params.learnerId,
      skill_tag: params.skillTag.trim(),
      goal: params.goal.trim(),
      status: 'pending',
    },
    { onConflict: 'mentor_id,learner_id' }
  );
  if (!error) {
    await createNotification({
      userId: params.mentorId,
      teamId: null,
      type: 'mentorship_request',
      title: 'New Mentorship Request 🎓',
      body: params.goal.trim() || `Someone requested mentorship in ${params.skillTag}`,
      referenceId: params.learnerId,
    });
  }
  return { error: error?.message ?? null };
}

export async function fetchMyMentorshipRequests(
  userId: string
): Promise<{ incoming: MentorshipRequest[]; outgoing: MentorshipRequest[] }> {
  if (!supabase) return { incoming: [], outgoing: [] };
  const [{ data: inc }, { data: out }] = await Promise.all([
    supabase
      .from('mentorship_requests')
      .select('*, learner:profiles!mentorship_requests_learner_id_fkey(full_name)')
      .eq('mentor_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('mentorship_requests')
      .select('*, mentor:profiles!mentorship_requests_mentor_id_fkey(full_name)')
      .eq('learner_id', userId)
      .order('created_at', { ascending: false }),
  ]);

  return {
    incoming: ((inc as any[]) ?? []).map((r) => ({
      id: r.id,
      mentor_id: r.mentor_id,
      learner_id: r.learner_id,
      skill_tag: r.skill_tag ?? '',
      goal: r.goal ?? '',
      status: r.status,
      created_at: r.created_at,
      peer_name: r.learner?.full_name ?? 'Learner',
    })),
    outgoing: ((out as any[]) ?? []).map((r) => ({
      id: r.id,
      mentor_id: r.mentor_id,
      learner_id: r.learner_id,
      skill_tag: r.skill_tag ?? '',
      goal: r.goal ?? '',
      status: r.status,
      created_at: r.created_at,
      peer_name: r.mentor?.full_name ?? 'Mentor',
    })),
  };
}

export async function respondMentorshipRequest(
  requestId: string,
  status: 'accepted' | 'declined'
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('mentorship_requests')
    .update({ status })
    .eq('id', requestId);
  return { error: error?.message ?? null };
}

// ── 6. AI Learning Assistant & Profile Learning Portfolio ───────────────────

export function answerLearningQuestion(params: {
  question: string;
  userSkills: string[];
  userInterests: string[];
}): string {
  const q = params.question.toLowerCase();
  if (q.includes('study plan') || q.includes('roadmap') || q.includes('plan')) {
    const focus = params.userInterests[0] || 'React Native & TypeScript';
    return (
      `📚 Personalized 2-Week Study Plan (${focus}):\n` +
      `• Days 1–3: Complete Module 1 & 2 of the matching Learning Path.\n` +
      `• Days 4–6: Take the Skill Assessment quiz (target 70%+).\n` +
      `• Days 7–10: Build & submit a Practical Challenge.\n` +
      `• Days 11–14: Join a TeamUp project or Hackathon to apply it live!`
    );
  }
  if (q.includes('practice') || q.includes('question')) {
    return (
      `📝 Quick Practice Question:\n` +
      `Why do we use Supabase Row Level Security (RLS) instead of filtering only in the React Native client?\n\n` +
      `Answer: Client code can be inspected or bypassed; RLS enforces authorization directly in PostgreSQL on every row.`
    );
  }
  if (q.includes('rls') || q.includes('supabase') || q.includes('security')) {
    return `🔐 Row Level Security (RLS) attaches SQL rules to a table (e.g., \`auth.uid() = user_id\`), ensuring every query from the app can only read or write authorized rows.`;
  }
  if (q.includes('react native') || q.includes('expo')) {
    return `📱 React Native + Expo Tip: Keep components small, use \`FlatList\` for long lists, and always check \`npx tsc --noEmit\` after editing services or routes.`;
  }
  return (
    `🎓 Learning Tutor:\n` +
    `Based on your skills (${params.userSkills.slice(0, 3).join(', ') || 'getting started'}), try completing a Learning Path module, passing a Skill Assessment (70%+), and shipping one Practical Challenge to boost your TeamUp profile!`
  );
}

export async function fetchUserLearningPortfolio(
  userId: string
): Promise<UserLearningPortfolio> {
  if (!supabase) {
    return {
      completedPaths: [],
      passedAssessments: [],
      completedChallenges: 0,
      isMentor: false,
    };
  }

  const [{ data: prog }, { data: attempts }, { count: challCount }, { data: mentor }] =
    await Promise.all([
      supabase
        .from('user_learning_progress')
        .select('status, learning_resources(title)')
        .eq('user_id', userId)
        .eq('status', 'completed'),
      supabase
        .from('assessment_attempts')
        .select('score, passed, skill_assessments(title, skill_tag)')
        .eq('user_id', userId)
        .eq('passed', true),
      supabase
        .from('challenge_submissions')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId),
      supabase
        .from('mentorship_profiles')
        .select('is_active')
        .eq('user_id', userId)
        .maybeSingle(),
    ]);

  const seenAssess = new Set<string>();
  const passedAssessments: Array<{ title: string; skill_tag: string; score: number }> = [];
  for (const a of (attempts as any[] | null) ?? []) {
    const title = a.skill_assessments?.title ?? 'Assessment';
    if (seenAssess.has(title)) continue;
    seenAssess.add(title);
    passedAssessments.push({
      title,
      skill_tag: a.skill_assessments?.skill_tag ?? '',
      score: a.score,
    });
  }

  return {
    completedPaths: ((prog as any[]) ?? []).map(
      (p) => p.learning_resources?.title ?? 'Learning Path'
    ),
    passedAssessments,
    completedChallenges: challCount ?? 0,
    isMentor: Boolean((mentor as any)?.is_active),
  };
}
