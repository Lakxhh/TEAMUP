-- ============================================================
-- Migration 0026: Step 19 — Advanced Security, Identity
--                 Verification, Privacy & Admin Moderation
-- ============================================================

-- 1. Extend profiles with security, verification, and granular privacy controls
alter table public.profiles
  add column if not exists is_admin              boolean not null default false,
  add column if not exists account_status        text    not null default 'active'
    check (account_status in ('active', 'restricted', 'suspended')),
  add column if not exists is_verified_student   boolean not null default false,
  add column if not exists verified_institution  text    not null default '',
  add column if not exists show_contact_links    boolean not null default true,
  add column if not exists show_online_status    boolean not null default true,
  add column if not exists show_portfolio_public boolean not null default true,
  add column if not exists allow_team_invites    text    not null default 'everyone'
    check (allow_team_invites in ('everyone', 'connections', 'none'));

-- Prevent non-admin users from self-escalating privileges or verification flags
create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_is_admin boolean := false;
begin
  if auth.uid() is null then
    return new;
  end if;

  select is_admin into v_is_admin
  from public.profiles
  where id = auth.uid();

  if coalesce(v_is_admin, false) = false then
    new.is_admin := old.is_admin;
    new.account_status := old.account_status;
    new.is_verified_student := old.is_verified_student;
    new.verified_institution := old.verified_institution;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_prevent_profile_escalation on public.profiles;
create trigger trg_prevent_profile_escalation
  before update on public.profiles
  for each row execute function public.prevent_profile_privilege_escalation();

-- Helper: check if current user is an authorized admin
create or replace function public.is_app_admin()
returns boolean
language sql security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_admin = true
  );
$$;

grant execute on function public.is_app_admin() to authenticated;

-- 2. Verification Requests & Retention Policy
create table if not exists public.verification_requests (
  id                uuid        primary key default gen_random_uuid(),
  user_id           uuid        not null references public.profiles(id) on delete cascade,
  verification_type text        not null default 'student'
                      check (verification_type in ('student', 'college', 'professional')),
  institution_name  text        not null check (length(trim(institution_name)) >= 2),
  doc_path          text        not null default '',
  status            text        not null default 'pending'
                      check (status in ('pending', 'approved', 'rejected')),
  reviewer_id       uuid        references public.profiles(id) on delete set null,
  review_note       text        not null default '',
  doc_delete_after  timestamptz,
  created_at        timestamptz not null default now(),
  reviewed_at       timestamptz
);

alter table public.verification_requests enable row level security;

drop policy if exists "Users view own verification requests" on public.verification_requests;
create policy "Users view own verification requests"
  on public.verification_requests for select
  to authenticated
  using (auth.uid() = user_id or public.is_app_admin());

drop policy if exists "Users submit own verification request" on public.verification_requests;
create policy "Users submit own verification request"
  on public.verification_requests for insert
  to authenticated
  with check (auth.uid() = user_id and status = 'pending');

drop policy if exists "Admins update verification requests" on public.verification_requests;
create policy "Admins update verification requests"
  on public.verification_requests for update
  to authenticated
  using (public.is_app_admin());

-- 3. Login Sessions & Suspicious Login Detection
create table if not exists public.login_sessions (
  id            uuid        primary key default gen_random_uuid(),
  user_id       uuid        not null references public.profiles(id) on delete cascade,
  device_label  text        not null default 'Mobile Device',
  platform      text        not null default 'unknown',
  is_suspicious boolean     not null default false,
  created_at    timestamptz not null default now()
);

create index if not exists login_sessions_user_idx
  on public.login_sessions(user_id, created_at desc);

alter table public.login_sessions enable row level security;

drop policy if exists "Users view own login sessions" on public.login_sessions;
create policy "Users view own login sessions"
  on public.login_sessions for select
  to authenticated
  using (auth.uid() = user_id or public.is_app_admin());

drop policy if exists "Users insert own login sessions" on public.login_sessions;
create policy "Users insert own login sessions"
  on public.login_sessions for insert
  to authenticated
  with check (auth.uid() = user_id);

-- 4. Moderation Actions & Admin Report Access
create table if not exists public.moderation_actions (
  id             uuid        primary key default gen_random_uuid(),
  admin_id       uuid        not null references public.profiles(id) on delete cascade,
  target_user_id uuid        references public.profiles(id) on delete set null,
  report_id      uuid        references public.content_reports(id) on delete set null,
  action         text        not null check (action in ('warning', 'restrict', 'suspend', 'restore', 'dismiss_report')),
  reason         text        not null default '',
  created_at     timestamptz not null default now()
);

alter table public.moderation_actions enable row level security;

drop policy if exists "Admins manage moderation actions" on public.moderation_actions;
create policy "Admins manage moderation actions"
  on public.moderation_actions for all
  to authenticated
  using (public.is_app_admin())
  with check (public.is_app_admin());

drop policy if exists "Admins view all reports" on public.content_reports;
create policy "Admins view all reports"
  on public.content_reports for select
  to authenticated
  using (auth.uid() = reporter_id or public.is_app_admin());

drop policy if exists "Admins update reports" on public.content_reports;
create policy "Admins update reports"
  on public.content_reports for update
  to authenticated
  using (public.is_app_admin());

-- 5. Institutional Student Email Verification RPC
create or replace function public.verify_institutional_student_email()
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
    raise exception 'Please confirm your email address first.';
  end if;

  v_domain := lower(split_part(v_email, '@', 2));
  if v_domain !~ '\.(edu|ac\.[a-z]{2,}|edu\.[a-z]{2,})$' then
    raise exception 'Use an academic email (.edu / .ac.*) or submit a student ID for manual review.';
  end if;

  update public.profiles
  set verified_email_domain = v_domain,
      is_verified_student = true,
      verified_institution = v_domain
  where id = v_uid;

  insert into public.security_audit_logs (user_id, event_type, details)
  values (v_uid, 'student_email_verified', 'Verified academic domain: ' || v_domain);

  return v_domain;
end;
$$;

grant execute on function public.verify_institutional_student_email() to authenticated;

-- 6. Admin Review & Moderation RPCs
create or replace function public.admin_review_verification(
  p_request_id uuid,
  p_approved boolean,
  p_note text default ''
)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  v_admin uuid := auth.uid();
  v_req record;
begin
  if not public.is_app_admin() then
    raise exception 'Admin privileges required';
  end if;

  select * into v_req from public.verification_requests where id = p_request_id;
  if v_req.id is null then
    raise exception 'Verification request not found';
  end if;

  update public.verification_requests
  set status = case when p_approved then 'approved' else 'rejected' end,
      reviewer_id = v_admin,
      review_note = coalesce(p_note, ''),
      reviewed_at = now(),
      doc_delete_after = now() + interval '7 days'
  where id = p_request_id;

  if p_approved then
    update public.profiles
    set is_verified_student = true,
        verified_institution = v_req.institution_name
    where id = v_req.user_id;
  end if;

  insert into public.security_audit_logs (user_id, event_type, details)
  values (
    v_req.user_id,
    case when p_approved then 'verification_approved' else 'verification_rejected' end,
    'Institution: ' || v_req.institution_name
  );
end;
$$;

grant execute on function public.admin_review_verification(uuid, boolean, text) to authenticated;

create or replace function public.admin_take_moderation_action(
  p_report_id uuid,
  p_target_user_id uuid,
  p_action text,
  p_reason text default ''
)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  v_admin uuid := auth.uid();
begin
  if not public.is_app_admin() then
    raise exception 'Admin privileges required';
  end if;

  if p_report_id is not null then
    update public.content_reports
    set status = 'resolved'
    where id = p_report_id;
  end if;

  if p_target_user_id is not null and p_action in ('restrict', 'suspend', 'restore') then
    update public.profiles
    set account_status = case
      when p_action = 'restrict' then 'restricted'
      when p_action = 'suspend' then 'suspended'
      else 'active'
    end
    where id = p_target_user_id;
  end if;

  insert into public.moderation_actions (admin_id, target_user_id, report_id, action, reason)
  values (v_admin, p_target_user_id, p_report_id, p_action, coalesce(p_reason, ''));
end;
$$;

grant execute on function public.admin_take_moderation_action(uuid, uuid, text, text) to authenticated;

-- 7. Self-Service Account Deletion RPC
create or replace function public.delete_my_account()
returns void
language plpgsql security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;
  delete from public.profiles where id = v_uid;
  delete from auth.users where id = v_uid;
end;
$$;

grant execute on function public.delete_my_account() to authenticated;

-- 8. Private Storage Bucket for Verification Documents
insert into storage.buckets (id, name, public)
values ('verification-docs', 'verification-docs', false)
on conflict (id) do nothing;

drop policy if exists "Verification docs owner or admin read" on storage.objects;
create policy "Verification docs owner or admin read"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'verification-docs'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_app_admin())
  );

drop policy if exists "Verification docs owner upload" on storage.objects;
create policy "Verification docs owner upload"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'verification-docs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Verification docs owner or admin delete" on storage.objects;
create policy "Verification docs owner or admin delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'verification-docs'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_app_admin())
  );
