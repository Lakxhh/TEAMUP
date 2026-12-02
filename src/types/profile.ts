/**
 * TypeScript definitions for TeamUp user profiles.
 */
export type AvailabilityStatus =
  | 'looking_for_team'
  | 'open_to_hackathons'
  | 'open_to_projects'
  | 'busy';

export const AVAILABILITY_OPTIONS: ReadonlyArray<{
  value: AvailabilityStatus;
  label: string;
}> = [
  { value: 'looking_for_team', label: 'Looking for Team' },
  { value: 'open_to_hackathons', label: 'Open to Hackathons' },
  { value: 'open_to_projects', label: 'Open to Projects' },
  { value: 'busy', label: 'Busy' },
];

export interface UserProfile {
  id: string;
  full_name: string;
  username: string | null;
  role: string;
  organization: string;
  course_branch: string;
  cgpa: number | null;
  bio: string;
  experience: string;
  skills: string[];
  interests: string[];
  languages: string[];
  availability: AvailabilityStatus;
  is_public: boolean;
  github_url: string;
  linkedin_url: string;
  portfolio_url: string;
  created_at: string;
  updated_at: string;
}

export interface ProfileUpdateInput {
  full_name: string;
  username: string;
  role: string;
  organization: string;
  course_branch: string;
  cgpa: number | null;
  bio: string;
  experience: string;
  skills: string[];
  interests: string[];
  languages: string[];
  availability: AvailabilityStatus;
  is_public: boolean;
  github_url: string;
  linkedin_url: string;
  portfolio_url: string;
}
