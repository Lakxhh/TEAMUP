-- ============================================================
-- Migration 0011: Step 10 Completion
-- 1. Allow users to delete their own notifications
-- 2. Add user_push_tokens for multi-device Expo push tokens
-- ============================================================

drop policy if exists "Users can delete own notifications" on public.notifications;
create policy "Users can delete own notifications"
  on public.notifications for delete
  using (auth.uid() = user_id);

create table if not exists public.user_push_tokens (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references public.profiles(id) on delete cascade,
  token       text        not null,
  platform    text        not null default 'ios',
  updated_at  timestamptz not null default now(),
  constraint user_push_tokens_unique unique (user_id, token)
);

create index if not exists user_push_tokens_user_idx on public.user_push_tokens(user_id);

alter table public.user_push_tokens enable row level security;

drop policy if exists "Users can manage own push tokens" on public.user_push_tokens;
create policy "Users can manage own push tokens"
  on public.user_push_tokens for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

select table_name
from information_schema.tables
where table_schema = 'public' and table_name = 'user_push_tokens';
