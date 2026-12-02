-- ============================================================
-- Migration 0012: Step 12 — Project Showcase & Portfolio
-- Tables: project_showcases, showcase_likes
-- ============================================================

create table if not exists public.project_showcases (
  id           uuid        primary key default gen_random_uuid(),
  owner_id     uuid        not null references public.profiles(id) on delete cascade,
  team_id      uuid        references public.teams(id) on delete set null,
  title        text        not null check (length(trim(title)) >= 2),
  tagline      text        not null default '',
  description  text        not null default '',
  category     text        not null default 'project'
                 check (category in (
                   'project', 'hackathon', 'startup', 'open_source',
                   'research', 'design', 'other'
                 )),
  tech_stack   text[]      not null default '{}',
  demo_url     text        not null default '',
  repo_url     text        not null default '',
  is_published boolean     not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists project_showcases_owner_idx     on public.project_showcases(owner_id);
create index if not exists project_showcases_published_idx on public.project_showcases(is_published, created_at desc);

create table if not exists public.showcase_likes (
  showcase_id uuid        not null references public.project_showcases(id) on delete cascade,
  user_id     uuid        not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (showcase_id, user_id)
);

alter table public.project_showcases enable row level security;
alter table public.showcase_likes    enable row level security;

drop policy if exists "Public showcases are viewable by everyone" on public.project_showcases;
create policy "Public showcases are viewable by everyone"
  on public.project_showcases for select
  using (is_published = true or owner_id = auth.uid());

drop policy if exists "Users can create own showcases" on public.project_showcases;
create policy "Users can create own showcases"
  on public.project_showcases for insert
  with check (auth.uid() = owner_id);

drop policy if exists "Users can update own showcases" on public.project_showcases;
create policy "Users can update own showcases"
  on public.project_showcases for update
  using (auth.uid() = owner_id);

drop policy if exists "Users can delete own showcases" on public.project_showcases;
create policy "Users can delete own showcases"
  on public.project_showcases for delete
  using (auth.uid() = owner_id);

drop policy if exists "Everyone can view showcase likes" on public.showcase_likes;
create policy "Everyone can view showcase likes"
  on public.showcase_likes for select
  using (true);

drop policy if exists "Users can like showcases" on public.showcase_likes;
create policy "Users can like showcases"
  on public.showcase_likes for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can unlike showcases" on public.showcase_likes;
create policy "Users can unlike showcases"
  on public.showcase_likes for delete
  using (auth.uid() = user_id);

select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in ('project_showcases', 'showcase_likes')
order by table_name;
