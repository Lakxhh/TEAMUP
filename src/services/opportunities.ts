import {
  ApplicantProfileSummary,
  CreateOpportunityInput,
  FetchOpportunitiesResult,
  Opportunity,
  OpportunityApplication,
  OpportunityCategory,
} from '../types/opportunities';
import {
  devpostItemToOpportunity,
  getDevpostHackathons,
} from '../data/devpostHackathons';
import { supabase } from './supabase';

function isOpportunitiesMigrationMissing(code?: string, message?: string): boolean {
  if (code === '42883' || code === '42P01' || code === 'PGRST202' || code === 'PGRST205') {
    return true;
  }
  const lower = message?.toLowerCase() ?? '';
  return (
    lower.includes('opportunities') ||
    lower.includes('search_opportunities') ||
    lower.includes('opportunity_applications')
  );
}

/**
 * Fetches open opportunities, optionally filtered by category.
 */
export async function fetchOpportunities(
  category: OpportunityCategory | 'all' = 'all',
  limit = 30
): Promise<FetchOpportunitiesResult> {
  if (!supabase) {
    return { data: [], error: 'Supabase is not configured.' };
  }

  let query = supabase
    .from('opportunities')
    .select('*')
    .eq('status', 'open')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (category !== 'all') {
    query = query.eq('category', category);
  }

  const { data, error } = await query;

  if (error) {
    if (isOpportunitiesMigrationMissing(error.code, error.message)) {
      return {
        data: [],
        error:
          'Opportunities database setup is pending. Run supabase/migrations/0004_opportunities.sql in Supabase SQL Editor.',
        migrationMissing: true,
      };
    }
    return { data: [], error: error.message };
  }

  const rows = (data as Opportunity[] | null) ?? [];

  if (category === 'all' || category === 'hackathon') {
    const hasHackathon = rows.some((r) => r.category === 'hackathon');
    if (!hasHackathon) {
      const devpost = await getDevpostHackathons();
      return {
        data: [...rows, ...devpost.map(devpostItemToOpportunity)],
        error: null,
      };
    }
  }

  return { data: rows, error: null };
}

/**
 * Fetches a single opportunity by ID.
 */
export async function fetchOpportunityById(
  opportunityId: string
): Promise<{ data: Opportunity | null; error: string | null }> {
  if (opportunityId.startsWith('devpost-')) {
    const devpost = await getDevpostHackathons();
    const found = devpost.find((item) => item.id === opportunityId);
    return {
      data: found ? devpostItemToOpportunity(found) : null,
      error: null,
    };
  }

  if (!supabase) {
    return { data: null, error: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase
    .from('opportunities')
    .select('*')
    .eq('id', opportunityId)
    .maybeSingle();

  if (error) {
    if (isOpportunitiesMigrationMissing(error.code, error.message)) {
      return {
        data: null,
        error:
          'Opportunities database setup is pending. Run supabase/migrations/0004_opportunities.sql in Supabase SQL Editor.',
      };
    }
    return { data: null, error: error.message };
  }

  return { data: (data as Opportunity | null) ?? null, error: null };
}

/**
 * Creates a new opportunity. Requires authentication.
 */
export async function createOpportunity(
  creatorId: string,
  input: CreateOpportunityInput
): Promise<{ data: Opportunity | null; error: string | null }> {
  if (!supabase) {
    return { data: null, error: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase
    .from('opportunities')
    .insert({
      creator_id: creatorId,
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category,
      skills_required: input.skills_required,
      roles_needed: input.roles_needed,
      commitment: input.commitment,
      location: input.location.trim(),
      is_remote: input.is_remote,
      deadline: input.deadline,
      max_applicants: input.max_applicants,
      status: 'open',
    })
    .select()
    .single();

  if (error) {
    return { data: null, error: error.message };
  }

  return { data: data as Opportunity, error: null };
}

/**
 * Applies to an opportunity on behalf of the authenticated user.
 */
export async function applyToOpportunity(
  applicantId: string,
  opportunityId: string,
  message: string
): Promise<{ ok: boolean; error: string | null }> {
  if (!supabase) {
    return { ok: false, error: 'Supabase is not configured.' };
  }

  const { error } = await supabase.from('opportunity_applications').insert({
    opportunity_id: opportunityId,
    applicant_id: applicantId,
    message: message.trim(),
  });

  if (error) {
    if (error.code === '23505') {
      return { ok: false, error: 'You already have an active application for this opportunity.' };
    }
    return { ok: false, error: error.message };
  }

  return { ok: true, error: null };
}

/**
 * Fetches applications for an opportunity owned by creatorId, enriched with applicant profiles.
 */
export async function fetchApplicationsForCreator(
  creatorId: string,
  opportunityId: string
): Promise<{ data: OpportunityApplication[]; error: string | null }> {
  if (!supabase) {
    return { data: [], error: 'Supabase is not configured.' };
  }

  const { data: opp, error: oppError } = await supabase
    .from('opportunities')
    .select('id, creator_id')
    .eq('id', opportunityId)
    .maybeSingle();

  if (oppError) {
    return { data: [], error: oppError.message };
  }
  if (!opp || opp.creator_id !== creatorId) {
    return { data: [], error: 'Only the opportunity creator can view applicants.' };
  }

  const { data, error } = await supabase
    .from('opportunity_applications')
    .select('*')
    .eq('opportunity_id', opportunityId)
    .order('created_at', { ascending: false });

  if (error) {
    return { data: [], error: error.message };
  }

  const applications = (data as OpportunityApplication[] | null) ?? [];
  if (applications.length === 0) {
    return { data: [], error: null };
  }

  const applicantIds = [...new Set(applications.map((a) => a.applicant_id))];
  const { data: profilesData } = await supabase
    .from('profiles')
    .select('id, full_name, username, role, organization, course_branch, skills')
    .in('id', applicantIds);

  const profileMap = new Map<string, ApplicantProfileSummary>();
  for (const p of (profilesData as ApplicantProfileSummary[] | null) ?? []) {
    profileMap.set(p.id, p);
  }

  const enriched = applications.map((app) => ({
    ...app,
    applicant_profile: profileMap.get(app.applicant_id) ?? null,
  }));

  return { data: enriched, error: null };
}

/**
 * Checks whether the user currently has a non-withdrawn application for an opportunity.
 */
export async function hasUserApplied(
  applicantId: string,
  opportunityId: string
): Promise<boolean> {
  if (!supabase) {
    return false;
  }

  const { data } = await supabase
    .from('opportunity_applications')
    .select('id')
    .eq('opportunity_id', opportunityId)
    .eq('applicant_id', applicantId)
    .neq('status', 'withdrawn')
    .limit(1)
    .maybeSingle();

  return Boolean(data);
}

/**
 * Fetches all opportunities posted by the given creator (any status).
 */
export async function fetchCreatorOpportunities(
  creatorId: string
): Promise<FetchOpportunitiesResult> {
  if (!supabase) {
    return { data: [], error: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase
    .from('opportunities')
    .select('*')
    .eq('creator_id', creatorId)
    .order('created_at', { ascending: false });

  if (error) {
    if (isOpportunitiesMigrationMissing(error.code, error.message)) {
      return {
        data: [],
        error:
          'Opportunities database setup is pending. Run supabase/migrations/0004_opportunities.sql in Supabase SQL Editor.',
        migrationMissing: true,
      };
    }
    return { data: [], error: error.message };
  }

  return { data: (data as Opportunity[] | null) ?? [], error: null };
}

/**
 * Fetches all applications submitted by the given user, joined with opportunity title.
 */
export async function fetchMyApplications(applicantId: string): Promise<{
  data: Array<OpportunityApplication & { opportunity_title: string; opportunity_category: string }>;
  error: string | null;
  migrationMissing?: boolean;
}> {
  if (!supabase) {
    return { data: [], error: 'Supabase is not configured.' };
  }

  const { data: appRows, error: appError } = await supabase
    .from('opportunity_applications')
    .select('*')
    .eq('applicant_id', applicantId)
    .order('created_at', { ascending: false });

  if (appError) {
    if (isOpportunitiesMigrationMissing(appError.code, appError.message)) {
      return {
        data: [],
        error:
          'Opportunities database setup is pending. Run supabase/migrations/0004_opportunities.sql in Supabase SQL Editor.',
        migrationMissing: true,
      };
    }
    return { data: [], error: appError.message };
  }

  const applications = (appRows as OpportunityApplication[] | null) ?? [];
  if (applications.length === 0) return { data: [], error: null };

  const oppIds = [...new Set(applications.map((a) => a.opportunity_id))];
  const { data: oppRows, error: oppError } = await supabase
    .from('opportunities')
    .select('id, title, category')
    .in('id', oppIds);

  if (oppError) {
    return { data: [], error: oppError.message };
  }

  const oppMap = new Map<string, { title: string; category: string }>();
  for (const opp of (oppRows as Array<{ id: string; title: string; category: string }> | null) ?? []) {
    oppMap.set(opp.id, { title: opp.title, category: opp.category });
  }

  const enriched = applications.map((a) => ({
    ...a,
    opportunity_title: oppMap.get(a.opportunity_id)?.title ?? 'Unknown Opportunity',
    opportunity_category: oppMap.get(a.opportunity_id)?.category ?? 'other',
  }));

  return { data: enriched, error: null };
}

/**
 * Updates the status of an application (creator accepts/rejects, applicant withdraws).
 */
export async function updateApplicationStatus(
  applicationId: string,
  status: OpportunityApplication['status']
): Promise<{ ok: boolean; error: string | null }> {
  if (!supabase) {
    return { ok: false, error: 'Supabase is not configured.' };
  }

  const { data: appRow, error } = await supabase
    .from('opportunity_applications')
    .update({ status })
    .eq('id', applicationId)
    .select('applicant_id, opportunity_id')
    .maybeSingle();

  if (error) {
    return { ok: false, error: error.message };
  }

  if (appRow && (status === 'accepted' || status === 'rejected')) {
    const applicantId = (appRow as { applicant_id: string }).applicant_id;
    await supabase.from('notifications').insert({
      user_id: applicantId,
      team_id: null,
      type: status === 'accepted' ? 'application_accepted' : 'application_rejected',
      title:
        status === 'accepted'
          ? 'Application Accepted 🎉'
          : 'Application Update',
      body:
        status === 'accepted'
          ? 'Your opportunity application was accepted!'
          : 'Your opportunity application was not selected this time.',
      reference_id: (appRow as { opportunity_id: string }).opportunity_id,
    });
  }

  return { ok: true, error: null };
}

/**
 * Closes an opportunity (creator only).
 */
export async function closeOpportunity(
  opportunityId: string
): Promise<{ ok: boolean; error: string | null }> {
  if (!supabase) {
    return { ok: false, error: 'Supabase is not configured.' };
  }

  const { error } = await supabase
    .from('opportunities')
    .update({ status: 'closed' })
    .eq('id', opportunityId);

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true, error: null };
}

/**
 * Reopens a closed opportunity (creator only).
 */
export async function reopenOpportunity(
  opportunityId: string
): Promise<{ ok: boolean; error: string | null }> {
  if (!supabase) {
    return { ok: false, error: 'Supabase is not configured.' };
  }

  const { error } = await supabase
    .from('opportunities')
    .update({ status: 'open' })
    .eq('id', opportunityId);

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true, error: null };
}

/**
 * Searches open opportunities via RPC.
 */
export async function searchOpportunities(
  query: string,
  category: OpportunityCategory | 'all' = 'all',
  limit = 30
): Promise<FetchOpportunitiesResult> {
  if (!supabase) {
    return { data: [], error: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('search_opportunities', {
    p_query: query.trim(),
    p_category: category === 'all' ? null : category,
    p_limit: limit,
  });

  if (error) {
    if (isOpportunitiesMigrationMissing(error.code, error.message)) {
      return {
        data: [],
        error:
          'Opportunities search is not installed yet. Run supabase/migrations/0004_opportunities.sql in Supabase SQL Editor.',
        migrationMissing: true,
      };
    }
    return { data: [], error: error.message };
  }

  return { data: (data as Opportunity[] | null) ?? [], error: null };
}
