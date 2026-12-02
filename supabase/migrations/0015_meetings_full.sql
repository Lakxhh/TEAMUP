-- ============================================================
-- Migration 0015: Step 11 Full Meeting System
-- Extends team_meetings with agenda & notes
-- Adds meeting_participants & meeting_action_items
-- ============================================================

alter table public.team_meetings
  add column if not exists agenda text not null default '',
  add column if not exists notes  text not null default '';

create table if not exists public.meeting_participants (
  meeting_id uuid        not null references public.team_meetings(id) on delete cascade,
  team_id    uuid        not null references public.teams(id) on delete cascade,
  user_id    uuid        not null references public.profiles(id) on delete cascade,
  status     text        not null default 'joined'
               check (status in ('invited', 'joined', 'left')),
  joined_at  timestamptz not null default now(),
  left_at    timestamptz,
  primary key (meeting_id, user_id)
);

create table if not exists public.meeting_action_items (
  id             uuid        primary key default gen_random_uuid(),
  meeting_id     uuid        not null references public.team_meetings(id) on delete cascade,
  team_id        uuid        not null references public.teams(id) on delete cascade,
  created_by     uuid        not null references public.profiles(id) on delete cascade,
  assigned_to    uuid        references public.profiles(id) on delete set null,
  title          text        not null check (length(trim(title)) >= 2),
  is_done        boolean     not null default false,
  linked_task_id uuid        references public.team_tasks(id) on delete set null,
  created_at     timestamptz not null default now()
);

create index if not exists meeting_action_items_meeting_idx
  on public.meeting_action_items(meeting_id, created_at asc);

alter table public.meeting_participants enable row level security;
alter table public.meeting_action_items enable row level security;

drop policy if exists "Members can view meeting participants" on public.meeting_participants;
create policy "Members can view meeting participants"
  on public.meeting_participants for select
  using (public.is_team_member(team_id));

drop policy if exists "Members can track own participation" on public.meeting_participants;
create policy "Members can track own participation"
  on public.meeting_participants for all
  using (auth.uid() = user_id and public.is_team_member(team_id))
  with check (auth.uid() = user_id and public.is_team_member(team_id));

drop policy if exists "Members can view action items" on public.meeting_action_items;
create policy "Members can view action items"
  on public.meeting_action_items for select
  using (public.is_team_member(team_id));

drop policy if exists "Members can manage action items" on public.meeting_action_items;
create policy "Members can manage action items"
  on public.meeting_action_items for all
  using (public.is_team_member(team_id))
  with check (public.is_team_member(team_id));

select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in ('meeting_participants', 'meeting_action_items')
order by table_name;
