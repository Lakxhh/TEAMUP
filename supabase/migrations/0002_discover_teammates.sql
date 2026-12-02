-- TeamUp Step 5A: Discover Teammates schema, privacy controls, and RLS
-- Run this in Supabase Dashboard -> SQL Editor -> New Query.

-- 1. Extend public.profiles with Discover fields & explicit public opt-in
alter table public.profiles
  add column if not exists experience text not null default '',
  add column if not exists interests text[] not null default '{}',
  add column if not exists is_public boolean not null default false;

-- Replace Step 4 broad SELECT policy with public opt-in + owner-read policies
drop policy if exists "Profiles are viewable by authenticated users" on public.profiles;
drop policy if exists "Public profiles are viewable by everyone" on public.profiles;
create policy "Public profiles are viewable by everyone"
  on public.profiles
  for select
  to anon, authenticated
  using (is_public = true);

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

-- 2. Track per-user Discover decisions (interested, skipped, shortlisted)
create table if not exists public.teammate_decisions (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references public.profiles (id) on delete cascade,
  target_id uuid not null references public.profiles (id) on delete cascade,
  decision text not null check (decision in ('interested', 'skipped', 'shortlisted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint teammate_decisions_no_self check (actor_id <> target_id),
  constraint teammate_decisions_unique_pair unique (actor_id, target_id)
);

create index if not exists teammate_decisions_actor_decision_idx
  on public.teammate_decisions (actor_id, decision);

create or replace function public.handle_teammate_decisions_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_teammate_decisions_updated on public.teammate_decisions;
create trigger on_teammate_decisions_updated
  before update on public.teammate_decisions
  for each row
  execute function public.handle_teammate_decisions_updated_at();

alter table public.teammate_decisions enable row level security;

drop policy if exists "Users can view their own decisions" on public.teammate_decisions;
create policy "Users can view their own decisions"
  on public.teammate_decisions
  for select
  to authenticated
  using (auth.uid() = actor_id);

drop policy if exists "Users can create their own decisions" on public.teammate_decisions;
create policy "Users can create their own decisions"
  on public.teammate_decisions
  for insert
  to authenticated
  with check (auth.uid() = actor_id and actor_id <> target_id);

drop policy if exists "Users can update their own decisions" on public.teammate_decisions;
create policy "Users can update their own decisions"
  on public.teammate_decisions
  for update
  to authenticated
  using (auth.uid() = actor_id)
  with check (auth.uid() = actor_id and actor_id <> target_id);

drop policy if exists "Users can delete their own decisions" on public.teammate_decisions;
create policy "Users can delete their own decisions"
  on public.teammate_decisions
  for delete
  to authenticated
  using (auth.uid() = actor_id);

-- 3. Store mutual interest connections automatically when both express interest
create table if not exists public.connections (
  user_a uuid not null references public.profiles (id) on delete cascade,
  user_b uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'connected' check (status in ('connected', 'archived')),
  created_at timestamptz not null default now(),
  primary key (user_a, user_b),
  constraint connections_canonical_order check (user_a < user_b)
);

alter table public.connections enable row level security;

drop policy if exists "Users can view their own connections" on public.connections;
create policy "Users can view their own connections"
  on public.connections
  for select
  to authenticated
  using (auth.uid() = user_a or auth.uid() = user_b);

create or replace function public.handle_mutual_interest()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_a uuid;
  v_user_b uuid;
begin
  if new.decision <> 'interested' then
    return new;
  end if;

  if exists (
    select 1
    from public.teammate_decisions d
    where d.actor_id = new.target_id
      and d.target_id = new.actor_id
      and d.decision = 'interested'
  ) then
    v_user_a := least(new.actor_id, new.target_id);
    v_user_b := greatest(new.actor_id, new.target_id);

    insert into public.connections (user_a, user_b)
    values (v_user_a, v_user_b)
    on conflict (user_a, user_b) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_teammate_decision_mutual_interest on public.teammate_decisions;
create trigger on_teammate_decision_mutual_interest
  after insert or update of decision on public.teammate_decisions
  for each row
  execute function public.handle_mutual_interest();

-- 4. Discover feed query: public profiles only, never self, never already decided
create or replace function public.get_discover_profiles(p_limit int default 20)
returns setof public.profiles
language sql
stable
security invoker
as $$
  select p.*
  from public.profiles p
  where p.is_public = true
    and length(trim(p.full_name)) > 0
    and (auth.uid() is null or p.id <> auth.uid())
    and (
      auth.uid() is null
      or not exists (
        select 1
        from public.teammate_decisions d
        where d.actor_id = auth.uid()
          and d.target_id = p.id
      )
    )
  order by p.updated_at desc
  limit greatest(1, least(coalesce(p_limit, 20), 50));
$$;

grant execute on function public.get_discover_profiles(int) to anon, authenticated;
