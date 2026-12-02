/**
 * Service layer for Step 18: Advanced Analytics & Insights Dashboard.
 * Computes data-grounded metrics, trends, AI bottleneck insights, and CSV/text exports.
 */

import { fetchPersonalAnalytics, PersonalAnalytics } from './growth';
import { fetchUserLearningPortfolio, UserLearningPortfolio } from './learning';
import { fetchUserReputation } from './reputation';
import { supabase } from './supabase';
import { TeamMember } from '../types/teams';

export type TimeframeKey = '7d' | '30d' | '1y' | 'all';

export const TIMEFRAMES: ReadonlyArray<{ key: TimeframeKey; label: string; days: number }> = [
  { key: '7d', label: '7D', days: 7 },
  { key: '30d', label: '30D', days: 30 },
  { key: '1y', label: '1Y', days: 365 },
  { key: 'all', label: 'All', days: 0 },
];

export interface TrendBucket {
  label: string;
  count: number;
}

export interface ActivityItem {
  id: string;
  description: string;
  created_at: string;
}

export interface PersonalAdvancedAnalytics {
  summary: PersonalAnalytics;
  learning: UserLearningPortfolio;
  reputationScore: number;
  badgesCount: number;
  avgCompletionLabel: string;
  completionTrend: TrendBucket[];
  recentActivity: ActivityItem[];
}

export interface TeamAdvancedAnalytics {
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  overdueTasks: number;
  completionPct: number;
  avgCompletionLabel: string;
  totalMilestones: number;
  doneMilestones: number;
  messagesCount: number;
  meetingsCount: number;
  showcasesCount: number;
  completionTrend: TrendBucket[];
  memberStats: Array<{
    userId: string;
    fullName: string;
    role: string;
    completed: number;
    active: number;
  }>;
  recentActivity: ActivityItem[];
  aiInsights: string[];
}

export function computeAvgCompletionLabel(
  tasks: Array<{ status: string; created_at: string; updated_at: string }>
): string {
  const completed = tasks.filter(
    (t) => t.status === 'completed' && t.created_at && t.updated_at
  );
  if (completed.length < 2) return 'N/A';

  let totalHours = 0;
  for (const t of completed) {
    const diffMs = Math.max(
      0,
      new Date(t.updated_at).getTime() - new Date(t.created_at).getTime()
    );
    totalHours += diffMs / 3600000;
  }
  const avgHrs = totalHours / completed.length;
  if (avgHrs < 24) return `${avgHrs.toFixed(1)}h`;
  return `${(avgHrs / 24).toFixed(1)}d`;
}

export function computeTrendBuckets(
  isoDates: string[],
  timeframe: TimeframeKey
): TrendBucket[] {
  const bucketCount = timeframe === '7d' ? 7 : timeframe === '30d' ? 4 : 6;
  const bucketDays = timeframe === '7d' ? 1 : timeframe === '30d' ? 7 : 30;
  const now = Date.now();
  const buckets: TrendBucket[] = [];

  for (let i = bucketCount - 1; i >= 0; i -= 1) {
    const endMs = now - i * bucketDays * 86400000;
    const startMs = endMs - bucketDays * 86400000;
    const d = new Date(endMs);
    const label =
      timeframe === '7d'
        ? `${d.getMonth() + 1}/${d.getDate()}`
        : timeframe === '30d'
          ? `W${bucketCount - i}`
          : d.toLocaleString('en-US', { month: 'short' });

    const count = isoDates.filter((iso) => {
      const ms = new Date(iso).getTime();
      return ms >= startMs && ms <= endMs;
    }).length;

    buckets.push({ label, count });
  }

  return buckets;
}

export async function fetchPersonalAdvancedAnalytics(
  userId: string,
  timeframe: TimeframeKey
): Promise<{ data: PersonalAdvancedAnalytics | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase is not configured.' };

  const days = TIMEFRAMES.find((t) => t.key === timeframe)?.days ?? 0;
  const cutoffIso =
    days > 0
      ? new Date(Date.now() - days * 86400000).toISOString()
      : '1970-01-01T00:00:00.000Z';

  const [sumRes, learning, repRes, tasksRes, actRes] = await Promise.all([
    fetchPersonalAnalytics(userId),
    fetchUserLearningPortfolio(userId),
    fetchUserReputation(userId),
    supabase
      .from('team_tasks')
      .select('status, created_at, updated_at')
      .eq('assigned_to', userId)
      .gte('updated_at', cutoffIso),
    supabase
      .from('team_activity')
      .select('id, description, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  if (sumRes.error || !sumRes.data) {
    return { data: null, error: sumRes.error || 'Could not load analytics.' };
  }

  const taskRows = (tasksRes.data as any[]) ?? [];
  const completedDates = taskRows
    .filter((t) => t.status === 'completed')
    .map((t) => t.updated_at as string);

  return {
    data: {
      summary: sumRes.data,
      learning,
      reputationScore: repRes.data.reputation_score,
      badgesCount: repRes.data.badges.length,
      avgCompletionLabel: computeAvgCompletionLabel(taskRows),
      completionTrend: computeTrendBuckets(completedDates, timeframe),
      recentActivity: ((actRes.data as any[]) ?? []).map((a) => ({
        id: a.id,
        description: a.description,
        created_at: a.created_at,
      })),
    },
    error: null,
  };
}

export async function fetchTeamAdvancedAnalytics(
  teamId: string,
  teamName: string,
  timeframe: TimeframeKey,
  members: TeamMember[]
): Promise<{ data: TeamAdvancedAnalytics | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase is not configured.' };

  const days = TIMEFRAMES.find((t) => t.key === timeframe)?.days ?? 0;
  const cutoffIso =
    days > 0
      ? new Date(Date.now() - days * 86400000).toISOString()
      : '1970-01-01T00:00:00.000Z';

  const [rpcRes, tasksRes, actRes] = await Promise.all([
    supabase.rpc('get_team_analytics', { p_team_id: teamId, p_days: days }),
    supabase
      .from('team_tasks')
      .select('status, assigned_to, created_at, updated_at')
      .eq('team_id', teamId)
      .gte('updated_at', cutoffIso),
    supabase
      .from('team_activity')
      .select('id, description, created_at')
      .eq('team_id', teamId)
      .order('created_at', { ascending: false })
      .limit(12),
  ]);

  if (rpcRes.error) return { data: null, error: rpcRes.error.message };
  const row = ((rpcRes.data as any[]) ?? [])[0] ?? {};

  const totalTasks = Number(row.total_tasks ?? 0);
  const completedTasks = Number(row.completed_tasks ?? 0);
  const inProgressTasks = Number(row.in_progress_tasks ?? 0);
  const overdueTasks = Number(row.overdue_tasks ?? 0);
  const completionPct =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const avgHrs = row.avg_completion_hrs;
  const avgCompletionLabel =
    avgHrs === null || avgHrs === undefined
      ? 'N/A'
      : Number(avgHrs) < 24
        ? `${Number(avgHrs).toFixed(1)}h`
        : `${(Number(avgHrs) / 24).toFixed(1)}d`;

  const taskRows = (tasksRes.data as any[]) ?? [];
  const completedDates = taskRows
    .filter((t) => t.status === 'completed')
    .map((t) => t.updated_at as string);

  const doneMap = new Map<string, number>();
  const activeMap = new Map<string, number>();
  for (const t of taskRows) {
    if (!t.assigned_to) continue;
    if (t.status === 'completed') {
      doneMap.set(t.assigned_to, (doneMap.get(t.assigned_to) ?? 0) + 1);
    } else {
      activeMap.set(t.assigned_to, (activeMap.get(t.assigned_to) ?? 0) + 1);
    }
  }

  const memberStats = members.map((m) => ({
    userId: m.user_id,
    fullName: m.full_name || 'Teammate',
    role: m.role,
    completed: doneMap.get(m.user_id) ?? 0,
    active: activeMap.get(m.user_id) ?? 0,
  }));

  const aiInsights: string[] = [];
  if (overdueTasks > 0) {
    aiInsights.push(
      `${overdueTasks} overdue task(s) in ${teamName} need immediate triage or deadline adjustment.`
    );
  }
  const totalMilestones = Number(row.total_milestones ?? 0);
  const doneMilestones = Number(row.done_milestones ?? 0);
  if (totalMilestones > doneMilestones && completionPct < 50) {
    aiInsights.push(
      `Milestone completion is ${doneMilestones}/${totalMilestones}; prioritize in-progress tasks before adding scope.`
    );
  }
  const overloaded = memberStats.find((m) => m.active >= 5);
  if (overloaded) {
    aiInsights.push(
      `${overloaded.fullName} has ${overloaded.active} active tasks—consider rebalancing workload.`
    );
  }
  if (aiInsights.length === 0) {
    aiInsights.push(
      totalTasks === 0
        ? `No tasks logged in this timeframe for ${teamName}.`
        : `${teamName} is progressing steadily at ${completionPct}% completion with no detected bottlenecks.`
    );
  }

  return {
    data: {
      totalTasks,
      completedTasks,
      inProgressTasks,
      overdueTasks,
      completionPct,
      avgCompletionLabel,
      totalMilestones,
      doneMilestones,
      messagesCount: Number(row.messages_count ?? 0),
      meetingsCount: Number(row.meetings_count ?? 0),
      showcasesCount: Number(row.showcases_count ?? 0),
      completionTrend: computeTrendBuckets(completedDates, timeframe),
      memberStats,
      recentActivity: ((actRes.data as any[]) ?? []).map((a) => ({
        id: a.id,
        description: a.description,
        created_at: a.created_at,
      })),
      aiInsights,
    },
    error: null,
  };
}

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildAnalyticsCsv(
  headers: string[],
  rows: Array<Array<string | number>>
): string {
  return [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ].join('\n');
}
