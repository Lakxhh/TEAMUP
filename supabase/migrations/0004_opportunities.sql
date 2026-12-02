-- TeamUp Step 7A: Opportunities Hub schema, indexes, RLS, and search RPC
-- Run this in Supabase Dashboard -> SQL Editor -> New Query.

-- 1. Opportunities table
create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  description text not null default '',
  category text not null default 'other'
    check (category in (
      'hackathon', 'startup', 'open_source', 'competition',
      'freelance', 'research', 'study_group', 'other'
    )),
  skills_required text[] not null default '{}',
  roles_needed text[] not null default '{}',
  commitment text not null default ''
    check (commitment in ('', 'part_time', 'full_time', 'one_time', 'flexible')),
  location text not null default '',
  is_remote boolean not null default true,
  deadline timestamptz,
  max_applicants int,
  status text not null default 'open'
    check (status in ('open', 'closed', 'draft')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Auto-update updated_at
create or replace function public.handle_opportunities_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_opportunities_updated on public.opportunities;
create trigger on_opportunities_updated
  before update on public.opportunities
  for each row
  execute function public.handle_opportunities_updated_at();

-- GIN indexes for array searches
create index if not exists opportunities_skills_gin_idx
  on public.opportunities using gin (skills_required);
create index if not exists opportunities_roles_gin_idx
  on public.opportunities using gin (roles_needed);
create index if not exists opportunities_category_idx
  on public.opportunities (category);
create index if not exists opportunities_status_idx
  on public.opportunities (status);
create index if not exists opportunities_creator_idx
  on public.opportunities (creator_id);

-- RLS for opportunities
alter table public.opportunities enable row level security;

-- Anyone (anon + auth) can view open opportunities
drop policy if exists "Open opportunities are viewable by everyone" on public.opportunities;
create policy "Open opportunities are viewable by everyone"
  on public.opportunities
  for select
  to anon, authenticated
  using (status = 'open');

-- Creators can also see their own drafts
drop policy if exists "Creators can view own opportunities" on public.opportunities;
create policy "Creators can view own opportunities"
  on public.opportunities
  for select
  to authenticated
  using (auth.uid() = creator_id);

-- Only authenticated users can create
drop policy if exists "Authenticated users can create opportunities" on public.opportunities;
create policy "Authenticated users can create opportunities"
  on public.opportunities
  for insert
  to authenticated
  with check (auth.uid() = creator_id);

-- Only the creator can update
drop policy if exists "Creators can update own opportunities" on public.opportunities;
create policy "Creators can update own opportunities"
  on public.opportunities
  for update
  to authenticated
  using (auth.uid() = creator_id)
  with check (auth.uid() = creator_id);

-- Only the creator can delete
drop policy if exists "Creators can delete own opportunities" on public.opportunities;
create policy "Creators can delete own opportunities"
  on public.opportunities
  for delete
  to authenticated
  using (auth.uid() = creator_id);

-- 2. Applications table
create table if not exists public.opportunity_applications (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  applicant_id uuid not null references public.profiles (id) on delete cascade,
  message text not null default '',
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint applications_unique_pair unique (opportunity_id, applicant_id)
);

create index if not exists applications_opportunity_idx
  on public.opportunity_applications (opportunity_id);
create index if not exists applications_applicant_idx
  on public.opportunity_applications (applicant_id);

-- Auto-update updated_at
create or replace function public.handle_applications_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_applications_updated on public.opportunity_applications;
create trigger on_applications_updated
  before update on public.opportunity_applications
  for each row
  execute function public.handle_applications_updated_at();

-- RLS for applications
alter table public.opportunity_applications enable row level security;

-- Applicants can view their own applications
drop policy if exists "Applicants can view own applications" on public.opportunity_applications;
create policy "Applicants can view own applications"
  on public.opportunity_applications
  for select
  to authenticated
  using (auth.uid() = applicant_id);

-- Opportunity creators can view applications to their opportunities
drop policy if exists "Creators can view applications to own opportunities" on public.opportunity_applications;
create policy "Creators can view applications to own opportunities"
  on public.opportunity_applications
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.opportunities o
      where o.id = opportunity_id
        and o.creator_id = auth.uid()
    )
  );

-- Authenticated users can apply (insert)
drop policy if exists "Authenticated users can apply" on public.opportunity_applications;
create policy "Authenticated users can apply"
  on public.opportunity_applications
  for insert
  to authenticated
  with check (
    auth.uid() = applicant_id
    and auth.uid() <> (
      select o.creator_id
      from public.opportunities o
      where o.id = opportunity_id
    )
  );

-- Applicants can update (withdraw) their own applications
drop policy if exists "Applicants can update own applications" on public.opportunity_applications;
create policy "Applicants can update own applications"
  on public.opportunity_applications
  for update
  to authenticated
  using (auth.uid() = applicant_id)
  with check (auth.uid() = applicant_id);

-- Creators can update application status (accept/reject)
drop policy if exists "Creators can update application status" on public.opportunity_applications;
create policy "Creators can update application status"
  on public.opportunity_applications
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.opportunities o
      where o.id = opportunity_id
        and o.creator_id = auth.uid()
    )
  );

-- 3. Search RPC for opportunities
create or replace function public.search_opportunities(
  p_query text default '',
  p_category text default null,
  p_limit int default 30
)
returns setof public.opportunities
language sql
stable
security invoker
as $$
  with params as (
    select
      trim(coalesce(p_query, '')) as q,
      nullif(trim(coalesce(p_category, '')), '') as cat,
      '%' || replace(
        replace(
          replace(trim(coalesce(p_query, '')), '\', '\\'),
          '%',
          '\%'
        ),
        '_',
        '\_'
      ) || '%' as pattern
  )
  select o.*
  from public.opportunities o
  cross join params
  where o.status = 'open'
    and (params.cat is null or o.category = params.cat)
    and (
      params.q = ''
      or o.title ilike params.pattern escape '\'
      or o.description ilike params.pattern escape '\'
      or o.location ilike params.pattern escape '\'
      or array_to_string(o.skills_required, ' ') ilike params.pattern escape '\'
      or array_to_string(o.roles_needed, ' ') ilike params.pattern escape '\'
    )
  order by o.created_at desc
  limit greatest(1, least(coalesce(p_limit, 30), 50));
$$;

grant execute on function public.search_opportunities(text, text, int) to anon, authenticated;
