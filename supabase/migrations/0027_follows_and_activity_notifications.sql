-- TeamUp: Follow / Following / Unfollow + Activity Notifications
-- Run this in Supabase Dashboard -> SQL Editor

create table if not exists public.user_follows (
  id           uuid        primary key default gen_random_uuid(),
  follower_id  uuid        not null references public.profiles(id) on delete cascade,
  following_id uuid        not null references public.profiles(id) on delete cascade,
  created_at   timestamptz not null default now(),
  constraint user_follows_no_self check (follower_id <> following_id),
  constraint user_follows_unique_pair unique (follower_id, following_id)
);

create index if not exists user_follows_follower_idx on public.user_follows(follower_id);
create index if not exists user_follows_following_idx on public.user_follows(following_id);

alter table public.user_follows enable row level security;

drop policy if exists "Follows are viewable by everyone" on public.user_follows;
create policy "Follows are viewable by everyone"
  on public.user_follows for select
  to anon, authenticated
  using (true);

drop policy if exists "Users can follow others" on public.user_follows;
create policy "Users can follow others"
  on public.user_follows for insert
  to authenticated
  with check (auth.uid() = follower_id and follower_id <> following_id);

drop policy if exists "Users can unfollow others" on public.user_follows;
create policy "Users can unfollow others"
  on public.user_follows for delete
  to authenticated
  using (auth.uid() = follower_id);

-- Notify when someone follows you
create or replace function public.handle_new_follow_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  follower_name text;
begin
  select coalesce(nullif(trim(full_name), ''), 'Someone')
  into follower_name
  from public.profiles
  where id = new.follower_id;

  insert into public.notifications (user_id, type, title, body, reference_id)
  values (
    new.following_id,
    'follow',
    follower_name || ' started following you',
    'Tap to view their profile, message, or follow back.',
    new.follower_id::text
  );

  return new;
end;
$$;

drop trigger if exists on_user_followed on public.user_follows;
create trigger on_user_followed
  after insert on public.user_follows
  for each row
  execute function public.handle_new_follow_notification();

-- Notify followers when a creator updates their profile, skills, or links
create or replace function public.handle_profile_update_notify_followers()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_name text;
begin
  if not new.is_public then
    return new;
  end if;

  if (
    new.role is distinct from old.role or
    new.bio is distinct from old.bio or
    new.skills is distinct from old.skills or
    new.github_url is distinct from old.github_url or
    new.linkedin_url is distinct from old.linkedin_url or
    new.portfolio_url is distinct from old.portfolio_url or
    new.availability is distinct from old.availability
  ) then
    actor_name := coalesce(nullif(trim(new.full_name), ''), 'Someone you follow');

    insert into public.notifications (user_id, type, title, body, reference_id)
    select
      f.follower_id,
      'profile_update',
      actor_name || ' updated their profile',
      'Check out their latest skills, bio, or portfolio links.',
      new.id::text
    from public.user_follows f
    where f.following_id = new.id;
  end if;

  return new;
end;
$$;

drop trigger if exists on_profile_updated_notify_followers on public.profiles;
create trigger on_profile_updated_notify_followers
  after update on public.profiles
  for each row
  execute function public.handle_profile_update_notify_followers();
