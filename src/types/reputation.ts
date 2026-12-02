/**
 * TypeScript definitions for Step 13: Trust, Reputation & Skill Verification.
 */

export interface TeammateReview {
  id: string;
  reviewer_id: string;
  reviewee_id: string;
  team_id: string | null;
  rating: number;
  skill_endorsements: string[];
  comment: string;
  created_at: string;
  reviewer_name?: string;
}

export interface SkillEndorsementCount {
  skill: string;
  count: number;
  endorsed_by_me: boolean;
}

export interface ReputationBadge {
  id: string;
  label: string;
  emoji: string;
  description: string;
}

export interface UserReputation {
  avg_rating: number;
  review_count: number;
  teams_count: number;
  showcases_count: number;
  completed_projects: number;
  verified_contribs: number;
  completed_tasks: number;
  leadership_teams: number;
  hackathons_count: number;
  endorsements_count: number;
  reputation_score: number;
  can_review_target: boolean;
  badges: ReputationBadge[];
  reviews: TeammateReview[];
  skill_endorsements: SkillEndorsementCount[];
}

export const ENDORSEMENT_OPTIONS: ReadonlyArray<string> = [
  'Reliable',
  'Fast Execution',
  'Great Communicator',
  'Strong Coding',
  'Creative Design',
  'Leadership',
];
