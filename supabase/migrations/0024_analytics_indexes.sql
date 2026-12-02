-- ============================================================
-- Migration 0024: Step 18 — Advanced Analytics Indexes & RPC
-- ============================================================

-- 1. Performance Indexes for Timeframe & Member Analytics
create index if not exists team_tasks_team_status_updated_idx
  on public.team_tasks(team_id, status, updated_at desc);

create index if not exists team_tasks_assignee_status_updated_idx
  on public.team_tasks(assigned_to, status, updated_at desc)
  where assigned_to is not null;

create index if not exists team_activity_team_created_idx
  on public.team_activity(team_id, created_at desc);

-- 2. Timeframe-Aware Team Analytics RPC (Guarded by is_team_member)
drop function if exists public.get_team_analytics(uuid, integer);

create or replace function public.get_team_analytics(
  p_team_id uuid,
  p_days integer default 30
)
returns table (
  total_tasks        bigint,
  completed_tasks    bigint,
  in_progress_tasks  bigint,
  overdue_tasks      bigint,
  avg_completion_hrs numeric(10,1),
  total_milestones   bigint,
  done_milestones    bigint,
  messages_count     bigint,
  meetings_count     bigint,
  showcases_count    bigint
)
language plpgsql security definer
set search_path = public
as $$
declare
  v_cutoff timestamptz := case
    when p_days is null or p_days <= 0 then '1970-01-01'::timestamptz
    else now() - make_interval(days => p_days)
  end;
begin
  if auth.uid() is null or not public.is_team_member(p_team_id) then
    raise exception 'Not authorized to view team analytics';
  end if;

  return query
  select
    (select count(*) from public.team_tasks tt where tt.team_id = p_team_id and tt.created_at >= v_cutoff),
    (select count(*) from public.team_tasks tt where tt.team_id = p_team_id and tt.status = 'completed' and tt.updated_at >= v_cutoff),
    (select count(*) from public.team_tasks tt where tt.team_id = p_team_id and tt.status in ('in_progress', 'in_review')),
    (select count(*) from public.team_tasks tt where tt.team_id = p_team_id and tt.status <> 'completed' and tt.due_date is not null and tt.due_date < current_date),
    (
      select case
        when count(*) >= 2 then round(avg(extract(epoch from (tt.updated_at - tt.created_at)) / 3600.0)::numeric, 1)
        else null
      end
      from public.team_tasks tt
      where tt.team_id = p_team_id and tt.status = 'completed' and tt.updated_at >= v_cutoff
    ),
    (select count(*) from public.team_milestones tm where tm.team_id = p_team_id),
    (select count(*) from public.team_milestones tm where tm.team_id = p_team_id and tm.status = 'completed'),
    (select count(*) from public.team_messages msg where msg.team_id = p_team_id and msg.deleted_at is null and msg.created_at >= v_cutoff),
    (select count(*) from public.team_meetings mt where mt.team_id = p_team_id and mt.created_at >= v_cutoff),
    (select count(*) from public.project_showcases ps where ps.team_id = p_team_id);
end;
$$;

grant execute on function public.get_team_analytics(uuid, integer) to authenticated;
