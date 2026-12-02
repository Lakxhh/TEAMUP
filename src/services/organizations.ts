/**
 * Service layer for Step 21: Enterprise & Organization Workspaces.
 */

import { supabase } from './supabase';

export type OrganizationType =
  | 'university'
  | 'club'
  | 'incubator'
  | 'company'
  | 'community';

export const ORG_TYPES: ReadonlyArray<{ value: OrganizationType; label: string; emoji: string }> = [
  { value: 'university', label: 'University', emoji: '🎓' },
  { value: 'club', label: 'Student Club', emoji: '⚡' },
  { value: 'incubator', label: 'Incubator', emoji: '🚀' },
  { value: 'company', label: 'Company', emoji: '🏢' },
  { value: 'community', label: 'Community', emoji: '🌐' },
];

export interface Organization {
  id: string;
  owner_id: string;
  name: string;
  org_type: OrganizationType;
  domain: string;
  description: string;
  invite_code: string;
  created_at: string;
  my_role?: string;
}

export interface OrganizationDetail {
  org: Organization;
  members: Array<{
    user_id: string;
    role: string;
    full_name: string;
    profile_role: string;
  }>;
  teams: Array<{
    id: string;
    name: string;
    category: string;
    status: string;
  }>;
}

export async function fetchMyOrganizations(
  userId: string
): Promise<{ data: Organization[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };

  const { data: memberships, error } = await supabase
    .from('organization_members')
    .select('role, org:organizations(*)')
    .eq('user_id', userId);

  if (error) return { data: [], error: error.message };

  return {
    data: ((memberships as any[]) ?? [])
      .filter((m) => m.org)
      .map((m) => ({
        ...m.org,
        my_role: m.role,
      })),
    error: null,
  };
}

export async function createOrganization(params: {
  ownerId: string;
  name: string;
  orgType: OrganizationType;
  domain?: string;
  description?: string;
}): Promise<{ id: string | null; error: string | null }> {
  if (!supabase) return { id: null, error: 'Supabase is not configured.' };

  const { data, error } = await supabase
    .from('organizations')
    .insert({
      owner_id: params.ownerId,
      name: params.name.trim(),
      org_type: params.orgType,
      domain: (params.domain ?? '').trim(),
      description: (params.description ?? '').trim(),
    })
    .select('id')
    .single();

  if (error || !data) return { id: null, error: error?.message ?? 'Failed to create organization.' };
  const orgId = (data as { id: string }).id;

  await supabase.from('organization_members').insert({
    organization_id: orgId,
    user_id: params.ownerId,
    role: 'owner',
  });

  return { id: orgId, error: null };
}

export async function joinOrganizationByCode(
  code: string
): Promise<{ orgId: string | null; error: string | null }> {
  if (!supabase) return { orgId: null, error: 'Supabase is not configured.' };
  const { data, error } = await supabase.rpc('join_organization_by_code', {
    p_code: code.trim(),
  });
  if (error) return { orgId: null, error: error.message };
  return { orgId: data as string, error: null };
}

export async function fetchOrganizationDetail(
  orgId: string
): Promise<{ data: OrganizationDetail | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase is not configured.' };

  const [{ data: org, error: oErr }, { data: members }, { data: teams }] =
    await Promise.all([
      supabase.from('organizations').select('*').eq('id', orgId).maybeSingle(),
      supabase
        .from('organization_members')
        .select('user_id, role, profile:profiles!organization_members_user_id_fkey(full_name, role)')
        .eq('organization_id', orgId),
      supabase
        .from('teams')
        .select('id, name, category, status')
        .eq('organization_id', orgId)
        .order('created_at', { ascending: false }),
    ]);

  if (oErr) return { data: null, error: oErr.message };
  if (!org) return { data: null, error: 'Organization not found.' };

  return {
    data: {
      org: org as Organization,
      members: ((members as any[]) ?? []).map((m) => ({
        user_id: m.user_id,
        role: m.role,
        full_name: m.profile?.full_name ?? 'Member',
        profile_role: m.profile?.role ?? '',
      })),
      teams: (teams as any[]) ?? [],
    },
    error: null,
  };
}

export async function linkTeamToOrganization(
  teamId: string,
  orgId: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('teams')
    .update({ organization_id: orgId })
    .eq('id', teamId);
  return { error: error?.message ?? null };
}
