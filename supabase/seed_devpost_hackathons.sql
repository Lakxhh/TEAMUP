-- ============================================================
-- TeamUp Demo Seed — Active Devpost Hackathons (Source: Devpost)
-- Populates BOTH public.events AND public.opportunities
-- Run this AFTER seed_demo_profiles.sql in Supabase SQL Editor
-- ============================================================

-- 1. Events Hub (🏆 Events button)
INSERT INTO public.events (
  id, creator_id, title, organizer, description,
  event_type, mode, location, prize_pool, max_team_size,
  starts_at, ends_at, registration_deadline, external_url
)
VALUES
(
  '22222222-2222-4222-8222-222222222201',
  '11111111-1111-4111-8111-111111111101',
  'Codegeist 2026: Build with Context',
  'Atlassian · Source: Devpost',
  'Build next-generation AI, productivity, and enterprise apps on Atlassian Forge. Open to solo builders and teams worldwide.',
  'hackathon', 'online', 'Global (Online)', '$120,000 in prizes', 4,
  '2026-10-27T00:00:00Z', '2026-12-22T23:59:00Z', '2026-12-22T23:59:00Z',
  'https://devpost.com/hackathons'
),
(
  '22222222-2222-4222-8222-222222222202',
  '11111111-1111-4111-8111-111111111102',
  'Kiroween 2026',
  'Devpost · Source: Devpost',
  'Beginner-friendly AI & open-ended innovation hackathon. Build creative machine learning tools, developer workflows, or weekend experiments.',
  'hackathon', 'online', 'Global (Online)', '$100,000 in prizes', 4,
  '2026-10-30T00:00:00Z', '2026-12-04T23:59:00Z', '2026-12-04T23:59:00Z',
  'https://devpost.com/hackathons'
),
(
  '22222222-2222-4222-8222-222222222203',
  '11111111-1111-4111-8111-111111111104',
  'QNX Global Hackathon',
  'BlackBerry QNX · Source: Devpost',
  'Build real-time IoT, embedded, and edge AI systems. Great for systems programmers, hardware hackers, and ML engineers.',
  'hackathon', 'online', 'Global (Online)', '$50,000 in prizes', 4,
  '2026-11-02T00:00:00Z', '2026-12-15T23:59:00Z', '2026-12-15T23:59:00Z',
  'https://devpost.com/hackathons'
),
(
  '22222222-2222-4222-8222-222222222204',
  '11111111-1111-4111-8111-111111111109',
  'Reddit''s Game of the Day Hackathon',
  'Reddit · Source: Devpost',
  'Create fast, fun, and playable web games for communities. Beginner-friendly track with prizes for gameplay, polish, and originality.',
  'hackathon', 'online', 'Global (Online)', '$35,000 in prizes', 4,
  '2026-11-11T00:00:00Z', '2026-12-08T23:59:00Z', '2026-12-08T23:59:00Z',
  'https://devpost.com/hackathons'
),
(
  '22222222-2222-4222-8222-222222222205',
  '11111111-1111-4111-8111-111111111103',
  'Cloud9 x JetBrains: Sky''s The Limit 2026',
  'Cloud9 & JetBrains · Source: Devpost',
  'Combine gaming, databases, and machine learning to build esports analytics, fan tools, or AI coaching assistants.',
  'hackathon', 'online', 'Global (Online)', '$25,000 in prizes', 4,
  '2026-11-17T00:00:00Z', '2027-01-12T23:59:00Z', '2027-01-12T23:59:00Z',
  'https://devpost.com/hackathons'
),
(
  '22222222-2222-4222-8222-222222222206',
  '11111111-1111-4111-8111-111111111108',
  'Open Agentic Web Challenge',
  'Cognizant · Source: Devpost',
  'Build autonomous AI web agents for productivity, accessibility, and social good using open agentic protocols.',
  'hackathon', 'online', 'Global (Online)', '$10,000 in prizes', 4,
  '2026-11-11T00:00:00Z', '2027-01-11T23:59:00Z', '2027-01-11T23:59:00Z',
  'https://devpost.com/hackathons'
)
ON CONFLICT (id) DO UPDATE SET
  title                 = EXCLUDED.title,
  organizer             = EXCLUDED.organizer,
  description           = EXCLUDED.description,
  prize_pool            = EXCLUDED.prize_pool,
  starts_at             = EXCLUDED.starts_at,
  ends_at               = EXCLUDED.ends_at,
  registration_deadline = EXCLUDED.registration_deadline,
  external_url          = EXCLUDED.external_url;

-- 2. Opportunities Tab -> 🏆 Hackathons Filter
INSERT INTO public.opportunities (
  id, creator_id, title, description, category,
  skills_required, roles_needed, commitment, location,
  is_remote, deadline, status
)
VALUES
(
  '33333333-3333-4333-8333-333333333301',
  '11111111-1111-4111-8111-111111111101',
  'Codegeist 2026: Build with Context ($120k)',
  'Source: Devpost (Atlassian) — Build AI, productivity, and enterprise apps on Atlassian Forge. Looking for teammates to ship a winning submission!',
  'hackathon',
  ARRAY['TypeScript', 'React', 'Node.js', 'AI/ML'],
  ARRAY['Full-Stack Dev', 'UI/UX Designer'],
  'flexible',
  'Global · devpost.com',
  true,
  '2026-12-22T23:59:00Z',
  'open'
),
(
  '33333333-3333-4333-8333-333333333302',
  '11111111-1111-4111-8111-111111111102',
  'Kiroween 2026 ($100,000 Prizes)',
  'Source: Devpost — Beginner-friendly AI & open-ended innovation hackathon. Building an ML-powered developer tool and need frontend/backend partners.',
  'hackathon',
  ARRAY['Python', 'PyTorch', 'React Native', 'TypeScript'],
  ARRAY['ML Engineer', 'Frontend Dev'],
  'flexible',
  'Global · devpost.com',
  true,
  '2026-12-04T23:59:00Z',
  'open'
),
(
  '33333333-3333-4333-8333-333333333303',
  '11111111-1111-4111-8111-111111111104',
  'QNX Global Hackathon ($50,000 Prizes)',
  'Source: Devpost (BlackBerry QNX) — Build real-time IoT, embedded, and edge AI systems. Looking for systems + ML collaborators.',
  'hackathon',
  ARRAY['C++', 'Python', 'Go', 'IoT'],
  ARRAY['Systems Engineer', 'ML Engineer'],
  'flexible',
  'Global · devpost.com',
  true,
  '2026-12-15T23:59:00Z',
  'open'
),
(
  '33333333-3333-4333-8333-333333333304',
  '11111111-1111-4111-8111-111111111109',
  'Reddit''s Game of the Day Hackathon ($35k)',
  'Source: Devpost (Reddit) — Create fast, fun, playable web games for communities. Need a game artist / UI designer and JS dev!',
  'hackathon',
  ARRAY['Unity', 'TypeScript', 'React', 'Game Design'],
  ARRAY['Game Dev', 'UI/UX Designer'],
  'flexible',
  'Global · devpost.com',
  true,
  '2026-12-08T23:59:00Z',
  'open'
),
(
  '33333333-3333-4333-8333-333333333305',
  '11111111-1111-4111-8111-111111111103',
  'Cloud9 x JetBrains: Sky''s The Limit ($25k)',
  'Source: Devpost — Combine gaming, databases, and ML to build esports analytics or AI coaching tools.',
  'hackathon',
  ARRAY['Python', 'PostgreSQL', 'React', 'Kotlin'],
  ARRAY['Data Scientist', 'Frontend Dev'],
  'flexible',
  'Global · devpost.com',
  true,
  '2027-01-12T23:59:00Z',
  'open'
),
(
  '33333333-3333-4333-8333-333333333306',
  '11111111-1111-4111-8111-111111111108',
  'Open Agentic Web Challenge ($10,000)',
  'Source: Devpost (Cognizant) — Build autonomous AI web agents for productivity, accessibility, and social good.',
  'hackathon',
  ARRAY['Python', 'TypeScript', 'FastAPI', 'AI Agents'],
  ARRAY['AI Engineer', 'Full-Stack Dev'],
  'flexible',
  'Global · devpost.com',
  true,
  '2027-01-11T23:59:00Z',
  'open'
)
ON CONFLICT (id) DO UPDATE SET
  title           = EXCLUDED.title,
  description     = EXCLUDED.description,
  skills_required = EXCLUDED.skills_required,
  roles_needed    = EXCLUDED.roles_needed,
  deadline        = EXCLUDED.deadline,
  status          = 'open';
