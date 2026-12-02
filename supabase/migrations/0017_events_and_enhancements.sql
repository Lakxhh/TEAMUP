-- ============================================================
-- Migration 0017: Hackathons & Events Hub + Profile Verification
-- Tables: events, event_registrations
-- ============================================================

-- 1. Profile verification badges (Step 13/14 enhancement)
alter table public.profiles
  add column if not exists verified_github boolean not null default false,
  add column if not exists verified_email_domain text not null default '';

-- 2. Hackathons & Events Hub
create table if not exists public.events (
  id                    uuid        primary key default gen_random_uuid(),
  creator_id            uuid        not null references public.profiles(id) on delete cascade,
  title                 text        not null check (length(trim(title)) >= 3),
  organizer             text        not null default '',
  description           text        not null default '',
  event_type            text        not null default 'hackathon'
                          check (event_type in ('hackathon', 'competition', 'workshop', 'demo_day')),
  mode                  text        not null default 'online'
                          check (mode in ('online', 'in_person', 'hybrid')),
  location              text        not null default '',
  prize_pool            text        not null default '',
  max_team_size         integer     not null default 4 check (max_team_size >= 1 and max_team_size <= 20),
  starts_at             timestamptz not null default now(),
  ends_at               timestamptz,
  registration_deadline timestamptz,
  external_url          text        not null default '',
  tags                  text[]      not null default '{}',
  created_at            timestamptz not null default now()
);

create index if not exists events_starts_at_idx on public.events(starts_at asc);

create table if not exists public.event_registrations (
  id          uuid        primary key default gen_random_uuid(),
  event_id    uuid        not null references public.events(id) on delete cascade,
  user_id     uuid        not null references public.profiles(id) on delete cascade,
  team_id     uuid        references public.teams(id) on delete set null,
  showcase_id uuid        references public.project_showcases(id) on delete set null,
  notes       text        not null default '',
  created_at  timestamptz not null default now(),
  constraint event_registrations_unique unique (event_id, user_id)
);

create index if not exists event_registrations_event_idx on public.event_registrations(event_id);

alter table public.events              enable row level security;
alter table public.event_registrations enable row level security;

drop policy if exists "Anyone can view events" on public.events;
create policy "Anyone can view events"
  on public.events for select
  using (true);

drop policy if exists "Authenticated users can create events" on public.events;
create policy "Authenticated users can create events"
  on public.events for insert
  to authenticated
  with check (auth.uid() = creator_id);

drop policy if exists "Creators can update own events" on public.events;
create policy "Creators can update own events"
  on public.events for update
  to authenticated
  using (auth.uid() = creator_id);

drop policy if exists "Creators can delete own events" on public.events;
create policy "Creators can delete own events"
  on public.events for delete
  to authenticated
  using (auth.uid() = creator_id);

drop policy if exists "View event registrations" on public.event_registrations;
create policy "View event registrations"
  on public.event_registrations for select
  using (true);

drop policy if exists "Register for events" on public.event_registrations;
create policy "Register for events"
  on public.event_registrations for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Update own event registration" on public.event_registrations;
create policy "Update own event registration"
  on public.event_registrations for update
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Cancel own event registration" on public.event_registrations;
create policy "Cancel own event registration"
  on public.event_registrations for delete
  to authenticated
  using (auth.uid() = user_id);
