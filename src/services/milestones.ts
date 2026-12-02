/**
 * Supabase service layer for Team Milestones & Progress (Stage G).
 */

import { supabase } from './supabase';
import { notifyTeamMembers } from './notifications';
import { MilestoneStatus, TeamMilestone } from '../types/collaboration';

export async function fetchTeamMilestones(
  teamId: string
): Promise<{ data: TeamMilestone[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };

  const [{ data: rows, error }, { data: tasks }] = await Promise.all([
    supabase
      .from('team_milestones')
      .select('id, team_id, created_by, title, description, target_date, status, completed_at, created_at')
      .eq('team_id', teamId)
      .order('created_at', { ascending: true }),
    supabase
      .from('team_tasks')
      .select('milestone_id, status')
      .eq('team_id', teamId)
      .not('milestone_id', 'is', null),
  ]);

  if (error) return { data: [], error: error.message };

  const totalMap = new Map<string, number>();
  const doneMap = new Map<string, number>();
  for (const t of (tasks as Array<{ milestone_id: string; status: string }> | null) ?? []) {
    totalMap.set(t.milestone_id, (totalMap.get(t.milestone_id) ?? 0) + 1);
    if (t.status === 'completed') {
      doneMap.set(t.milestone_id, (doneMap.get(t.milestone_id) ?? 0) + 1);
    }
  }

  return {
    data: ((rows as TeamMilestone[]) ?? []).map((m) => ({
      ...m,
      task_total: totalMap.get(m.id) ?? 0,
      task_completed: doneMap.get(m.id) ?? 0,
    })),
    error: null,
  };
}

export async function createTeamMilestone(params: {
  teamId: string;
  createdBy: string;
  title: string;
  description?: string;
  targetDate?: string | null;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };

  const { error } = await supabase.from('team_milestones').insert({
    team_id: params.teamId,
    created_by: params.createdBy,
    title: params.title.trim(),
    description: (params.description ?? '').trim(),
    target_date: params.targetDate ?? null,
  });

  if (!error) {
    await supabase.from('team_activity').insert({
      team_id: params.teamId,
      user_id: params.createdBy,
      activity_type: 'milestone_created',
      description: `Added milestone "${params.title.trim()}".`,
    });
  }

  return { error: error?.message ?? null };
}

export async function updateMilestoneStatus(
  milestoneId: string,
  teamId: string,
  actorId: string,
  title: string,
  status: MilestoneStatus
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };

  const { error } = await supabase
    .from('team_milestones')
    .update({
      status,
      completed_at: status === 'completed' ? new Date().toISOString() : null,
    })
    .eq('id', milestoneId);

  if (!error && status === 'completed') {
    await supabase.from('team_activity').insert({
      team_id: teamId,
      user_id: actorId,
      activity_type: 'milestone_completed',
      description: `Completed milestone "${title}" 🎯`,
    });
    await notifyTeamMembers({
      teamId,
      excludeUserId: actorId,
      type: 'milestone_completed',
      title: 'Milestone Completed 🎯',
      body: `"${title}" has been marked complete!`,
      referenceId: milestoneId,
    });
  }

  return { error: error?.message ?? null };
}

export async function deleteMilestone(milestoneId: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.from('team_milestones').delete().eq('id', milestoneId);
  return { error: error?.message ?? null };
}
