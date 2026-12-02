# TeamUp — Feature & Deployment Guide

## Implemented Modules
- **Discovery & Profiles (`0001`–`0005`)**: Profiles, Discover swipe deck, Global Search (`People`, `Opportunities`, `Teams`, `Projects`), Opportunities Hub, Mutual Connections, and Smart Match % scoring.
- **Teams & Collaboration (`0006`–`0009`)**: Team creation, invites, Realtime Team Chat (with media/file uploads), Tasks & Submissions, Notices, Files (Supabase Storage), Milestones, and Member roles.
- **Step 11 — Integrated Audio & Video Meetings (`0010`, `0015`)**: Quick huddles & scheduled meetings, live participant tracking, agenda/notes editor, action items + task conversion, and 1-on-1 DM calls.
- **Step 12 — Project Showcase & Portfolio (`0012`, `0016`)**: Cover & gallery image uploads (`showcase-media`), status/visibility controls, outcomes, video links, team contributor credits, milestone updates, Discovery filters & Featured strip, Team Portfolio tab, and Personal Portfolios.
- **Step 13 & 14 — Trust, Reputation & Safety (`0013`, `0014`, `0018`)**: Server-side 0–1000 Reputation Score, Reliability Indicators, 7 Achievement Badges, interactive Skill Endorsements, collaborator-gated reviews, contributor verification, and Content Reporting + User Blocking.
- **Events, Assistant & Insights (`0017`)**: Hackathons & Events Hub (`app/events/`), Workspace AI Project Assistant, and Team Delivery Insights (`🤖 Assistant` tab).

## Production Native Builds (EAS)
1. Install EAS CLI: `npm install -g eas-cli`
2. Log in: `eas login`
3. Build internal dev/preview client: `eas build --profile development --platform all`
4. Build store release: `eas build --profile production --platform all`
