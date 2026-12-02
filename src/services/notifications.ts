/**
 * Supabase service layer + Realtime + Expo Push + Preferences for Advanced Notifications (Step 10).
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { RealtimeChannel } from '@supabase/supabase-js';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { supabase } from './supabase';
import { AppNotification } from '../types/collaboration';

const PREFS_KEY = '@teamup_notif_prefs_v1';

export interface NotificationPreferences {
  messages: boolean;
  tasks: boolean;
  notices: boolean;
  teams: boolean;
  opportunities: boolean;
  matches: boolean;
  pushEnabled: boolean;
}

export const DEFAULT_NOTIF_PREFS: NotificationPreferences = {
  messages: true,
  tasks: true,
  notices: true,
  teams: true,
  opportunities: true,
  matches: true,
  pushEnabled: true,
};

export async function getNotificationPrefs(): Promise<NotificationPreferences> {
  try {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_NOTIF_PREFS;
    return { ...DEFAULT_NOTIF_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_NOTIF_PREFS;
  }
}

export async function saveNotificationPrefs(
  prefs: NotificationPreferences
): Promise<void> {
  try {
    await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

/**
 * Requests notification permission and registers the Expo push token in Supabase
 * when running in a compatible build (safely falls back in Expo Go).
 */
export async function registerPushToken(
  userId: string
): Promise<{ status: 'registered' | 'local_only' | 'denied'; token?: string }> {
  try {
    const { status: existing } = await Notifications.getPermissionsAsync();
    let finalStatus = existing;
    if (existing !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') {
      return { status: 'denied' };
    }

    const tokenData = await Notifications.getExpoPushTokenAsync();
    const token = tokenData.data;
    if (supabase && token) {
      await supabase.from('user_push_tokens').upsert(
        {
          user_id: userId,
          token,
          platform: Platform.OS,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,token' }
      );
    }
    return { status: 'registered', token };
  } catch {
    // Expo Go on iOS/Android may not provide a remote push projectId/APNs token
    return { status: 'local_only' };
  }
}

export async function fetchMyNotifications(
  userId: string
): Promise<{ data: AppNotification[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };

  const { data, error } = await supabase
    .from('notifications')
    .select('id, user_id, team_id, type, title, body, reference_id, read_at, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(80);

  if (error) return { data: [], error: error.message };
  return { data: (data as AppNotification[]) ?? [], error: null };
}

export async function fetchUnreadNotificationCount(userId: string): Promise<number> {
  if (!supabase) return 0;
  const { count } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .is('read_at', null);
  return count ?? 0;
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  if (!supabase) return;
  await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', notificationId);
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  if (!supabase) return;
  await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', userId)
    .is('read_at', null);
}

export async function deleteNotification(
  notificationId: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('notifications')
    .delete()
    .eq('id', notificationId);
  return { error: error?.message ?? null };
}

/**
 * Checks assigned tasks due within 24 hours and creates a reminder if not already sent.
 */
export async function checkTaskDeadlineReminders(userId: string): Promise<void> {
  if (!supabase) return;
  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();

  const { data: dueTasks } = await supabase
    .from('team_tasks')
    .select('id, team_id, title, due_date')
    .eq('assigned_to', userId)
    .neq('status', 'completed')
    .not('due_date', 'is', null)
    .lte('due_date', in24h);

  const tasks = (dueTasks as Array<{ id: string; team_id: string; title: string; due_date: string }> | null) ?? [];
  if (tasks.length === 0) return;

  const { data: existing } = await supabase
    .from('notifications')
    .select('reference_id')
    .eq('user_id', userId)
    .eq('type', 'task_deadline')
    .in('reference_id', tasks.map((t) => t.id));

  const already = new Set(
    ((existing as Array<{ reference_id: string }> | null) ?? []).map((e) => e.reference_id)
  );

  const toInsert = tasks
    .filter((t) => !already.has(t.id))
    .map((t) => ({
      user_id: userId,
      team_id: t.team_id,
      type: 'task_deadline',
      title: '⏰ Task Deadline Soon',
      body: `"${t.title}" is due ${new Date(t.due_date).toLocaleDateString()}.`,
      reference_id: t.id,
    }));

  if (toInsert.length > 0) {
    await supabase.from('notifications').insert(toInsert);
  }
}

export async function createNotification(params: {
  userId: string;
  teamId?: string | null;
  type: string;
  title: string;
  body?: string;
  referenceId?: string;
}): Promise<void> {
  if (!supabase) return;
  await supabase.from('notifications').insert({
    user_id: params.userId,
    team_id: params.teamId ?? null,
    type: params.type,
    title: params.title,
    body: params.body ?? '',
    reference_id: params.referenceId ?? '',
  });
}

export async function notifyTeamMembers(params: {
  teamId: string;
  excludeUserId: string;
  type: string;
  title: string;
  body?: string;
  referenceId?: string;
}): Promise<void> {
  if (!supabase) return;
  const { data: members } = await supabase
    .from('team_members')
    .select('user_id')
    .eq('team_id', params.teamId)
    .eq('status', 'active')
    .neq('user_id', params.excludeUserId);

  const rows = ((members as Array<{ user_id: string }> | null) ?? []).map((m) => ({
    user_id: m.user_id,
    team_id: params.teamId,
    type: params.type,
    title: params.title,
    body: params.body ?? '',
    reference_id: params.referenceId ?? '',
  }));

  if (rows.length > 0) {
    await supabase.from('notifications').insert(rows);
  }
}

export function subscribeToNotifications(
  userId: string,
  onChange: () => void
): () => void {
  if (!supabase) return () => {};

  const channelName = `notif_${userId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const channel: RealtimeChannel = supabase
    .channel(channelName)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      },
      () => onChange()
    )
    .subscribe();

  return () => {
    supabase?.removeChannel(channel);
  };
}
