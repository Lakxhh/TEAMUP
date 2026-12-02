import { AvailabilityStatus } from './profile';

export type DiscoverDecision = 'interested' | 'skipped' | 'shortlisted';

/**
 * Public teammate profile fields displayed in Discover and profile detail views.
 */
export interface DiscoverProfile {
  id: string;
  full_name: string;
  username: string | null;
  role: string;
  organization: string;
  course_branch?: string;
  cgpa?: number | null;
  bio: string;
  experience: string;
  skills: string[];
  interests: string[];
  languages?: string[];
  availability: AvailabilityStatus;
  github_url: string;
  linkedin_url: string;
  portfolio_url: string;
  avatar_url?: string;
  updated_at: string;
}

export interface FetchDiscoverResult {
  data: DiscoverProfile[];
  error: string | null;
  migrationMissing?: boolean;
}

export interface RecordDecisionResult {
  ok: boolean;
  isMutualConnection: boolean;
  error: string | null;
}
