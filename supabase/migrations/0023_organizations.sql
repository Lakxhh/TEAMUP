-- ============================================================
-- Migration 0023: Step 21 — Enterprise & Organization Workspaces
-- Adds: organizations, organization_members, teams.organization_id
-- ============================================================

create table if not exists public.organizations (
  id          uuid        primary key default gen_random_uuid(),
  owner_id    uuid        not null references public.profiles(id) on delete cascade,
  name        text        not null check (length(trim(name)) >= 2),
  org_type    text        not null default 'university'
                check (org_type in ('university', 'club', 'incubator', 'company', 'community')),
  domain      text        not null default '',
  description text        not null default '',
  invite_code text        not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 8),
  created_at  timestamptz not null default now()
);

create table if not exists public.organization_members (
  id              uuid        primary key default gen_random_uuid(),
  organization_id uuid        not null references public.organizations(id) on delete cascade,
  user_id         uuid        not null references public.profiles(id) on delete cascade,
  role            text        not null default 'member' check (role in ('owner', 'admin', 'member')),
  joined_at       timestamptz not null default now(),
  constraint organization_members_unique unique (organization_id, user_id)
);

alter table public.teams
  add column if not exists organization_id uuid references public.organizations(id) on delete set null;

create index if not exists teams_organization_idx
  on public.teams(organization_id) where organization_id is not null;

-- Security-definer helpers
create or replace function public.is_org_member(p_org_id uuid)
returns boolean
language sql security definer
set search_path = public
as $$
  select exists (
    select 1 from public.organization_members om
    where om.organization_id = p_org_id and om.user_id = auth.uid()
  );
$$;

grant execute on function public.is_org_member(uuid) to authenticated;

-- Join organization via invite code RPC
create or replace function public.join_organization_by_code(p_code text)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_org_id uuid;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select id into v_org_id
  from public.organizations
  where lower(invite_code) = lower(trim(p_code));

  if v_org_id is null then
    raise exception 'Invalid organization invite code';
  end if;

  insert into public.organization_members (organization_id, user_id, role)
  values (v_org_id, v_uid, 'member')
  on conflict (organization_id, user_id) do nothing;

  return v_org_id;
end;
$$;

grant execute on function public.join_organization_by_code(text) to authenticated;

alter table public.organizations        enable row level security;
alter table public.organization_members enable row level security;

drop policy if exists "Members view organizations" on public.organizations;
create policy "Members view organizations"
  on public.organizations for select
  to authenticated
  using (owner_id = auth.uid() or public.is_org_member(id));

drop policy if exists "Users create organizations" on public.organizations;
create policy "Users create organizations"
  on public.organizations for insert
  to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists "Owners update organizations" on public.organizations;
create policy "Owners update organizations"
  on public.organizations for update
  to authenticated
  using (auth.uid() = owner_id);

drop policy if exists "Members view org members" on public.organization_members;
create policy "Members view org members"
  on public.organization_members for select
  to authenticated
  using (public.is_org_member(organization_id));

drop policy if exists "Owners add org members" on public.organization_members;
create policy "Owners add org members"
  on public.organization_members for insert
  to authenticated
  with check (
    auth.uid() = user_id
    or exists (
      select 1 from public.organizations o
      where o.id = organization_id and o.owner_id = auth.uid()
    )
  );
