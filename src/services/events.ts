/**
 * Supabase service layer for Hackathons & Events Hub.
 */

import { getDevpostHackathons } from '../data/devpostHackathons';
import { supabase } from './supabase';

export type EventType = 'hackathon' | 'competition' | 'workshop' | 'demo_day';
export type EventMode = 'online' | 'in_person' | 'hybrid';

export const EVENT_TYPES: ReadonlyArray<{ value: EventType; label: string; emoji: string }> = [
  { value: 'hackathon', label: 'Hackathon', emoji: '⚡' },
  { value: 'competition', label: 'Competition', emoji: '🏆' },
  { value: 'workshop', label: 'Workshop', emoji: '🛠' },
  { value: 'demo_day', label: 'Demo Day', emoji: '🎤' },
];

export interface TeamUpEvent {
  id: string;
  creator_id: string;
  title: string;
  organizer: string;
  description: string;
  event_type: EventType;
  mode: EventMode;
  location: string;
  prize_pool: string;
  max_team_size: number;
  starts_at: string;
  ends_at: string | null;
  registration_deadline: string | null;
  external_url: string;
  tags: string[];
  created_at: string;
  registration_count: number;
  registered_by_me: boolean;
}

export async function fetchEvents(params?: {
  userId?: string;
  eventType?: EventType | 'all';
}): Promise<{ data: TeamUpEvent[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };

  let query = supabase
    .from('events')
    .select('*')
    .order('starts_at', { ascending: true })
    .limit(50);

  if (params?.eventType && params.eventType !== 'all') {
    query = query.eq('event_type', params.eventType);
  }

  const [{ data: rows, error }, { data: regs }] = await Promise.all([
    query,
    supabase.from('event_registrations').select('event_id, user_id'),
  ]);

  if (error) return { data: [], error: error.message };

  const counts = new Map<string, number>();
  const myRegs = new Set<string>();
  for (const r of (regs as Array<{ event_id: string; user_id: string }> | null) ?? []) {
    counts.set(r.event_id, (counts.get(r.event_id) ?? 0) + 1);
    if (params?.userId && r.user_id === params.userId) {
      myRegs.add(r.event_id);
    }
  }

  const dbEvents: TeamUpEvent[] = ((rows as any[]) ?? []).map((e) => ({
    id: e.id,
    creator_id: e.creator_id,
    title: e.title,
    organizer: e.organizer ?? '',
    description: e.description ?? '',
    event_type: e.event_type as EventType,
    mode: e.mode as EventMode,
    location: e.location ?? '',
    prize_pool: e.prize_pool ?? '',
    max_team_size: e.max_team_size ?? 4,
    starts_at: e.starts_at,
    ends_at: e.ends_at ?? null,
    registration_deadline: e.registration_deadline ?? null,
    external_url: e.external_url ?? '',
    tags: e.tags ?? [],
    created_at: e.created_at,
    registration_count: counts.get(e.id) ?? 0,
    registered_by_me: myRegs.has(e.id),
  }));

  if (
    dbEvents.length === 0 &&
    (!params?.eventType || params.eventType === 'all' || params.eventType === 'hackathon')
  ) {
    const devpost = await getDevpostHackathons();
    return {
      data: devpost.map((item) => ({
        id: item.id,
        creator_id: 'devpost',
        title: item.title,
        organizer: item.organizer,
        description: item.description,
        event_type: 'hackathon',
        mode: 'online',
        location: 'Global (Online)',
        prize_pool: item.prizePool,
        max_team_size: 4,
        starts_at: item.startsAt,
        ends_at: item.endsAt,
        registration_deadline: item.endsAt,
        external_url: item.url,
        tags: item.skills,
        created_at: item.startsAt,
        registration_count: 0,
        registered_by_me: false,
      })),
      error: null,
    };
  }

  return {
    data: dbEvents,
    error: null,
  };
}

export async function createEvent(params: {
  creatorId: string;
  title: string;
  organizer?: string;
  description?: string;
  eventType: EventType;
  mode: EventMode;
  location?: string;
  prizePool?: string;
  maxTeamSize?: number;
  startsAt?: string;
  externalUrl?: string;
  tags?: string[];
}): Promise<{ id: string | null; error: string | null }> {
  if (!supabase) return { id: null, error: 'Supabase is not configured.' };

  const { data, error } = await supabase
    .from('events')
    .insert({
      creator_id: params.creatorId,
      title: params.title.trim(),
      organizer: (params.organizer ?? '').trim(),
      description: (params.description ?? '').trim(),
      event_type: params.eventType,
      mode: params.mode,
      location: (params.location ?? '').trim(),
      prize_pool: (params.prizePool ?? '').trim(),
      max_team_size: params.maxTeamSize ?? 4,
      starts_at: params.startsAt || new Date(Date.now() + 86400000 * 7).toISOString(),
      external_url: (params.externalUrl ?? '').trim(),
      tags: params.tags ?? [],
    })
    .select('id')
    .single();

  if (error) return { id: null, error: error.message };
  return { id: (data as { id: string }).id, error: null };
}

export async function toggleEventRegistration(
  eventId: string,
  userId: string,
  currentlyRegistered: boolean
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };

  if (currentlyRegistered) {
    const { error } = await supabase
      .from('event_registrations')
      .delete()
      .eq('event_id', eventId)
      .eq('user_id', userId);
    return { error: error?.message ?? null };
  }

  const { error } = await supabase
    .from('event_registrations')
    .insert({ event_id: eventId, user_id: userId });
  return { error: error?.message ?? null };
}
