/**
 * TypeScript definitions for Step 9: Team Collaboration System.
 */

export type WorkspaceTab =
  | 'overview'
  | 'chat'
  | 'tasks'
  | 'meetings'
  | 'portfolio'
  | 'assistant'
  | 'notices'
  | 'files'
  | 'milestones'
  | 'members';

export const WORKSPACE_TABS: ReadonlyArray<{
  key: WorkspaceTab;
  label: string;
  icon: string;
}> = [
  { key: 'overview', label: 'Overview', icon: '🏠' },
  { key: 'chat', label: 'Chat', icon: '💬' },
  { key: 'tasks', label: 'Tasks', icon: '✅' },
  { key: 'meetings', label: 'Meetings', icon: '📹' },
  { key: 'portfolio', label: 'Portfolio', icon: '🚀' },
  { key: 'assistant', label: 'Assistant', icon: '🤖' },
  { key: 'notices', label: 'Notices', icon: '📢' },
  { key: 'files', label: 'Files', icon: '📁' },
  { key: 'milestones', label: 'Milestones', icon: '🎯' },
  { key: 'members', label: 'Members', icon: '👥' },
];

export interface TeamMessage {
  id: string;
  team_id: string;
  sender_id: string;
  content: string;
  reply_to_id: string | null;
  attachment_url: string;
  attachment_name: string;
  edited_at: string | null;
  deleted_at: string | null;
  created_at: string;
  sender_name?: string;
  sender_username?: string | null;
}

export interface DirectMessage {
  id: string;
  sender_id: string;
  recipient_id: string;
  content: string;
  read_at: string | null;
  created_at: string;
}

// ── TASKS & SUBMISSIONS ───────────────────────────────────────────────────

export type TaskStatus = 'todo' | 'in_progress' | 'in_review' | 'completed';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type SubmissionStatus = 'pending_review' | 'approved' | 'changes_requested';

export interface TeamTask {
  id: string;
  team_id: string;
  milestone_id: string | null;
  created_by: string;
  assigned_to: string | null;
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  due_date: string | null;
  created_at: string;
  updated_at: string;
  assignee_name?: string | null;
  creator_name?: string | null;
}

export interface TaskComment {
  id: string;
  task_id: string;
  team_id: string;
  user_id: string;
  content: string;
  created_at: string;
  author_name?: string;
}

export interface TaskSubmission {
  id: string;
  task_id: string;
  team_id: string;
  submitted_by: string;
  notes: string;
  submission_url: string;
  status: SubmissionStatus;
  reviewed_by: string | null;
  review_feedback: string;
  reviewed_at: string | null;
  created_at: string;
  submitter_name?: string;
  reviewer_name?: string | null;
}

// ── NOTICES, MILESTONES, FILES, NOTIFICATIONS ─────────────────────────────

export interface TeamNotice {
  id: string;
  team_id: string;
  author_id: string;
  title: string;
  body: string;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
  author_name?: string;
  ack_count?: number;
  acknowledged_by_me?: boolean;
}

export type MilestoneStatus = 'planned' | 'in_progress' | 'completed';

export interface TeamMilestone {
  id: string;
  team_id: string;
  created_by: string;
  title: string;
  description: string;
  target_date: string | null;
  status: MilestoneStatus;
  completed_at: string | null;
  created_at: string;
  task_total?: number;
  task_completed?: number;
}

export interface TeamFile {
  id: string;
  team_id: string;
  uploaded_by: string;
  folder: string;
  file_name: string;
  file_url: string;
  storage_path: string;
  mime_type: string;
  file_size: number;
  created_at: string;
  uploader_name?: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  team_id: string | null;
  type: string;
  title: string;
  body: string;
  reference_id: string;
  read_at: string | null;
  created_at: string;
}

export type MeetingType = 'audio' | 'video' | 'screen_share';
export type MeetingStatus = 'scheduled' | 'live' | 'ended';

export interface TeamMeeting {
  id: string;
  team_id: string;
  created_by: string;
  title: string;
  meeting_type: MeetingType;
  meeting_url: string;
  agenda: string;
  notes: string;
  scheduled_for: string | null;
  status: MeetingStatus;
  ended_at: string | null;
  created_at: string;
  host_name?: string;
}

export interface MeetingParticipant {
  meeting_id: string;
  team_id: string;
  user_id: string;
  status: 'invited' | 'joined' | 'left';
  joined_at: string;
  left_at: string | null;
  full_name?: string;
}

export interface MeetingActionItem {
  id: string;
  meeting_id: string;
  team_id: string;
  created_by: string;
  assigned_to: string | null;
  title: string;
  is_done: boolean;
  linked_task_id: string | null;
  created_at: string;
  assignee_name?: string | null;
}
