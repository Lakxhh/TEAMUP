/**
 * Supabase service layer for Team Notice Board (Stage E).
 */

import { supabase } from './supabase';
import { notifyTeamMembers } from './notifications';
import { TeamNotice } from '../types/collaboration';

export async function fetchTeamNotices(
  teamId: string,
  userId: string
): Promise<{ data: TeamNotice[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };

  const [{ data: rows, error }, { data: acks }] = await Promise.all([
    supabase
      .from('team_notices')
      .select(
        'id, team_id, author_id, title, body, is_pinned, created_at, updated_at, profiles!team_notices_author_id_fkey(full_name)'
      )
      .eq('team_id', teamId)
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('team_notice_acks')
      .select('notice_id, user_id')
      .eq('team_id', teamId),
  ]);

  if (error) return { data: [], error: error.message };

  const ackCounts = new Map<string, number>();
  const myAcks = new Set<string>();
  for (const a of (acks as Array<{ notice_id: string; user_id: string }> | null) ?? []) {
    ackCounts.set(a.notice_id, (ackCounts.get(a.notice_id) ?? 0) + 1);
    if (a.user_id === userId) myAcks.add(a.notice_id);
  }

  const notices: TeamNotice[] = ((rows as any[]) ?? []).map((r) => ({
    id: r.id,
    team_id: r.team_id,
    author_id: r.author_id,
    title: r.title,
    body: r.body,
    is_pinned: r.is_pinned,
    created_at: r.created_at,
    updated_at: r.updated_at,
    author_name: r.profiles?.full_name ?? 'Leader',
    ack_count: ackCounts.get(r.id) ?? 0,
    acknowledged_by_me: myAcks.has(r.id),
  }));

  return { data: notices, error: null };
}

export async function createTeamNotice(params: {
  teamId: string;
  authorId: string;
  title: string;
  body: string;
  isPinned?: boolean;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };

  const { error } = await supabase.from('team_notices').insert({
    team_id: params.teamId,
    author_id: params.authorId,
    title: params.title.trim(),
    body: params.body.trim(),
    is_pinned: Boolean(params.isPinned),
  });

  if (!error) {
    await supabase.from('team_activity').insert({
      team_id: params.teamId,
      user_id: params.authorId,
      activity_type: 'notice_posted',
      description: `Published announcement "${params.title.trim()}".`,
    });
    await notifyTeamMembers({
      teamId: params.teamId,
      excludeUserId: params.authorId,
      type: 'notice_posted',
      title: params.isPinned ? 'Pinned Notice 📌' : 'New Announcement 📢',
      body: params.title.trim(),
      referenceId: params.teamId,
    });
  }

  return { error: error?.message ?? null };
}

export async function togglePinNotice(
  noticeId: string,
  isPinned: boolean
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('team_notices')
    .update({ is_pinned: !isPinned, updated_at: new Date().toISOString() })
    .eq('id', noticeId);
  return { error: error?.message ?? null };
}

export async function acknowledgeNotice(
  noticeId: string,
  teamId: string,
  userId: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.from('team_notice_acks').upsert(
    { notice_id: noticeId, team_id: teamId, user_id: userId },
    { onConflict: 'notice_id,user_id' }
  );
  return { error: error?.message ?? null };
}

export async function deleteTeamNotice(
  noticeId: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.from('team_notices').delete().eq('id', noticeId);
  return { error: error?.message ?? null };
}
