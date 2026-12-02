/**
 * Supabase service layer for the My Teams feature.
 */

import { supabase } from './supabase';
import { createNotification } from './notifications';
import {
  CreateTeamInput,
  MyTeam,
  SentTeamInvitation,
  Team,
  TeamActivity,
  TeamCategory,
  TeamDetailResult,
  TeamInvitation,
  TeamMember,
  TeamRole,
} from '../types/teams';

// ── helpers ────────────────────────────────────────────────────────────────

function notConfigured() {
  return { data: null, error: 'Supabase is not configured.' };
}

function listNotConfigured<T>(): { data: T[]; error: string } {
  return { data: [], error: 'Supabase is not configured.' };
}

// ── READ ──────────────────────────────────────────────────────────────────

/** All active teams the current user belongs to (with role + member count). */
export async function fetchMyTeams(): Promise<{ data: MyTeam[]; error: string | null }> {
  if (!supabase) return listNotConfigured<MyTeam>();
  const { data, error } = await supabase.rpc('get_my_teams');
  if (error) return { data: [], error: error.message };
  return { data: (data as MyTeam[]) ?? [], error: null };
}

/** Search public teams (and caller's own teams) by query and category. */
export async function searchPublicTeams(
  query = '',
  category: TeamCategory | 'all' = 'all'
): Promise<{ data: MyTeam[]; error: string | null }> {
  if (!supabase) return listNotConfigured<MyTeam>();
  const { data, error } = await supabase.rpc('search_public_teams', {
    p_query: query,
    p_category: category,
  });
  if (error) return { data: [], error: error.message };
  return { data: (data as MyTeam[]) ?? [], error: null };
}

/** Pending invitations addressed to the current user. */
export async function fetchPendingInvitations(): Promise<{
  data: TeamInvitation[];
  error: string | null;
}> {
  if (!supabase) return listNotConfigured<TeamInvitation>();
  const { data, error } = await supabase.rpc('get_my_pending_invitations');
  if (error) return { data: [], error: error.message };
  return { data: (data as TeamInvitation[]) ?? [], error: null };
}

/** Full team details: team row + members + pending invitations + recent activity + caller's role. */
export async function fetchTeamById(
  teamId: string,
  userId?: string
): Promise<{ data: TeamDetailResult | null; error: string | null }> {
  if (!supabase) return notConfigured() as { data: null; error: string };

  // Fetch team row
  const { data: teamRow, error: teamErr } = await supabase
    .from('teams')
    .select(
      'id, name, description, logo_url, created_by, status, category, project_info, visibility, open_roles, created_at, updated_at'
    )
    .eq('id', teamId)
    .maybeSingle();

  if (teamErr) return { data: null, error: teamErr.message };
  if (!teamRow) return { data: null, error: 'Team not found or private.' };

  // Fetch members joined with profiles (RLS returns [] for non-members)
  const { data: memberRows } = await supabase
    .from('team_members')
    .select('id, team_id, user_id, role, status, joined_at, profiles(full_name, username)')
    .eq('team_id', teamId)
    .eq('status', 'active')
    .order('joined_at', { ascending: true });

  const members: TeamMember[] = ((memberRows as any[]) ?? []).map((row) => ({
    id: row.id,
    team_id: row.team_id,
    user_id: row.user_id,
    role: row.role as TeamRole,
    status: row.status,
    joined_at: row.joined_at,
    full_name: row.profiles?.full_name ?? '',
    username: row.profiles?.username ?? null,
    avatar_initials: (row.profiles?.full_name ?? '?').slice(0, 2).toUpperCase(),
  }));

  const myMember = userId ? members.find((m) => m.user_id === userId) : undefined;
  const is_member = Boolean(myMember);
  const my_role: TeamRole | null = myMember?.role ?? null;

  let activity: TeamActivity[] = [];
  let pending_invitations: SentTeamInvitation[] = [];

  if (is_member) {
    const [{ data: activityRows }, { data: invRows }] = await Promise.all([
      supabase
        .from('team_activity')
        .select('id, team_id, user_id, activity_type, description, created_at, profiles(full_name)')
        .eq('team_id', teamId)
        .order('created_at', { ascending: false })
        .limit(30),
      supabase
        .from('team_invitations')
        .select('id, team_id, invited_user_id, status, created_at, profiles!team_invitations_invited_user_id_fkey(full_name, username)')
        .eq('team_id', teamId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false }),
    ]);

    activity = ((activityRows as any[]) ?? []).map((row) => ({
      id: row.id,
      team_id: row.team_id,
      user_id: row.user_id,
      activity_type: row.activity_type,
      description: row.description,
      created_at: row.created_at,
      actor_name: row.profiles?.full_name ?? 'Someone',
    }));

    pending_invitations = ((invRows as any[]) ?? []).map((row) => ({
      id: row.id,
      team_id: row.team_id,
      invited_user_id: row.invited_user_id,
      invited_name: row.profiles?.full_name ?? 'User',
      invited_username: row.profiles?.username ?? null,
      status: row.status,
      created_at: row.created_at,
    }));
  }

  return {
    data: {
      team: teamRow as Team,
      members,
      my_role,
      is_member,
      activity,
      pending_invitations,
    },
    error: null,
  };
}

/** Members of a specific team (for invite screen — to show already-added guard). */
export async function fetchTeamMemberIds(teamId: string): Promise<string[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('team_members')
    .select('user_id')
    .eq('team_id', teamId)
    .eq('status', 'active');
  return ((data as Array<{ user_id: string }> | null) ?? []).map((r) => r.user_id);
}

// ── WRITE ─────────────────────────────────────────────────────────────────

/**
 * Creates a team and adds the creator as owner.
 * Also logs the creation activity.
 */
export async function createTeam(
  userId: string,
  input: CreateTeamInput
): Promise<{ teamId: string | null; error: string | null }> {
  if (!supabase) return { teamId: null, error: 'Supabase is not configured.' };

  // 1. Insert team
  const { data: teamRow, error: teamErr } = await supabase
    .from('teams')
    .insert({
      name: input.name.trim(),
      description: input.description.trim(),
      category: input.category ?? 'project',
      project_info: (input.project_info ?? '').trim(),
      visibility: input.visibility ?? 'public',
      open_roles: input.open_roles ?? [],
      created_by: userId,
    })
    .select('id')
    .single();

  if (teamErr) return { teamId: null, error: teamErr.message };
  const teamId = (teamRow as { id: string }).id;

  // 2. Add creator as owner member
  const { error: memberErr } = await supabase.from('team_members').insert({
    team_id: teamId,
    user_id: userId,
    role: 'owner',
  });

  if (memberErr) return { teamId: null, error: memberErr.message };

  // 3. Log activity
  await supabase.from('team_activity').insert({
    team_id: teamId,
    user_id: userId,
    activity_type: 'team_created',
    description: `Team "${input.name.trim()}" was created.`,
  });

  return { teamId, error: null };
}

/** Update open positions for a team and log to team_activity. */
export async function updateOpenRoles(
  teamId: string,
  openRoles: string[],
  actorId: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('teams')
    .update({ open_roles: openRoles })
    .eq('id', teamId);

  if (!error) {
    await supabase.from('team_activity').insert({
      team_id: teamId,
      user_id: actorId,
      activity_type: 'roles_updated',
      description:
        openRoles.length > 0
          ? `Updated open positions: ${openRoles.join(', ')}.`
          : 'Cleared open positions.',
    });
  }

  return { error: error?.message ?? null };
}

/**
 * Sends a team invitation.
 * Guards: already a member or already has a pending invitation → returns error.
 */
export async function inviteToTeam(
  teamId: string,
  invitedBy: string,
  invitedUserId: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };

  const { data: existingMember } = await supabase
    .from('team_members')
    .select('id')
    .eq('team_id', teamId)
    .eq('user_id', invitedUserId)
    .eq('status', 'active')
    .maybeSingle();

  if (existingMember) return { error: 'This person is already a team member.' };

  const { data: existingInv } = await supabase
    .from('team_invitations')
    .select('id, status')
    .eq('team_id', teamId)
    .eq('invited_user_id', invitedUserId)
    .maybeSingle();

  if (existingInv) {
    if ((existingInv as any).status === 'pending') {
      return { error: 'An invitation is already pending for this person.' };
    }
    const { error: updateErr } = await supabase
      .from('team_invitations')
      .update({ status: 'pending', invited_by: invitedBy })
      .eq('id', (existingInv as any).id);
    return { error: updateErr?.message ?? null };
  }

  const { error } = await supabase.from('team_invitations').insert({
    team_id: teamId,
    invited_by: invitedBy,
    invited_user_id: invitedUserId,
  });

  if (!error) {
    await supabase.from('team_activity').insert({
      team_id: teamId,
      user_id: invitedBy,
      activity_type: 'invitation_sent',
      description: 'Sent a team invitation.',
    });
    await createNotification({
      userId: invitedUserId,
      teamId,
      type: 'team_invitation',
      title: 'Team Invitation 📨',
      body: 'You were invited to join a team. Tap to review.',
      referenceId: teamId,
    });
  }

  return { error: error?.message ?? null };
}

/**
 * Accept or reject a pending invitation.
 * On accept: inserts a team_members row + logs activity.
 */
export async function respondToInvitation(
  invitationId: string,
  userId: string,
  accept: boolean
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };

  const newStatus = accept ? 'accepted' : 'rejected';

  const { data: inv, error: fetchErr } = await supabase
    .from('team_invitations')
    .select('team_id, invited_user_id, status')
    .eq('id', invitationId)
    .maybeSingle();

  if (fetchErr) return { error: fetchErr.message };
  if (!inv) return { error: 'Invitation not found.' };
  if ((inv as any).invited_user_id !== userId) return { error: 'Not authorized.' };
  if ((inv as any).status !== 'pending') return { error: 'Invitation is no longer pending.' };

  const teamId = (inv as any).team_id;

  const { error: updateErr } = await supabase
    .from('team_invitations')
    .update({ status: newStatus })
    .eq('id', invitationId);

  if (updateErr) return { error: updateErr.message };

  if (accept) {
    const { error: memberErr } = await supabase.from('team_members').insert({
      team_id: teamId,
      user_id: userId,
      role: 'member',
    });

    if (memberErr) return { error: memberErr.message };

    await supabase.from('team_activity').insert({
      team_id: teamId,
      user_id: userId,
      activity_type: 'member_joined',
      description: 'Joined the team via invitation.',
    });
  }

  return { error: null };
}

/** Cancel a pending invitation (inviter or owner/admin). */
export async function cancelInvitation(
  invitationId: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('team_invitations')
    .update({ status: 'cancelled' })
    .eq('id', invitationId);
  return { error: error?.message ?? null };
}

/** Update a member's role. Owner/admin only. */
export async function updateMemberRole(
  memberId: string,
  newRole: TeamRole
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('team_members')
    .update({ role: newRole })
    .eq('id', memberId);
  return { error: error?.message ?? null };
}

/** Remove a member from the team (set status = removed). */
export async function removeMember(
  memberId: string,
  teamId: string,
  actorId: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('team_members')
    .update({ status: 'removed' })
    .eq('id', memberId);

  if (!error) {
    await supabase.from('team_activity').insert({
      team_id: teamId,
      user_id: actorId,
      activity_type: 'member_removed',
      description: 'A member was removed from the team.',
    });
  }

  return { error: error?.message ?? null };
}

/** Leave a team (set own status = removed). Cannot leave if sole owner. */
export async function leaveTeam(
  teamId: string,
  userId: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };

  const { data: owners } = await supabase
    .from('team_members')
    .select('user_id')
    .eq('team_id', teamId)
    .eq('role', 'owner')
    .eq('status', 'active');

  const ownerList = (owners as Array<{ user_id: string }> | null) ?? [];
  if (ownerList.length === 1 && ownerList[0].user_id === userId) {
    return {
      error:
        'You are the sole owner. Transfer ownership or delete the team before leaving.',
    };
  }

  const { error } = await supabase
    .from('team_members')
    .update({ status: 'removed' })
    .eq('team_id', teamId)
    .eq('user_id', userId);

  if (!error) {
    await supabase.from('team_activity').insert({
      team_id: teamId,
      user_id: userId,
      activity_type: 'member_left',
      description: 'A member left the team.',
    });
  }

  return { error: error?.message ?? null };
}

/** Transfer ownership: set fromUserId → admin, toUserId → owner. */
export async function transferOwnership(
  teamId: string,
  fromUserId: string,
  toUserId: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };

  const { error: e1 } = await supabase
    .from('team_members')
    .update({ role: 'admin' })
    .eq('team_id', teamId)
    .eq('user_id', fromUserId);

  if (e1) return { error: e1.message };

  const { error: e2 } = await supabase
    .from('team_members')
    .update({ role: 'owner' })
    .eq('team_id', teamId)
    .eq('user_id', toUserId);

  if (e2) return { error: e2.message };

  await supabase.from('team_activity').insert({
    team_id: teamId,
    user_id: fromUserId,
    activity_type: 'ownership_transferred',
    description: 'Team ownership was transferred.',
  });

  return { error: null };
}

/** Archive a team (status = archived). Owner only. */
export async function archiveTeam(teamId: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('teams')
    .update({ status: 'archived' })
    .eq('id', teamId);
  return { error: error?.message ?? null };
}

/** Update team details. Owner only. */
export async function updateTeam(
  teamId: string,
  input: Partial<CreateTeamInput>
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('teams')
    .update({
      ...(input.name !== undefined && { name: input.name.trim() }),
      ...(input.description !== undefined && { description: input.description.trim() }),
      ...(input.category !== undefined && { category: input.category }),
      ...(input.project_info !== undefined && { project_info: input.project_info.trim() }),
      ...(input.visibility !== undefined && { visibility: input.visibility }),
      ...(input.open_roles !== undefined && { open_roles: input.open_roles }),
    })
    .eq('id', teamId);
  return { error: error?.message ?? null };
}

/** Delete a team entirely (owner only — RLS enforced). */
export async function deleteTeam(teamId: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.from('teams').delete().eq('id', teamId);
  return { error: error?.message ?? null };
}

/** Search a profile by exact username for invite-by-username flow. */
export async function searchProfileByUsername(username: string): Promise<{
  data: { id: string; full_name: string; username: string | null; role: string } | null;
  error: string | null;
}> {
  if (!supabase) return { data: null, error: 'Supabase is not configured.' };
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, username, role')
    .ilike('username', username.trim())
    .eq('is_public', true)
    .maybeSingle();

  if (error) return { data: null, error: error.message };
  return { data: data as any, error: null };
}
