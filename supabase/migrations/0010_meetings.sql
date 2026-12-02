-- ============================================================
-- Migration 0010: Step 11 — Audio/Video Meetings & Screen Sharing
-- Table: team_meetings
-- ============================================================

create table if not exists public.team_meetings (
  id            uuid        primary key default gen_random_uuid(),
  team_id       uuid        not null references public.teams(id) on delete cascade,
  created_by    uuid        not null references public.profiles(id) on delete cascade,
  title         text        not null check (length(trim(title)) >= 2),
  meeting_type  text        not null default 'video'
                  check (meeting_type in ('audio', 'video', 'screen_share')),
  meeting_url   text        not null check (length(trim(meeting_url)) >= 8),
  scheduled_for timestamptz,
  status        text        not null default 'live'
                  check (status in ('scheduled', 'live', 'ended')),
  ended_at      timestamptz,
  created_at    timestamptz not null default now()
);

create index if not exists team_meetings_team_status_idx
  on public.team_meetings(team_id, status, created_at desc);

alter table public.team_meetings enable row level security;

drop policy if exists "Members can view team meetings" on public.team_meetings;
create policy "Members can view team meetings"
  on public.team_meetings for select
  using (public.is_team_member(team_id));

drop policy if exists "Members can start or schedule meetings" on public.team_meetings;
create policy "Members can start or schedule meetings"
  on public.team_meetings for insert
  with check (auth.uid() = created_by and public.is_team_member(team_id));

drop policy if exists "Host or leads can update meetings" on public.team_meetings;
create policy "Host or leads can update meetings"
  on public.team_meetings for update
  using (
    created_by = auth.uid()
    or public.has_team_role(team_id, array['owner', 'admin', 'lead'])
  );

drop policy if exists "Host or admins can delete meetings" on public.team_meetings;
create policy "Host or admins can delete meetings"
  on public.team_meetings for delete
  using (
    created_by = auth.uid()
    or public.has_team_role(team_id, array['owner', 'admin'])
  );

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'team_meetings'
  ) then
    alter publication supabase_realtime add table public.team_meetings;
  end if;
end $$;

select table_name
from information_schema.tables
where table_schema = 'public' and table_name = 'team_meetings';
