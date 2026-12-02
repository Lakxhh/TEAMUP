-- ============================================================
-- Migration 0019: AI-Powered Smart Teammate Matching
-- Adds: saved_recommendations, get_smart_match_candidates RPC,
--       get_team_member_profiles RPC (for Skill Gap Analysis)
-- ============================================================

-- 1. Saved & Dismissed Recommendations
create table if not exists public.saved_recommendations (
  id             uuid        primary key default gen_random_uuid(),
  user_id        uuid        not null references public.profiles(id) on delete cascade,
  target_user_id uuid        not null references public.profiles(id) on delete cascade,
  team_id        uuid        references public.teams(id) on delete cascade,
  status         text        not null default 'saved' check (status in ('saved', 'dismissed')),
  match_score    integer     not null default 0,
  match_reasons  text[]      not null default '{}',
  created_at     timestamptz not null default now(),
  constraint saved_recommendations_no_self check (user_id <> target_user_id),
  constraint saved_recommendations_unique unique (user_id, target_user_id)
);

create index if not exists saved_recommendations_user_status_idx
  on public.saved_recommendations(user_id, status, created_at desc);

alter table public.saved_recommendations enable row level security;

drop policy if exists "Users manage own recommendations" on public.saved_recommendations;
create policy "Users manage own recommendations"
  on public.saved_recommendations for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2. Privacy-Respecting Candidate Fetch RPC
drop function if exists public.get_smart_match_candidates(integer);

create or replace function public.get_smart_match_candidates(p_limit integer default 60)
returns table (
  id              uuid,
  full_name       text,
  username        text,
  role            text,
  organization    text,
  course_branch   text,
  bio             text,
  experience      text,
  skills          text[],
  interests       text[],
  languages       text[],
  availability    text,
  avatar_url      text,
  showcases_count bigint,
  avg_rating      numeric(3,2)
)
language sql security definer
set search_path = public
as $$
  select
    p.id,
    p.full_name,
    p.username,
    p.role,
    p.organization,
    p.course_branch,
    p.bio,
    p.experience,
    p.skills,
    p.interests,
    p.languages,
    p.availability,
    p.avatar_url,
    (
      select count(distinct ps.id)
      from public.project_showcases ps
      left join public.showcase_contributors sc
        on sc.showcase_id = ps.id and sc.user_id = p.id and sc.show_on_profile = true
      where ps.visibility = 'public'
        and (ps.owner_id = p.id or sc.user_id is not null)
    ) as showcases_count,
    coalesce(
      (
        select round(avg(tr.rating)::numeric, 2)::numeric(3,2)
        from public.teammate_reviews tr
        where tr.reviewee_id = p.id and tr.is_flagged = false
      ),
      0::numeric(3,2)
    ) as avg_rating
  from public.profiles p
  where p.is_public = true
    and (auth.uid() is null or p.id <> auth.uid())
    -- Respect blocks in either direction
    and (
      auth.uid() is null
      or not exists (
        select 1 from public.user_blocks ub
        where (ub.blocker_id = auth.uid() and ub.blocked_id = p.id)
           or (ub.blocker_id = p.id and ub.blocked_id = auth.uid())
      )
    )
    -- Respect dismissed recommendations
    and (
      auth.uid() is null
      or not exists (
        select 1 from public.saved_recommendations sr
        where sr.user_id = auth.uid()
          and sr.target_user_id = p.id
          and sr.status = 'dismissed'
      )
    )
    -- Respect already-skipped profiles in Discover
    and (
      auth.uid() is null
      or not exists (
        select 1 from public.teammate_decisions td
        where td.actor_id = auth.uid()
          and td.target_id = p.id
          and td.decision = 'skipped'
      )
    )
  order by p.updated_at desc
  limit greatest(1, least(p_limit, 100));
$$;

grant execute on function public.get_smart_match_candidates(integer) to authenticated;

-- 3. Team Member Profiles RPC for Skill Gap & Team Balance Analysis
drop function if exists public.get_team_member_profiles(uuid);

create or replace function public.get_team_member_profiles(p_team_id uuid)
returns table (
  user_id      uuid,
  full_name    text,
  team_role    text,
  profile_role text,
  skills       text[],
  interests    text[],
  languages    text[],
  availability text
)
language sql security definer
set search_path = public
as $$
  select
    p.id as user_id,
    p.full_name,
    tm.role as team_role,
    p.role as profile_role,
    p.skills,
    p.interests,
    p.languages,
    p.availability
  from public.team_members tm
  join public.profiles p on p.id = tm.user_id
  where tm.team_id = p_team_id
    and tm.status = 'active'
    and public.is_team_member(p_team_id);
$$;

grant execute on function public.get_team_member_profiles(uuid) to authenticated;
