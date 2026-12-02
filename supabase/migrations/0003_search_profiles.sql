-- TeamUp Step 6A: Global Search across public collaborator profiles
-- Run this in Supabase Dashboard -> SQL Editor -> New Query.

create index if not exists profiles_skills_gin_idx
  on public.profiles using gin (skills);

create index if not exists profiles_interests_gin_idx
  on public.profiles using gin (interests);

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
      nullif(trim(coalesce(p_availability, '')), '') as avail,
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
      or coalesce(p.username, '') ilike params.pattern escape '\'
      or p.role ilike params.pattern escape '\'
      or p.organization ilike params.pattern escape '\'
      or array_to_string(p.skills, ' ') ilike params.pattern escape '\'
      or array_to_string(p.interests, ' ') ilike params.pattern escape '\'
    )
  order by p.updated_at desc
  limit greatest(1, least(coalesce(p_limit, 30), 50));
$$;

grant execute on function public.search_public_profiles(text, text, int) to anon, authenticated;
