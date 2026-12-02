/**
 * TypeScript definitions for the TeamUp Opportunities Hub.
 */

export type OpportunityCategory =
  | 'project'
  | 'hackathon'
  | 'startup'
  | 'open_source'
  | 'competition'
  | 'freelance'
  | 'research'
  | 'study_group'
  | 'other';

export const OPPORTUNITY_CATEGORIES: ReadonlyArray<{
  value: OpportunityCategory;
  label: string;
  emoji: string;
}> = [
  { value: 'project', label: 'Projects', emoji: '🛠️' },
  { value: 'hackathon', label: 'Hackathons', emoji: '🏆' },
  { value: 'startup', label: 'Startups', emoji: '🚀' },
  { value: 'open_source', label: 'Open Source', emoji: '💻' },
  { value: 'competition', label: 'Competitions', emoji: '🎯' },
  { value: 'freelance', label: 'Freelance', emoji: '💼' },
  { value: 'research', label: 'Research', emoji: '🔬' },
  { value: 'study_group', label: 'Study Groups', emoji: '📚' },
  { value: 'other', label: 'Other', emoji: '✨' },
];

export type CommitmentType = '' | 'part_time' | 'full_time' | 'one_time' | 'flexible';

export const COMMITMENT_OPTIONS: ReadonlyArray<{
  value: CommitmentType;
  label: string;
}> = [
  { value: '', label: 'Not specified' },
  { value: 'part_time', label: 'Part Time' },
  { value: 'full_time', label: 'Full Time' },
  { value: 'one_time', label: 'One-time' },
  { value: 'flexible', label: 'Flexible' },
];

export type OpportunityStatus = 'open' | 'closed' | 'draft';

export type ApplicationStatus = 'pending' | 'accepted' | 'rejected' | 'withdrawn';

export interface Opportunity {
  id: string;
  creator_id: string;
  title: string;
  description: string;
  category: OpportunityCategory;
  skills_required: string[];
  roles_needed: string[];
  commitment: CommitmentType;
  location: string;
  is_remote: boolean;
  deadline: string | null;
  max_applicants: number | null;
  status: OpportunityStatus;
  created_at: string;
  updated_at: string;
}

export interface ApplicantProfileSummary {
  id: string;
  full_name: string;
  username: string | null;
  role: string;
  organization: string;
  course_branch: string;
  skills: string[];
}

export interface OpportunityApplication {
  id: string;
  opportunity_id: string;
  applicant_id: string;
  message: string;
  status: ApplicationStatus;
  created_at: string;
  updated_at: string;
  applicant_profile?: ApplicantProfileSummary | null;
}

export interface FetchOpportunitiesResult {
  data: Opportunity[];
  error: string | null;
  migrationMissing?: boolean;
}

export interface CreateOpportunityInput {
  title: string;
  description: string;
  category: OpportunityCategory;
  skills_required: string[];
  roles_needed: string[];
  commitment: CommitmentType;
  location: string;
  is_remote: boolean;
  deadline: string | null;
  max_applicants: number | null;
}
