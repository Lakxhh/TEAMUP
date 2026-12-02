-- ============================================================
-- Migration 0021: Steps 17, 18, 19 — Analytics, Pro Tier & Learning Hub
-- ============================================================

-- 1. Step 18: User Subscriptions / Pro Membership Schema
create table if not exists public.user_subscriptions (
  id         uuid        primary key default gen_random_uuid(),
  user_id    uuid        not null unique references public.profiles(id) on delete cascade,
  tier       text        not null default 'free' check (tier in ('free', 'pro', 'team_pro')),
  status     text        not null default 'active' check (status in ('active', 'trialing', 'canceled')),
  provider   text        not null default 'manual' check (provider in ('manual', 'stripe', 'revenuecat')),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_subscriptions enable row level security;

drop policy if exists "Users view own subscription" on public.user_subscriptions;
create policy "Users view own subscription"
  on public.user_subscriptions for select
  to authenticated
  using (auth.uid() = user_id);

create or replace function public.activate_pro_trial()
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  insert into public.user_subscriptions (user_id, tier, status, provider, expires_at)
  values (auth.uid(), 'pro', 'trialing', 'manual', now() + interval '14 days')
  on conflict (user_id) do update
    set tier = 'pro',
        status = 'trialing',
        expires_at = now() + interval '14 days',
        updated_at = now();
end;
$$;

grant execute on function public.activate_pro_trial() to authenticated;

-- 2. Step 19: Learning & Skill Development Hub
create table if not exists public.learning_resources (
  id          uuid        primary key default gen_random_uuid(),
  title       text        not null,
  skill_tag   text        not null,
  level       text        not null default 'beginner' check (level in ('beginner', 'intermediate', 'advanced')),
  kind        text        not null default 'track' check (kind in ('track', 'challenge', 'guide')),
  summary     text        not null default '',
  url         text        not null default '',
  duration    text        not null default '30 min',
  created_at  timestamptz not null default now()
);

create table if not exists public.user_learning_progress (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references public.profiles(id) on delete cascade,
  resource_id uuid        not null references public.learning_resources(id) on delete cascade,
  status      text        not null default 'saved' check (status in ('saved', 'in_progress', 'completed')),
  updated_at  timestamptz not null default now(),
  constraint user_learning_progress_unique unique (user_id, resource_id)
);

alter table public.learning_resources     enable row level security;
alter table public.user_learning_progress enable row level security;

drop policy if exists "Anyone can view learning resources" on public.learning_resources;
create policy "Anyone can view learning resources"
  on public.learning_resources for select
  using (true);

drop policy if exists "Users manage own learning progress" on public.user_learning_progress;
create policy "Users manage own learning progress"
  on public.user_learning_progress for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Seed starter learning tracks & micro-challenges (idempotent)
insert into public.learning_resources (title, skill_tag, level, kind, summary, url, duration)
select v.title, v.skill_tag, v.level, v.kind, v.summary, v.url, v.duration
from (values
  ('React Native + Expo Router Mastery', 'React Native', 'intermediate', 'track', 'Build navigation, deep links, and responsive mobile UIs.', 'https://docs.expo.dev', '45 min'),
  ('TypeScript Strict Patterns for Teams', 'TypeScript', 'intermediate', 'guide', 'Write type-safe service layers and discriminated unions.', 'https://www.typescriptlang.org/docs/', '30 min'),
  ('Supabase RLS & Edge Functions Lab', 'Supabase', 'intermediate', 'challenge', 'Secure multi-tenant tables with Row Level Security.', 'https://supabase.com/docs', '40 min'),
  ('Applied LLM & RAG Prototype Challenge', 'Machine Learning', 'advanced', 'challenge', 'Build a grounded assistant with fallback safety.', 'https://ai.google.dev', '60 min'),
  ('Mobile UI/UX Design Systems', 'UI/UX Design', 'beginner', 'track', 'Design accessible spacing, contrast, and card hierarchies.', 'https://m3.material.io', '25 min'),
  ('Node.js & Postgres API Performance', 'Node.js', 'intermediate', 'guide', 'Optimize indexes, pagination, and query latency.', 'https://nodejs.org/en/docs', '35 min')
) as v(title, skill_tag, level, kind, summary, url, duration)
where not exists (select 1 from public.learning_resources limit 1);

-- 3. Step 17: Personal & Creator Analytics RPC
drop function if exists public.get_my_analytics(uuid);

create or replace function public.get_my_analytics(p_user_id uuid)
returns table (
  tasks_assigned     bigint,
  tasks_completed    bigint,
  teams_joined       bigint,
  meetings_joined    bigint,
  connections_count  bigint,
  showcases_owned    bigint,
  showcase_likes     bigint,
  learning_completed bigint
)
language sql security definer
set search_path = public
as $$
  select
    (select count(*) from public.team_tasks where assigned_to = p_user_id) as tasks_assigned,
    (select count(*) from public.team_tasks where assigned_to = p_user_id and status = 'completed') as tasks_completed,
    (select count(*) from public.team_members where user_id = p_user_id and status = 'active') as teams_joined,
    (select count(*) from public.meeting_participants where user_id = p_user_id) as meetings_joined,
    (select count(*) from public.connections where user_a = p_user_id or user_b = p_user_id) as connections_count,
    (select count(*) from public.project_showcases where owner_id = p_user_id) as showcases_owned,
    (
      select count(*)
      from public.showcase_likes sl
      join public.project_showcases ps on ps.id = sl.showcase_id
      where ps.owner_id = p_user_id
    ) as showcase_likes,
    (select count(*) from public.user_learning_progress where user_id = p_user_id and status = 'completed') as learning_completed;
$$;

grant execute on function public.get_my_analytics(uuid) to authenticated;
