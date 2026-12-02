-- ============================================================
-- Migration 0025: Step 22 — Advanced Security & Verification
-- Adds: security_audit_logs, verify_campus_email, verify_github_profile
-- ============================================================

create table if not exists public.security_audit_logs (
  id         uuid        primary key default gen_random_uuid(),
  user_id    uuid        not null references public.profiles(id) on delete cascade,
  event_type text        not null,
  details    text        not null default '',
  created_at timestamptz not null default now()
);

create index if not exists security_audit_logs_user_idx
  on public.security_audit_logs(user_id, created_at desc);

alter table public.security_audit_logs enable row level security;

drop policy if exists "Users view own security logs" on public.security_audit_logs;
create policy "Users view own security logs"
  on public.security_audit_logs for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users insert own security logs" on public.security_audit_logs;
create policy "Users insert own security logs"
  on public.security_audit_logs for insert
  to authenticated
  with check (auth.uid() = user_id);

create or replace function public.verify_campus_email()
returns text
language plpgsql security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_confirmed timestamptz;
  v_domain text;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select email, email_confirmed_at
  into v_email, v_confirmed
  from auth.users
  where id = v_uid;

  if v_confirmed is null or v_email is null then
    raise exception 'Confirm your email address before verifying domain';
  end if;

  v_domain := lower(split_part(v_email, '@', 2));
  update public.profiles
  set verified_email_domain = v_domain
  where id = v_uid;

  insert into public.security_audit_logs (user_id, event_type, details)
  values (v_uid, 'email_domain_verified', 'Verified domain: ' || v_domain);

  return v_domain;
end;
$$;

grant execute on function public.verify_campus_email() to authenticated;

create or replace function public.verify_github_profile(p_github_url text)
returns boolean
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean text := trim(coalesce(p_github_url, ''));
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if v_clean !~* '^https?://(www\.)?github\.com/[a-z0-9-]+/?$' then
    raise exception 'Enter a valid GitHub profile URL (e.g. https://github.com/username)';
  end if;

  update public.profiles
  set github_url = v_clean,
      verified_github = true
  where id = v_uid;

  insert into public.security_audit_logs (user_id, event_type, details)
  values (v_uid, 'github_verified', 'Verified GitHub: ' || v_clean);

  return true;
end;
$$;

grant execute on function public.verify_github_profile(text) to authenticated;
