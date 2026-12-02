-- ============================================================
-- Migration 0020: Step 16 — AI Project Assistant & Team Docs
-- Tables: team_documents, ai_usage_logs
-- ============================================================

-- 1. Editable AI-Generated & Team Documents
create table if not exists public.team_documents (
  id         uuid        primary key default gen_random_uuid(),
  team_id    uuid        not null references public.teams(id) on delete cascade,
  created_by uuid        not null references public.profiles(id) on delete cascade,
  doc_type   text        not null default 'readme'
               check (doc_type in (
                 'readme',
                 'technical',
                 'api',
                 'summary',
                 'weekly_report',
                 'meeting_summary',
                 'final_report'
               )),
  title      text        not null check (length(trim(title)) >= 2),
  content    text        not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists team_documents_team_idx
  on public.team_documents(team_id, updated_at desc);

alter table public.team_documents enable row level security;

drop policy if exists "Team members can view team documents" on public.team_documents;
create policy "Team members can view team documents"
  on public.team_documents for select
  to authenticated
  using (public.is_team_member(team_id));

drop policy if exists "Team members can create team documents" on public.team_documents;
create policy "Team members can create team documents"
  on public.team_documents for insert
  to authenticated
  with check (auth.uid() = created_by and public.is_team_member(team_id));

drop policy if exists "Team members can update team documents" on public.team_documents;
create policy "Team members can update team documents"
  on public.team_documents for update
  to authenticated
  using (public.is_team_member(team_id));

drop policy if exists "Authors or admins can delete team documents" on public.team_documents;
create policy "Authors or admins can delete team documents"
  on public.team_documents for delete
  to authenticated
  using (
    auth.uid() = created_by
    or public.has_team_role(team_id, array['owner', 'admin'])
  );

-- 2. AI Usage Logs (Rate-Limiting & Audit)
create table if not exists public.ai_usage_logs (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references public.profiles(id) on delete cascade,
  team_id     uuid        references public.teams(id) on delete cascade,
  action_type text        not null,
  created_at  timestamptz not null default now()
);

create index if not exists ai_usage_logs_user_idx
  on public.ai_usage_logs(user_id, created_at desc);

alter table public.ai_usage_logs enable row level security;

drop policy if exists "Users manage own ai logs" on public.ai_usage_logs;
create policy "Users manage own ai logs"
  on public.ai_usage_logs for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
