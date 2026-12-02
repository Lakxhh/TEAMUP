/**
 * Service layer for Step 17 (Personal Analytics), Step 18 (Pro Membership),
 * and Step 19 (Learning & Skill Development Hub).
 */

import { supabase } from './supabase';

export interface PersonalAnalytics {
  tasks_assigned: number;
  tasks_completed: number;
  teams_joined: number;
  meetings_joined: number;
  connections_count: number;
  showcases_owned: number;
  showcase_likes: number;
  learning_completed: number;
}

export interface UserSubscription {
  tier: 'free' | 'pro' | 'team_pro';
  status: 'active' | 'trialing' | 'canceled';
  expires_at: string | null;
}

export interface LearningResource {
  id: string;
  title: string;
  skill_tag: string;
  level: 'beginner' | 'intermediate' | 'advanced';
  kind: 'track' | 'challenge' | 'guide';
  summary: string;
  url: string;
  duration: string;
  my_status: 'none' | 'saved' | 'in_progress' | 'completed';
}

export async function fetchPersonalAnalytics(
  userId: string
): Promise<{ data: PersonalAnalytics | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase is not configured.' };
  const { data, error } = await supabase.rpc('get_my_analytics', {
    p_user_id: userId,
  });
  if (error) return { data: null, error: error.message };
  const row = ((data as any[]) ?? [])[0] ?? {};
  return {
    data: {
      tasks_assigned: Number(row.tasks_assigned ?? 0),
      tasks_completed: Number(row.tasks_completed ?? 0),
      teams_joined: Number(row.teams_joined ?? 0),
      meetings_joined: Number(row.meetings_joined ?? 0),
      connections_count: Number(row.connections_count ?? 0),
      showcases_owned: Number(row.showcases_owned ?? 0),
      showcase_likes: Number(row.showcase_likes ?? 0),
      learning_completed: Number(row.learning_completed ?? 0),
    },
    error: null,
  };
}

export async function fetchMySubscription(
  userId: string
): Promise<UserSubscription> {
  const fallback: UserSubscription = { tier: 'free', status: 'active', expires_at: null };
  if (!supabase) return fallback;

  const { data } = await supabase
    .from('user_subscriptions')
    .select('tier, status, expires_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (!data) return fallback;
  return {
    tier: (data as any).tier ?? 'free',
    status: (data as any).status ?? 'active',
    expires_at: (data as any).expires_at ?? null,
  };
}

export async function startProTrial(): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.rpc('activate_pro_trial');
  return { error: error?.message ?? null };
}

export async function fetchLearningResources(
  userId?: string
): Promise<{ data: LearningResource[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };

  const [{ data: resources, error }, progressRes] = await Promise.all([
    supabase.from('learning_resources').select('*').order('created_at', { ascending: true }),
    userId
      ? supabase
          .from('user_learning_progress')
          .select('resource_id, status')
          .eq('user_id', userId)
      : Promise.resolve({ data: [] }),
  ]);

  if (error) return { data: [], error: error.message };

  const progMap = new Map<string, 'saved' | 'in_progress' | 'completed'>();
  for (const p of (progressRes.data as any[] | null) ?? []) {
    progMap.set(p.resource_id, p.status);
  }

  return {
    data: ((resources as any[]) ?? []).map((r) => ({
      id: r.id,
      title: r.title,
      skill_tag: r.skill_tag,
      level: r.level,
      kind: r.kind,
      summary: r.summary ?? '',
      url: r.url ?? '',
      duration: r.duration ?? '30 min',
      my_status: progMap.get(r.id) ?? 'none',
    })),
    error: null,
  };
}

export async function updateLearningProgress(params: {
  userId: string;
  resourceId: string;
  status: 'saved' | 'in_progress' | 'completed';
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.from('user_learning_progress').upsert(
    {
      user_id: params.userId,
      resource_id: params.resourceId,
      status: params.status,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,resource_id' }
  );
  return { error: error?.message ?? null };
}
