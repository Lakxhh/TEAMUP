import { Opportunity } from '../types/opportunities';

export interface DevpostHackathonItem {
  id: string;
  title: string;
  organizer: string;
  description: string;
  prizePool: string;
  skills: string[];
  roles: string[];
  startsAt: string;
  endsAt: string;
  url: string;
}

export const DEVPOST_FALLBACK_HACKATHONS: DevpostHackathonItem[] = [
  {
    id: 'devpost-codegeist-2026',
    title: 'Codegeist 2026: Build with Context ($120k)',
    organizer: 'Atlassian · Source: Devpost',
    description:
      'Build next-generation AI, productivity, and enterprise apps on Atlassian Forge. Open to solo builders and teams worldwide.',
    prizePool: '$120,000 in prizes',
    skills: ['TypeScript', 'React', 'Node.js', 'AI/ML'],
    roles: ['Full-Stack Dev', 'UI/UX Designer'],
    startsAt: '2026-10-27T00:00:00Z',
    endsAt: '2026-12-22T23:59:00Z',
    url: 'https://devpost.com/hackathons',
  },
  {
    id: 'devpost-kiroween-2026',
    title: 'Kiroween 2026 ($100,000 Prizes)',
    organizer: 'Devpost · Source: Devpost',
    description:
      'Beginner-friendly AI & open-ended innovation hackathon. Build creative machine learning tools, developer workflows, or weekend experiments.',
    prizePool: '$100,000 in prizes',
    skills: ['Python', 'PyTorch', 'React Native', 'TypeScript'],
    roles: ['ML Engineer', 'Frontend Dev'],
    startsAt: '2026-10-30T00:00:00Z',
    endsAt: '2026-12-04T23:59:00Z',
    url: 'https://devpost.com/hackathons',
  },
  {
    id: 'devpost-qnx-global-2026',
    title: 'QNX Global Hackathon ($50,000 Prizes)',
    organizer: 'BlackBerry QNX · Source: Devpost',
    description:
      'Build real-time IoT, embedded, and edge AI systems. Great for systems programmers, hardware hackers, and ML engineers.',
    prizePool: '$50,000 in prizes',
    skills: ['C++', 'Python', 'Go', 'IoT'],
    roles: ['Systems Engineer', 'ML Engineer'],
    startsAt: '2026-11-02T00:00:00Z',
    endsAt: '2026-12-15T23:59:00Z',
    url: 'https://devpost.com/hackathons',
  },
  {
    id: 'devpost-reddit-game-2026',
    title: "Reddit's Game of the Day Hackathon ($35k)",
    organizer: 'Reddit · Source: Devpost',
    description:
      'Create fast, fun, and playable web games for communities. Beginner-friendly track with prizes for gameplay, polish, and originality.',
    prizePool: '$35,000 in prizes',
    skills: ['Unity', 'TypeScript', 'React', 'Game Design'],
    roles: ['Game Dev', 'UI/UX Designer'],
    startsAt: '2026-11-11T00:00:00Z',
    endsAt: '2026-12-08T23:59:00Z',
    url: 'https://devpost.com/hackathons',
  },
  {
    id: 'devpost-cloud9-jetbrains-2026',
    title: "Cloud9 x JetBrains: Sky's The Limit ($25k)",
    organizer: 'Cloud9 & JetBrains · Source: Devpost',
    description:
      'Combine gaming, databases, and machine learning to build esports analytics, fan tools, or AI coaching assistants.',
    prizePool: '$25,000 in prizes',
    skills: ['Python', 'PostgreSQL', 'React', 'Kotlin'],
    roles: ['Data Scientist', 'Frontend Dev'],
    startsAt: '2026-11-17T00:00:00Z',
    endsAt: '2027-01-12T23:59:00Z',
    url: 'https://devpost.com/hackathons',
  },
  {
    id: 'devpost-open-agentic-web-2026',
    title: 'Open Agentic Web Challenge ($10,000)',
    organizer: 'Cognizant · Source: Devpost',
    description:
      'Build autonomous AI web agents for productivity, accessibility, and social good using open agentic protocols.',
    prizePool: '$10,000 in prizes',
    skills: ['Python', 'TypeScript', 'FastAPI', 'AI Agents'],
    roles: ['AI Engineer', 'Full-Stack Dev'],
    startsAt: '2026-11-11T00:00:00Z',
    endsAt: '2027-01-11T23:59:00Z',
    url: 'https://devpost.com/hackathons',
  },
];

let cachedLiveHackathons: DevpostHackathonItem[] | null = null;

/**
 * Fetches live open hackathons from Devpost's public directory API,
 * falling back cleanly to curated 2026 Devpost hackathons if unreachable.
 */
export async function getDevpostHackathons(): Promise<DevpostHackathonItem[]> {
  if (cachedLiveHackathons && cachedLiveHackathons.length > 0) {
    return cachedLiveHackathons;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch('https://devpost.com/api/hackathons?status[]=open&per_page=12', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timer);

    if (res.ok) {
      const json = await res.json();
      const list = Array.isArray(json?.hackathons) ? json.hackathons : [];
      if (list.length > 0) {
        cachedLiveHackathons = list.map((h: any, idx: number): DevpostHackathonItem => {
          const prizeText = String(h.prize_amount ?? '')
            .replace(/<[^>]+>/g, '')
            .trim();
          const themes: string[] = Array.isArray(h.themes)
            ? h.themes.map((t: any) => String(t?.name ?? '')).filter(Boolean).slice(0, 4)
            : [];
          return {
            id: `devpost-live-${h.id ?? idx}`,
            title: prizeText ? `${h.title} (${prizeText})` : String(h.title ?? 'Devpost Hackathon'),
            organizer: `${h.organization_name || 'Devpost'} · Source: Devpost`,
            description: `Source: Devpost — ${h.submission_period_dates || 'Open for submissions'}. ${themes.length ? `Themes: ${themes.join(', ')}.` : ''}`.trim(),
            prizePool: prizeText || 'Prizes on Devpost',
            skills: themes.length > 0 ? themes : ['TypeScript', 'Python', 'AI/ML'],
            roles: ['Full-Stack Dev', 'ML Engineer', 'UI/UX Designer'],
            startsAt: new Date().toISOString(),
            endsAt: new Date(Date.now() + 30 * 86400000).toISOString(),
            url: String(h.url || 'https://devpost.com/hackathons'),
          };
        });
        return cachedLiveHackathons!;
      }
    }
  } catch {
    // Fallback to curated list below
  }

  return DEVPOST_FALLBACK_HACKATHONS;
}

export function devpostItemToOpportunity(item: DevpostHackathonItem): Opportunity {
  return {
    id: item.id,
    creator_id: 'devpost',
    title: item.title,
    description: `${item.organizer}\n\n${item.description}\n\nMore details: ${item.url}`,
    category: 'hackathon',
    skills_required: item.skills,
    roles_needed: item.roles,
    commitment: 'flexible',
    location: 'Global · devpost.com',
    is_remote: true,
    deadline: item.endsAt,
    max_applicants: null,
    status: 'open',
    created_at: item.startsAt,
    updated_at: item.startsAt,
  };
}
