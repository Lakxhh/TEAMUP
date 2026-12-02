-- ============================================================
-- Migration 0006: My Teams
-- Tables: teams, team_members, team_invitations, team_activity
-- ============================================================

-- ── 1. TEAMS ────────────────────────────────────────────────
create table if not exists public.teams (
  id          uuid        primary key default gen_random_uuid(),
  name        text        not null check (length(trim(name)) >= 2),
  description text        not null default '',
  logo_url    text        not null default '',
  created_by  uuid        not null references public.profiles(id) on delete cascade,
  status      text        not null default 'active'
                check (status in ('active', 'archived')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists teams_created_by_idx on public.teams(created_by);
create index if not exists teams_status_idx      on public.teams(status);

-- auto-update updated_at
create or replace function public.set_teams_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists teams_updated_at_trigger on public.teams;
create trigger teams_updated_at_trigger
  before update on public.teams
  for each row execute function public.set_teams_updated_at();

-- ── 2. TEAM MEMBERS ─────────────────────────────────────────
create table if not exists public.team_members (
  id        uuid        primary key default gen_random_uuid(),
  team_id   uuid        not null references public.teams(id) on delete cascade,
  user_id   uuid        not null references public.profiles(id) on delete cascade,
  role      text        not null default 'member'
              check (role in ('owner', 'admin', 'lead', 'member')),
  status    text        not null default 'active'
              check (status in ('active', 'removed')),
  joined_at timestamptz not null default now(),
  constraint team_members_unique_user unique (team_id, user_id)
);

create index if not exists team_members_team_id_idx on public.team_members(team_id);
create index if not exists team_members_user_id_idx on public.team_members(user_id);

-- ── 3. TEAM INVITATIONS ─────────────────────────────────────
create table if not exists public.team_invitations (
  id              uuid        primary key default gen_random_uuid(),
  team_id         uuid        not null references public.teams(id) on delete cascade,
  invited_by      uuid        not null references public.profiles(id) on delete cascade,
  invited_user_id uuid        not null references public.profiles(id) on delete cascade,
  status          text        not null default 'pending'
                    check (status in ('pending', 'accepted', 'rejected', 'cancelled')),
  created_at      timestamptz not null default now(),
  constraint team_invitations_no_duplicate unique (team_id, invited_user_id)
);

create index if not exists team_invitations_team_id_idx        on public.team_invitations(team_id);
create index if not exists team_invitations_invited_user_id_idx on public.team_invitations(invited_user_id);
create index if not exists team_invitations_status_idx          on public.team_invitations(status);

-- ── 4. TEAM ACTIVITY ────────────────────────────────────────
create table if not exists public.team_activity (
  id            uuid        primary key default gen_random_uuid(),
  team_id       uuid        not null references public.teams(id) on delete cascade,
  user_id       uuid        references public.profiles(id) on delete set null,
  activity_type text        not null,
  description   text        not null default '',
  created_at    timestamptz not null default now()
);

create index if not exists team_activity_team_id_idx on public.team_activity(team_id);
create index if not exists team_activity_created_at_idx on public.team_activity(created_at desc);

-- ── 5. ROW LEVEL SECURITY ───────────────────────────────────

-- Security-definer helpers to avoid RLS infinite recursion on team_members
create or replace function public.is_team_member(p_team_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.team_members
    where team_id = p_team_id
      and user_id = auth.uid()
      and status = 'active'
  );
$$;

create or replace function public.has_team_role(p_team_id uuid, p_roles text[])
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.team_members
    where team_id = p_team_id
      and user_id = auth.uid()
      and status = 'active'
      and role = any(p_roles)
  );
$$;

grant execute on function public.is_team_member(uuid)         to authenticated;
grant execute on function public.has_team_role(uuid, text[]) to authenticated;

alter table public.teams            enable row level security;
alter table public.team_members     enable row level security;
alter table public.team_invitations enable row level security;
alter table public.team_activity    enable row level security;

-- teams: creator or active members can read their own teams
drop policy if exists "Team members can view their teams" on public.teams;
create policy "Team members can view their teams"
  on public.teams for select
  using (
    created_by = auth.uid()
    or public.is_team_member(id)
  );

-- teams: authenticated users can create teams
drop policy if exists "Authenticated users can create teams" on public.teams;
create policy "Authenticated users can create teams"
  on public.teams for insert
  with check (auth.uid() = created_by);

-- teams: owner can update team
drop policy if exists "Owner can update team" on public.teams;
create policy "Owner can update team"
  on public.teams for update
  using (public.has_team_role(id, array['owner']));

-- teams: owner can delete team
drop policy if exists "Owner can delete team" on public.teams;
create policy "Owner can delete team"
  on public.teams for delete
  using (public.has_team_role(id, array['owner']));

-- team_members: members can view members of their teams
drop policy if exists "Members can view team roster" on public.team_members;
create policy "Members can view team roster"
  on public.team_members for select
  using (public.is_team_member(team_id));

-- team_members: creator (as owner), accepted invitee (as member), or owner/admin can add members
drop policy if exists "Owner and admin can add members" on public.team_members;
create policy "Owner and admin can add members"
  on public.team_members for insert
  with check (
    (
      user_id = auth.uid()
      and role = 'owner'
      and exists (
        select 1 from public.teams t
        where t.id = team_id and t.created_by = auth.uid()
      )
    )
    or (
      user_id = auth.uid()
      and role = 'member'
      and exists (
        select 1 from public.team_invitations ti
        where ti.team_id = team_id
          and ti.invited_user_id = auth.uid()
          and ti.status = 'accepted'
      )
    )
    or public.has_team_role(team_id, array['owner', 'admin'])
  );

-- team_members: owner/admin can update member roles; member can update their own status (leave)
drop policy if exists "Owner and admin can update member roles" on public.team_members;
create policy "Owner and admin can update member roles"
  on public.team_members for update
  using (
    user_id = auth.uid()
    or public.has_team_role(team_id, array['owner', 'admin'])
  );

-- team_invitations: invited user and team members can read invitations
drop policy if exists "Team members can view invitations" on public.team_invitations;
create policy "Team members can view invitations"
  on public.team_invitations for select
  using (
    invited_user_id = auth.uid()
    or invited_by = auth.uid()
    or public.is_team_member(team_id)
  );

-- team_invitations: owner/admin/lead can send invitations
drop policy if exists "Owner admin lead can send invitations" on public.team_invitations;
create policy "Owner admin lead can send invitations"
  on public.team_invitations for insert
  with check (
    auth.uid() = invited_by
    and public.has_team_role(team_id, array['owner', 'admin', 'lead'])
  );

-- team_invitations: invited user can respond; inviter or owner/admin can cancel/re-invite
drop policy if exists "Invited user and inviter can update invitation" on public.team_invitations;
create policy "Invited user and inviter can update invitation"
  on public.team_invitations for update
  using (
    invited_user_id = auth.uid()
    or invited_by = auth.uid()
    or public.has_team_role(team_id, array['owner', 'admin'])
  );

-- team_activity: team members can read activity
drop policy if exists "Team members can view activity" on public.team_activity;
create policy "Team members can view activity"
  on public.team_activity for select
  using (public.is_team_member(team_id));

-- team_activity: team members can insert activity
drop policy if exists "Team members can log activity" on public.team_activity;
create policy "Team members can log activity"
  on public.team_activity for insert
  with check (public.is_team_member(team_id));

-- ── 6. HELPER RPCs ──────────────────────────────────────────

-- Fetch teams the current user is an active member of, with member count
create or replace function public.get_my_teams()
returns table (
  id          uuid,
  name        text,
  description text,
  logo_url    text,
  created_by  uuid,
  status      text,
  created_at  timestamptz,
  updated_at  timestamptz,
  my_role     text,
  member_count bigint
)
language sql security definer
set search_path = public
as $$
  select
    t.id,
    t.name,
    t.description,
    t.logo_url,
    t.created_by,
    t.status,
    t.created_at,
    t.updated_at,
    me.role as my_role,
    (
      select count(*) from public.team_members tm2
      where tm2.team_id = t.id and tm2.status = 'active'
    ) as member_count
  from public.teams t
  join public.team_members me
    on me.team_id = t.id
   and me.user_id = auth.uid()
   and me.status = 'active'
  order by t.updated_at desc;
$$;

-- Fetch pending invitations for the current user with team + inviter info
create or replace function public.get_my_pending_invitations()
returns table (
  id              uuid,
  team_id         uuid,
  team_name       text,
  team_description text,
  invited_by      uuid,
  inviter_name    text,
  inviter_username text,
  status          text,
  created_at      timestamptz
)
language sql security definer
set search_path = public
as $$
  select
    ti.id,
    ti.team_id,
    t.name  as team_name,
    t.description as team_description,
    ti.invited_by,
    p.full_name  as inviter_name,
    p.username   as inviter_username,
    ti.status,
    ti.created_at
  from public.team_invitations ti
  join public.teams    t on t.id = ti.team_id
  join public.profiles p on p.id = ti.invited_by
  where ti.invited_user_id = auth.uid()
    and ti.status = 'pending'
  order by ti.created_at desc;
$$;

-- ── 7. GRANT EXECUTE ────────────────────────────────────────
grant execute on function public.get_my_teams()               to authenticated;
grant execute on function public.get_my_pending_invitations() to authenticated;

-- ── Verification query (returns row counts after migration) ──
select
  (select count(*) from information_schema.tables where table_schema='public' and table_name='teams')           as teams_table,
  (select count(*) from information_schema.tables where table_schema='public' and table_name='team_members')    as team_members_table,
  (select count(*) from information_schema.tables where table_schema='public' and table_name='team_invitations') as team_invitations_table,
  (select count(*) from information_schema.tables where table_schema='public' and table_name='team_activity')   as team_activity_table;
