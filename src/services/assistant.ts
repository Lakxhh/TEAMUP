/**
 * Service layer for Step 16 (AI Project Assistant & Intelligent Project Management)
 * and Team Delivery Insights.
 * Uses deterministic DB-grounded intelligence with zero mandatory API cost
 * and optional Edge Function upgradeability.
 */

import {
  extractRequirementsFromText,
  TeamMemberProfileSummary,
} from './matching';
import { supabase } from './supabase';
import { TeamMember } from '../types/teams';

export type PlanTemplate = 'hackathon' | 'product' | 'research';

export type TeamDocType =
  | 'readme'
  | 'technical'
  | 'api'
  | 'summary'
  | 'weekly_report'
  | 'meeting_summary'
  | 'final_report';

export interface MemberWorkload {
  userId: string;
  fullName: string;
  role: string;
  activeTasks: number;
  completedTasks: number;
}

export interface WorkspaceAnalytics {
  totalTasks: number;
  todoTasks: number;
  inProgressTasks: number;
  inReviewTasks: number;
  completedTasks: number;
  overdueTasks: number;
  upcomingTasks: number;
  staleTasks: number;
  unassignedTasks: number;
  completionRate: number;
  totalMilestones: number;
  completedMilestones: number;
  meetingsCount: number;
  openActionItems: number;
  showcasesCount: number;
  showcaseLikes: number;
  memberWorkloads: MemberWorkload[];
  overdueTitles: string[];
  upcomingTitles: string[];
  staleTitles: string[];
}

export interface GeneratedTaskDraft {
  id: string;
  milestoneTitle: string;
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  suggestedRole: string;
  estimatedEffort: string;
  suggestedDeadlineDays: number;
  dependencyNote: string;
}

export interface GeneratedPlanDraft {
  overview: string;
  objectives: string[];
  technologies: string[];
  roles: string[];
  phases: string[];
  milestones: Array<{ title: string; description: string; targetDays: number }>;
  tasks: GeneratedTaskDraft[];
  challenges: string[];
}

export interface UnassignedTaskItem {
  id: string;
  title: string;
  description: string;
  priority: string;
  due_date: string | null;
}

export interface AssigneeRecommendation {
  userId: string;
  fullName: string;
  role: string;
  score: number;
  reason: string;
  activeTasks: number;
}

export interface ProgressRiskReport {
  risks: string[];
  nextActions: string[];
  delayedTasks: string[];
  upcomingDeadlines: string[];
  staleTasks: string[];
}

export interface TeamDocument {
  id: string;
  team_id: string;
  created_by: string;
  doc_type: TeamDocType;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
}

export interface MeetingIntelResult {
  meetingId: string;
  meetingTitle: string;
  discussionPoints: string[];
  decisions: string[];
  actionItems: Array<{ title: string; suggestedOwner: string; dueDays: number }>;
  markdownSummary: string;
}

// ── 1. Live Workspace Analytics & Progress Intelligence ─────────────────────

export async function fetchWorkspaceAnalytics(
  teamId: string,
  members: TeamMember[]
): Promise<{ data: WorkspaceAnalytics | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase is not configured.' };

  const [
    { data: tasks, error: tErr },
    { data: milestones },
    { data: meetings },
    { data: actionItems },
    { data: showcases },
  ] = await Promise.all([
    supabase
      .from('team_tasks')
      .select('id, title, status, assigned_to, due_date, updated_at')
      .eq('team_id', teamId),
    supabase.from('team_milestones').select('id, status').eq('team_id', teamId),
    supabase.from('team_meetings').select('id').eq('team_id', teamId),
    supabase
      .from('meeting_action_items')
      .select('id, is_done')
      .eq('team_id', teamId),
    supabase.from('project_showcases').select('id').eq('team_id', teamId),
  ]);

  if (tErr) return { data: null, error: tErr.message };

  const taskRows = (tasks as any[]) ?? [];
  const now = Date.now();
  const sevenDaysMs = 7 * 86400000;

  let todoTasks = 0;
  let inProgressTasks = 0;
  let inReviewTasks = 0;
  let completedTasks = 0;
  let overdueTasks = 0;
  let upcomingTasks = 0;
  let staleTasks = 0;
  let unassignedTasks = 0;

  const overdueTitles: string[] = [];
  const upcomingTitles: string[] = [];
  const staleTitles: string[] = [];

  const activeByMember = new Map<string, number>();
  const doneByMember = new Map<string, number>();

  for (const t of taskRows) {
    if (t.status === 'todo') todoTasks += 1;
    else if (t.status === 'in_progress') inProgressTasks += 1;
    else if (t.status === 'in_review') inReviewTasks += 1;
    else if (t.status === 'completed') completedTasks += 1;

    if (!t.assigned_to && t.status !== 'completed') {
      unassignedTasks += 1;
    }

    if (t.due_date && t.status !== 'completed') {
      const dueMs = new Date(t.due_date).getTime();
      if (dueMs < now) {
        overdueTasks += 1;
        overdueTitles.push(t.title);
      } else if (dueMs - now <= sevenDaysMs) {
        upcomingTasks += 1;
        upcomingTitles.push(t.title);
      }
    }

    if (
      t.status !== 'completed' &&
      t.updated_at &&
      now - new Date(t.updated_at).getTime() > sevenDaysMs
    ) {
      staleTasks += 1;
      staleTitles.push(t.title);
    }

    if (t.assigned_to) {
      if (t.status === 'completed') {
        doneByMember.set(t.assigned_to, (doneByMember.get(t.assigned_to) ?? 0) + 1);
      } else {
        activeByMember.set(t.assigned_to, (activeByMember.get(t.assigned_to) ?? 0) + 1);
      }
    }
  }

  const totalTasks = taskRows.length;
  const completionRate =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const milestoneRows = (milestones as any[]) ?? [];
  const completedMilestones = milestoneRows.filter((m) => m.status === 'completed').length;

  const showcaseRows = (showcases as any[]) ?? [];
  let showcaseLikes = 0;
  if (showcaseRows.length > 0) {
    const { count } = await supabase
      .from('showcase_likes')
      .select('showcase_id', { count: 'exact', head: true })
      .in(
        'showcase_id',
        showcaseRows.map((s) => s.id)
      );
    showcaseLikes = count ?? 0;
  }

  const memberWorkloads: MemberWorkload[] = members.map((m) => ({
    userId: m.user_id,
    fullName: m.full_name || 'Teammate',
    role: m.role,
    activeTasks: activeByMember.get(m.user_id) ?? 0,
    completedTasks: doneByMember.get(m.user_id) ?? 0,
  }));

  return {
    data: {
      totalTasks,
      todoTasks,
      inProgressTasks,
      inReviewTasks,
      completedTasks,
      overdueTasks,
      upcomingTasks,
      staleTasks,
      unassignedTasks,
      completionRate,
      totalMilestones: milestoneRows.length,
      completedMilestones,
      meetingsCount: ((meetings as any[]) ?? []).length,
      openActionItems: ((actionItems as any[]) ?? []).filter((a) => !a.is_done).length,
      showcasesCount: showcaseRows.length,
      showcaseLikes,
      memberWorkloads,
      overdueTitles,
      upcomingTitles,
      staleTitles,
    },
    error: null,
  };
}

export function analyzeProgressAndRisks(
  teamName: string,
  stats: WorkspaceAnalytics
): ProgressRiskReport {
  const risks: string[] = [];
  const nextActions: string[] = [];

  if (stats.overdueTasks > 0) {
    risks.push(`${stats.overdueTasks} task(s) are past their due date.`);
    nextActions.push(`Triage overdue tasks: ${stats.overdueTitles.slice(0, 2).join(', ')}.`);
  }
  if (stats.unassignedTasks > 0) {
    risks.push(`${stats.unassignedTasks} task(s) have no owner assigned.`);
    nextActions.push('Review unassigned tasks in the Assign tab and approve owners.');
  }
  if (stats.staleTasks > 0) {
    risks.push(`${stats.staleTasks} active task(s) have had no updates for 7+ days.`);
    nextActions.push(`Check status on stale work: ${stats.staleTitles.slice(0, 2).join(', ')}.`);
  }
  if (stats.openActionItems > 0) {
    risks.push(`${stats.openActionItems} meeting action item(s) remain open.`);
    nextActions.push('Convert open meeting action items into tracked tasks.');
  }

  if (risks.length === 0) {
    risks.push(`No schedule or ownership risks detected for ${teamName}.`);
  }
  if (nextActions.length === 0) {
    if (stats.totalTasks === 0) {
      nextActions.push('Use the AI Planner tab to generate your project roadmap and tasks.');
    } else if (stats.inReviewTasks > 0) {
      nextActions.push(`Review and close ${stats.inReviewTasks} task(s) currently in review.`);
    } else {
      nextActions.push('Keep progressing active milestone tasks and publish weekly updates.');
    }
  }

  return {
    risks,
    nextActions,
    delayedTasks: stats.overdueTitles,
    upcomingDeadlines: stats.upcomingTitles,
    staleTasks: stats.staleTitles,
  };
}

// ── 2. AI Project Chat (DB-Grounded, Zero Hallucinations) ───────────────────

export function answerAssistantQuestion(
  question: string,
  teamName: string,
  stats: WorkspaceAnalytics
): string {
  const q = question.toLowerCase();

  if (q.includes('delay') || q.includes('overdue') || q.includes('blocker') || q.includes('risk')) {
    const report = analyzeProgressAndRisks(teamName, stats);
    return (
      `⚠️ Delays & Risks for ${teamName}:\n` +
      report.risks.map((r) => `• ${r}`).join('\n') +
      (report.delayedTasks.length > 0
        ? `\n\nDelayed: ${report.delayedTasks.slice(0, 4).join(', ')}`
        : '')
    );
  }

  if (q.includes('workload') || q.includes('who') || q.includes('balance') || q.includes('skill')) {
    if (stats.memberWorkloads.length === 0) return 'No active team members loaded yet.';
    const lines = stats.memberWorkloads.map(
      (m) => `• ${m.fullName} (${m.role}): ${m.activeTasks} active, ${m.completedTasks} done`
    );
    const lightest = [...stats.memberWorkloads].sort((a, b) => a.activeTasks - b.activeTasks)[0];
    return `👥 Team Capacity & Balance:\n${lines.join('\n')}\n\n💡 ${lightest.fullName} has the most capacity (${lightest.activeTasks} active tasks).`;
  }

  if (q.includes('milestone')) {
    return `🎯 Milestones for ${teamName}: ${stats.completedMilestones} of ${stats.totalMilestones} completed. ${stats.upcomingTasks} task(s) have deadlines in the next 7 days.`;
  }

  if (q.includes('next') || q.includes('improve') || q.includes('recommend')) {
    const report = analyzeProgressAndRisks(teamName, stats);
    return `🎯 Recommended Next Actions for ${teamName}:\n${report.nextActions.map((a) => `• ${a}`).join('\n')}`;
  }

  return (
    `📋 ${teamName} Live Project Status:\n` +
    `• Completion: ${stats.completedTasks}/${stats.totalTasks} tasks (${stats.completionRate}%)\n` +
    `• Pipeline: ${stats.todoTasks} to do · ${stats.inProgressTasks} in progress · ${stats.inReviewTasks} in review\n` +
    `• Deadlines: ${stats.overdueTasks} overdue · ${stats.upcomingTasks} due within 7 days\n` +
    `• Milestones: ${stats.completedMilestones}/${stats.totalMilestones} completed`
  );
}

// ── 3. Editable AI Project Planner & Task Generator ─────────────────────────

export function buildProjectPlanDraft(
  idea: string,
  template: PlanTemplate
): GeneratedPlanDraft {
  const cleanIdea = idea.trim() || 'TeamUp Project';
  const extracted = extractRequirementsFromText(cleanIdea);
  const technologies =
    extracted.skills.length > 0
      ? extracted.skills
      : ['React Native', 'TypeScript', 'Supabase'];
  const roles =
    extracted.roles.length > 0
      ? extracted.roles
      : ['Frontend Dev', 'Backend Dev', 'UI/UX Designer'];

  if (template === 'hackathon') {
    return {
      overview: `Rapid hackathon build for "${cleanIdea}" focused on an end-to-end working MVP and demo.`,
      objectives: [
        'Validate core user workflow with a live prototype',
        'Deliver clean UI and working backend integration',
        'Prepare a compelling 2-minute demo & Showcase entry',
      ],
      technologies,
      roles,
      phases: ['Phase 1: Scope & Architecture', 'Phase 2: Core MVP Build', 'Phase 3: Polish & Demo'],
      milestones: [
        { title: 'Scope & Architecture', description: `Define MVP for ${cleanIdea}`, targetDays: 2 },
        { title: 'Core MVP Build', description: 'End-to-end feature implementation', targetDays: 5 },
        { title: 'Demo & Submission', description: 'QA, demo video & Showcase publish', targetDays: 7 },
      ],
      tasks: [
        {
          id: 't1',
          milestoneTitle: 'Scope & Architecture',
          title: 'Define MVP user flow & data schema',
          description: `Outline core screens and database tables for ${cleanIdea}.`,
          priority: 'high',
          suggestedRole: roles[0] || 'Full-Stack Dev',
          estimatedEffort: '3h',
          suggestedDeadlineDays: 1,
          dependencyNote: 'None',
        },
        {
          id: 't2',
          milestoneTitle: 'Scope & Architecture',
          title: 'Design key UI wireframes & component kit',
          description: 'Create clean mobile-first wireframes for primary user flows.',
          priority: 'high',
          suggestedRole: 'UI/UX Designer',
          estimatedEffort: '4h',
          suggestedDeadlineDays: 2,
          dependencyNote: 'Depends on MVP user flow',
        },
        {
          id: 't3',
          milestoneTitle: 'Core MVP Build',
          title: 'Implement core backend & Supabase integration',
          description: 'Set up tables, RLS policies, and API service functions.',
          priority: 'urgent',
          suggestedRole: 'Backend Dev',
          estimatedEffort: '6h',
          suggestedDeadlineDays: 4,
          dependencyNote: 'Depends on schema',
        },
        {
          id: 't4',
          milestoneTitle: 'Core MVP Build',
          title: 'Build primary mobile screens & state flow',
          description: `Connect UI screens to live data for ${cleanIdea}.`,
          priority: 'high',
          suggestedRole: roles[0] || 'Mobile Dev',
          estimatedEffort: '6h',
          suggestedDeadlineDays: 5,
          dependencyNote: 'Depends on wireframes & backend',
        },
        {
          id: 't5',
          milestoneTitle: 'Demo & Submission',
          title: 'End-to-end device testing & bug fixes',
          description: 'Test auth, edge cases, and mobile responsiveness.',
          priority: 'medium',
          suggestedRole: 'Full-Stack Dev',
          estimatedEffort: '3h',
          suggestedDeadlineDays: 6,
          dependencyNote: 'Depends on MVP screens',
        },
        {
          id: 't6',
          milestoneTitle: 'Demo & Submission',
          title: 'Record demo & publish to TeamUp Showcase',
          description: 'Capture screenshots, outcomes, and team credits.',
          priority: 'medium',
          suggestedRole: 'Product Manager',
          estimatedEffort: '2h',
          suggestedDeadlineDays: 7,
          dependencyNote: 'Depends on QA pass',
        },
      ],
      challenges: [
        'Scope creep under tight hackathon timelines',
        'Integration delays between frontend and backend',
      ],
    };
  }

  if (template === 'research') {
    return {
      overview: `Structured research & experimentation plan for "${cleanIdea}".`,
      objectives: [
        'Establish clear hypothesis and evaluation benchmarks',
        'Run reproducible baseline and proposed experiments',
        'Document findings and publish final report',
      ],
      technologies: technologies.length > 0 ? technologies : ['Python', 'Data Science'],
      roles: ['ML / AI Engineer', 'Data Scientist', 'Product Manager'],
      phases: ['Phase 1: Literature & Data', 'Phase 2: Experiments', 'Phase 3: Paper & Demo'],
      milestones: [
        { title: 'Literature & Dataset Setup', description: 'Review prior work & prepare data', targetDays: 5 },
        { title: 'Experiments & Evaluation', description: 'Run baselines & iterate', targetDays: 12 },
        { title: 'Final Report & Presentation', description: 'Draft findings & charts', targetDays: 18 },
      ],
      tasks: [
        {
          id: 'r1',
          milestoneTitle: 'Literature & Dataset Setup',
          title: 'Summarize 5+ related papers & define metrics',
          description: `Document baselines and evaluation criteria for ${cleanIdea}.`,
          priority: 'high',
          suggestedRole: 'ML / AI Engineer',
          estimatedEffort: '5h',
          suggestedDeadlineDays: 4,
          dependencyNote: 'None',
        },
        {
          id: 'r2',
          milestoneTitle: 'Experiments & Evaluation',
          title: 'Build reproducible baseline pipeline',
          description: 'Implement data preprocessing and baseline model run.',
          priority: 'high',
          suggestedRole: 'Data Scientist',
          estimatedEffort: '8h',
          suggestedDeadlineDays: 10,
          dependencyNote: 'Depends on dataset setup',
        },
        {
          id: 'r3',
          milestoneTitle: 'Final Report & Presentation',
          title: 'Compile results, charts & publish summary',
          description: 'Create final report and publish to TeamUp Showcase.',
          priority: 'medium',
          suggestedRole: 'Product Manager',
          estimatedEffort: '4h',
          suggestedDeadlineDays: 17,
          dependencyNote: 'Depends on experiments',
        },
      ],
      challenges: ['Data quality or cleaning bottlenecks', 'Reproducibility across runs'],
    };
  }

  return {
    overview: `Full product development roadmap for "${cleanIdea}" from discovery to launch.`,
    objectives: [
      'Align team on product specs and architecture',
      'Ship reliable alpha with automated type/RLS checks',
      'Launch and measure early user adoption',
    ],
    technologies,
    roles,
    phases: ['Phase 1: Discovery & Design', 'Phase 2: Alpha Build', 'Phase 3: QA & Launch'],
    milestones: [
      { title: 'Discovery & Design', description: 'Specs, UX, and schema', targetDays: 5 },
      { title: 'Alpha Build', description: 'Core product features', targetDays: 14 },
      { title: 'QA & Launch', description: 'Testing & production release', targetDays: 21 },
    ],
    tasks: [
      {
        id: 'p1',
        milestoneTitle: 'Discovery & Design',
        title: 'Write product spec & architecture diagram',
        description: `Define scope, roles, and API boundaries for ${cleanIdea}.`,
        priority: 'high',
        suggestedRole: 'Product Manager',
        estimatedEffort: '4h',
        suggestedDeadlineDays: 3,
        dependencyNote: 'None',
      },
      {
        id: 'p2',
        milestoneTitle: 'Alpha Build',
        title: 'Implement core services & security policies',
        description: 'Build database migrations, RLS, and service layer.',
        priority: 'urgent',
        suggestedRole: 'Backend Dev',
        estimatedEffort: '10h',
        suggestedDeadlineDays: 10,
        dependencyNote: 'Depends on product spec',
      },
      {
        id: 'p3',
        milestoneTitle: 'Alpha Build',
        title: 'Build interactive mobile screens',
        description: 'Implement responsive UI, loading/error states, and navigation.',
        priority: 'high',
        suggestedRole: 'Mobile Dev',
        estimatedEffort: '10h',
        suggestedDeadlineDays: 14,
        dependencyNote: 'Depends on core services',
      },
      {
        id: 'p4',
        milestoneTitle: 'QA & Launch',
        title: 'Run device QA & publish Showcase portfolio',
        description: 'Verify permissions, edge cases, and publish project outcome.',
        priority: 'medium',
        suggestedRole: 'Full-Stack Dev',
        estimatedEffort: '4h',
        suggestedDeadlineDays: 20,
        dependencyNote: 'Depends on Alpha Build',
      },
    ],
    challenges: ['Balancing feature scope vs launch date', 'Keeping task ownership clear'],
  };
}

export async function saveEditedProjectPlan(params: {
  teamId: string;
  userId: string;
  plan: GeneratedPlanDraft;
}): Promise<{ createdMilestones: number; createdTasks: number; error: string | null }> {
  if (!supabase) {
    return { createdMilestones: 0, createdTasks: 0, error: 'Supabase is not configured.' };
  }

  const milestoneIdMap = new Map<string, string>();
  let createdMilestones = 0;
  let createdTasks = 0;

  for (let i = 0; i < params.plan.milestones.length; i += 1) {
    const m = params.plan.milestones[i];
    const targetDate = new Date(Date.now() + m.targetDays * 86400000)
      .toISOString()
      .slice(0, 10);

    const { data: mRow, error: mErr } = await supabase
      .from('team_milestones')
      .insert({
        team_id: params.teamId,
        created_by: params.userId,
        title: m.title.trim(),
        description: m.description.trim(),
        target_date: targetDate,
        status: i === 0 ? 'in_progress' : 'upcoming',
      })
      .select('id')
      .single();

    if (mErr || !mRow) {
      return {
        createdMilestones,
        createdTasks,
        error: mErr?.message ?? 'Failed to save milestone.',
      };
    }

    milestoneIdMap.set(m.title, (mRow as { id: string }).id);
    createdMilestones += 1;
  }

  const taskRows = params.plan.tasks.map((t) => ({
    team_id: params.teamId,
    milestone_id: milestoneIdMap.get(t.milestoneTitle) ?? null,
    created_by: params.userId,
    title: t.title.trim(),
    description: `${t.description.trim()}\n[Role: ${t.suggestedRole} · Effort: ${t.estimatedEffort} · ${t.dependencyNote}]`,
    priority: t.priority,
    status: 'todo',
    due_date: new Date(Date.now() + t.suggestedDeadlineDays * 86400000)
      .toISOString()
      .slice(0, 10),
  }));

  if (taskRows.length > 0) {
    const { error: tErr } = await supabase.from('team_tasks').insert(taskRows);
    if (tErr) {
      return { createdMilestones, createdTasks, error: tErr.message };
    }
    createdTasks = taskRows.length;
  }

  await supabase.from('team_activity').insert({
    team_id: params.teamId,
    user_id: params.userId,
    activity_type: 'ai_plan_generated',
    description: `Saved AI project plan (${createdMilestones} milestones, ${createdTasks} tasks).`,
  });

  return { createdMilestones, createdTasks, error: null };
}

// ── 4. Smart Task Assignment Suggestions (Lead Approval Required) ───────────

export async function fetchUnassignedTasks(
  teamId: string
): Promise<UnassignedTaskItem[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('team_tasks')
    .select('id, title, description, priority, due_date')
    .eq('team_id', teamId)
    .is('assigned_to', null)
    .neq('status', 'completed')
    .order('created_at', { ascending: false });

  return ((data as any[]) ?? []).map((t) => ({
    id: t.id,
    title: t.title,
    description: t.description ?? '',
    priority: t.priority ?? 'medium',
    due_date: t.due_date ?? null,
  }));
}

export function recommendAssigneesForTask(
  task: UnassignedTaskItem,
  memberProfiles: TeamMemberProfileSummary[],
  analytics: WorkspaceAnalytics
): AssigneeRecommendation[] {
  const req = extractRequirementsFromText(`${task.title} ${task.description}`);
  const activeMap = new Map(
    analytics.memberWorkloads.map((w) => [w.userId, w.activeTasks])
  );

  return memberProfiles
    .map((m) => {
      const activeTasks = activeMap.get(m.user_id) ?? 0;
      const memberSkills = new Set(m.skills.map((s) => s.toLowerCase()));
      const matchedSkills = req.skills.filter((rs) => memberSkills.has(rs.toLowerCase()));
      const roleMatch = req.roles.some(
        (rr) =>
          m.profile_role &&
          (m.profile_role.toLowerCase().includes(rr.toLowerCase()) ||
            rr.toLowerCase().includes(m.profile_role.toLowerCase()))
      );

      let score = 50;
      const reasons: string[] = [];

      if (matchedSkills.length > 0) {
        score += Math.min(30, matchedSkills.length * 15);
        reasons.push(`Skills: ${matchedSkills.join(', ')}`);
      }
      if (roleMatch) {
        score += 15;
        reasons.push(`Role fit (${m.profile_role})`);
      }
      if (activeTasks <= 2) {
        score += 10;
        reasons.push('Light workload');
      } else {
        score -= Math.min(20, (activeTasks - 2) * 5);
      }

      if (m.availability === 'busy') score -= 10;

      return {
        userId: m.user_id,
        fullName: m.full_name,
        role: m.profile_role || m.team_role,
        score: Math.max(20, Math.min(99, score)),
        reason: reasons.length > 0 ? reasons.join(' · ') : `${activeTasks} active task(s)`,
        activeTasks,
      };
    })
    .sort((a, b) => b.score - a.score);
}

export async function approveTaskAssignment(params: {
  taskId: string;
  assigneeId: string;
  assigneeName: string;
  teamId: string;
  actorId: string;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('team_tasks')
    .update({ assigned_to: params.assigneeId, updated_at: new Date().toISOString() })
    .eq('id', params.taskId);

  if (!error) {
    await supabase.from('team_activity').insert({
      team_id: params.teamId,
      user_id: params.actorId,
      activity_type: 'task_assigned',
      description: `Assigned task to ${params.assigneeName} via Smart Assignment.`,
    });
  }
  return { error: error?.message ?? null };
}

// ── 5. Documentation Generator, Weekly Reports & Meeting Intelligence ───────

export function generateDocumentDraft(params: {
  docType: TeamDocType;
  teamName: string;
  projectInfo: string;
  analytics: WorkspaceAnalytics;
}): { title: string; content: string } {
  const { docType, teamName, projectInfo, analytics } = params;
  const dateStr = new Date().toLocaleDateString();

  if (docType === 'weekly_report') {
    return {
      title: `${teamName} — Weekly Report (${dateStr})`,
      content: [
        `# ${teamName} Weekly Progress Report`,
        `Date: ${dateStr}`,
        '',
        `## Summary`,
        `- Completion Rate: ${analytics.completionRate}% (${analytics.completedTasks}/${analytics.totalTasks} tasks)`,
        `- Milestones Completed: ${analytics.completedMilestones}/${analytics.totalMilestones}`,
        '',
        `## Team Contributions`,
        ...analytics.memberWorkloads.map(
          (m) => `- **${m.fullName}** (${m.role}): ${m.completedTasks} completed, ${m.activeTasks} active`
        ),
        '',
        `## Blockers & Upcoming Deadlines`,
        ...(analytics.overdueTitles.length > 0
          ? analytics.overdueTitles.map((t) => `- Overdue: ${t}`)
          : ['- No overdue tasks.']),
        ...(analytics.upcomingTitles.length > 0
          ? analytics.upcomingTitles.map((t) => `- Due within 7 days: ${t}`)
          : []),
      ].join('\n'),
    };
  }

  if (docType === 'api') {
    return {
      title: `${teamName} — API & Data Contract Draft`,
      content: [
        `# ${teamName} API & Schema Reference`,
        '',
        `## Overview`,
        projectInfo || `Backend & data endpoints for ${teamName}.`,
        '',
        `## Core Entities`,
        `- **Profiles & Auth**: Supabase Auth + RLS-protected \`public.profiles\``,
        `- **Team Workspace**: \`teams\`, \`team_tasks\`, \`team_milestones\`, \`team_meetings\``,
        `- **Showcase**: \`project_showcases\`, \`showcase_contributors\`, \`showcase_updates\``,
      ].join('\n'),
    };
  }

  if (docType === 'technical') {
    return {
      title: `${teamName} — Technical Architecture`,
      content: [
        `# ${teamName} Technical Documentation`,
        '',
        `## Architecture`,
        `- Client: React Native + Expo Router + TypeScript`,
        `- Backend: Supabase Postgres + Row Level Security + Storage`,
        '',
        `## Project Scope`,
        projectInfo || `Technical implementation notes for ${teamName}.`,
        '',
        `## Current Progress`,
        `- ${analytics.completedTasks}/${analytics.totalTasks} tasks shipped (${analytics.completionRate}%)`,
      ].join('\n'),
    };
  }

  if (docType === 'final_report') {
    return {
      title: `${teamName} — Final Project Report`,
      content: [
        `# ${teamName} Final Project Report`,
        '',
        `## Overview`,
        projectInfo || `${teamName} project summary and outcomes.`,
        '',
        `## Delivery Metrics`,
        `- Tasks Completed: ${analytics.completedTasks}/${analytics.totalTasks} (${analytics.completionRate}%)`,
        `- Milestones Achieved: ${analytics.completedMilestones}/${analytics.totalMilestones}`,
        `- Meetings Held: ${analytics.meetingsCount}`,
        `- Showcases Published: ${analytics.showcasesCount} (${analytics.showcaseLikes} likes)`,
        '',
        `## Contributors`,
        ...analytics.memberWorkloads.map((m) => `- ${m.fullName} (${m.role})`),
      ].join('\n'),
    };
  }

  return {
    title: `${teamName} — Project README`,
    content: [
      `# ${teamName}`,
      '',
      projectInfo || `Collaborative project built on TeamUp.`,
      '',
      `## Team`,
      ...analytics.memberWorkloads.map((m) => `- ${m.fullName} (${m.role})`),
      '',
      `## Status`,
      `- ${analytics.completedTasks}/${analytics.totalTasks} tasks completed (${analytics.completionRate}%)`,
      `- ${analytics.completedMilestones}/${analytics.totalMilestones} milestones reached`,
    ].join('\n'),
  };
}

export async function extractLatestMeetingIntelligence(
  teamId: string
): Promise<{ data: MeetingIntelResult | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase is not configured.' };

  const { data: meetings, error } = await supabase
    .from('team_meetings')
    .select('id, title, agenda, notes, scheduled_for')
    .eq('team_id', teamId)
    .order('created_at', { ascending: false })
    .limit(1);

  if (error) return { data: null, error: error.message };
  const m = (meetings as any[])?.[0];
  if (!m) return { data: null, error: 'No meetings found for this team yet.' };

  const rawLines = `${m.agenda || ''}\n${m.notes || ''}`
    .split(/\r?\n/)
    .map((l) => l.replace(/^[-*•]\s*/, '').trim())
    .filter(Boolean);

  const decisions = rawLines.filter((l) =>
    /decid|agree|approv|chosen|final|will use/i.test(l)
  );
  const actionLines = rawLines.filter((l) =>
    /todo|action|build|create|fix|send|update|prepare|review/i.test(l)
  );
  const discussionPoints = rawLines.filter(
    (l) => !decisions.includes(l) && !actionLines.includes(l)
  );

  const markdownSummary = [
    `# Meeting Summary: ${m.title}`,
    '',
    `## Key Discussion Points`,
    ...(discussionPoints.length > 0
      ? discussionPoints.map((d) => `- ${d}`)
      : ['- Reviewed project agenda and current progress.']),
    '',
    `## Decisions`,
    ...(decisions.length > 0
      ? decisions.map((d) => `- ${d}`)
      : ['- No explicit decisions recorded in meeting notes.']),
    '',
    `## Action Items`,
    ...(actionLines.length > 0
      ? actionLines.map((a) => `- [ ] ${a}`)
      : ['- [ ] Follow up on next milestone tasks.']),
  ].join('\n');

  return {
    data: {
      meetingId: m.id,
      meetingTitle: m.title,
      discussionPoints,
      decisions,
      actionItems: actionLines.map((a) => ({
        title: a,
        suggestedOwner: 'Team Member',
        dueDays: 3,
      })),
      markdownSummary,
    },
    error: null,
  };
}

export async function fetchTeamDocuments(teamId: string): Promise<TeamDocument[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('team_documents')
    .select('*')
    .eq('team_id', teamId)
    .order('updated_at', { ascending: false });
  return (data as TeamDocument[] | null) ?? [];
}

export async function saveTeamDocument(params: {
  teamId: string;
  userId: string;
  docType: TeamDocType;
  title: string;
  content: string;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.from('team_documents').insert({
    team_id: params.teamId,
    created_by: params.userId,
    doc_type: params.docType,
    title: params.title.trim(),
    content: params.content,
  });
  return { error: error?.message ?? null };
}
