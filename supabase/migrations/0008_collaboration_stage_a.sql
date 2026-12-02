-- ============================================================
-- Migration 0008: Step 9 Stage A — Collaboration Foundation
-- Tables: team_messages, team_message_reads, direct_messages
-- ============================================================

-- ── 1. TEAM MESSAGES ────────────────────────────────────────
create table if not exists public.team_messages (
  id              uuid        primary key default gen_random_uuid(),
  team_id         uuid        not null references public.teams(id) on delete cascade,
  sender_id       uuid        not null references public.profiles(id) on delete cascade,
  content         text        not null default '',
  reply_to_id     uuid        references public.team_messages(id) on delete set null,
  attachment_url  text        not null default '',
  attachment_name text        not null default '',
  edited_at       timestamptz,
  deleted_at      timestamptz,
  created_at      timestamptz not null default now()
);

create index if not exists team_messages_team_created_idx on public.team_messages(team_id, created_at desc);
create index if not exists team_messages_sender_idx       on public.team_messages(sender_id);

-- ── 2. TEAM MESSAGE READS ───────────────────────────────────
create table if not exists public.team_message_reads (
  team_id      uuid        not null references public.teams(id) on delete cascade,
  user_id      uuid        not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

-- ── 3. DIRECT MESSAGES ──────────────────────────────────────
create table if not exists public.direct_messages (
  id           uuid        primary key default gen_random_uuid(),
  sender_id    uuid        not null references public.profiles(id) on delete cascade,
  recipient_id uuid        not null references public.profiles(id) on delete cascade,
  content      text        not null check (length(trim(content)) >= 1),
  read_at      timestamptz,
  created_at   timestamptz not null default now(),
  constraint direct_messages_no_self check (sender_id <> recipient_id)
);

create index if not exists direct_messages_pair_idx
  on public.direct_messages(least(sender_id, recipient_id), greatest(sender_id, recipient_id), created_at desc);
create index if not exists direct_messages_recipient_unread_idx
  on public.direct_messages(recipient_id, read_at) where read_at is null;

-- ── 4. ROW LEVEL SECURITY ───────────────────────────────────
alter table public.team_messages      enable row level security;
alter table public.team_message_reads enable row level security;
alter table public.direct_messages    enable row level security;

-- team_messages: active team members only
drop policy if exists "Team members can read team messages" on public.team_messages;
create policy "Team members can read team messages"
  on public.team_messages for select
  using (public.is_team_member(team_id));

drop policy if exists "Team members can send team messages" on public.team_messages;
create policy "Team members can send team messages"
  on public.team_messages for insert
  with check (
    auth.uid() = sender_id
    and public.is_team_member(team_id)
  );

drop policy if exists "Sender can edit or delete own messages" on public.team_messages;
create policy "Sender can edit or delete own messages"
  on public.team_messages for update
  using (auth.uid() = sender_id and public.is_team_member(team_id));

-- team_message_reads: own read cursor only
drop policy if exists "Members can view own read cursor" on public.team_message_reads;
create policy "Members can view own read cursor"
  on public.team_message_reads for select
  using (auth.uid() = user_id and public.is_team_member(team_id));

drop policy if exists "Members can upsert own read cursor" on public.team_message_reads;
create policy "Members can upsert own read cursor"
  on public.team_message_reads for insert
  with check (auth.uid() = user_id and public.is_team_member(team_id));

drop policy if exists "Members can update own read cursor" on public.team_message_reads;
create policy "Members can update own read cursor"
  on public.team_message_reads for update
  using (auth.uid() = user_id and public.is_team_member(team_id));

-- direct_messages: sender and recipient only
drop policy if exists "Users can read their direct messages" on public.direct_messages;
create policy "Users can read their direct messages"
  on public.direct_messages for select
  using (auth.uid() = sender_id or auth.uid() = recipient_id);

drop policy if exists "Users can send direct messages" on public.direct_messages;
create policy "Users can send direct messages"
  on public.direct_messages for insert
  with check (auth.uid() = sender_id and sender_id <> recipient_id);

drop policy if exists "Recipient can mark direct message read" on public.direct_messages;
create policy "Recipient can mark direct message read"
  on public.direct_messages for update
  using (auth.uid() = recipient_id);

-- ── 5. REALTIME PUBLICATION ─────────────────────────────────
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'team_messages'
  ) then
    alter publication supabase_realtime add table public.team_messages;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'direct_messages'
  ) then
    alter publication supabase_realtime add table public.direct_messages;
  end if;
end $$;

-- Verify tables
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in ('team_messages', 'team_message_reads', 'direct_messages')
order by table_name;
