import { DiscoverProfile, FetchDiscoverResult } from '../types/discover';
import { AvailabilityStatus } from '../types/profile';
import { supabase } from './supabase';

export type AvailabilityFilter = 'all' | AvailabilityStatus;

export interface SearchProfilesParams {
  query: string;
  availability: AvailabilityFilter;
  limit?: number;
}

function isSearchMigrationMissing(code?: string, message?: string): boolean {
  if (code === '42883' || code === 'PGRST202') {
    return true;
  }
  const lower = message?.toLowerCase() ?? '';
  return lower.includes('search_public_profiles');
}

/**
 * Searches public collaborator profiles across name, username, role,
 * college/organization, skills, and interests using Supabase RPC.
 */
export async function searchPublicProfiles({
  query,
  availability,
  limit = 30,
}: SearchProfilesParams): Promise<FetchDiscoverResult> {
  if (!supabase) {
    return { data: [], error: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('search_public_profiles', {
    p_query: query.trim(),
    p_availability: availability === 'all' ? null : availability,
    p_limit: limit,
  });

  if (error) {
    if (isSearchMigrationMissing(error.code, error.message)) {
      return {
        data: [],
        error:
          'Search database function is not installed yet. Run supabase/migrations/0003_search_profiles.sql in Supabase SQL Editor.',
        migrationMissing: true,
      };
    }
    return { data: [], error: error.message };
  }

  const seen = new Set<string>();
  const results: DiscoverProfile[] = [];
  for (const row of (data as DiscoverProfile[] | null) ?? []) {
    if (!seen.has(row.id)) {
      seen.add(row.id);
      results.push(row);
    }
  }

  return { data: results, error: null };
}
