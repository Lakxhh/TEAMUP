-- ============================================================
-- Migration 0007: My Teams Enhancements
-- Adds category, project_info, visibility, open_roles to teams
-- Updates RLS & RPCs for public team discovery + open positions
-- ============================================================

-- 1. Add new columns to public.teams
alter table public.teams
  add column if not exists category     text   not null default 'project',
  add column if not exists project_info text   not null default '',
  add column if not exists visibility   text   not null default 'public',
  add column if not exists open_roles   text[] not null default '{}';

-- Add check constraints safely
alter table public.teams
  drop constraint if exists teams_visibility_check;
alter table public.teams
  add constraint teams_visibility_check
  check (visibility in ('public', 'private'));

alter table public.teams
  drop constraint if exists teams_category_check;
alter table public.teams
  add constraint teams_category_check
  check (category in (
    'project', 'hackathon', 'startup', 'open_source',
    'competition', 'research', 'study_group', 'other'
  ));

create index if not exists teams_visibility_idx on public.teams(visibility);
create index if not exists teams_category_idx   on public.teams(category);
create index if not exists teams_open_roles_gin on public.teams using gin(open_roles);

-- 2. Allow viewing public teams in addition to own/member teams
drop policy if exists "Team members can view their teams" on public.teams;
create policy "Team members can view their teams"
  on public.teams for select
  using (
    visibility = 'public'
    or created_by = auth.uid()
    or public.is_team_member(id)
  );

-- 3. Update get_my_teams() to include new columns
drop function if exists public.get_my_teams();
create function public.get_my_teams()
returns table (
  id           uuid,
  name         text,
  description  text,
  logo_url     text,
  created_by   uuid,
  status       text,
  category     text,
  project_info text,
  visibility   text,
  open_roles   text[],
  created_at   timestamptz,
  updated_at   timestamptz,
  my_role      text,
  member_count bigint
)
language sql security definer
set search_path = public
as $$
  select
    t.id, t.name, t.description, t.logo_url, t.created_by,
    t.status, t.category, t.project_info, t.visibility, t.open_roles,
    t.created_at, t.updated_at,
    me.role as my_role,
    (select count(*) from public.team_members tm2
     where tm2.team_id = t.id and tm2.status = 'active') as member_count
  from public.teams t
  join public.team_members me
    on me.team_id = t.id and me.user_id = auth.uid() and me.status = 'active'
  order by t.updated_at desc;
$$;

grant execute on function public.get_my_teams() to authenticated;

-- 4. Search public teams RPC (for Search -> Teams)
drop function if exists public.search_public_teams(text, text);
create function public.search_public_teams(
  p_query    text default '',
  p_category text default 'all'
)
returns table (
  id           uuid,
  name         text,
  description  text,
  logo_url     text,
  created_by   uuid,
  status       text,
  category     text,
  project_info text,
  visibility   text,
  open_roles   text[],
  created_at   timestamptz,
  updated_at   timestamptz,
  my_role      text,
  member_count bigint
)
language sql security definer
set search_path = public
as $$
  select
    t.id, t.name, t.description, t.logo_url, t.created_by,
    t.status, t.category, t.project_info, t.visibility, t.open_roles,
    t.created_at, t.updated_at,
    (
      select tm.role from public.team_members tm
      where tm.team_id = t.id and tm.user_id = auth.uid() and tm.status = 'active'
      limit 1
    ) as my_role,
    (
      select count(*) from public.team_members tm2
      where tm2.team_id = t.id and tm2.status = 'active'
    ) as member_count
  from public.teams t
  where t.status = 'active'
    and (t.visibility = 'public' or public.is_team_member(t.id))
    and (p_category = 'all' or t.category = p_category)
    and (
      coalesce(trim(p_query), '') = ''
      or t.name ilike '%' || trim(p_query) || '%'
      or t.description ilike '%' || trim(p_query) || '%'
      or t.project_info ilike '%' || trim(p_query) || '%'
      or exists (
        select 1 from unnest(t.open_roles) r
        where r ilike '%' || trim(p_query) || '%'
      )
    )
  order by t.updated_at desc
  limit 40;
$$;

grant execute on function public.search_public_teams(text, text) to anon, authenticated;

-- Verify new columns exist
select column_name
from information_schema.columns
where table_schema = 'public'
  and table_name = 'teams'
  and column_name in ('category', 'project_info', 'visibility', 'open_roles')
order by column_name;
