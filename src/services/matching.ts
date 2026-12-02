/**
 * AI-Powered Smart Teammate Matching, Skill Gap & Team Balance Engine.
 * Uses an explainable weighted scoring algorithm with optional natural-language
 * requirement extraction and guaranteed non-AI deterministic fallback.
 */

import { supabase } from './supabase';
import { DiscoverProfile } from '../types/discover';
import { Opportunity } from '../types/opportunities';
import { UserProfile } from '../types/profile';

export interface MatchSummary {
  score: number;
  reasons: string[];
}

export interface MatchBreakdown {
  total: number;
  skillPts: number;
  rolePts: number;
  interestPts: number;
  availabilityPts: number;
  experiencePts: number;
  languagePts: number;
  reasons: string[];
  matchedSkills: string[];
  complementarySkills: string[];
}

export interface SmartCandidate {
  id: string;
  full_name: string;
  username: string | null;
  role: string;
  organization: string;
  course_branch: string;
  bio: string;
  experience: string;
  skills: string[];
  interests: string[];
  languages: string[];
  availability: string;
  avatar_url: string;
  showcases_count: number;
  avg_rating: number;
}

export interface RankedMatch {
  candidate: SmartCandidate;
  breakdown: MatchBreakdown;
}

export interface ProjectRequirements {
  title?: string;
  description?: string;
  requiredSkills: string[];
  requiredRoles: string[];
  preferredAvailability?: string;
  interests?: string[];
}

export interface TeamMemberProfileSummary {
  user_id: string;
  full_name: string;
  team_role: string;
  profile_role: string;
  skills: string[];
  interests: string[];
  languages: string[];
  availability: string;
}

export interface TeamBalanceAnalysis {
  currentSkills: string[];
  missingSkills: string[];
  availableRoles: string[];
  recommendedRoles: string[];
  strengths: string[];
  weaknesses: string[];
  gapMatches: RankedMatch[];
}

export interface SavedRecommendation {
  id: string;
  target_user_id: string;
  team_id: string | null;
  status: 'saved' | 'dismissed';
  match_score: number;
  match_reasons: string[];
  created_at: string;
  candidate?: SmartCandidate;
}

function normalizeSet(list?: string[] | null): Set<string> {
  return new Set((list ?? []).map((s) => s.trim().toLowerCase()).filter(Boolean));
}

// ── Existing Lightweight Helpers (Used by Discover & Opportunities) ─────────

export function computeTeammateMatch(
  me: UserProfile | null,
  candidate: DiscoverProfile
): MatchSummary | null {
  if (!me) return null;

  let points = 40;
  const reasons: string[] = [];

  const mySkills = normalizeSet(me.skills);
  const theirSkills = normalizeSet(candidate.skills);
  const sharedSkills = [...mySkills].filter((s) => theirSkills.has(s));
  if (sharedSkills.length > 0) {
    points += Math.min(25, sharedSkills.length * 8);
    reasons.push(`${sharedSkills.length} shared skill${sharedSkills.length > 1 ? 's' : ''}`);
  }

  const myInterests = normalizeSet(me.interests);
  const theirInterests = normalizeSet(candidate.interests);
  const sharedInterests = [...myInterests].filter((i) => theirInterests.has(i));
  if (sharedInterests.length > 0) {
    points += Math.min(18, sharedInterests.length * 6);
    reasons.push(`${sharedInterests.length} shared interest${sharedInterests.length > 1 ? 's' : ''}`);
  }

  if (
    me.role &&
    candidate.role &&
    me.role.trim().toLowerCase() !== candidate.role.trim().toLowerCase()
  ) {
    points += 10;
    reasons.push('Complementary role');
  }

  if (
    candidate.availability === 'looking_for_team' ||
    candidate.availability === 'open_to_hackathons'
  ) {
    points += 7;
  }

  if (
    me.organization &&
    candidate.organization &&
    me.organization.trim().toLowerCase() === candidate.organization.trim().toLowerCase()
  ) {
    points += 5;
    reasons.push('Same campus/org');
  }

  return {
    score: Math.min(99, Math.max(45, points)),
    reasons: reasons.slice(0, 3),
  };
}

export function computeOpportunityMatch(
  me: UserProfile | null,
  opp: Opportunity
): MatchSummary | null {
  if (!me) return null;

  let points = 35;
  const reasons: string[] = [];

  const mySkills = normalizeSet(me.skills);
  const reqSkills = normalizeSet(opp.skills_required);
  const matchedSkills = [...reqSkills].filter((s) => mySkills.has(s));
  if (matchedSkills.length > 0) {
    points += Math.min(35, matchedSkills.length * 12);
    reasons.push(`${matchedSkills.length} skill match${matchedSkills.length > 1 ? 'es' : ''}`);
  }

  const myRole = me.role.trim().toLowerCase();
  if (
    myRole &&
    (opp.roles_needed ?? []).some(
      (r) => r.toLowerCase().includes(myRole) || myRole.includes(r.toLowerCase())
    )
  ) {
    points += 20;
    reasons.push('Role match');
  }

  if (opp.is_remote) {
    points += 8;
  }

  return {
    score: Math.min(99, Math.max(40, points)),
    reasons: reasons.slice(0, 2),
  };
}

// ── Natural-Language Skill & Role Extractor (Deterministic + Optional AI) ────

const SKILL_TAXONOMY: ReadonlyArray<[string, string[]]> = [
  ['React Native', ['react native', 'expo', 'mobile app']],
  ['React', ['react', 'frontend', 'web app']],
  ['TypeScript', ['typescript', 'ts']],
  ['JavaScript', ['javascript', 'js']],
  ['Python', ['python', 'django', 'flask', 'fastapi']],
  ['Machine Learning', ['machine learning', 'ml', 'ai', 'llm', 'deep learning', 'nlp']],
  ['Node.js', ['node', 'nodejs', 'express', 'backend']],
  ['Supabase', ['supabase', 'postgres', 'postgresql', 'sql', 'database']],
  ['UI/UX Design', ['ui/ux', 'ui', 'ux', 'figma', 'design']],
  ['Flutter', ['flutter', 'dart']],
  ['Cloud / DevOps', ['aws', 'gcp', 'docker', 'kubernetes', 'cloud', 'devops']],
  ['Data Science', ['data science', 'analytics', 'pandas', 'tableau']],
];

const ROLE_TAXONOMY: ReadonlyArray<[string, string[]]> = [
  ['Mobile Dev', ['mobile', 'ios', 'android', 'react native', 'flutter', 'expo']],
  ['Frontend Dev', ['frontend', 'react', 'web', 'ui']],
  ['Backend Dev', ['backend', 'api', 'server', 'database', 'node', 'python', 'sql']],
  ['Full-Stack Dev', ['full stack', 'full-stack', 'fullstack']],
  ['UI/UX Designer', ['designer', 'ui/ux', 'figma', 'design']],
  ['ML / AI Engineer', ['ai', 'ml', 'machine learning', 'llm', 'data']],
  ['Product Manager', ['product', 'pm', 'roadmap', 'pitch']],
];

/**
 * Extracts structured required skills and roles from a natural-language description.
 * Always succeeds with deterministic taxonomy matching (zero API cost).
 */
export function extractRequirementsFromText(text: string): {
  skills: string[];
  roles: string[];
} {
  const lower = text.toLowerCase();
  const skills: string[] = [];
  const roles: string[] = [];

  for (const [label, keywords] of SKILL_TAXONOMY) {
    if (keywords.some((kw) => lower.includes(kw))) {
      skills.push(label);
    }
  }
  for (const [label, keywords] of ROLE_TAXONOMY) {
    if (keywords.some((kw) => lower.includes(kw))) {
      roles.push(label);
    }
  }

  return { skills, roles };
}

// ── Explainable Weighted Scoring (0–100) ────────────────────────────────────

export function scoreCandidateForUser(
  me: UserProfile,
  candidate: SmartCandidate
): MatchBreakdown {
  const mySkills = normalizeSet(me.skills);
  const theirSkills = normalizeSet(candidate.skills);
  const matchedSkills = candidate.skills.filter((s) => mySkills.has(s.trim().toLowerCase()));
  const complementarySkills = candidate.skills.filter(
    (s) => !mySkills.has(s.trim().toLowerCase())
  );

  // 1. Skills (max 35): balance shared foundation + complementary skills
  const skillPts = Math.min(
    35,
    matchedSkills.length * 9 + Math.min(3, complementarySkills.length) * 4
  );

  // 2. Role Compatibility (max 20)
  const myRole = me.role.trim().toLowerCase();
  const theirRole = candidate.role.trim().toLowerCase();
  let rolePts = 8;
  if (myRole && theirRole) {
    rolePts = myRole !== theirRole ? 20 : 12;
  }

  // 3. Project Interests (max 15)
  const myInterests = normalizeSet(me.interests);
  const theirInterests = normalizeSet(candidate.interests);
  const sharedInterests = [...myInterests].filter((i) => theirInterests.has(i));
  const interestPts = Math.min(15, sharedInterests.length * 6);

  // 4. Availability (max 15)
  const availPts =
    candidate.availability === 'looking_for_team'
      ? 15
      : candidate.availability === 'open_to_hackathons' ||
          candidate.availability === 'open_to_projects'
        ? 12
        : 4;

  // 5. Experience & Verified History (max 10)
  let experiencePts = 0;
  if (candidate.experience.trim().length > 10) experiencePts += 4;
  if (candidate.showcases_count >= 1) experiencePts += 4;
  if (candidate.avg_rating >= 4.0) experiencePts += 2;

  // 6. Language Overlap (max 5)
  const myLangs = normalizeSet(me.languages);
  const theirLangs = normalizeSet(candidate.languages);
  const sharedLangs = [...myLangs].filter((l) => theirLangs.has(l));
  const languagePts = sharedLangs.length > 0 ? 5 : myLangs.size === 0 ? 3 : 0;

  const total = Math.min(
    100,
    skillPts + rolePts + interestPts + availPts + experiencePts + languagePts
  );

  const reasons: string[] = [];
  if (matchedSkills.length > 0) {
    reasons.push(`Strong skill match (${matchedSkills.slice(0, 2).join(', ')})`);
  }
  if (complementarySkills.length > 0) {
    reasons.push(`Complementary skills (${complementarySkills.slice(0, 2).join(', ')})`);
  }
  if (rolePts === 20) reasons.push('Complementary role');
  if (sharedInterests.length > 0) reasons.push('Similar collaboration interests');
  if (availPts >= 12) reasons.push('Compatible availability');
  if (candidate.showcases_count >= 1) {
    reasons.push(`${candidate.showcases_count} shipped project(s)`);
  }

  return {
    total,
    skillPts,
    rolePts,
    interestPts,
    availabilityPts: availPts,
    experiencePts,
    languagePts,
    reasons: reasons.slice(0, 4),
    matchedSkills,
    complementarySkills: complementarySkills.slice(0, 4),
  };
}

export function scoreCandidateForProject(
  req: ProjectRequirements,
  candidate: SmartCandidate
): MatchBreakdown {
  const reqSkills = normalizeSet(req.requiredSkills);
  const theirSkills = normalizeSet(candidate.skills);
  const matchedSkills = candidate.skills.filter((s) => reqSkills.has(s.trim().toLowerCase()));
  const complementarySkills = candidate.skills.filter(
    (s) => !reqSkills.has(s.trim().toLowerCase())
  );

  // 1. Project Skill Match (max 35)
  const skillPts =
    reqSkills.size > 0
      ? Math.min(35, Math.round((matchedSkills.length / Math.max(1, reqSkills.size)) * 35))
      : Math.min(25, candidate.skills.length * 5);

  // 2. Required Role Fit (max 20)
  const theirRole = candidate.role.trim().toLowerCase();
  const roleMatch = (req.requiredRoles ?? []).some(
    (r) =>
      theirRole &&
      (theirRole.includes(r.toLowerCase()) || r.toLowerCase().includes(theirRole))
  );
  const rolePts = req.requiredRoles.length === 0 ? 12 : roleMatch ? 20 : 5;

  // 3. Interests / Domain Fit (max 15)
  const reqInterests = normalizeSet(req.interests);
  const theirInterests = normalizeSet(candidate.interests);
  const sharedInt = [...reqInterests].filter((i) => theirInterests.has(i));
  const interestPts = reqInterests.size > 0 ? Math.min(15, sharedInt.length * 7) : 8;

  // 4. Availability Fit (max 15)
  const availPts =
    req.preferredAvailability && candidate.availability === req.preferredAvailability
      ? 15
      : candidate.availability === 'busy'
        ? 3
        : 12;

  // 5. Experience & Project History (max 10)
  let experiencePts = 0;
  if (candidate.experience.trim().length > 10) experiencePts += 4;
  if (candidate.showcases_count >= 1) experiencePts += 4;
  if (candidate.avg_rating >= 4.0) experiencePts += 2;

  const languagePts = candidate.languages.length > 0 ? 5 : 2;

  const total = Math.min(
    100,
    skillPts + rolePts + interestPts + availPts + experiencePts + languagePts
  );

  const reasons: string[] = [];
  if (matchedSkills.length > 0) {
    reasons.push(`Matches project skills (${matchedSkills.slice(0, 3).join(', ')})`);
  }
  if (roleMatch) reasons.push(`Fits needed role (${candidate.role})`);
  if (availPts >= 12) reasons.push('Compatible availability');
  if (candidate.showcases_count >= 1) reasons.push('Verified project shipper');

  return {
    total,
    skillPts,
    rolePts,
    interestPts,
    availabilityPts: availPts,
    experiencePts,
    languagePts,
    reasons: reasons.slice(0, 4),
    matchedSkills,
    complementarySkills: complementarySkills.slice(0, 4),
  };
}

// ── Skill Gap & Team Balance Analysis ───────────────────────────────────────

export function analyzeTeamBalanceAndGaps(params: {
  projectInfo: string;
  openRoles: string[];
  memberProfiles: TeamMemberProfileSummary[];
  candidates: SmartCandidate[];
  targetSkillsOverride?: string[];
}): TeamBalanceAnalysis {
  const memberIds = new Set(params.memberProfiles.map((m) => m.user_id));

  const currentSkillMap = new Map<string, string>();
  const roleList: string[] = [];
  for (const m of params.memberProfiles) {
    if (m.profile_role) roleList.push(m.profile_role);
    for (const s of m.skills ?? []) {
      const clean = s.trim();
      if (clean) currentSkillMap.set(clean.toLowerCase(), clean);
    }
  }

  const extracted = extractRequirementsFromText(params.projectInfo);
  const desiredSkills = Array.from(
    new Set([
      ...(params.targetSkillsOverride ?? []),
      ...extracted.skills,
    ])
  );

  const missingSkills = desiredSkills.filter(
    (s) => !currentSkillMap.has(s.trim().toLowerCase())
  );

  const availableRoles = Array.from(new Set(roleList));
  const normalizedAvailableRoles = normalizeSet(availableRoles);
  const desiredRoles = Array.from(new Set([...params.openRoles, ...extracted.roles]));
  const recommendedRoles = desiredRoles.filter(
    (r) =>
      ![...normalizedAvailableRoles].some(
        (ar) => ar.includes(r.toLowerCase()) || r.toLowerCase().includes(ar)
      )
  );

  const strengths: string[] = [];
  const weaknesses: string[] = [];

  if (currentSkillMap.size > 0) {
    strengths.push(
      `Team covers ${currentSkillMap.size} skill(s): ${Array.from(currentSkillMap.values())
        .slice(0, 5)
        .join(', ')}`
    );
  } else {
    weaknesses.push('Team members have not listed profile skills yet.');
  }

  if (availableRoles.length >= 2) {
    strengths.push(`Multi-role coverage (${availableRoles.slice(0, 3).join(', ')})`);
  } else {
    weaknesses.push('Limited role diversity across current members.');
  }

  if (missingSkills.length > 0) {
    weaknesses.push(`Missing skills: ${missingSkills.join(', ')}`);
  }
  if (recommendedRoles.length > 0) {
    weaknesses.push(`Recommended roles to recruit: ${recommendedRoles.join(', ')}`);
  }

  const eligible = params.candidates.filter((c) => !memberIds.has(c.id));
  const gapReq: ProjectRequirements = {
    requiredSkills: missingSkills.length > 0 ? missingSkills : desiredSkills,
    requiredRoles: recommendedRoles.length > 0 ? recommendedRoles : params.openRoles,
  };

  const gapMatches = eligible
    .map((candidate) => ({
      candidate,
      breakdown: scoreCandidateForProject(gapReq, candidate),
    }))
    .sort((a, b) => b.breakdown.total - a.breakdown.total)
    .slice(0, 15);

  return {
    currentSkills: Array.from(currentSkillMap.values()),
    missingSkills,
    availableRoles,
    recommendedRoles,
    strengths,
    weaknesses,
    gapMatches,
  };
}

// ── Supabase Data Calls ─────────────────────────────────────────────────────

export async function fetchSmartMatchCandidates(
  limit = 60
): Promise<{ data: SmartCandidate[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };

  const { data, error } = await supabase.rpc('get_smart_match_candidates', {
    p_limit: limit,
  });

  if (error) return { data: [], error: error.message };

  return {
    data: ((data as any[]) ?? []).map((r) => ({
      id: r.id,
      full_name: r.full_name ?? 'Collaborator',
      username: r.username ?? null,
      role: r.role ?? '',
      organization: r.organization ?? '',
      course_branch: r.course_branch ?? '',
      bio: r.bio ?? '',
      experience: r.experience ?? '',
      skills: r.skills ?? [],
      interests: r.interests ?? [],
      languages: r.languages ?? [],
      availability: r.availability ?? 'open_to_projects',
      avatar_url: r.avatar_url ?? '',
      showcases_count: Number(r.showcases_count ?? 0),
      avg_rating: Number(r.avg_rating ?? 0),
    })),
    error: null,
  };
}

export async function fetchTeamMemberProfilesForMatching(
  teamId: string
): Promise<{ data: TeamMemberProfileSummary[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };
  const { data, error } = await supabase.rpc('get_team_member_profiles', {
    p_team_id: teamId,
  });
  if (error) return { data: [], error: error.message };
  return {
    data: ((data as any[]) ?? []).map((r) => ({
      user_id: r.user_id,
      full_name: r.full_name ?? 'Teammate',
      team_role: r.team_role ?? 'member',
      profile_role: r.profile_role ?? '',
      skills: r.skills ?? [],
      interests: r.interests ?? [],
      languages: r.languages ?? [],
      availability: r.availability ?? 'open_to_projects',
    })),
    error: null,
  };
}

export async function saveOrDismissRecommendation(params: {
  userId: string;
  targetUserId: string;
  status: 'saved' | 'dismissed';
  matchScore: number;
  matchReasons: string[];
  teamId?: string | null;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.from('saved_recommendations').upsert(
    {
      user_id: params.userId,
      target_user_id: params.targetUserId,
      team_id: params.teamId ?? null,
      status: params.status,
      match_score: params.matchScore,
      match_reasons: params.matchReasons,
    },
    { onConflict: 'user_id,target_user_id' }
  );
  return { error: error?.message ?? null };
}

export async function fetchSavedRecommendations(
  userId: string
): Promise<{ data: SavedRecommendation[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };
  const { data, error } = await supabase
    .from('saved_recommendations')
    .select(
      'id, target_user_id, team_id, status, match_score, match_reasons, created_at, target:profiles!saved_recommendations_target_user_id_fkey(id, full_name, username, role, organization, course_branch, bio, experience, skills, interests, languages, availability, avatar_url)'
    )
    .eq('user_id', userId)
    .eq('status', 'saved')
    .order('created_at', { ascending: false });

  if (error) return { data: [], error: error.message };

  return {
    data: ((data as any[]) ?? []).map((r) => ({
      id: r.id,
      target_user_id: r.target_user_id,
      team_id: r.team_id,
      status: r.status,
      match_score: r.match_score ?? 0,
      match_reasons: r.match_reasons ?? [],
      created_at: r.created_at,
      candidate: r.target
        ? {
            id: r.target.id,
            full_name: r.target.full_name ?? 'Collaborator',
            username: r.target.username ?? null,
            role: r.target.role ?? '',
            organization: r.target.organization ?? '',
            course_branch: r.target.course_branch ?? '',
            bio: r.target.bio ?? '',
            experience: r.target.experience ?? '',
            skills: r.target.skills ?? [],
            interests: r.target.interests ?? [],
            languages: r.target.languages ?? [],
            availability: r.target.availability ?? 'open_to_projects',
            avatar_url: r.target.avatar_url ?? '',
            showcases_count: 0,
            avg_rating: 0,
          }
        : undefined,
    })),
    error: null,
  };
}
