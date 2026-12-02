/**
 * Supabase service layer for Task Management, Comments & Submissions (Stages C & D).
 */

import { supabase } from './supabase';
import {
  TaskComment,
  TaskPriority,
  TaskStatus,
  TaskSubmission,
  TeamTask,
} from '../types/collaboration';

export async function fetchTeamTasks(
  teamId: string
): Promise<{ data: TeamTask[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };

  const { data, error } = await supabase
    .from('team_tasks')
    .select(
      'id, team_id, milestone_id, created_by, assigned_to, title, description, priority, status, due_date, created_at, updated_at, assignee:profiles!team_tasks_assigned_to_fkey(full_name), creator:profiles!team_tasks_created_by_fkey(full_name)'
    )
    .eq('team_id', teamId)
    .order('created_at', { ascending: false });

  if (error) return { data: [], error: error.message };

  const tasks: TeamTask[] = ((data as any[]) ?? []).map((r) => ({
    id: r.id,
    team_id: r.team_id,
    milestone_id: r.milestone_id,
    created_by: r.created_by,
    assigned_to: r.assigned_to,
    title: r.title,
    description: r.description,
    priority: r.priority,
    status: r.status,
    due_date: r.due_date,
    created_at: r.created_at,
    updated_at: r.updated_at,
    assignee_name: r.assignee?.full_name ?? null,
    creator_name: r.creator?.full_name ?? null,
  }));

  return { data: tasks, error: null };
}

export async function fetchTaskById(
  taskId: string
): Promise<{ data: TeamTask | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase is not configured.' };

  const { data, error } = await supabase
    .from('team_tasks')
    .select(
      'id, team_id, milestone_id, created_by, assigned_to, title, description, priority, status, due_date, created_at, updated_at, assignee:profiles!team_tasks_assigned_to_fkey(full_name), creator:profiles!team_tasks_created_by_fkey(full_name)'
    )
    .eq('id', taskId)
    .maybeSingle();

  if (error) return { data: null, error: error.message };
  if (!data) return { data: null, error: 'Task not found.' };

  const r = data as any;
  return {
    data: {
      id: r.id,
      team_id: r.team_id,
      milestone_id: r.milestone_id,
      created_by: r.created_by,
      assigned_to: r.assigned_to,
      title: r.title,
      description: r.description,
      priority: r.priority,
      status: r.status,
      due_date: r.due_date,
      created_at: r.created_at,
      updated_at: r.updated_at,
      assignee_name: r.assignee?.full_name ?? null,
      creator_name: r.creator?.full_name ?? null,
    },
    error: null,
  };
}

export async function createTask(params: {
  teamId: string;
  createdBy: string;
  title: string;
  description?: string;
  priority?: TaskPriority;
  assignedTo?: string | null;
  dueDate?: string | null;
  milestoneId?: string | null;
}): Promise<{ taskId: string | null; error: string | null }> {
  if (!supabase) return { taskId: null, error: 'Supabase is not configured.' };

  const { data, error } = await supabase
    .from('team_tasks')
    .insert({
      team_id: params.teamId,
      created_by: params.createdBy,
      title: params.title.trim(),
      description: (params.description ?? '').trim(),
      priority: params.priority ?? 'medium',
      assigned_to: params.assignedTo ?? null,
      due_date: params.dueDate ?? null,
      milestone_id: params.milestoneId ?? null,
    })
    .select('id')
    .single();

  if (error) return { taskId: null, error: error.message };

  await supabase.from('team_activity').insert({
    team_id: params.teamId,
    user_id: params.createdBy,
    activity_type: 'task_created',
    description: `Created task "${params.title.trim()}".`,
  });

  if (params.assignedTo && params.assignedTo !== params.createdBy) {
    await supabase.from('notifications').insert({
      user_id: params.assignedTo,
      team_id: params.teamId,
      type: 'task_assigned',
      title: 'New Task Assigned',
      body: `You were assigned "${params.title.trim()}".`,
      reference_id: (data as { id: string }).id,
    });
  }

  return { taskId: (data as { id: string }).id, error: null };
}

export async function updateTaskStatus(
  taskId: string,
  teamId: string,
  actorId: string,
  status: TaskStatus,
  taskTitle: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };

  const { error } = await supabase
    .from('team_tasks')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', taskId);

  if (!error && status === 'completed') {
    await supabase.from('team_activity').insert({
      team_id: teamId,
      user_id: actorId,
      activity_type: 'task_completed',
      description: `Completed task "${taskTitle}".`,
    });
  }

  return { error: error?.message ?? null };
}

export async function deleteTask(taskId: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.from('team_tasks').delete().eq('id', taskId);
  return { error: error?.message ?? null };
}

// ── COMMENTS ──────────────────────────────────────────────────────────────

export async function fetchTaskComments(
  taskId: string
): Promise<{ data: TaskComment[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };
  const { data, error } = await supabase
    .from('task_comments')
    .select('id, task_id, team_id, user_id, content, created_at, profiles(full_name)')
    .eq('task_id', taskId)
    .order('created_at', { ascending: true });

  if (error) return { data: [], error: error.message };
  return {
    data: ((data as any[]) ?? []).map((r) => ({
      id: r.id,
      task_id: r.task_id,
      team_id: r.team_id,
      user_id: r.user_id,
      content: r.content,
      created_at: r.created_at,
      author_name: r.profiles?.full_name ?? 'Teammate',
    })),
    error: null,
  };
}

export async function addTaskComment(params: {
  taskId: string;
  teamId: string;
  userId: string;
  content: string;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.from('task_comments').insert({
    task_id: params.taskId,
    team_id: params.teamId,
    user_id: params.userId,
    content: params.content.trim(),
  });
  return { error: error?.message ?? null };
}

// ── SUBMISSIONS & REVIEW ──────────────────────────────────────────────────

export async function fetchTaskSubmissions(
  taskId: string
): Promise<{ data: TaskSubmission[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };

  const { data, error } = await supabase
    .from('task_submissions')
    .select(
      'id, task_id, team_id, submitted_by, notes, submission_url, status, reviewed_by, review_feedback, reviewed_at, created_at, submitter:profiles!task_submissions_submitted_by_fkey(full_name), reviewer:profiles!task_submissions_reviewed_by_fkey(full_name)'
    )
    .eq('task_id', taskId)
    .order('created_at', { ascending: false });

  if (error) return { data: [], error: error.message };
  return {
    data: ((data as any[]) ?? []).map((r) => ({
      id: r.id,
      task_id: r.task_id,
      team_id: r.team_id,
      submitted_by: r.submitted_by,
      notes: r.notes,
      submission_url: r.submission_url,
      status: r.status,
      reviewed_by: r.reviewed_by,
      review_feedback: r.review_feedback,
      reviewed_at: r.reviewed_at,
      created_at: r.created_at,
      submitter_name: r.submitter?.full_name ?? 'Member',
      reviewer_name: r.reviewer?.full_name ?? null,
    })),
    error: null,
  };
}

/**
 * Member submits work → creates submission row and moves task to `in_review`.
 */
export async function submitTaskForReview(params: {
  taskId: string;
  teamId: string;
  submittedBy: string;
  taskTitle: string;
  notes: string;
  submissionUrl?: string;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };

  const { error: subErr } = await supabase.from('task_submissions').insert({
    task_id: params.taskId,
    team_id: params.teamId,
    submitted_by: params.submittedBy,
    notes: params.notes.trim(),
    submission_url: (params.submissionUrl ?? '').trim(),
  });

  if (subErr) return { error: subErr.message };

  const { error: taskErr } = await supabase
    .from('team_tasks')
    .update({ status: 'in_review', updated_at: new Date().toISOString() })
    .eq('id', params.taskId);

  if (taskErr) return { error: taskErr.message };

  await supabase.from('team_activity').insert({
    team_id: params.teamId,
    user_id: params.submittedBy,
    activity_type: 'task_submitted',
    description: `Submitted "${params.taskTitle}" for review.`,
  });

  return { error: null };
}

/**
 * Reviewer approves (`completed`) or requests changes (`in_progress`).
 */
export async function reviewTaskSubmission(params: {
  submissionId: string;
  taskId: string;
  teamId: string;
  reviewerId: string;
  submitterId: string;
  taskTitle: string;
  approve: boolean;
  feedback?: string;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };

  const subStatus = params.approve ? 'approved' : 'changes_requested';
  const taskStatus: TaskStatus = params.approve ? 'completed' : 'in_progress';

  const { error: subErr } = await supabase
    .from('task_submissions')
    .update({
      status: subStatus,
      reviewed_by: params.reviewerId,
      review_feedback: (params.feedback ?? '').trim(),
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', params.submissionId);

  if (subErr) return { error: subErr.message };

  const { error: taskErr } = await supabase
    .from('team_tasks')
    .update({ status: taskStatus, updated_at: new Date().toISOString() })
    .eq('id', params.taskId);

  if (taskErr) return { error: taskErr.message };

  await supabase.from('team_activity').insert({
    team_id: params.teamId,
    user_id: params.reviewerId,
    activity_type: params.approve ? 'task_completed' : 'task_changes_requested',
    description: params.approve
      ? `Approved & completed "${params.taskTitle}".`
      : `Requested changes on "${params.taskTitle}".`,
  });

  if (params.submitterId !== params.reviewerId) {
    await supabase.from('notifications').insert({
      user_id: params.submitterId,
      team_id: params.teamId,
      type: params.approve ? 'task_approved' : 'task_changes_requested',
      title: params.approve ? 'Task Approved ✅' : 'Changes Requested 🔁',
      body: params.approve
        ? `Your submission for "${params.taskTitle}" was approved.`
        : `Feedback on "${params.taskTitle}": ${params.feedback || 'Please revise and resubmit.'}`,
      reference_id: params.taskId,
    });
  }

  return { error: null };
}
