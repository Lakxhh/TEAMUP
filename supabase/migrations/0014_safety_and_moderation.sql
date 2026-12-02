-- ============================================================
-- Migration 0014: Step 14 — Moderation, Reporting & Safety
-- Tables: content_reports, user_blocks
-- ============================================================

create table if not exists public.content_reports (
  id          uuid        primary key default gen_random_uuid(),
  reporter_id uuid        not null references public.profiles(id) on delete cascade,
  target_type text        not null
                check (target_type in ('user', 'team', 'opportunity', 'showcase', 'message')),
  target_id   text        not null,
  reason      text        not null
                check (reason in ('spam', 'harassment', 'inappropriate', 'scam', 'other')),
  details     text        not null default '',
  status      text        not null default 'open'
                check (status in ('open', 'reviewed', 'resolved')),
  created_at  timestamptz not null default now()
);

create index if not exists content_reports_reporter_idx on public.content_reports(reporter_id, created_at desc);

create table if not exists public.user_blocks (
  blocker_id uuid        not null references public.profiles(id) on delete cascade,
  blocked_id uuid        not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_no_self check (blocker_id <> blocked_id)
);

alter table public.content_reports enable row level security;
alter table public.user_blocks     enable row level security;

drop policy if exists "Users can view own reports" on public.content_reports;
create policy "Users can view own reports"
  on public.content_reports for select
  using (auth.uid() = reporter_id);

drop policy if exists "Users can submit reports" on public.content_reports;
create policy "Users can submit reports"
  on public.content_reports for insert
  with check (auth.uid() = reporter_id);

drop policy if exists "Users can manage own blocks" on public.user_blocks;
create policy "Users can manage own blocks"
  on public.user_blocks for all
  using (auth.uid() = blocker_id)
  with check (auth.uid() = blocker_id);

select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in ('content_reports', 'user_blocks')
order by table_name;
