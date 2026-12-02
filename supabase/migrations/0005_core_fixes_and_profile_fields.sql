-- TeamUp Step 7D (Phase 0): Core fixes, missing profile fields, and creator/applicant RLS
-- Run this in Supabase Dashboard -> SQL Editor -> New Query.

-- 1. Add missing profile fields (course/branch, CGPA, languages)
alter table public.profiles
  add column if not exists course_branch text not null default '',
  add column if not exists cgpa numeric(4,2),
  add column if not exists languages text[] not null default '{}';

alter table public.profiles
  drop constraint if exists profiles_cgpa_range_check;
alter table public.profiles
  add constraint profiles_cgpa_range_check
  check (cgpa is null or (cgpa >= 0 and cgpa <= 10));

create index if not exists profiles_languages_gin_idx
  on public.profiles using gin (languages);

-- 2. Allow opportunity creators to view profiles of users who applied to their opportunities
--    and allow connected users to view each other's profiles
drop policy if exists "Opportunity creators can view applicant profiles" on public.profiles;
create policy "Opportunity creators can view applicant profiles"
  on public.profiles
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.opportunity_applications a
      join public.opportunities o on o.id = a.opportunity_id
      where a.applicant_id = public.profiles.id
        and o.creator_id = auth.uid()
    )
  );

drop policy if exists "Users can view connected teammate profiles" on public.profiles;
create policy "Users can view connected teammate profiles"
  on public.profiles
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.connections c
      where (c.user_a = auth.uid() and c.user_b = public.profiles.id)
         or (c.user_b = auth.uid() and c.user_a = public.profiles.id)
    )
  );

-- 3. Update search_public_profiles RPC to handle @username queries, course_branch, and languages
create or replace function public.search_public_profiles(
  p_query text default '',
  p_availability text default null,
  p_limit int default 30
)
returns setof public.profiles
language sql
stable
security invoker
as $$
  with params as (
    select
      trim(coalesce(p_query, '')) as q,
      ltrim(trim(coalesce(p_query, '')), '@') as q_handle,
      nullif(trim(coalesce(p_availability, '')), '') as avail,
      '%' || replace(
        replace(
          replace(trim(coalesce(p_query, '')), '\', '\\'),
          '%',
          '\%'
        ),
        '_',
        '\_'
      ) || '%' as pattern,
      '%' || replace(
        replace(
          replace(ltrim(trim(coalesce(p_query, '')), '@'), '\', '\\'),
          '%',
          '\%'
        ),
        '_',
        '\_'
      ) || '%' as handle_pattern
  )
  select p.*
  from public.profiles p
  cross join params
  where p.is_public = true
    and length(trim(p.full_name)) > 0
    and (auth.uid() is null or p.id <> auth.uid())
    and (params.avail is null or p.availability = params.avail)
    and (
      params.q = ''
      or p.full_name ilike params.pattern escape '\'
      or (params.q_handle <> '' and coalesce(p.username, '') ilike params.handle_pattern escape '\')
      or p.role ilike params.pattern escape '\'
      or p.organization ilike params.pattern escape '\'
      or p.course_branch ilike params.pattern escape '\'
      or array_to_string(p.skills, ' ') ilike params.pattern escape '\'
      or array_to_string(p.interests, ' ') ilike params.pattern escape '\'
      or array_to_string(p.languages, ' ') ilike params.pattern escape '\'
    )
  order by p.updated_at desc
  limit greatest(1, least(coalesce(p_limit, 30), 50));
$$;

grant execute on function public.search_public_profiles(text, text, int) to anon, authenticated;

-- 4. Add 'project' category to opportunities
do $$
declare
  v_conname text;
begin
  select c.conname into v_conname
  from pg_constraint c
  where c.conrelid = 'public.opportunities'::regclass
    and c.contype = 'c'
    and pg_get_constraintdef(c.oid) like '%category%';

  if v_conname is not null then
    execute format('alter table public.opportunities drop constraint %I', v_conname);
  end if;
end $$;

alter table public.opportunities
  drop constraint if exists opportunities_category_check;
alter table public.opportunities
  add constraint opportunities_category_check
  check (
    category in (
      'project', 'hackathon', 'startup', 'open_source',
      'competition', 'freelance', 'research', 'study_group', 'other'
    )
  );

-- 5. Allow re-applying after withdrawal by replacing strict unique constraint with active-only partial index
alter table public.opportunity_applications
  drop constraint if exists applications_unique_pair;

drop index if exists public.applications_active_unique_pair;
create unique index applications_active_unique_pair
  on public.opportunity_applications (opportunity_id, applicant_id)
  where (status <> 'withdrawn');
