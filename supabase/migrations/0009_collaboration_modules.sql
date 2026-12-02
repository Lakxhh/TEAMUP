-- ============================================================
-- Migration 0009: Step 9 Remaining Collaboration Tables
-- Tables: team_milestones, team_tasks, task_comments,
--         task_submissions, team_notices, team_notice_acks,
--         team_files, notifications
-- ============================================================

-- ── 1. TEAM MILESTONES ──────────────────────────────────────
create table if not exists public.team_milestones (
  id           uuid        primary key default gen_random_uuid(),
  team_id      uuid        not null references public.teams(id) on delete cascade,
  created_by   uuid        not null references public.profiles(id) on delete cascade,
  title        text        not null check (length(trim(title)) >= 2),
  description  text        not null default '',
  target_date  timestamptz,
  status       text        not null default 'planned'
                 check (status in ('planned', 'in_progress', 'completed')),
  completed_at timestamptz,
  created_at   timestamptz not null default now()
);

create index if not exists team_milestones_team_idx on public.team_milestones(team_id, created_at desc);

-- ── 2. TEAM TASKS ───────────────────────────────────────────
create table if not exists public.team_tasks (
  id           uuid        primary key default gen_random_uuid(),
  team_id      uuid        not null references public.teams(id) on delete cascade,
  milestone_id uuid        references public.team_milestones(id) on delete set null,
  created_by   uuid        not null references public.profiles(id) on delete cascade,
  assigned_to  uuid        references public.profiles(id) on delete set null,
  title        text        not null check (length(trim(title)) >= 2),
  description  text        not null default '',
  priority     text        not null default 'medium'
                 check (priority in ('low', 'medium', 'high', 'urgent')),
  status       text        not null default 'todo'
                 check (status in ('todo', 'in_progress', 'in_review', 'completed')),
  due_date     timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists team_tasks_team_status_idx on public.team_tasks(team_id, status);
create index if not exists team_tasks_assigned_idx    on public.team_tasks(assigned_to);
create index if not exists team_tasks_milestone_idx   on public.team_tasks(milestone_id);

-- ── 3. TASK COMMENTS ────────────────────────────────────────
create table if not exists public.task_comments (
  id         uuid        primary key default gen_random_uuid(),
  task_id    uuid        not null references public.team_tasks(id) on delete cascade,
  team_id    uuid        not null references public.teams(id) on delete cascade,
  user_id    uuid        not null references public.profiles(id) on delete cascade,
  content    text        not null check (length(trim(content)) >= 1),
  created_at timestamptz not null default now()
);

create index if not exists task_comments_task_idx on public.task_comments(task_id, created_at asc);

-- ── 4. TASK SUBMISSIONS ─────────────────────────────────────
create table if not exists public.task_submissions (
  id              uuid        primary key default gen_random_uuid(),
  task_id         uuid        not null references public.team_tasks(id) on delete cascade,
  team_id         uuid        not null references public.teams(id) on delete cascade,
  submitted_by    uuid        not null references public.profiles(id) on delete cascade,
  notes           text        not null default '',
  submission_url  text        not null default '',
  status          text        not null default 'pending_review'
                    check (status in ('pending_review', 'approved', 'changes_requested')),
  reviewed_by     uuid        references public.profiles(id) on delete set null,
  review_feedback text        not null default '',
  reviewed_at     timestamptz,
  created_at      timestamptz not null default now()
);

create index if not exists task_submissions_task_idx on public.task_submissions(task_id, created_at desc);

-- ── 5. TEAM NOTICES (NOTICE BOARD) ──────────────────────────
create table if not exists public.team_notices (
  id         uuid        primary key default gen_random_uuid(),
  team_id    uuid        not null references public.teams(id) on delete cascade,
  author_id  uuid        not null references public.profiles(id) on delete cascade,
  title      text        not null check (length(trim(title)) >= 2),
  body       text        not null default '',
  is_pinned  boolean     not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists team_notices_team_idx on public.team_notices(team_id, is_pinned desc, created_at desc);

create table if not exists public.team_notice_acks (
  notice_id       uuid        not null references public.team_notices(id) on delete cascade,
  team_id         uuid        not null references public.teams(id) on delete cascade,
  user_id         uuid        not null references public.profiles(id) on delete cascade,
  acknowledged_at timestamptz not null default now(),
  primary key (notice_id, user_id)
);

-- ── 6. TEAM FILES ───────────────────────────────────────────
create table if not exists public.team_files (
  id           uuid        primary key default gen_random_uuid(),
  team_id      uuid        not null references public.teams(id) on delete cascade,
  uploaded_by  uuid        not null references public.profiles(id) on delete cascade,
  folder       text        not null default 'General',
  file_name    text        not null check (length(trim(file_name)) >= 1),
  file_url     text        not null default '',
  storage_path text        not null default '',
  mime_type    text        not null default '',
  file_size    bigint      not null default 0,
  created_at   timestamptz not null default now()
);

create index if not exists team_files_team_folder_idx on public.team_files(team_id, folder, created_at desc);

-- ── 7. NOTIFICATIONS ────────────────────────────────────────
create table if not exists public.notifications (
  id           uuid        primary key default gen_random_uuid(),
  user_id      uuid        not null references public.profiles(id) on delete cascade,
  team_id      uuid        references public.teams(id) on delete cascade,
  type         text        not null,
  title        text        not null,
  body         text        not null default '',
  reference_id text        not null default '',
  read_at      timestamptz,
  created_at   timestamptz not null default now()
);

create index if not exists notifications_user_unread_idx on public.notifications(user_id, read_at, created_at desc);

-- ── 8. ROW LEVEL SECURITY ───────────────────────────────────
alter table public.team_milestones  enable row level security;
alter table public.team_tasks       enable row level security;
alter table public.task_comments    enable row level security;
alter table public.task_submissions enable row level security;
alter table public.team_notices     enable row level security;
alter table public.team_notice_acks enable row level security;
alter table public.team_files       enable row level security;
alter table public.notifications    enable row level security;

-- Milestones
drop policy if exists "Members can view milestones" on public.team_milestones;
create policy "Members can view milestones"
  on public.team_milestones for select using (public.is_team_member(team_id));

drop policy if exists "Leads can manage milestones" on public.team_milestones;
create policy "Leads can manage milestones"
  on public.team_milestones for all
  using (public.has_team_role(team_id, array['owner', 'admin', 'lead']))
  with check (public.has_team_role(team_id, array['owner', 'admin', 'lead']));

-- Tasks
drop policy if exists "Members can view team tasks" on public.team_tasks;
create policy "Members can view team tasks"
  on public.team_tasks for select using (public.is_team_member(team_id));

drop policy if exists "Leads can create tasks" on public.team_tasks;
create policy "Leads can create tasks"
  on public.team_tasks for insert
  with check (auth.uid() = created_by and public.has_team_role(team_id, array['owner', 'admin', 'lead']));

drop policy if exists "Leads or assignees can update tasks" on public.team_tasks;
create policy "Leads or assignees can update tasks"
  on public.team_tasks for update
  using (
    public.has_team_role(team_id, array['owner', 'admin', 'lead'])
    or assigned_to = auth.uid()
  );

drop policy if exists "Leads can delete tasks" on public.team_tasks;
create policy "Leads can delete tasks"
  on public.team_tasks for delete
  using (public.has_team_role(team_id, array['owner', 'admin', 'lead']));

-- Task Comments
drop policy if exists "Members can view task comments" on public.task_comments;
create policy "Members can view task comments"
  on public.task_comments for select using (public.is_team_member(team_id));

drop policy if exists "Members can add task comments" on public.task_comments;
create policy "Members can add task comments"
  on public.task_comments for insert
  with check (auth.uid() = user_id and public.is_team_member(team_id));

-- Task Submissions
drop policy if exists "Members can view task submissions" on public.task_submissions;
create policy "Members can view task submissions"
  on public.task_submissions for select using (public.is_team_member(team_id));

drop policy if exists "Members can submit tasks" on public.task_submissions;
create policy "Members can submit tasks"
  on public.task_submissions for insert
  with check (auth.uid() = submitted_by and public.is_team_member(team_id));

drop policy if exists "Leads can review task submissions" on public.task_submissions;
create policy "Leads can review task submissions"
  on public.task_submissions for update
  using (public.has_team_role(team_id, array['owner', 'admin', 'lead']));

-- Notices
drop policy if exists "Members can view notices" on public.team_notices;
create policy "Members can view notices"
  on public.team_notices for select using (public.is_team_member(team_id));

drop policy if exists "Leads can manage notices" on public.team_notices;
create policy "Leads can manage notices"
  on public.team_notices for all
  using (public.has_team_role(team_id, array['owner', 'admin', 'lead']))
  with check (public.has_team_role(team_id, array['owner', 'admin', 'lead']));

drop policy if exists "Members can view notice acks" on public.team_notice_acks;
create policy "Members can view notice acks"
  on public.team_notice_acks for select using (public.is_team_member(team_id));

drop policy if exists "Members can ack notices" on public.team_notice_acks;
create policy "Members can ack notices"
  on public.team_notice_acks for insert
  with check (auth.uid() = user_id and public.is_team_member(team_id));

-- Files
drop policy if exists "Members can view team files" on public.team_files;
create policy "Members can view team files"
  on public.team_files for select using (public.is_team_member(team_id));

drop policy if exists "Members can upload team files" on public.team_files;
create policy "Members can upload team files"
  on public.team_files for insert
  with check (auth.uid() = uploaded_by and public.is_team_member(team_id));

drop policy if exists "Uploader or admin can delete team files" on public.team_files;
create policy "Uploader or admin can delete team files"
  on public.team_files for delete
  using (
    uploaded_by = auth.uid()
    or public.has_team_role(team_id, array['owner', 'admin'])
  );

-- Notifications
drop policy if exists "Users can view own notifications" on public.notifications;
create policy "Users can view own notifications"
  on public.notifications for select using (auth.uid() = user_id);

drop policy if exists "Members can create notifications" on public.notifications;
create policy "Members can create notifications"
  on public.notifications for insert
  with check (
    team_id is null or public.is_team_member(team_id)
  );

drop policy if exists "Users can mark own notifications read" on public.notifications;
create policy "Users can mark own notifications read"
  on public.notifications for update using (auth.uid() = user_id);

-- ── 9. REALTIME ─────────────────────────────────────────────
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'team_tasks'
  ) then
    alter publication supabase_realtime add table public.team_tasks;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

-- Verify all 8 tables
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in (
    'team_milestones', 'team_tasks', 'task_comments', 'task_submissions',
    'team_notices', 'team_notice_acks', 'team_files', 'notifications'
  )
order by table_name;
