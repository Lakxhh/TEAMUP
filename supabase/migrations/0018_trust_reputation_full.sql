-- ============================================================
-- Migration 0018: Step 13 — Trust, Reputation & Skill Verification
-- Adds: skill_endorsements, verified contributions, collaboration
--       eligibility checks, review reporting, and server-side score
-- ============================================================

-- 1. Skill Endorsements (per-skill, deduplicated, no self-endorsement)
create table if not exists public.skill_endorsements (
  id           uuid        primary key default gen_random_uuid(),
  endorser_id  uuid        not null references public.profiles(id) on delete cascade,
  recipient_id uuid        not null references public.profiles(id) on delete cascade,
  skill        text        not null check (length(trim(skill)) >= 1),
  created_at   timestamptz not null default now(),
  constraint skill_endorsements_no_self check (endorser_id <> recipient_id)
);

create unique index if not exists skill_endorsements_unique_idx
  on public.skill_endorsements (endorser_id, recipient_id, lower(trim(skill)));

create index if not exists skill_endorsements_recipient_idx
  on public.skill_endorsements (recipient_id);

alter table public.skill_endorsements enable row level security;

drop policy if exists "Anyone can view skill endorsements" on public.skill_endorsements;
create policy "Anyone can view skill endorsements"
  on public.skill_endorsements for select
  using (true);

drop policy if exists "Users can endorse other users skills" on public.skill_endorsements;
create policy "Users can endorse other users skills"
  on public.skill_endorsements for insert
  to authenticated
  with check (auth.uid() = endorser_id and endorser_id <> recipient_id);

drop policy if exists "Users can remove own skill endorsements" on public.skill_endorsements;
create policy "Users can remove own skill endorsements"
  on public.skill_endorsements for delete
  to authenticated
  using (auth.uid() = endorser_id);

-- 2. Verified Project Contributions
alter table public.showcase_contributors
  add column if not exists is_verified boolean not null default false,
  add column if not exists verified_by uuid references public.profiles(id) on delete set null;

-- 3. Ensure content_reports exists and allow reporting reviews
create table if not exists public.content_reports (
  id          uuid        primary key default gen_random_uuid(),
  reporter_id uuid        not null references public.profiles(id) on delete cascade,
  target_type text        not null,
  target_id   text        not null,
  reason      text        not null check (reason in ('spam', 'harassment', 'inappropriate', 'scam', 'other')),
  details     text        not null default '',
  status      text        not null default 'open' check (status in ('open', 'reviewed', 'resolved')),
  created_at  timestamptz not null default now()
);

alter table public.content_reports enable row level security;

drop policy if exists "Users can view own reports" on public.content_reports;
create policy "Users can view own reports"
  on public.content_reports for select
  using (auth.uid() = reporter_id);

drop policy if exists "Users can submit reports" on public.content_reports;
create policy "Users can submit reports"
  on public.content_reports for insert
  to authenticated
  with check (auth.uid() = reporter_id);

alter table public.content_reports
  drop constraint if exists content_reports_target_type_check;
alter table public.content_reports
  add constraint content_reports_target_type_check
  check (target_type in ('user', 'team', 'opportunity', 'showcase', 'message', 'review'));

-- 4. Collaboration Eligibility Helper
create or replace function public.shares_collaboration(p_user_a uuid, p_user_b uuid)
returns boolean
language sql security definer
set search_path = public
as $$
  select
    p_user_a is not null
    and p_user_b is not null
    and p_user_a <> p_user_b
    and (
      -- Shared active team membership
      exists (
        select 1
        from public.team_members tm1
        join public.team_members tm2 on tm1.team_id = tm2.team_id
        where tm1.user_id = p_user_a and tm1.status = 'active'
          and tm2.user_id = p_user_b and tm2.status = 'active'
      )
      or
      -- Co-contributed on a project showcase
      exists (
        select 1
        from public.showcase_contributors sc1
        join public.showcase_contributors sc2 on sc1.showcase_id = sc2.showcase_id
        where sc1.user_id = p_user_a
          and sc2.user_id = p_user_b
      )
    );
$$;

grant execute on function public.shares_collaboration(uuid, uuid) to authenticated;

-- 5. Enforce collaboration eligibility on teammate_reviews RLS
alter table public.teammate_reviews
  add column if not exists is_flagged boolean not null default false;

drop policy if exists "Users can create teammate reviews" on public.teammate_reviews;
create policy "Users can create teammate reviews"
  on public.teammate_reviews for insert
  to authenticated
  with check (
    auth.uid() = reviewer_id
    and reviewer_id <> reviewee_id
    and public.shares_collaboration(auth.uid(), reviewee_id)
  );

drop policy if exists "Users can update own reviews" on public.teammate_reviews;
create policy "Users can update own reviews"
  on public.teammate_reviews for update
  to authenticated
  using (auth.uid() = reviewer_id)
  with check (
    auth.uid() = reviewer_id
    and public.shares_collaboration(auth.uid(), reviewee_id)
  );

-- 6. Server-Side Transparent Reputation Score & Reliability Metrics
drop function if exists public.get_user_reputation(uuid);

create or replace function public.get_user_reputation(p_user_id uuid)
returns table (
  avg_rating            numeric(3,2),
  review_count          bigint,
  teams_count           bigint,
  showcases_count       bigint,
  completed_projects    bigint,
  verified_contribs     bigint,
  completed_tasks       bigint,
  leadership_teams      bigint,
  hackathons_count      bigint,
  endorsements_count    bigint,
  reputation_score      integer
)
language plpgsql security definer
set search_path = public
as $$
declare
  v_avg_rating numeric(3,2) := 0;
  v_review_count bigint := 0;
  v_teams_count bigint := 0;
  v_showcases_count bigint := 0;
  v_completed_projects bigint := 0;
  v_verified_contribs bigint := 0;
  v_completed_tasks bigint := 0;
  v_leadership_teams bigint := 0;
  v_hackathons_count bigint := 0;
  v_endorsements_count bigint := 0;
  v_score integer := 0;
begin
  select
    coalesce(round(avg(r.rating)::numeric, 2), 0)::numeric(3,2),
    count(r.id)
  into v_avg_rating, v_review_count
  from public.teammate_reviews r
  where r.reviewee_id = p_user_id and r.is_flagged = false;

  select
    count(*),
    count(*) filter (where tm.role in ('owner', 'admin', 'lead'))
  into v_teams_count, v_leadership_teams
  from public.team_members tm
  where tm.user_id = p_user_id and tm.status = 'active';

  select
    count(distinct ps.id),
    count(distinct ps.id) filter (where ps.status = 'completed'),
    count(distinct ps.id) filter (where sc.is_verified = true)
  into v_showcases_count, v_completed_projects, v_verified_contribs
  from public.project_showcases ps
  left join public.showcase_contributors sc
    on sc.showcase_id = ps.id and sc.user_id = p_user_id
  where ps.visibility = 'public'
    and (ps.owner_id = p_user_id or (sc.user_id is not null and sc.show_on_profile = true));

  select count(*)
  into v_completed_tasks
  from public.team_tasks tt
  where tt.assigned_to = p_user_id and tt.status = 'completed';

  select
    (select count(*) from public.event_registrations er where er.user_id = p_user_id)
    + (
      select count(*) from public.project_showcases ps
      where ps.owner_id = p_user_id and ps.category = 'hackathon'
    )
  into v_hackathons_count;

  select count(*)
  into v_endorsements_count
  from public.skill_endorsements se
  where se.recipient_id = p_user_id;

  v_score := least(
    1000,
    least(200, v_completed_projects * 40)::integer
    + least(250, v_verified_contribs * 50)::integer
    + least(200, round((v_avg_rating / 5.0) * least(v_review_count, 5) * 40))::integer
    + least(200, (v_teams_count * 25 + v_completed_tasks * 5))::integer
    + least(150, v_endorsements_count * 10)::integer
  );

  return query select
    v_avg_rating,
    v_review_count,
    v_teams_count,
    v_showcases_count,
    v_completed_projects,
    v_verified_contribs,
    v_completed_tasks,
    v_leadership_teams,
    v_hackathons_count,
    v_endorsements_count,
    v_score;
end;
$$;

grant execute on function public.get_user_reputation(uuid) to anon, authenticated;
