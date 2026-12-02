/**
 * Supabase service + Realtime layer for Team Meetings (Step 11).
 */

import { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { createTask } from './tasks';
import { notifyTeamMembers } from './notifications';
import {
  MeetingActionItem,
  MeetingParticipant,
  MeetingStatus,
  MeetingType,
  TeamMeeting,
} from '../types/collaboration';

/** Generates an instant Jitsi room URL supporting audio, video, and screen sharing. */
export function buildInstantMeetingUrl(seed: string): string {
  const shortSeed = seed.replace(/-/g, '').slice(0, 8);
  const rand = Math.random().toString(36).slice(2, 8);
  return `https://meet.jit.si/TeamUp-${shortSeed}-${rand}`;
}

export async function fetchTeamMeetings(
  teamId: string
): Promise<{ data: TeamMeeting[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };

  const { data, error } = await supabase
    .from('team_meetings')
    .select(
      'id, team_id, created_by, title, meeting_type, meeting_url, agenda, notes, scheduled_for, status, ended_at, created_at, profiles!team_meetings_created_by_fkey(full_name)'
    )
    .eq('team_id', teamId)
    .order('created_at', { ascending: false })
    .limit(40);

  if (error) return { data: [], error: error.message };

  return {
    data: ((data as any[]) ?? []).map((r) => ({
      id: r.id,
      team_id: r.team_id,
      created_by: r.created_by,
      title: r.title,
      meeting_type: r.meeting_type,
      meeting_url: r.meeting_url,
      agenda: r.agenda ?? '',
      notes: r.notes ?? '',
      scheduled_for: r.scheduled_for,
      status: r.status,
      ended_at: r.ended_at,
      created_at: r.created_at,
      host_name: r.profiles?.full_name ?? 'Teammate',
    })),
    error: null,
  };
}

export async function fetchMeetingById(
  meetingId: string
): Promise<{ data: TeamMeeting | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase is not configured.' };

  const { data, error } = await supabase
    .from('team_meetings')
    .select(
      'id, team_id, created_by, title, meeting_type, meeting_url, agenda, notes, scheduled_for, status, ended_at, created_at, profiles!team_meetings_created_by_fkey(full_name)'
    )
    .eq('id', meetingId)
    .maybeSingle();

  if (error) return { data: null, error: error.message };
  if (!data) return { data: null, error: 'Meeting not found.' };

  const r = data as any;
  return {
    data: {
      id: r.id,
      team_id: r.team_id,
      created_by: r.created_by,
      title: r.title,
      meeting_type: r.meeting_type,
      meeting_url: r.meeting_url,
      agenda: r.agenda ?? '',
      notes: r.notes ?? '',
      scheduled_for: r.scheduled_for,
      status: r.status,
      ended_at: r.ended_at,
      created_at: r.created_at,
      host_name: r.profiles?.full_name ?? 'Teammate',
    },
    error: null,
  };
}

export async function createTeamMeeting(params: {
  teamId: string;
  createdBy: string;
  title: string;
  meetingType: MeetingType;
  meetingUrl?: string;
  agenda?: string;
  scheduledFor?: string | null;
}): Promise<{ data: TeamMeeting | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase is not configured.' };

  const finalUrl = params.meetingUrl?.trim() || buildInstantMeetingUrl(params.teamId);
  const status: MeetingStatus = params.scheduledFor ? 'scheduled' : 'live';

  const { data, error } = await supabase
    .from('team_meetings')
    .insert({
      team_id: params.teamId,
      created_by: params.createdBy,
      title: params.title.trim(),
      meeting_type: params.meetingType,
      meeting_url: finalUrl,
      agenda: (params.agenda ?? '').trim(),
      scheduled_for: params.scheduledFor ?? null,
      status,
    })
    .select('*')
    .single();

  if (error) return { data: null, error: error.message };

  await supabase.from('team_activity').insert({
    team_id: params.teamId,
    user_id: params.createdBy,
    activity_type: status === 'live' ? 'meeting_started' : 'meeting_scheduled',
    description:
      status === 'live'
        ? `Started a live meeting: "${params.title.trim()}".`
        : `Scheduled meeting "${params.title.trim()}".`,
  });

  await notifyTeamMembers({
    teamId: params.teamId,
    excludeUserId: params.createdBy,
    type: status === 'live' ? 'meeting_live' : 'meeting_scheduled',
    title: status === 'live' ? '📹 Live Meeting Started' : '📅 Meeting Scheduled',
    body: params.title.trim(),
    referenceId: (data as { id: string }).id,
  });

  return { data: data as TeamMeeting, error: null };
}

export async function updateMeetingStatus(
  meetingId: string,
  status: MeetingStatus
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('team_meetings')
    .update({
      status,
      ended_at: status === 'ended' ? new Date().toISOString() : null,
    })
    .eq('id', meetingId);
  return { error: error?.message ?? null };
}

export async function updateMeetingNotes(
  meetingId: string,
  agenda: string,
  notes: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('team_meetings')
    .update({ agenda: agenda.trim(), notes: notes.trim() })
    .eq('id', meetingId);
  return { error: error?.message ?? null };
}

// ── PARTICIPANTS ──────────────────────────────────────────────────────────

export async function joinMeetingParticipant(
  meetingId: string,
  teamId: string,
  userId: string
): Promise<void> {
  if (!supabase) return;
  await supabase.from('meeting_participants').upsert(
    {
      meeting_id: meetingId,
      team_id: teamId,
      user_id: userId,
      status: 'joined',
      joined_at: new Date().toISOString(),
      left_at: null,
    },
    { onConflict: 'meeting_id,user_id' }
  );
}

export async function leaveMeetingParticipant(
  meetingId: string,
  userId: string
): Promise<void> {
  if (!supabase) return;
  await supabase
    .from('meeting_participants')
    .update({ status: 'left', left_at: new Date().toISOString() })
    .eq('meeting_id', meetingId)
    .eq('user_id', userId);
}

export async function fetchMeetingParticipants(
  meetingId: string
): Promise<MeetingParticipant[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('meeting_participants')
    .select('meeting_id, team_id, user_id, status, joined_at, left_at, profiles(full_name)')
    .eq('meeting_id', meetingId)
    .order('joined_at', { ascending: true });

  return ((data as any[]) ?? []).map((r) => ({
    meeting_id: r.meeting_id,
    team_id: r.team_id,
    user_id: r.user_id,
    status: r.status,
    joined_at: r.joined_at,
    left_at: r.left_at,
    full_name: r.profiles?.full_name ?? 'Teammate',
  }));
}

// ── ACTION ITEMS ──────────────────────────────────────────────────────────

export async function fetchMeetingActionItems(
  meetingId: string
): Promise<MeetingActionItem[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('meeting_action_items')
    .select(
      'id, meeting_id, team_id, created_by, assigned_to, title, is_done, linked_task_id, created_at, assignee:profiles!meeting_action_items_assigned_to_fkey(full_name)'
    )
    .eq('meeting_id', meetingId)
    .order('created_at', { ascending: true });

  return ((data as any[]) ?? []).map((r) => ({
    id: r.id,
    meeting_id: r.meeting_id,
    team_id: r.team_id,
    created_by: r.created_by,
    assigned_to: r.assigned_to,
    title: r.title,
    is_done: r.is_done,
    linked_task_id: r.linked_task_id,
    created_at: r.created_at,
    assignee_name: r.assignee?.full_name ?? null,
  }));
}

export async function addMeetingActionItem(params: {
  meetingId: string;
  teamId: string;
  createdBy: string;
  title: string;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.from('meeting_action_items').insert({
    meeting_id: params.meetingId,
    team_id: params.teamId,
    created_by: params.createdBy,
    title: params.title.trim(),
  });
  return { error: error?.message ?? null };
}

export async function toggleActionItemDone(
  itemId: string,
  isDone: boolean
): Promise<void> {
  if (!supabase) return;
  await supabase
    .from('meeting_action_items')
    .update({ is_done: !isDone })
    .eq('id', itemId);
}

export async function convertActionItemToTask(params: {
  item: MeetingActionItem;
  actorId: string;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const res = await createTask({
    teamId: params.item.team_id,
    createdBy: params.actorId,
    title: params.item.title,
    assignedTo: params.item.assigned_to,
  });
  if (res.error || !res.taskId) return { error: res.error || 'Could not create task.' };

  await supabase
    .from('meeting_action_items')
    .update({ linked_task_id: res.taskId })
    .eq('id', params.item.id);
  return { error: null };
}

export function subscribeToTeamMeetings(
  teamId: string,
  onChange: () => void
): () => void {
  if (!supabase) return () => {};
  const channelName = `meetings_${teamId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const channel: RealtimeChannel = supabase
    .channel(channelName)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'team_meetings',
        filter: `team_id=eq.${teamId}`,
      },
      () => onChange()
    )
    .subscribe();

  return () => {
    supabase?.removeChannel(channel);
  };
}
