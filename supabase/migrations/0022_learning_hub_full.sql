-- ============================================================
-- Migration 0022: Step 17 — Full Learning & Skill Development Hub
-- Extends: learning_resources, user_learning_progress
-- Adds: skill_assessments, assessment_attempts, learning_challenges,
--       challenge_submissions, team_learning_goals,
--       mentorship_profiles, mentorship_requests, storage bucket
-- ============================================================

-- 1. Extend learning_resources & user_learning_progress for structured Learning Paths
alter table public.learning_resources
  add column if not exists prerequisites     text[]  not null default '{}',
  add column if not exists estimated_minutes integer not null default 45,
  add column if not exists modules           jsonb   not null default '[]'::jsonb,
  add column if not exists is_path           boolean not null default true;

alter table public.user_learning_progress
  add column if not exists completed_modules text[] not null default '{}';

-- Seed 10 original structured Learning Paths (idempotent by title)
insert into public.learning_resources (title, skill_tag, level, kind, summary, url, duration, estimated_minutes, prerequisites, modules, is_path)
select v.title, v.skill_tag, v.level, v.kind, v.summary, v.url, v.duration, v.estimated_minutes, v.prerequisites, v.modules::jsonb, true
from (values
  ('React Native Mobile Path', 'React Native', 'intermediate', 'track', 'Master Expo Router, responsive layouts, state management, and device APIs.', 'https://reactnative.dev/docs/getting-started', '3 hrs', 180, array['JavaScript'], '[{"id":"rn1","title":"Expo Router & Navigation","summary":"File-based routing, tabs, and modal stacks.","exercise":"Build a 2-tab + detail screen navigator."},{"id":"rn2","title":"Layouts & Lists","summary":"Flexbox, FlatList performance, and SafeAreaView.","exercise":"Create a responsive card feed with pull-to-refresh."},{"id":"rn3","title":"Native Device APIs","summary":"Image picker, linking, and async storage.","exercise":"Upload an image to cloud storage."}]'),
  ('JavaScript & TypeScript Path', 'TypeScript', 'beginner', 'track', 'Write type-safe, maintainable code with interfaces, generics, and async patterns.', 'https://www.typescriptlang.org/docs/', '2.5 hrs', 150, array[]::text[], '[{"id":"ts1","title":"Types, Unions & Interfaces","summary":"Model domain data cleanly without any.","exercise":"Type a user profile and team schema."},{"id":"ts2","title":"Async/Await & Error Handling","summary":"Safe promise handling and typed service results.","exercise":"Write a typed fetch wrapper."},{"id":"ts3","title":"Generics & Utility Types","summary":"Reusable helpers with Pick, Omit, and Record.","exercise":"Build a generic API response type."}]'),
  ('Python Builder Path', 'Python', 'beginner', 'track', 'Learn Python fundamentals, data structures, scripting, and clean APIs.', 'https://docs.python.org/3/', '3 hrs', 180, array[]::text[], '[{"id":"py1","title":"Data Structures & Functions","summary":"Lists, dicts, sets, and comprehensions.","exercise":"Write a skill-matching CLI script."},{"id":"py2","title":"Files, JSON & Automation","summary":"Automate workflows and parse structured data.","exercise":"Create a CSV-to-JSON transformer."},{"id":"py3","title":"FastAPI Basics","summary":"Build typed REST endpoints with Pydantic.","exercise":"Expose a /health and /items endpoint."}]'),
  ('Artificial Intelligence Foundations', 'Artificial Intelligence', 'intermediate', 'track', 'Understand LLM prompting, embeddings, evaluation, and safe AI app design.', 'https://ai.google.dev/docs', '2.5 hrs', 150, array['Python'], '[{"id":"ai1","title":"Prompt Engineering & Structured Output","summary":"System instructions and JSON schemas.","exercise":"Design a structured task-extractor prompt."},{"id":"ai2","title":"Embeddings & Semantic Search","summary":"Vector similarity for matching and RAG.","exercise":"Rank 5 project ideas by similarity."},{"id":"ai3","title":"Guardrails & Fallbacks","summary":"Rate limits, server-side keys, and deterministic fallbacks.","exercise":"Implement a graceful fallback handler."}]'),
  ('Machine Learning Path', 'Machine Learning', 'intermediate', 'track', 'Core supervised learning, feature engineering, evaluation metrics, and overfitting control.', 'https://scikit-learn.org/stable/user_guide.html', '3.5 hrs', 210, array['Python'], '[{"id":"ml1","title":"Train/Validation Splits & Metrics","summary":"Accuracy, F1, RMSE, and avoiding leakage.","exercise":"Evaluate a binary classifier properly."},{"id":"ml2","title":"Feature Engineering","summary":"Scaling, encoding, and text vectorization.","exercise":"Prepare a tabular dataset for training."},{"id":"ml3","title":"Model Iteration","summary":"Regularization and error analysis.","exercise":"Compare baseline vs tuned model."}]'),
  ('Web Development Path', 'Web Development', 'beginner', 'track', 'Modern HTML, CSS, responsive React, and accessibility best practices.', 'https://developer.mozilla.org/en-US/docs/Learn', '2.5 hrs', 150, array[]::text[], '[{"id":"web1","title":"Semantic HTML & Flexbox/Grid","summary":"Accessible structure and responsive layouts.","exercise":"Build a responsive portfolio header."},{"id":"web2","title":"React State & Effects","summary":"Hooks, derived state, and clean components.","exercise":"Create a filterable project grid."},{"id":"web3","title":"Performance & Accessibility","summary":"Labels, contrast, and bundle hygiene.","exercise":"Audit a page with Lighthouse."}]'),
  ('Backend Development Path', 'Backend Development', 'intermediate', 'track', 'REST APIs, authentication, authorization, caching, and error handling.', 'https://nodejs.org/en/docs', '3 hrs', 180, array['JavaScript'], '[{"id":"be1","title":"REST Design & Validation","summary":"Status codes, pagination, and input validation.","exercise":"Design endpoints for a task manager."},{"id":"be2","title":"Auth & Row-Level Authorization","summary":"JWT verification and least-privilege access.","exercise":"Protect private team routes."},{"id":"be3","title":"Reliability & Rate Limiting","summary":"Idempotency and abuse prevention.","exercise":"Add per-user rate limit checks."}]'),
  ('UI/UX Design Path', 'UI/UX Design', 'beginner', 'track', 'Visual hierarchy, spacing systems, prototyping, and usability testing.', 'https://m3.material.io', '2 hrs', 120, array[]::text[], '[{"id":"ux1","title":"Hierarchy & Typography","summary":"Readable scales, contrast, and whitespace.","exercise":"Redesign a cluttered profile card."},{"id":"ux2","title":"User Flows & Wireframes","summary":"Reduce friction in onboarding and forms.","exercise":"Sketch a 3-step onboarding flow."},{"id":"ux3","title":"Component Systems","summary":"Consistent tokens, radii, and states.","exercise":"Define a 10-token theme palette."}]'),
  ('Database Management Path', 'Database Management', 'intermediate', 'track', 'Relational modeling, normalization, indexes, and Postgres Row Level Security.', 'https://www.postgresql.org/docs/', '2.5 hrs', 150, array[]::text[], '[{"id":"db1","title":"Schema Modeling & Constraints","summary":"Foreign keys, check constraints, and uniqueness.","exercise":"Model teams, tasks, and submissions."},{"id":"db2","title":"Indexes & Query Plans","summary":"B-tree vs GIN indexes for arrays/text.","exercise":"Index a skills array column."},{"id":"db3","title":"Row Level Security (RLS)","summary":"Multi-tenant policies with auth.uid().","exercise":"Write member-only SELECT/INSERT policies."}]'),
  ('Cloud Computing Path', 'Cloud Computing', 'intermediate', 'track', 'Cloud storage, serverless Edge Functions, CI/CD, and environment security.', 'https://supabase.com/docs/guides/functions', '2 hrs', 120, array['Backend Development'], '[{"id":"cl1","title":"Object Storage & Signed URLs","summary":"Private buckets vs public CDNs.","exercise":"Configure a private upload bucket."},{"id":"cl2","title":"Serverless Edge Functions","summary":"Deploy low-latency API logic securely.","exercise":"Keep API secrets server-side."},{"id":"cl3","title":"Mobile CI/CD with EAS","summary":"Development, preview, and production profiles.","exercise":"Validate eas.json and app.json."}]')
) as v(title, skill_tag, level, kind, summary, url, duration, estimated_minutes, prerequisites, modules)
where not exists (
  select 1 from public.learning_resources lr where lr.title = v.title
);

-- 2. Skill Assessments & Server-Scored Attempts
create table if not exists public.skill_assessments (
  id                 uuid        primary key default gen_random_uuid(),
  skill_tag          text        not null,
  title              text        not null,
  difficulty         text        not null default 'intermediate' check (difficulty in ('beginner', 'intermediate', 'advanced')),
  pass_score         integer     not null default 70,
  time_limit_minutes integer     not null default 10,
  questions          jsonb       not null default '[]'::jsonb,
  created_at         timestamptz not null default now()
);

create table if not exists public.assessment_attempts (
  id            uuid        primary key default gen_random_uuid(),
  assessment_id uuid        not null references public.skill_assessments(id) on delete cascade,
  user_id       uuid        not null references public.profiles(id) on delete cascade,
  score         integer     not null check (score >= 0 and score <= 100),
  passed        boolean     not null default false,
  answers       jsonb       not null default '[]'::jsonb,
  created_at    timestamptz not null default now()
);

create index if not exists assessment_attempts_user_idx
  on public.assessment_attempts(user_id, assessment_id, created_at desc);

alter table public.skill_assessments   enable row level security;
alter table public.assessment_attempts enable row level security;

drop policy if exists "Anyone can view skill assessments" on public.skill_assessments;
create policy "Anyone can view skill assessments"
  on public.skill_assessments for select
  using (true);

drop policy if exists "Users view own assessment attempts" on public.assessment_attempts;
create policy "Users view own assessment attempts"
  on public.assessment_attempts for select
  to authenticated
  using (auth.uid() = user_id);

-- Server-side grading RPC (prevents client-side score tampering)
drop function if exists public.submit_assessment_attempt(uuid, jsonb);

create or replace function public.submit_assessment_attempt(
  p_assessment_id uuid,
  p_answers jsonb
)
returns table (
  attempt_id uuid,
  score      integer,
  passed     boolean
)
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_questions jsonb;
  v_pass_score integer;
  v_total integer := 0;
  v_correct integer := 0;
  v_idx integer;
  v_q jsonb;
  v_chosen integer;
  v_score integer := 0;
  v_passed boolean := false;
  v_attempt_id uuid;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select questions, pass_score
  into v_questions, v_pass_score
  from public.skill_assessments
  where id = p_assessment_id;

  if v_questions is null then
    raise exception 'Assessment not found';
  end if;

  v_total := jsonb_array_length(v_questions);
  if v_total = 0 then
    v_score := 0;
  else
    for v_idx in 0..(v_total - 1) loop
      v_q := v_questions -> v_idx;
      v_chosen := coalesce((p_answers ->> v_idx)::integer, -1);
      if v_chosen = (v_q ->> 'correctIndex')::integer then
        v_correct := v_correct + 1;
      end if;
    end loop;
    v_score := round((v_correct::numeric / v_total::numeric) * 100)::integer;
  end if;

  v_passed := v_score >= v_pass_score;

  insert into public.assessment_attempts (assessment_id, user_id, score, passed, answers)
  values (p_assessment_id, v_uid, v_score, v_passed, p_answers)
  returning id into v_attempt_id;

  return query select v_attempt_id, v_score, v_passed;
end;
$$;

grant execute on function public.submit_assessment_attempt(uuid, jsonb) to authenticated;

-- Seed 4 starter assessments (idempotent by title)
insert into public.skill_assessments (skill_tag, title, difficulty, pass_score, time_limit_minutes, questions)
select v.skill_tag, v.title, v.difficulty, v.pass_score, v.time_limit_minutes, v.questions::jsonb
from (values
  ('React Native', 'React Native & Expo Assessment', 'intermediate', 70, 8, '[{"question":"Which Expo Router file defines a dynamic route segment like /showcase/123?","options":["showcase/[id].tsx","showcase/:id.tsx","showcase/{id}.tsx","showcase/id.tsx"],"correctIndex":0,"explanation":"Expo Router uses square brackets like [id].tsx for dynamic route parameters."},{"question":"Which list component virtualizes large scrollable datasets in React Native?","options":["ScrollView","FlatList","View","Pressable"],"correctIndex":1,"explanation":"FlatList renders items lazily and recycles views for large lists."},{"question":"Why should API secrets never be placed in EXPO_PUBLIC_* variables?","options":["They slow down Metro","They are bundled into the client app","Expo strips them automatically","They only work on Android"],"correctIndex":1,"explanation":"EXPO_PUBLIC_* values are embedded in the client bundle and visible to anyone inspecting the app."}]'),
  ('TypeScript', 'TypeScript Fundamentals Quiz', 'beginner', 70, 8, '[{"question":"What is the safest type for an unknown external JSON payload before validation?","options":["any","unknown","never","object"],"correctIndex":1,"explanation":"unknown forces type narrowing before accessing properties, unlike any."},{"question":"Which utility type makes all properties of T optional?","options":["Required<T>","Readonly<T>","Partial<T>","Pick<T>"],"correctIndex":2,"explanation":"Partial<T> converts all properties of T into optional properties."},{"question":"What does npx tsc --noEmit do?","options":["Runs Jest tests","Type-checks without emitting JS files","Builds an APK","Formats code"],"correctIndex":1,"explanation":"--noEmit runs full type checking without writing compiled output files."}]'),
  ('Database Management', 'Supabase & PostgreSQL RLS Quiz', 'intermediate', 70, 8, '[{"question":"Which Postgres feature enforces row-level authorization per authenticated user?","options":["Views","Row Level Security (RLS)","Foreign Keys","B-Tree Indexes"],"correctIndex":1,"explanation":"RLS policies evaluate auth.uid() per row for SELECT, INSERT, UPDATE, and DELETE."},{"question":"Which function returns the current authenticated user UUID in Supabase RLS?","options":["current_user()","auth.uid()","session_user()","pg_user()"],"correctIndex":1,"explanation":"auth.uid() extracts the user UUID from the verified Supabase JWT."},{"question":"Which index type is best suited for text[] array membership queries?","options":["HASH","GIN","BRIN","UNIQUE"],"correctIndex":1,"explanation":"GIN (Generalized Inverted Index) accelerates array and full-text containment queries."}]'),
  ('Python', 'Python & Backend Scripting Quiz', 'beginner', 70, 8, '[{"question":"Which built-in Python structure stores unique unordered items with O(1) lookup?","options":["list","tuple","set","deque"],"correctIndex":2,"explanation":"A set stores unique hashable elements with average O(1) membership checks."},{"question":"What does a list comprehension [x*2 for x in nums if x > 0] do?","options":["Modifies nums in place","Creates a new filtered and doubled list","Returns a generator object","Sorts nums"],"correctIndex":1,"explanation":"List comprehensions build a new list from an iterable with optional filtering."},{"question":"Why use parameterized SQL queries instead of string formatting?","options":["Shorter syntax","Prevents SQL injection","Works without a database","Avoids indexes"],"correctIndex":1,"explanation":"Parameterized queries separate SQL code from user data, preventing SQL injection."}]')
) as v(skill_tag, title, difficulty, pass_score, time_limit_minutes, questions)
where not exists (
  select 1 from public.skill_assessments sa where sa.title = v.title
);

-- 3. Practical Challenges & Private Submissions
create table if not exists public.learning_challenges (
  id               uuid        primary key default gen_random_uuid(),
  title            text        not null,
  skill_tag        text        not null,
  difficulty       text        not null default 'intermediate' check (difficulty in ('beginner', 'intermediate', 'advanced')),
  prompt           text        not null,
  deliverable_hint text        not null default 'GitHub repo, live demo, or file upload',
  created_at       timestamptz not null default now()
);

create table if not exists public.challenge_submissions (
  id           uuid        primary key default gen_random_uuid(),
  challenge_id uuid        not null references public.learning_challenges(id) on delete cascade,
  user_id      uuid        not null references public.profiles(id) on delete cascade,
  team_id      uuid        references public.teams(id) on delete set null,
  repo_url     text        not null default '',
  demo_url     text        not null default '',
  file_path    text        not null default '',
  explanation  text        not null default '',
  status       text        not null default 'submitted' check (status in ('submitted', 'reviewed', 'approved')),
  feedback     text        not null default '',
  created_at   timestamptz not null default now(),
  constraint challenge_submissions_unique unique (challenge_id, user_id)
);

alter table public.learning_challenges   enable row level security;
alter table public.challenge_submissions enable row level security;

drop policy if exists "Anyone can view challenges" on public.learning_challenges;
create policy "Anyone can view challenges"
  on public.learning_challenges for select
  using (true);

drop policy if exists "Users view own or team challenge submissions" on public.challenge_submissions;
create policy "Users view own or team challenge submissions"
  on public.challenge_submissions for select
  to authenticated
  using (auth.uid() = user_id or (team_id is not null and public.is_team_member(team_id)));

drop policy if exists "Users submit own challenge" on public.challenge_submissions;
create policy "Users submit own challenge"
  on public.challenge_submissions for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users update own challenge submission" on public.challenge_submissions;
create policy "Users update own challenge submission"
  on public.challenge_submissions for update
  to authenticated
  using (auth.uid() = user_id);

-- Seed 4 practical challenges (idempotent)
insert into public.learning_challenges (title, skill_tag, difficulty, prompt, deliverable_hint)
select v.title, v.skill_tag, v.difficulty, v.prompt, v.deliverable_hint
from (values
  ('Build a Responsive Profile Screen', 'React Native', 'beginner', 'Create a mobile profile screen in React Native with avatar, bio, and skill chips that adapts cleanly to small and large screens.', 'GitHub repo URL + screenshot'),
  ('Design & Secure a REST API', 'Backend Development', 'intermediate', 'Build a REST API with authentication, input validation, and rate limiting for a team task tracker.', 'GitHub repo URL + API summary'),
  ('Create a SaaS Analytics Dashboard UI', 'UI/UX Design', 'intermediate', 'Design a clean dashboard showing KPIs, progress bars, and recent team activity with strong contrast.', 'Figma link or uploaded export'),
  ('Python Automation & Data Cleaner', 'Python', 'beginner', 'Write a Python script that ingests messy CSV/JSON records, deduplicates entries, and outputs a clean summary report.', 'GitHub repo or .py/.zip upload')
) as v(title, skill_tag, difficulty, prompt, deliverable_hint)
where not exists (
  select 1 from public.learning_challenges lc where lc.title = v.title
);

-- 4. Team Learning Goals
create table if not exists public.team_learning_goals (
  id           uuid        primary key default gen_random_uuid(),
  team_id      uuid        not null references public.teams(id) on delete cascade,
  created_by   uuid        not null references public.profiles(id) on delete cascade,
  title        text        not null check (length(trim(title)) >= 2),
  skill_tag    text        not null default 'General',
  resource_url text        not null default '',
  status       text        not null default 'active' check (status in ('active', 'completed')),
  created_at   timestamptz not null default now()
);

alter table public.team_learning_goals enable row level security;

drop policy if exists "Team members manage learning goals" on public.team_learning_goals;
create policy "Team members manage learning goals"
  on public.team_learning_goals for all
  to authenticated
  using (public.is_team_member(team_id))
  with check (public.is_team_member(team_id));

-- 5. Mentorship System
create table if not exists public.mentorship_profiles (
  user_id      uuid        primary key references public.profiles(id) on delete cascade,
  expertise    text[]      not null default '{}',
  bio          text        not null default '',
  availability text        not null default 'Weekends',
  is_active    boolean     not null default true,
  updated_at   timestamptz not null default now()
);

create table if not exists public.mentorship_requests (
  id         uuid        primary key default gen_random_uuid(),
  mentor_id  uuid        not null references public.profiles(id) on delete cascade,
  learner_id uuid        not null references public.profiles(id) on delete cascade,
  skill_tag  text        not null default '',
  goal       text        not null default '',
  status     text        not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  constraint mentorship_no_self check (mentor_id <> learner_id),
  constraint mentorship_unique_pair unique (mentor_id, learner_id)
);

alter table public.mentorship_profiles enable row level security;
alter table public.mentorship_requests enable row level security;

drop policy if exists "Anyone can view active mentors" on public.mentorship_profiles;
create policy "Anyone can view active mentors"
  on public.mentorship_profiles for select
  using (is_active = true or auth.uid() = user_id);

drop policy if exists "Users manage own mentor profile" on public.mentorship_profiles;
create policy "Users manage own mentor profile"
  on public.mentorship_profiles for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Participants view mentorship requests" on public.mentorship_requests;
create policy "Participants view mentorship requests"
  on public.mentorship_requests for select
  to authenticated
  using (auth.uid() = mentor_id or auth.uid() = learner_id);

drop policy if exists "Learners send mentorship requests" on public.mentorship_requests;
create policy "Learners send mentorship requests"
  on public.mentorship_requests for insert
  to authenticated
  with check (auth.uid() = learner_id and mentor_id <> learner_id);

drop policy if exists "Mentors respond to mentorship requests" on public.mentorship_requests;
create policy "Mentors respond to mentorship requests"
  on public.mentorship_requests for update
  to authenticated
  using (auth.uid() = mentor_id);

-- 6. Storage Bucket for Challenge Submissions
insert into storage.buckets (id, name, public)
values ('learning-submissions', 'learning-submissions', false)
on conflict (id) do nothing;

drop policy if exists "Learning submissions owner read" on storage.objects;
create policy "Learning submissions owner read"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'learning-submissions' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Learning submissions owner upload" on storage.objects;
create policy "Learning submissions owner upload"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'learning-submissions' and (storage.foldername(name))[1] = auth.uid()::text);
