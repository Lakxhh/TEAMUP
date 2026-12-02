/**
 * Supabase service layer for Trust, Reputation & Skill Verification (Step 13).
 */

import { createNotification } from './notifications';
import { supabase } from './supabase';
import {
  ReputationBadge,
  SkillEndorsementCount,
  TeammateReview,
  UserReputation,
} from '../types/reputation';

function computeBadges(stats: {
  avg_rating: number;
  review_count: number;
  teams_count: number;
  showcases_count: number;
  completed_projects: number;
  verified_contribs: number;
  completed_tasks: number;
  leadership_teams: number;
  hackathons_count: number;
}): ReputationBadge[] {
  const badges: ReputationBadge[] = [];
  if (stats.showcases_count >= 1) {
    badges.push({
      id: 'project_contributor',
      label: 'Project Contributor',
      emoji: '🛠',
      description: 'Published or contributed to a showcased project',
    });
  }
  if (stats.leadership_teams >= 1) {
    badges.push({
      id: 'team_leader',
      label: 'Team Leader',
      emoji: '👑',
      description: 'Led or administered a TeamUp team',
    });
  }
  if (stats.teams_count >= 2 || stats.completed_tasks >= 5) {
    badges.push({
      id: 'consistent_collaborator',
      label: 'Consistent Collaborator',
      emoji: '🤝',
      description: 'Active in 2+ teams or completed 5+ team tasks',
    });
  }
  if (stats.hackathons_count >= 1) {
    badges.push({
      id: 'hackathon_participant',
      label: 'Hackathon Participant',
      emoji: '⚡',
      description: 'Joined a hackathon event or shipped a hackathon build',
    });
  }
  if (stats.completed_projects >= 1) {
    badges.push({
      id: 'project_completed',
      label: 'Project Completed',
      emoji: '🏆',
      description: 'Shipped at least 1 completed project',
    });
  }
  if (stats.verified_contribs >= 1) {
    badges.push({
      id: 'verified_contributor',
      label: 'Verified Contributor',
      emoji: '✅',
      description: 'Contribution verified by a project lead',
    });
  }
  if (stats.review_count >= 2 && stats.avg_rating >= 4.5) {
    badges.push({
      id: 'top_rated',
      label: 'Top Rated',
      emoji: '⭐',
      description: 'Maintained 4.5★+ across multiple collaborator reviews',
    });
  }
  return badges;
}

export async function fetchUserReputation(
  userId: string,
  viewerUserId?: string,
  profileSkills: string[] = []
): Promise<{ data: UserReputation; error: string | null }> {
  const empty: UserReputation = {
    avg_rating: 0,
    review_count: 0,
    teams_count: 0,
    showcases_count: 0,
    completed_projects: 0,
    verified_contribs: 0,
    completed_tasks: 0,
    leadership_teams: 0,
    hackathons_count: 0,
    endorsements_count: 0,
    reputation_score: 0,
    can_review_target: false,
    badges: [],
    reviews: [],
    skill_endorsements: [],
  };
  if (!supabase) return { data: empty, error: 'Supabase is not configured.' };

  const canCheckEligibility = Boolean(viewerUserId && viewerUserId !== userId);

  const [
    { data: summaryRows, error: sumErr },
    { data: revRows, error: revErr },
    { data: endRows },
    eligRes,
  ] = await Promise.all([
    supabase.rpc('get_user_reputation', { p_user_id: userId }),
    supabase
      .from('teammate_reviews')
      .select(
        'id, reviewer_id, reviewee_id, team_id, rating, skill_endorsements, comment, created_at, reviewer:profiles!teammate_reviews_reviewer_id_fkey(full_name)'
      )
      .eq('reviewee_id', userId)
      .order('created_at', { ascending: false })
      .limit(20),
    supabase
      .from('skill_endorsements')
      .select('skill, endorser_id')
      .eq('recipient_id', userId),
    canCheckEligibility
      ? supabase.rpc('shares_collaboration', {
          p_user_a: viewerUserId!,
          p_user_b: userId,
        })
      : Promise.resolve({ data: false }),
  ]);

  if (sumErr) return { data: empty, error: sumErr.message };
  if (revErr) return { data: empty, error: revErr.message };

  const row = ((summaryRows as any[]) ?? [])[0] ?? {};

  const stats = {
    avg_rating: Number(row.avg_rating ?? 0),
    review_count: Number(row.review_count ?? 0),
    teams_count: Number(row.teams_count ?? 0),
    showcases_count: Number(row.showcases_count ?? 0),
    completed_projects: Number(row.completed_projects ?? 0),
    verified_contribs: Number(row.verified_contribs ?? 0),
    completed_tasks: Number(row.completed_tasks ?? 0),
    leadership_teams: Number(row.leadership_teams ?? 0),
    hackathons_count: Number(row.hackathons_count ?? 0),
    endorsements_count: Number(row.endorsements_count ?? 0),
    reputation_score: Number(row.reputation_score ?? 0),
  };

  // Aggregate per-skill endorsements merged with the profile's declared skills
  const skillMap = new Map<string, { label: string; count: number; endorsed: boolean }>();
  for (const s of profileSkills) {
    const clean = s.trim();
    if (!clean) continue;
    skillMap.set(clean.toLowerCase(), { label: clean, count: 0, endorsed: false });
  }
  for (const e of (endRows as Array<{ skill: string; endorser_id: string }> | null) ?? []) {
    const key = e.skill.trim().toLowerCase();
    const prev = skillMap.get(key) ?? { label: e.skill.trim(), count: 0, endorsed: false };
    prev.count += 1;
    if (viewerUserId && e.endorser_id === viewerUserId) {
      prev.endorsed = true;
    }
    skillMap.set(key, prev);
  }

  const skill_endorsements: SkillEndorsementCount[] = Array.from(skillMap.values())
    .sort((a, b) => b.count - a.count)
    .map((v) => ({
      skill: v.label,
      count: v.count,
      endorsed_by_me: v.endorsed,
    }));

  const reviews: TeammateReview[] = ((revRows as any[]) ?? []).map((r) => ({
    id: r.id,
    reviewer_id: r.reviewer_id,
    reviewee_id: r.reviewee_id,
    team_id: r.team_id,
    rating: r.rating,
    skill_endorsements: r.skill_endorsements ?? [],
    comment: r.comment ?? '',
    created_at: r.created_at,
    reviewer_name: r.reviewer?.full_name ?? 'Teammate',
  }));

  return {
    data: {
      ...stats,
      can_review_target: Boolean(eligRes?.data),
      badges: computeBadges(stats),
      reviews,
      skill_endorsements,
    },
    error: null,
  };
}

export async function toggleSkillEndorsement(params: {
  endorserId: string;
  recipientId: string;
  skill: string;
  currentlyEndorsed: boolean;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const cleanSkill = params.skill.trim();
  if (!cleanSkill) return { error: 'Invalid skill.' };

  if (params.currentlyEndorsed) {
    const { error } = await supabase
      .from('skill_endorsements')
      .delete()
      .eq('endorser_id', params.endorserId)
      .eq('recipient_id', params.recipientId)
      .ilike('skill', cleanSkill);
    return { error: error?.message ?? null };
  }

  const { error } = await supabase.from('skill_endorsements').insert({
    endorser_id: params.endorserId,
    recipient_id: params.recipientId,
    skill: cleanSkill,
  });

  if (!error) {
    await createNotification({
      userId: params.recipientId,
      teamId: null,
      type: 'skill_endorsed',
      title: `Skill Endorsed: ${cleanSkill}`,
      body: `A teammate endorsed your ${cleanSkill} skill!`,
      referenceId: params.endorserId,
    });
  }

  return { error: error?.message ?? null };
}

export async function submitTeammateReview(params: {
  reviewerId: string;
  revieweeId: string;
  rating: number;
  endorsements: string[];
  comment: string;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };

  const { error } = await supabase.from('teammate_reviews').upsert(
    {
      reviewer_id: params.reviewerId,
      reviewee_id: params.revieweeId,
      rating: params.rating,
      skill_endorsements: params.endorsements,
      comment: params.comment.trim(),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'reviewer_id,reviewee_id' }
  );

  if (!error) {
    await createNotification({
      userId: params.revieweeId,
      teamId: null,
      type: 'review_received',
      title: `New ${params.rating}★ Teammate Review`,
      body: params.comment.trim() || 'A collaborator shared feedback on your teamwork!',
      referenceId: params.reviewerId,
    });
  }

  return { error: error?.message ?? null };
}
