-- ============================================================
-- Migration 0016: Step 12 Full Showcase, Portfolios & Storage
-- Extends: project_showcases, profiles (avatar_url)
-- Adds: showcase_contributors, showcase_updates, storage buckets
-- ============================================================

-- 1. Ensure profiles supports avatar_url for real avatar uploads
alter table public.profiles
  add column if not exists avatar_url text not null default '';

-- 2. Extend project_showcases with full Step 12 fields
alter table public.project_showcases
  add column if not exists status text not null default 'completed',
  add column if not exists visibility text not null default 'public',
  add column if not exists is_featured boolean not null default false,
  add column if not exists skills text[] not null default '{}',
  add column if not exists outcomes text not null default '',
  add column if not exists video_url text not null default '',
  add column if not exists thumbnail_url text not null default '',
  add column if not exists media_urls text[] not null default '{}';

alter table public.project_showcases
  drop constraint if exists project_showcases_status_check;
alter table public.project_showcases
  add constraint project_showcases_status_check
  check (status in ('planning', 'in_progress', 'completed', 'archived'));

alter table public.project_showcases
  drop constraint if exists project_showcases_visibility_check;
alter table public.project_showcases
  add constraint project_showcases_visibility_check
  check (visibility in ('public', 'team_only', 'private'));

-- Sync legacy rows where is_published = false -> private
update public.project_showcases
set visibility = case when is_published then 'public' else 'private' end
where visibility = 'public' and is_published = false;

create index if not exists project_showcases_visibility_status_idx
  on public.project_showcases(visibility, status, created_at desc);
create index if not exists project_showcases_team_idx
  on public.project_showcases(team_id) where team_id is not null;
create index if not exists project_showcases_tech_gin_idx
  on public.project_showcases using gin (tech_stack);
create index if not exists project_showcases_skills_gin_idx
  on public.project_showcases using gin (skills);

-- 3. Showcase Contributors (Team Credits & Personal Portfolio Controls)
create table if not exists public.showcase_contributors (
  id                   uuid        primary key default gen_random_uuid(),
  showcase_id          uuid        not null references public.project_showcases(id) on delete cascade,
  user_id              uuid        not null references public.profiles(id) on delete cascade,
  role                 text        not null default 'Contributor',
  contribution_summary text        not null default '',
  can_edit             boolean     not null default false,
  show_on_profile      boolean     not null default true,
  created_at           timestamptz not null default now(),
  constraint showcase_contributors_unique unique (showcase_id, user_id)
);

create index if not exists showcase_contributors_user_idx
  on public.showcase_contributors(user_id, show_on_profile);

-- 4. Project Updates & Milestones
create table if not exists public.showcase_updates (
  id              uuid        primary key default gen_random_uuid(),
  showcase_id     uuid        not null references public.project_showcases(id) on delete cascade,
  author_id       uuid        not null references public.profiles(id) on delete cascade,
  title           text        not null check (length(trim(title)) >= 2),
  body            text        not null default '',
  milestone_label text        not null default '',
  created_at      timestamptz not null default now()
);

create index if not exists showcase_updates_showcase_idx
  on public.showcase_updates(showcase_id, created_at desc);

-- 5. Security-definer helpers for clean, non-recursive Showcase RLS
create or replace function public.can_view_showcase(p_showcase_id uuid)
returns boolean
language sql security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.project_showcases ps
    where ps.id = p_showcase_id
      and (
        ps.visibility = 'public'
        or ps.owner_id = auth.uid()
        or (ps.visibility = 'team_only' and ps.team_id is not null and public.is_team_member(ps.team_id))
        or exists (
          select 1 from public.showcase_contributors sc
          where sc.showcase_id = ps.id and sc.user_id = auth.uid()
        )
      )
  );
$$;

create or replace function public.can_edit_showcase(p_showcase_id uuid)
returns boolean
language sql security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.project_showcases ps
    where ps.id = p_showcase_id
      and (
        ps.owner_id = auth.uid()
        or (ps.team_id is not null and public.has_team_role(ps.team_id, array['owner', 'admin', 'lead']))
        or exists (
          select 1 from public.showcase_contributors sc
          where sc.showcase_id = ps.id and sc.user_id = auth.uid() and sc.can_edit = true
        )
      )
  );
$$;

grant execute on function public.can_view_showcase(uuid) to anon, authenticated;
grant execute on function public.can_edit_showcase(uuid) to authenticated;

-- 6. Updated RLS Policies
alter table public.showcase_contributors enable row level security;
alter table public.showcase_updates      enable row level security;

drop policy if exists "Public showcases are viewable by everyone" on public.project_showcases;
drop policy if exists "Showcase visibility select policy" on public.project_showcases;
create policy "Showcase visibility select policy"
  on public.project_showcases for select
  using (
    visibility = 'public'
    or owner_id = auth.uid()
    or (visibility = 'team_only' and team_id is not null and public.is_team_member(team_id))
    or exists (
      select 1 from public.showcase_contributors sc
      where sc.showcase_id = id and sc.user_id = auth.uid()
    )
  );

drop policy if exists "Users can create own showcases" on public.project_showcases;
create policy "Users can create own showcases"
  on public.project_showcases for insert
  to authenticated
  with check (
    auth.uid() = owner_id
    and (team_id is null or public.is_team_member(team_id))
  );

drop policy if exists "Users can update own showcases" on public.project_showcases;
create policy "Users can update own showcases"
  on public.project_showcases for update
  to authenticated
  using (public.can_edit_showcase(id))
  with check (team_id is null or public.is_team_member(team_id));

drop policy if exists "Users can delete own showcases" on public.project_showcases;
create policy "Users can delete own showcases"
  on public.project_showcases for delete
  to authenticated
  using (
    owner_id = auth.uid()
    or (team_id is not null and public.has_team_role(team_id, array['owner', 'admin']))
  );

-- Contributors policies
drop policy if exists "View showcase contributors" on public.showcase_contributors;
create policy "View showcase contributors"
  on public.showcase_contributors for select
  using (public.can_view_showcase(showcase_id));

drop policy if exists "Manage showcase contributors" on public.showcase_contributors;
create policy "Manage showcase contributors"
  on public.showcase_contributors for insert
  to authenticated
  with check (public.can_edit_showcase(showcase_id));

drop policy if exists "Update showcase contributors" on public.showcase_contributors;
create policy "Update showcase contributors"
  on public.showcase_contributors for update
  to authenticated
  using (public.can_edit_showcase(showcase_id) or user_id = auth.uid());

drop policy if exists "Remove showcase contributors" on public.showcase_contributors;
create policy "Remove showcase contributors"
  on public.showcase_contributors for delete
  to authenticated
  using (public.can_edit_showcase(showcase_id) or user_id = auth.uid());

-- Updates policies
drop policy if exists "View showcase updates" on public.showcase_updates;
create policy "View showcase updates"
  on public.showcase_updates for select
  using (public.can_view_showcase(showcase_id));

drop policy if exists "Create showcase updates" on public.showcase_updates;
create policy "Create showcase updates"
  on public.showcase_updates for insert
  to authenticated
  with check (auth.uid() = author_id and public.can_edit_showcase(showcase_id));

drop policy if exists "Delete showcase updates" on public.showcase_updates;
create policy "Delete showcase updates"
  on public.showcase_updates for delete
  to authenticated
  using (auth.uid() = author_id or public.can_edit_showcase(showcase_id));

-- 7. Update reputation RPC to count public owned OR contributed showcases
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
      select count(distinct ps.id)
      from public.project_showcases ps
      left join public.showcase_contributors sc
        on sc.showcase_id = ps.id and sc.user_id = p_user_id and sc.show_on_profile = true
      where ps.visibility = 'public'
        and (ps.owner_id = p_user_id or sc.user_id is not null)
    ) as showcases_count
  from public.teammate_reviews r
  where r.reviewee_id = p_user_id;
$$;

-- 8. Storage Buckets & Policies (avatars, showcase-media, team-files)
insert into storage.buckets (id, name, public)
values
  ('avatars', 'avatars', true),
  ('showcase-media', 'showcase-media', false),
  ('team-files', 'team-files', false)
on conflict (id) do nothing;

-- Avatars: public read, user owns folder {uid}/...
drop policy if exists "Avatars public read" on storage.objects;
create policy "Avatars public read"
  on storage.objects for select
  using (bucket_id = 'avatars');

drop policy if exists "Avatars user upload" on storage.objects;
create policy "Avatars user upload"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Avatars user update" on storage.objects;
create policy "Avatars user update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Avatars user delete" on storage.objects;
create policy "Avatars user delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- Showcase media: path {owner_or_uploader_uid}/{showcase_id_or_draft}/{file}
drop policy if exists "Showcase media read" on storage.objects;
create policy "Showcase media read"
  on storage.objects for select
  using (
    bucket_id = 'showcase-media'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1 from public.project_showcases ps
        where ps.id::text = (storage.foldername(name))[2]
          and public.can_view_showcase(ps.id)
      )
    )
  );

drop policy if exists "Showcase media upload" on storage.objects;
create policy "Showcase media upload"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'showcase-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Showcase media delete" on storage.objects;
create policy "Showcase media delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'showcase-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Team files: path {team_id}/{file}
drop policy if exists "Team files read" on storage.objects;
create policy "Team files read"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'team-files'
    and public.is_team_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "Team files upload" on storage.objects;
create policy "Team files upload"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'team-files'
    and public.is_team_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "Team files delete" on storage.objects;
create policy "Team files delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'team-files'
    and public.is_team_member(((storage.foldername(name))[1])::uuid)
  );
