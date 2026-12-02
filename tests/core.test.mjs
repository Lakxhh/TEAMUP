import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
// Stub Expo/Supabase-dependent modules so Node tests run without React Native runtime
for (const mod of [
  '../.test-dist/src/services/supabase.js',
  '../.test-dist/src/services/learning.js',
  '../.test-dist/src/services/reputation.js',
  '../.test-dist/src/services/growth.js',
]) {
  const p = require.resolve(mod);
  require.cache[p] = { id: p, filename: p, loaded: true, exports: { supabase: null } };
}
const {
  analyzeTeamBalanceAndGaps,
  extractRequirementsFromText,
  scoreCandidateForProject,
  scoreCandidateForUser,
} = require('../.test-dist/src/services/matching.js');
const {
  analyzeProgressAndRisks,
  answerAssistantQuestion,
  buildProjectPlanDraft,
  generateDocumentDraft,
} = require('../.test-dist/src/services/assistant.js');
const {
  buildAnalyticsCsv,
  computeAvgCompletionLabel,
  computeTrendBuckets,
} = require('../.test-dist/src/services/analytics.js');

test('extractRequirementsFromText extracts skills and roles deterministically', () => {
  const res = extractRequirementsFromText(
    'Build an AI-powered React Native mobile app with Supabase and Figma UI/UX'
  );
  assert.ok(res.skills.includes('React Native'));
  assert.ok(res.skills.includes('Machine Learning'));
  assert.ok(res.skills.includes('Supabase'));
  assert.ok(res.roles.includes('Mobile Dev'));
  assert.ok(res.roles.includes('UI/UX Designer'));
});

test('scoreCandidateForUser returns bounded 0-100 breakdown with reasons', () => {
  const me = {
    id: 'u1',
    role: 'Backend Dev',
    skills: ['Node.js', 'Supabase'],
    interests: ['Hackathons', 'AI'],
    languages: ['English'],
    availability: 'looking_for_team',
  };
  const candidate = {
    id: 'u2',
    full_name: 'Maya',
    role: 'Mobile Dev',
    organization: 'IIT',
    course_branch: 'CS',
    bio: 'Mobile dev',
    experience: 'Built 3 React Native apps',
    skills: ['React Native', 'Supabase', 'TypeScript'],
    interests: ['Hackathons'],
    languages: ['English'],
    availability: 'looking_for_team',
    avatar_url: '',
    showcases_count: 2,
    avg_rating: 4.8,
  };
  const b = scoreCandidateForUser(me, candidate);
  assert.ok(b.total >= 50 && b.total <= 100);
  assert.ok(b.matchedSkills.includes('Supabase'));
  assert.ok(b.reasons.length > 0);
});

test('analyzeTeamBalanceAndGaps identifies missing skills and recommends gap fillers', () => {
  const analysis = analyzeTeamBalanceAndGaps({
    projectInfo: 'Build an AI-powered React Native mobile app with Machine Learning',
    openRoles: ['Mobile Dev', 'ML / AI Engineer'],
    memberProfiles: [
      {
        user_id: 'm1',
        full_name: 'Dev 1',
        team_role: 'owner',
        profile_role: 'Backend Dev',
        skills: ['Node.js', 'SQL'],
        interests: [],
        languages: ['English'],
        availability: 'looking_for_team',
      },
    ],
    candidates: [
      {
        id: 'c1',
        full_name: 'Asha',
        username: null,
        role: 'Mobile Dev',
        organization: '',
        course_branch: '',
        bio: '',
        experience: '2 years mobile',
        skills: ['React Native', 'Machine Learning'],
        interests: [],
        languages: ['English'],
        availability: 'looking_for_team',
        avatar_url: '',
        showcases_count: 1,
        avg_rating: 4.9,
      },
    ],
  });

  assert.ok(analysis.missingSkills.includes('React Native'));
  assert.ok(analysis.missingSkills.includes('Machine Learning'));
  assert.equal(analysis.gapMatches[0]?.candidate.full_name, 'Asha');
});

test('buildProjectPlanDraft and generateDocumentDraft produce editable outputs', () => {
  const plan = buildProjectPlanDraft('AI Study Buddy mobile app', 'hackathon');
  assert.ok(plan.milestones.length >= 3);
  assert.ok(plan.tasks.length >= 4);

  const stats = {
    totalTasks: 4,
    todoTasks: 1,
    inProgressTasks: 1,
    inReviewTasks: 0,
    completedTasks: 2,
    overdueTasks: 1,
    upcomingTasks: 1,
    staleTasks: 0,
    unassignedTasks: 1,
    completionRate: 50,
    totalMilestones: 2,
    completedMilestones: 1,
    meetingsCount: 1,
    openActionItems: 1,
    showcasesCount: 0,
    showcaseLikes: 0,
    memberWorkloads: [],
    overdueTitles: ['Fix auth'],
    upcomingTitles: ['Ship UI'],
    staleTitles: [],
  };

  const risks = analyzeProgressAndRisks('AlphaTeam', stats);
  assert.ok(risks.delayedTasks.includes('Fix auth'));
  assert.ok(answerAssistantQuestion('which tasks are delayed?', 'AlphaTeam', stats).includes('Fix auth'));

  const doc = generateDocumentDraft({
    docType: 'weekly_report',
    teamName: 'AlphaTeam',
    projectInfo: 'Campus app',
    analytics: stats,
  });
  assert.ok(doc.content.includes('50%'));
});

test('scoreCandidateForProject prioritizes matching required skills', () => {
  const req = { requiredSkills: ['Python', 'Machine Learning'], requiredRoles: ['ML / AI Engineer'] };
  const strong = {
    id: 's1',
    full_name: 'Strong',
    role: 'ML / AI Engineer',
    experience: 'ML research',
    skills: ['Python', 'Machine Learning'],
    interests: [],
    languages: ['English'],
    availability: 'looking_for_team',
    showcases_count: 1,
    avg_rating: 4.5,
  };
  const weak = {
    id: 'w1',
    full_name: 'Weak',
    role: 'Designer',
    experience: '',
    skills: ['Figma'],
    interests: [],
    languages: [],
    availability: 'busy',
    showcases_count: 0,
    avg_rating: 0,
  };
  assert.ok(scoreCandidateForProject(req, strong).total > scoreCandidateForProject(req, weak).total);
});

test('analytics helpers compute completion time, buckets, and escaped CSV', () => {
  assert.equal(computeAvgCompletionLabel([]), 'N/A');
  const label = computeAvgCompletionLabel([
    { status: 'completed', created_at: '2026-11-20T00:00:00Z', updated_at: '2026-11-20T06:00:00Z' },
    { status: 'completed', created_at: '2026-11-21T00:00:00Z', updated_at: '2026-11-21T12:00:00Z' },
  ]);
  assert.equal(label, '9.0h');

  const buckets = computeTrendBuckets([new Date().toISOString()], '7d');
  assert.equal(buckets.length, 7);

  const csv = buildAnalyticsCsv(['Metric', 'Value'], [['Tasks, Done', 5]]);
  assert.equal(csv, 'Metric,Value\n"Tasks, Done",5');
});
