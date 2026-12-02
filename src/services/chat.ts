/**
 * Supabase service + Realtime layer for Team Chat and Direct Messages (Stage B).
 */

import { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { fetchMyConnections } from './discover';
import { createNotification, notifyTeamMembers } from './notifications';
import { DirectMessage, TeamMessage } from '../types/collaboration';

// ── TEAM CHAT ──────────────────────────────────────────────────────────────

export async function fetchTeamMessages(
  teamId: string,
  limit = 80
): Promise<{ data: TeamMessage[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };

  const { data, error } = await supabase
    .from('team_messages')
    .select(
      'id, team_id, sender_id, content, reply_to_id, attachment_url, attachment_name, edited_at, deleted_at, created_at, profiles!team_messages_sender_id_fkey(full_name, username)'
    )
    .eq('team_id', teamId)
    .order('created_at', { ascending: true })
    .limit(limit);

  if (error) return { data: [], error: error.message };

  const messages: TeamMessage[] = ((data as any[]) ?? []).map((row) => ({
    id: row.id,
    team_id: row.team_id,
    sender_id: row.sender_id,
    content: row.content,
    reply_to_id: row.reply_to_id,
    attachment_url: row.attachment_url ?? '',
    attachment_name: row.attachment_name ?? '',
    edited_at: row.edited_at,
    deleted_at: row.deleted_at,
    created_at: row.created_at,
    sender_name: row.profiles?.full_name ?? 'Teammate',
    sender_username: row.profiles?.username ?? null,
  }));

  return { data: messages, error: null };
}

export async function sendTeamMessage(params: {
  teamId: string;
  senderId: string;
  content: string;
  replyToId?: string | null;
  attachmentUrl?: string;
  attachmentName?: string;
}): Promise<{ data: TeamMessage | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase is not configured.' };

  const { data, error } = await supabase
    .from('team_messages')
    .insert({
      team_id: params.teamId,
      sender_id: params.senderId,
      content: params.content.trim(),
      reply_to_id: params.replyToId ?? null,
      attachment_url: (params.attachmentUrl ?? '').trim(),
      attachment_name: (params.attachmentName ?? '').trim(),
    })
    .select(
      'id, team_id, sender_id, content, reply_to_id, attachment_url, attachment_name, edited_at, deleted_at, created_at, profiles!team_messages_sender_id_fkey(full_name, username)'
    )
    .single();

  if (error) return { data: null, error: error.message };

  await markTeamChatRead(params.teamId, params.senderId);

  const row = data as any;
  const senderLabel = row.profiles?.full_name ?? 'Teammate';
  await notifyTeamMembers({
    teamId: params.teamId,
    excludeUserId: params.senderId,
    type: 'team_message',
    title: `💬 ${senderLabel}`,
    body: params.content.trim().slice(0, 120),
    referenceId: params.teamId,
  });

  return {
    data: {
      id: row.id,
      team_id: row.team_id,
      sender_id: row.sender_id,
      content: row.content,
      reply_to_id: row.reply_to_id,
      attachment_url: row.attachment_url ?? '',
      attachment_name: row.attachment_name ?? '',
      edited_at: row.edited_at,
      deleted_at: row.deleted_at,
      created_at: row.created_at,
      sender_name: row.profiles?.full_name ?? 'You',
      sender_username: row.profiles?.username ?? null,
    },
    error: null,
  };
}

export async function editTeamMessage(
  messageId: string,
  content: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('team_messages')
    .update({ content: content.trim(), edited_at: new Date().toISOString() })
    .eq('id', messageId);
  return { error: error?.message ?? null };
}

export async function deleteTeamMessage(
  messageId: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('team_messages')
    .update({ content: '', deleted_at: new Date().toISOString() })
    .eq('id', messageId);
  return { error: error?.message ?? null };
}

export async function markTeamChatRead(
  teamId: string,
  userId: string
): Promise<void> {
  if (!supabase) return;
  await supabase.from('team_message_reads').upsert(
    {
      team_id: teamId,
      user_id: userId,
      last_read_at: new Date().toISOString(),
    },
    { onConflict: 'team_id,user_id' }
  );
}

/**
 * Computes unread message counts per team for the current user.
 */
export async function fetchUnreadTeamCounts(
  userId: string,
  teamIds: string[]
): Promise<Record<string, number>> {
  if (!supabase || teamIds.length === 0) return {};

  const [{ data: reads }, { data: recentMsgs }] = await Promise.all([
    supabase
      .from('team_message_reads')
      .select('team_id, last_read_at')
      .eq('user_id', userId)
      .in('team_id', teamIds),
    supabase
      .from('team_messages')
      .select('team_id, sender_id, created_at')
      .in('team_id', teamIds)
      .is('deleted_at', null)
      .neq('sender_id', userId)
      .order('created_at', { ascending: false })
      .limit(200),
  ]);

  const readMap = new Map<string, string>();
  for (const r of (reads as Array<{ team_id: string; last_read_at: string }> | null) ?? []) {
    readMap.set(r.team_id, r.last_read_at);
  }

  const counts: Record<string, number> = {};
  for (const m of (recentMsgs as Array<{ team_id: string; created_at: string }> | null) ?? []) {
    const lastRead = readMap.get(m.team_id);
    if (!lastRead || m.created_at > lastRead) {
      counts[m.team_id] = (counts[m.team_id] ?? 0) + 1;
    }
  }
  return counts;
}

export function subscribeToTeamMessages(
  teamId: string,
  onChange: () => void
): () => void {
  if (!supabase) return () => {};

  const channelName = `team_chat_${teamId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const channel: RealtimeChannel = supabase
    .channel(channelName)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'team_messages',
        filter: `team_id=eq.${teamId}`,
      },
      () => {
        onChange();
      }
    )
    .subscribe();

  return () => {
    supabase?.removeChannel(channel);
  };
}

// ── DIRECT MESSAGES ────────────────────────────────────────────────────────

export interface DmThreadPreview {
  peerId: string;
  peerName: string;
  peerUsername: string | null;
  peerRole: string;
  lastMessage: string;
  lastMessageAt: string | null;
  unreadCount: number;
}

export async function fetchDmThreads(
  userId: string
): Promise<{ data: DmThreadPreview[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };

  const [connRes, dmRes] = await Promise.all([
    fetchMyConnections(userId),
    supabase
      .from('direct_messages')
      .select('id, sender_id, recipient_id, content, read_at, created_at')
      .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
      .order('created_at', { ascending: false })
      .limit(200),
  ]);

  if (dmRes.error) return { data: [], error: dmRes.error.message };

  const dmRows = (dmRes.data as DirectMessage[] | null) ?? [];
  const threadMap = new Map<string, DmThreadPreview>();

  // Seed with mutual connections so users can always message their matches
  for (const peer of connRes.data ?? []) {
    threadMap.set(peer.id, {
      peerId: peer.id,
      peerName: peer.full_name || peer.username || 'Teammate',
      peerUsername: peer.username ?? null,
      peerRole: peer.role || '',
      lastMessage: '',
      lastMessageAt: null,
      unreadCount: 0,
    });
  }

  // Merge DM history
  const missingPeerIds = new Set<string>();
  for (const dm of dmRows) {
    const peerId = dm.sender_id === userId ? dm.recipient_id : dm.sender_id;
    const isUnread = dm.recipient_id === userId && !dm.read_at;
    const existing = threadMap.get(peerId);
    if (!existing) {
      missingPeerIds.add(peerId);
      threadMap.set(peerId, {
        peerId,
        peerName: 'Teammate',
        peerUsername: null,
        peerRole: '',
        lastMessage: dm.content,
        lastMessageAt: dm.created_at,
        unreadCount: isUnread ? 1 : 0,
      });
    } else {
      if (!existing.lastMessageAt) {
        existing.lastMessage = dm.content;
        existing.lastMessageAt = dm.created_at;
      }
      if (isUnread) existing.unreadCount += 1;
    }
  }

  if (missingPeerIds.size > 0) {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, full_name, username, role')
      .in('id', Array.from(missingPeerIds));
    for (const p of (profiles as any[]) ?? []) {
      const t = threadMap.get(p.id);
      if (t) {
        t.peerName = p.full_name || p.username || 'Teammate';
        t.peerUsername = p.username ?? null;
        t.peerRole = p.role || '';
      }
    }
  }

  const list = Array.from(threadMap.values()).sort((a, b) => {
    if (a.lastMessageAt && b.lastMessageAt) {
      return b.lastMessageAt.localeCompare(a.lastMessageAt);
    }
    if (a.lastMessageAt) return -1;
    if (b.lastMessageAt) return 1;
    return a.peerName.localeCompare(b.peerName);
  });

  return { data: list, error: null };
}

export async function fetchDirectMessages(
  userId: string,
  peerId: string,
  limit = 100
): Promise<{ data: DirectMessage[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };

  const { data, error } = await supabase
    .from('direct_messages')
    .select('id, sender_id, recipient_id, content, read_at, created_at')
    .or(
      `and(sender_id.eq.${userId},recipient_id.eq.${peerId}),and(sender_id.eq.${peerId},recipient_id.eq.${userId})`
    )
    .order('created_at', { ascending: true })
    .limit(limit);

  if (error) return { data: [], error: error.message };
  return { data: (data as DirectMessage[]) ?? [], error: null };
}

export async function sendDirectMessage(
  senderId: string,
  recipientId: string,
  content: string
): Promise<{ data: DirectMessage | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase is not configured.' };

  const { data, error } = await supabase
    .from('direct_messages')
    .insert({
      sender_id: senderId,
      recipient_id: recipientId,
      content: content.trim(),
    })
    .select('id, sender_id, recipient_id, content, read_at, created_at')
    .single();

  if (error) return { data: null, error: error.message };

  await createNotification({
    userId: recipientId,
    teamId: null,
    type: 'direct_message',
    title: 'New Direct Message 💬',
    body: content.trim().slice(0, 120),
    referenceId: senderId,
  });

  return { data: data as DirectMessage, error: null };
}

export async function markDirectMessagesRead(
  userId: string,
  peerId: string
): Promise<void> {
  if (!supabase) return;
  await supabase
    .from('direct_messages')
    .update({ read_at: new Date().toISOString() })
    .eq('recipient_id', userId)
    .eq('sender_id', peerId)
    .is('read_at', null);
}

export function subscribeToDirectMessages(
  userId: string,
  onChange: () => void
): () => void {
  if (!supabase) return () => {};

  const channelName = `dm_${userId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const channel: RealtimeChannel = supabase
    .channel(channelName)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'direct_messages',
        filter: `recipient_id=eq.${userId}`,
      },
      () => onChange()
    )
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'direct_messages',
        filter: `sender_id=eq.${userId}`,
      },
      () => onChange()
    )
    .subscribe();

  return () => {
    supabase?.removeChannel(channel);
  };
}

export interface PresencePeer {
  userId: string;
  fullName: string;
  isTyping: boolean;
}

/**
 * Live Supabase Realtime Presence & typing indicator for Team Chat.
 */
export function subscribeToTeamPresence(params: {
  teamId: string;
  userId: string;
  fullName: string;
  onSync: (peers: PresencePeer[]) => void;
}): { setTyping: (isTyping: boolean) => void; unsubscribe: () => void } {
  if (!supabase) {
    return { setTyping: () => {}, unsubscribe: () => {} };
  }

  const channel = supabase.channel(`presence_team_${params.teamId}`, {
    config: { presence: { key: params.userId } },
  });

  channel
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState<{
        userId: string;
        fullName: string;
        isTyping: boolean;
      }>();
      const peers: PresencePeer[] = [];
      for (const entries of Object.values(state)) {
        const latest = entries[entries.length - 1];
        if (latest) {
          peers.push({
            userId: latest.userId,
            fullName: latest.fullName || 'Teammate',
            isTyping: Boolean(latest.isTyping),
          });
        }
      }
      params.onSync(peers);
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        channel.track({
          userId: params.userId,
          fullName: params.fullName,
          isTyping: false,
        });
      }
    });

  return {
    setTyping: (isTyping: boolean) => {
      channel.track({
        userId: params.userId,
        fullName: params.fullName,
        isTyping,
      });
    },
    unsubscribe: () => {
      supabase?.removeChannel(channel);
    },
  };
}
