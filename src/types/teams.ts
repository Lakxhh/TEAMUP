/**
 * TypeScript definitions for the My Teams feature.
 */

export type TeamRole = 'owner' | 'admin' | 'lead' | 'member';
export type TeamStatus = 'active' | 'archived';
export type TeamVisibility = 'public' | 'private';
export type InvitationStatus = 'pending' | 'accepted' | 'rejected' | 'cancelled';

export type TeamCategory =
  | 'project'
  | 'hackathon'
  | 'startup'
  | 'open_source'
  | 'competition'
  | 'research'
  | 'study_group'
  | 'other';

export const TEAM_CATEGORIES: ReadonlyArray<{
  value: TeamCategory;
  label: string;
  emoji: string;
}> = [
  { value: 'project', label: 'Project', emoji: '🛠' },
  { value: 'hackathon', label: 'Hackathon', emoji: '⚡' },
  { value: 'startup', label: 'Startup', emoji: '🚀' },
  { value: 'open_source', label: 'Open Source', emoji: '💻' },
  { value: 'competition', label: 'Competition', emoji: '🏆' },
  { value: 'research', label: 'Research', emoji: '🔬' },
  { value: 'study_group', label: 'Study Group', emoji: '📚' },
  { value: 'other', label: 'Other', emoji: '✨' },
];

export const SUGGESTED_OPEN_ROLES: ReadonlyArray<string> = [
  'Frontend Dev',
  'Backend Dev',
  'Full-Stack Dev',
  'Mobile Dev',
  'UI/UX Designer',
  'ML / AI Engineer',
  'Data Scientist',
  'Product Manager',
  'DevOps / Cloud',
  'Marketing / Pitch',
];

export interface Team {
  id: string;
  name: string;
  description: string;
  logo_url: string;
  created_by: string;
  status: TeamStatus;
  category: TeamCategory;
  project_info: string;
  visibility: TeamVisibility;
  open_roles: string[];
  created_at: string;
  updated_at: string;
}

/** Team row enriched by get_my_teams() or search_public_teams() RPC */
export interface MyTeam extends Team {
  my_role: TeamRole | null;
  member_count: number;
}

export interface TeamMember {
  id: string;
  team_id: string;
  user_id: string;
  role: TeamRole;
  status: 'active' | 'removed';
  joined_at: string;
  /** Joined profile fields */
  full_name?: string;
  username?: string | null;
  avatar_initials?: string;
}

export interface TeamInvitation {
  id: string;
  team_id: string;
  team_name: string;
  team_description: string;
  invited_by: string;
  inviter_name: string;
  inviter_username: string | null;
  status: InvitationStatus;
  created_at: string;
}

export interface SentTeamInvitation {
  id: string;
  team_id: string;
  invited_user_id: string;
  invited_name: string;
  invited_username: string | null;
  status: InvitationStatus;
  created_at: string;
}

export interface TeamActivity {
  id: string;
  team_id: string;
  user_id: string | null;
  activity_type: string;
  description: string;
  created_at: string;
  /** Joined from profiles */
  actor_name?: string;
}

export interface CreateTeamInput {
  name: string;
  description: string;
  category?: TeamCategory;
  project_info?: string;
  visibility?: TeamVisibility;
  open_roles?: string[];
}

export interface TeamDetailResult {
  team: Team;
  members: TeamMember[];
  my_role: TeamRole | null;
  is_member: boolean;
  activity: TeamActivity[];
  pending_invitations: SentTeamInvitation[];
}
