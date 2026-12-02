import { supabase } from './supabase';
import { ProfileUpdateInput, UserProfile } from '../types/profile';

const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;

type ProfileListener = (profile: UserProfile) => void;
const profileListeners = new Set<ProfileListener>();

export function subscribeToProfileUpdates(listener: ProfileListener): () => void {
  profileListeners.add(listener);
  return () => {
    profileListeners.delete(listener);
  };
}

function notifyProfileListeners(profile: UserProfile) {
  profileListeners.forEach((listener) => listener(profile));
}

export interface FetchProfileResult {
  data: UserProfile | null;
  error: string | null;
  migrationMissing?: boolean;
}

export interface UpsertProfileResult {
  data: UserProfile | null;
  error: string | null;
}

function isMigrationMissingError(code?: string, message?: string): boolean {
  if (code === '42P01' || code === '42703' || code === 'PGRST205' || code === 'PGRST204') {
    return true;
  }
  const lower = message?.toLowerCase() ?? '';
  return (
    lower.includes('public.profiles') ||
    lower.includes('is_public') ||
    lower.includes('experience') ||
    lower.includes('interests') ||
    lower.includes('course_branch') ||
    lower.includes('cgpa') ||
    lower.includes('languages')
  );
}

function normalizeOptionalUrl(
  rawUrl: string,
  fieldLabel: string
): { value: string; error: string | null } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { value: '', error: null };
  }

  // Reject explicit non-http(s) schemes such as javascript: or data:
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return { value: '', error: `${fieldLabel} must start with https:// or http://.` };
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (!parsed.hostname.includes('.')) {
      return { value: '', error: `${fieldLabel} must be a valid web URL.` };
    }
    return { value: parsed.toString(), error: null };
  } catch {
    return { value: '', error: `${fieldLabel} must be a valid web URL.` };
  }
}

/**
 * Parses a comma-separated string (skills, interests, or languages) into a deduplicated array.
 */
export function parseCommaListInput(rawValue: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const part of rawValue.split(',')) {
    const cleaned = part.trim();
    if (!cleaned) {
      continue;
    }
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(cleaned);
    }
  }

  return result.slice(0, 20);
}

/**
 * Fetches the signed-in user's profile row from public.profiles.
 */
export async function fetchMyProfile(userId: string): Promise<FetchProfileResult> {
  if (!supabase) {
    return { data: null, error: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    if (isMigrationMissingError(error.code, error.message)) {
      return {
        data: null,
        error:
          'Database schema is outdated. Run supabase/migrations/0005_core_fixes_and_profile_fields.sql in Supabase SQL Editor.',
        migrationMissing: true,
      };
    }
    return { data: null, error: error.message };
  }

  return { data: (data as UserProfile | null) ?? null, error: null };
}

/**
 * Validates and saves the signed-in user's profile in public.profiles.
 */
export async function upsertMyProfile(
  userId: string,
  input: ProfileUpdateInput
): Promise<UpsertProfileResult> {
  if (!supabase) {
    return { data: null, error: 'Supabase is not configured.' };
  }

  const trimmedName = input.full_name.trim();
  if (input.is_public && !trimmedName) {
    return {
      data: null,
      error: 'Add your Full Name before making your profile public in Discover.',
    };
  }

  const normalizedUsername = input.username.trim().toLowerCase();
  if (normalizedUsername && !USERNAME_REGEX.test(normalizedUsername)) {
    return {
      data: null,
      error:
        'Username must be 3 to 24 characters using lowercase letters, numbers, or underscores.',
    };
  }

  if (input.cgpa !== null && (Number.isNaN(input.cgpa) || input.cgpa < 0 || input.cgpa > 10)) {
    return {
      data: null,
      error: 'CGPA must be a number between 0 and 10.',
    };
  }

  const github = normalizeOptionalUrl(input.github_url, 'GitHub URL');
  if (github.error) {
    return { data: null, error: github.error };
  }

  const linkedin = normalizeOptionalUrl(input.linkedin_url, 'LinkedIn URL');
  if (linkedin.error) {
    return { data: null, error: linkedin.error };
  }

  const portfolio = normalizeOptionalUrl(input.portfolio_url, 'Portfolio URL');
  if (portfolio.error) {
    return { data: null, error: portfolio.error };
  }

  const payload = {
    id: userId,
    full_name: trimmedName,
    username: normalizedUsername || null,
    role: input.role.trim(),
    organization: input.organization.trim(),
    course_branch: input.course_branch.trim(),
    cgpa: input.cgpa,
    bio: input.bio.trim(),
    experience: input.experience.trim(),
    skills: input.skills,
    interests: input.interests,
    languages: input.languages,
    availability: input.availability,
    is_public: input.is_public,
    github_url: github.value,
    linkedin_url: linkedin.value,
    portfolio_url: portfolio.value,
  };

  const { data, error } = await supabase
    .from('profiles')
    .upsert(payload, { onConflict: 'id' })
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      return { data: null, error: 'That username is already taken. Please choose another.' };
    }
    if (isMigrationMissingError(error.code, error.message)) {
      return {
        data: null,
        error:
          'Database schema is outdated. Run supabase/migrations/0005_core_fixes_and_profile_fields.sql in Supabase SQL Editor.',
      };
    }
    return { data: null, error: error.message };
  }

  const saved = data as UserProfile;
  notifyProfileListeners(saved);
  return { data: saved, error: null };
}
