/**
 * TypeScript definitions for Step 12: Full Project Showcase & Portfolio.
 */

export type ShowcaseCategory =
  | 'project'
  | 'hackathon'
  | 'startup'
  | 'open_source'
  | 'research'
  | 'design'
  | 'other';

export type ShowcaseStatus = 'planning' | 'in_progress' | 'completed' | 'archived';

export type ShowcaseVisibility = 'public' | 'team_only' | 'private';

export const SHOWCASE_CATEGORIES: ReadonlyArray<{
  value: ShowcaseCategory;
  label: string;
  emoji: string;
}> = [
  { value: 'project', label: 'Project', emoji: '🛠' },
  { value: 'hackathon', label: 'Hackathon', emoji: '⚡' },
  { value: 'startup', label: 'Startup', emoji: '🚀' },
  { value: 'open_source', label: 'Open Source', emoji: '💻' },
  { value: 'research', label: 'Research', emoji: '🔬' },
  { value: 'design', label: 'Design', emoji: '🎨' },
  { value: 'other', label: 'Other', emoji: '✨' },
];

export const SHOWCASE_STATUSES: ReadonlyArray<{
  value: ShowcaseStatus;
  label: string;
  color: string;
}> = [
  { value: 'planning', label: 'Planning', color: '#64748B' },
  { value: 'in_progress', label: 'In Progress', color: '#D97706' },
  { value: 'completed', label: 'Completed', color: '#059669' },
  { value: 'archived', label: 'Archived', color: '#94A3B8' },
];

export const SHOWCASE_VISIBILITIES: ReadonlyArray<{
  value: ShowcaseVisibility;
  label: string;
  hint: string;
}> = [
  { value: 'public', label: 'Public', hint: 'Visible in Showcase Discovery & Portfolios' },
  { value: 'team_only', label: 'Team Only', hint: 'Visible only to members of the linked team' },
  { value: 'private', label: 'Private', hint: 'Visible only to you and credited contributors' },
];

export interface ShowcaseContributor {
  id: string;
  showcase_id: string;
  user_id: string;
  role: string;
  contribution_summary: string;
  can_edit: boolean;
  show_on_profile: boolean;
  is_verified?: boolean;
  created_at: string;
  full_name?: string;
  username?: string | null;
  avatar_url?: string;
}

export interface ShowcaseUpdate {
  id: string;
  showcase_id: string;
  author_id: string;
  title: string;
  body: string;
  milestone_label: string;
  created_at: string;
  author_name?: string;
}

export interface ProjectShowcase {
  id: string;
  owner_id: string;
  team_id: string | null;
  title: string;
  tagline: string;
  description: string;
  category: ShowcaseCategory;
  status: ShowcaseStatus;
  visibility: ShowcaseVisibility;
  is_featured: boolean;
  tech_stack: string[];
  skills: string[];
  outcomes: string;
  demo_url: string;
  repo_url: string;
  video_url: string;
  thumbnail_url: string;
  media_urls: string[];
  /** Signed or public URLs resolved client-side for rendering */
  resolved_thumbnail_url?: string;
  resolved_media_urls?: string[];
  is_published: boolean;
  created_at: string;
  updated_at: string;
  owner_name?: string;
  owner_username?: string | null;
  team_name?: string | null;
  like_count: number;
  liked_by_me: boolean;
  contributors?: ShowcaseContributor[];
  my_show_on_profile?: boolean;
}
