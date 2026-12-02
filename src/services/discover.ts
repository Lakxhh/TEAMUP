import { AVAILABILITY_OPTIONS, AvailabilityStatus } from '../types/profile';
import {
  DiscoverDecision,
  DiscoverProfile,
  FetchDiscoverResult,
  RecordDecisionResult,
} from '../types/discover';
import { supabase } from './supabase';

type DecisionListener = (targetId: string, decision: DiscoverDecision) => void;
const decisionListeners = new Set<DecisionListener>();

const PUBLIC_PROFILE_FIELDS =
  'id, full_name, username, role, organization, course_branch, cgpa, bio, experience, skills, interests, languages, availability, github_url, linkedin_url, portfolio_url, avatar_url, updated_at';

/**
 * Subscribes to Discover decisions recorded outside the deck (e.g., full profile view)
 * so the card stack removes that profile immediately without duplicate flashes.
 */
export function subscribeToDiscoverDecisions(listener: DecisionListener): () => void {
  decisionListeners.add(listener);
  return () => {
    decisionListeners.delete(listener);
  };
}

function notifyDecisionListeners(targetId: string, decision: DiscoverDecision) {
  decisionListeners.forEach((listener) => listener(targetId, decision));
}

export function getAvailabilityLabel(status: AvailabilityStatus): string {
  const found = AVAILABILITY_OPTIONS.find((item) => item.value === status);
  return found ? found.label : 'Open to Collaborate';
}

function isDiscoverMigrationMissing(code?: string, message?: string): boolean {
  if (code === '42883' || code === '42P01' || code === '42703' || code === 'PGRST202' || code === 'PGRST205' || code === 'PGRST204') {
    return true;
  }
  const lower = message?.toLowerCase() ?? '';
  return (
    lower.includes('get_discover_profiles') ||
    lower.includes('teammate_decisions') ||
    lower.includes('is_public') ||
    lower.includes('course_branch')
  );
}

/**
 * Fetches deduplicated public teammate profiles for Discover.
 * Excludes the current user and previously decided profiles on the server.
 */
export async function fetchDiscoverProfiles(
  limit = 20
): Promise<FetchDiscoverResult> {
  if (!supabase) {
    return { data: [], error: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('get_discover_profiles', {
    p_limit: limit,
  });

  if (error) {
    if (isDiscoverMigrationMissing(error.code, error.message)) {
      return {
        data: [],
        error:
          'Discover database setup is pending. Run supabase/migrations/0002_discover_teammates.sql in Supabase SQL Editor.',
        migrationMissing: true,
      };
    }
    return { data: [], error: error.message };
  }

  const seen = new Set<string>();
  const uniqueProfiles: DiscoverProfile[] = [];
  for (const row of (data as DiscoverProfile[] | null) ?? []) {
    if (!seen.has(row.id)) {
      seen.add(row.id);
      uniqueProfiles.push(row);
    }
  }

  return { data: uniqueProfiles, error: null };
}

/**
 * Fetches a single collaborator profile for the full-profile detail view.
 * RLS enforces visibility (public, own profile, connected, or applicant to creator's opportunity).
 */
export async function fetchPublicProfileById(profileId: string): Promise<{
  data: DiscoverProfile | null;
  error: string | null;
}> {
  if (!supabase) {
    return { data: null, error: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase
    .from('profiles')
    .select(PUBLIC_PROFILE_FIELDS)
    .eq('id', profileId)
    .maybeSingle();

  if (error) {
    return { data: null, error: error.message };
  }

  return { data: (data as DiscoverProfile | null) ?? null, error: null };
}

/**
 * Records interested, skipped, or shortlisted for a teammate and checks
 * whether an interested action created a mutual connection.
 */
export async function recordDiscoverDecision(
  actorId: string,
  targetId: string,
  decision: DiscoverDecision
): Promise<RecordDecisionResult> {
  if (!supabase) {
    return { ok: false, isMutualConnection: false, error: 'Supabase is not configured.' };
  }

  if (actorId === targetId) {
    return { ok: false, isMutualConnection: false, error: 'Cannot act on your own profile.' };
  }

  const { error } = await supabase.from('teammate_decisions').upsert(
    {
      actor_id: actorId,
      target_id: targetId,
      decision,
    },
    { onConflict: 'actor_id,target_id' }
  );

  if (error) {
    return { ok: false, isMutualConnection: false, error: error.message };
  }

  notifyDecisionListeners(targetId, decision);

  if (decision !== 'interested') {
    return { ok: true, isMutualConnection: false, error: null };
  }

  const [userA, userB] = actorId < targetId ? [actorId, targetId] : [targetId, actorId];
  const { data: connectionRow } = await supabase
    .from('connections')
    .select('user_a')
    .eq('user_a', userA)
    .eq('user_b', userB)
    .maybeSingle();

  const isMutual = Boolean(connectionRow);
  if (isMutual) {
    await supabase.from('notifications').insert({
      user_id: targetId,
      team_id: null,
      type: 'mutual_match',
      title: 'New Mutual Match 🤝',
      body: 'You have a new teammate match! Say hello in Messages.',
      reference_id: actorId,
    });
  }

  return {
    ok: true,
    isMutualConnection: isMutual,
    error: null,
  };
}

/**
 * Fetches public collaborator profiles currently shortlisted by the user.
 */
export async function fetchShortlistedProfiles(
  actorId: string
): Promise<FetchDiscoverResult> {
  if (!supabase) {
    return { data: [], error: 'Supabase is not configured.' };
  }

  const { data: decisionRows, error: decisionsError } = await supabase
    .from('teammate_decisions')
    .select('target_id')
    .eq('actor_id', actorId)
    .eq('decision', 'shortlisted')
    .order('updated_at', { ascending: false });

  if (decisionsError) {
    if (isDiscoverMigrationMissing(decisionsError.code, decisionsError.message)) {
      return {
        data: [],
        error:
          'Discover database setup is pending. Run supabase/migrations/0002_discover_teammates.sql in Supabase SQL Editor.',
        migrationMissing: true,
      };
    }
    return { data: [], error: decisionsError.message };
  }

  const targetIds = ((decisionRows as Array<{ target_id: string }> | null) ?? []).map(
    (row) => row.target_id
  );

  if (targetIds.length === 0) {
    return { data: [], error: null };
  }

  const { data: profileRows, error: profilesError } = await supabase
    .from('profiles')
    .select(PUBLIC_PROFILE_FIELDS)
    .in('id', targetIds)
    .eq('is_public', true);

  if (profilesError) {
    return { data: [], error: profilesError.message };
  }

  const byId = new Map<string, DiscoverProfile>();
  for (const row of (profileRows as DiscoverProfile[] | null) ?? []) {
    byId.set(row.id, row);
  }

  const ordered = targetIds
    .map((id) => byId.get(id))
    .filter((item): item is DiscoverProfile => Boolean(item));

  return { data: ordered, error: null };
}

/**
 * Fetches all mutual Discover connections for the signed-in user.
 */
export async function fetchMyConnections(
  userId: string
): Promise<FetchDiscoverResult> {
  if (!supabase) {
    return { data: [], error: 'Supabase is not configured.' };
  }

  const { data: connRows, error: connError } = await supabase
    .from('connections')
    .select('user_a, user_b, created_at')
    .or(`user_a.eq.${userId},user_b.eq.${userId}`)
    .eq('status', 'connected')
    .order('created_at', { ascending: false });

  if (connError) {
    if (isDiscoverMigrationMissing(connError.code, connError.message)) {
      return {
        data: [],
        error:
          'Connections database setup is pending. Run supabase/migrations/0002_discover_teammates.sql in Supabase SQL Editor.',
        migrationMissing: true,
      };
    }
    return { data: [], error: connError.message };
  }

  const peerIds = ((connRows as Array<{ user_a: string; user_b: string }> | null) ?? []).map(
    (row) => (row.user_a === userId ? row.user_b : row.user_a)
  );

  if (peerIds.length === 0) {
    return { data: [], error: null };
  }

  const { data: profileRows, error: profilesError } = await supabase
    .from('profiles')
    .select(PUBLIC_PROFILE_FIELDS)
    .in('id', peerIds);

  if (profilesError) {
    return { data: [], error: profilesError.message };
  }

  const byId = new Map<string, DiscoverProfile>();
  for (const row of (profileRows as DiscoverProfile[] | null) ?? []) {
    byId.set(row.id, row);
  }

  const ordered = peerIds
    .map((id) => byId.get(id))
    .filter((item): item is DiscoverProfile => Boolean(item));

  return { data: ordered, error: null };
}

/**
 * Clears only 'skipped' decisions for the signed-in user so those profiles
 * re-enter the Discover deck without affecting Shortlist or Connections.
 */
export async function resetSkippedDecisions(
  actorId: string
): Promise<{ ok: boolean; count: number; error: string | null }> {
  if (!supabase) {
    return { ok: false, count: 0, error: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase
    .from('teammate_decisions')
    .delete()
    .eq('actor_id', actorId)
    .eq('decision', 'skipped')
    .select('id');

  if (error) {
    return { ok: false, count: 0, error: error.message };
  }

  return { ok: true, count: (data ?? []).length, error: null };
}
