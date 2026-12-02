-- ============================================================
-- Migration 0013: Step 13 — Ratings, Reputation & Verification
-- Table: teammate_reviews + reputation summary RPC
-- ============================================================

create table if not exists public.teammate_reviews (
  id                 uuid        primary key default gen_random_uuid(),
  reviewer_id        uuid        not null references public.profiles(id) on delete cascade,
  reviewee_id        uuid        not null references public.profiles(id) on delete cascade,
  team_id            uuid        references public.teams(id) on delete set null,
  rating             integer     not null check (rating >= 1 and rating <= 5),
  skill_endorsements text[]      not null default '{}',
  comment            text        not null default '',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint teammate_reviews_no_self check (reviewer_id <> reviewee_id),
  constraint teammate_reviews_unique_pair unique (reviewer_id, reviewee_id)
);

create index if not exists teammate_reviews_reviewee_idx on public.teammate_reviews(reviewee_id, created_at desc);

alter table public.teammate_reviews enable row level security;

drop policy if exists "Everyone can view teammate reviews" on public.teammate_reviews;
create policy "Everyone can view teammate reviews"
  on public.teammate_reviews for select
  using (true);

drop policy if exists "Users can create teammate reviews" on public.teammate_reviews;
create policy "Users can create teammate reviews"
  on public.teammate_reviews for insert
  with check (auth.uid() = reviewer_id and reviewer_id <> reviewee_id);

drop policy if exists "Users can update own reviews" on public.teammate_reviews;
create policy "Users can update own reviews"
  on public.teammate_reviews for update
  using (auth.uid() = reviewer_id);

drop policy if exists "Users can delete own reviews" on public.teammate_reviews;
create policy "Users can delete own reviews"
  on public.teammate_reviews for delete
  using (auth.uid() = reviewer_id);

create or replace function public.get_user_reputation(p_user_id uuid)
returns table (
  avg_rating       numeric(3,2),
  review_count     bigint,
  teams_count      bigint,
  showcases_count  bigint
)
language sql security definer
set search_path = public
as $$
  select
    coalesce(round(avg(r.rating)::numeric, 2), 0)::numeric(3,2) as avg_rating,
    count(r.id) as review_count,
    (
      select count(*) from public.team_members tm
      where tm.user_id = p_user_id and tm.status = 'active'
    ) as teams_count,
    (
      select count(*) from public.project_showcases ps
      where ps.owner_id = p_user_id and ps.is_published = true
    ) as showcases_count
  from public.teammate_reviews r
  where r.reviewee_id = p_user_id;
$$;

grant execute on function public.get_user_reputation(uuid) to anon, authenticated;

select table_name
from information_schema.tables
where table_schema = 'public' and table_name = 'teammate_reviews';
