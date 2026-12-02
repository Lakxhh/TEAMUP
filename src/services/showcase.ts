/**
 * Supabase service layer for Full Project Showcase & Portfolio (Step 12).
 */

import { resolveStorageUrls, uploadToBucket, PickedMedia } from './storage';
import { supabase } from './supabase';
import {
  ProjectShowcase,
  ShowcaseCategory,
  ShowcaseContributor,
  ShowcaseStatus,
  ShowcaseUpdate,
  ShowcaseVisibility,
} from '../types/showcase';

const SHOWCASE_SELECT =
  'id, owner_id, team_id, title, tagline, description, category, status, visibility, is_featured, tech_stack, skills, outcomes, demo_url, repo_url, video_url, thumbnail_url, media_urls, is_published, created_at, updated_at, owner:profiles!project_showcases_owner_id_fkey(full_name, username), team:teams(name)';

async function hydrateShowcases(
  rows: any[],
  userId?: string
): Promise<ProjectShowcase[]> {
  if (!supabase || rows.length === 0) return [];

  const ids = rows.map((r) => r.id);
  const allPaths: string[] = [];
  for (const r of rows) {
    if (r.thumbnail_url) allPaths.push(r.thumbnail_url);
    for (const m of (r.media_urls as string[] | null) ?? []) {
      if (m) allPaths.push(m);
    }
  }

  const [{ data: likes }, { data: contribs }, urlMap] = await Promise.all([
    supabase.from('showcase_likes').select('showcase_id, user_id').in('showcase_id', ids),
    supabase
      .from('showcase_contributors')
      .select(
        'id, showcase_id, user_id, role, contribution_summary, can_edit, show_on_profile, is_verified, created_at, profile:profiles!showcase_contributors_user_id_fkey(full_name, username, avatar_url)'
      )
      .in('showcase_id', ids),
    resolveStorageUrls('showcase-media', Array.from(new Set(allPaths))),
  ]);

  const likeCounts = new Map<string, number>();
  const myLikes = new Set<string>();
  for (const l of (likes as Array<{ showcase_id: string; user_id: string }> | null) ?? []) {
    likeCounts.set(l.showcase_id, (likeCounts.get(l.showcase_id) ?? 0) + 1);
    if (userId && l.user_id === userId) {
      myLikes.add(l.showcase_id);
    }
  }

  const contribMap = new Map<string, ShowcaseContributor[]>();
  for (const c of (contribs as any[] | null) ?? []) {
    const list = contribMap.get(c.showcase_id) ?? [];
    list.push({
      id: c.id,
      showcase_id: c.showcase_id,
      user_id: c.user_id,
      role: c.role ?? 'Contributor',
      contribution_summary: c.contribution_summary ?? '',
      can_edit: Boolean(c.can_edit),
      show_on_profile: c.show_on_profile !== false,
      is_verified: Boolean(c.is_verified),
      created_at: c.created_at,
      full_name: c.profile?.full_name ?? 'Contributor',
      username: c.profile?.username ?? null,
      avatar_url: c.profile?.avatar_url ?? '',
    });
    contribMap.set(c.showcase_id, list);
  }

  return rows.map((r) => {
    const thumb = r.thumbnail_url ?? '';
    const media = (r.media_urls as string[] | null) ?? [];
    const contributors = contribMap.get(r.id) ?? [];
    const myContrib = userId ? contributors.find((c) => c.user_id === userId) : undefined;

    return {
      id: r.id,
      owner_id: r.owner_id,
      team_id: r.team_id,
      title: r.title,
      tagline: r.tagline ?? '',
      description: r.description ?? '',
      category: r.category,
      status: (r.status as ShowcaseStatus) ?? 'completed',
      visibility: (r.visibility as ShowcaseVisibility) ?? (r.is_published ? 'public' : 'private'),
      is_featured: Boolean(r.is_featured),
      tech_stack: r.tech_stack ?? [],
      skills: r.skills ?? [],
      outcomes: r.outcomes ?? '',
      demo_url: r.demo_url ?? '',
      repo_url: r.repo_url ?? '',
      video_url: r.video_url ?? '',
      thumbnail_url: thumb,
      media_urls: media,
      resolved_thumbnail_url: thumb ? (urlMap[thumb] ?? thumb) : '',
      resolved_media_urls: media.map((m) => urlMap[m] ?? m),
      is_published: Boolean(r.is_published),
      created_at: r.created_at,
      updated_at: r.updated_at,
      owner_name: r.owner?.full_name ?? 'Creator',
      owner_username: r.owner?.username ?? null,
      team_name: r.team?.name ?? null,
      like_count: likeCounts.get(r.id) ?? 0,
      liked_by_me: myLikes.has(r.id),
      contributors,
      my_show_on_profile: myContrib?.show_on_profile ?? true,
    };
  });
}

export async function fetchPublicShowcases(params?: {
  userId?: string;
  category?: ShowcaseCategory | 'all';
  status?: ShowcaseStatus | 'all';
  search?: string;
  tech?: string;
  featuredOnly?: boolean;
  ownerId?: string;
  teamId?: string;
}): Promise<{ data: ProjectShowcase[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };

  let query = supabase
    .from('project_showcases')
    .select(SHOWCASE_SELECT)
    .order('is_featured', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(60);

  if (!params?.ownerId && !params?.teamId) {
    query = query.eq('visibility', 'public');
  }
  if (params?.category && params.category !== 'all') {
    query = query.eq('category', params.category);
  }
  if (params?.status && params.status !== 'all') {
    query = query.eq('status', params.status);
  }
  if (params?.featuredOnly) {
    query = query.eq('is_featured', true);
  }
  if (params?.ownerId) {
    query = query.eq('owner_id', params.ownerId);
  }
  if (params?.teamId) {
    query = query.eq('team_id', params.teamId);
  }

  const { data: rows, error } = await query;
  if (error) return { data: [], error: error.message };

  let list = await hydrateShowcases((rows as any[]) ?? [], params?.userId);

  const q = params?.search?.trim().toLowerCase();
  if (q) {
    list = list.filter((item) => {
      const hay = [
        item.title,
        item.tagline,
        item.description,
        item.category,
        item.owner_name ?? '',
        item.team_name ?? '',
        ...item.tech_stack,
        ...item.skills,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }

  const techFilter = params?.tech?.trim().toLowerCase();
  if (techFilter) {
    list = list.filter((item) =>
      [...item.tech_stack, ...item.skills].some((t) => t.toLowerCase().includes(techFilter))
    );
  }

  return { data: list, error: null };
}

/**
 * Fetches projects a user owns or contributed to for Personal Portfolio views.
 * Respects `show_on_profile` when viewed by another user.
 */
export async function fetchUserPortfolio(
  profileUserId: string,
  viewerUserId?: string
): Promise<{ data: ProjectShowcase[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };

  const isSelf = viewerUserId === profileUserId;

  const [{ data: ownedRows, error: ownedErr }, { data: contribRows, error: contribErr }] =
    await Promise.all([
      supabase
        .from('project_showcases')
        .select(SHOWCASE_SELECT)
        .eq('owner_id', profileUserId)
        .order('created_at', { ascending: false }),
      supabase
        .from('showcase_contributors')
        .select('showcase_id, show_on_profile')
        .eq('user_id', profileUserId),
    ]);

  if (ownedErr) return { data: [], error: ownedErr.message };
  if (contribErr) return { data: [], error: contribErr.message };

  const contribList = (contribRows as Array<{ showcase_id: string; show_on_profile: boolean }> | null) ?? [];
  const hiddenIds = new Set(
    contribList.filter((c) => !c.show_on_profile).map((c) => c.showcase_id)
  );

  const ownedIds = new Set(((ownedRows as any[]) ?? []).map((r) => r.id));
  const extraIds = contribList
    .map((c) => c.showcase_id)
    .filter((id) => !ownedIds.has(id));

  let extraRows: any[] = [];
  if (extraIds.length > 0) {
    const { data } = await supabase
      .from('project_showcases')
      .select(SHOWCASE_SELECT)
      .in('id', extraIds)
      .order('created_at', { ascending: false });
    extraRows = (data as any[]) ?? [];
  }

  let combined = [...((ownedRows as any[]) ?? []), ...extraRows];
  if (!isSelf) {
    combined = combined.filter(
      (r) => r.visibility === 'public' && !hiddenIds.has(r.id)
    );
  }

  const hydrated = await hydrateShowcases(combined, viewerUserId);
  return { data: hydrated, error: null };
}

export async function fetchShowcaseById(
  id: string,
  userId?: string
): Promise<{ data: ProjectShowcase | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase is not configured.' };

  const { data: r, error } = await supabase
    .from('project_showcases')
    .select(SHOWCASE_SELECT)
    .eq('id', id)
    .maybeSingle();

  if (error) return { data: null, error: error.message };
  if (!r) return { data: null, error: 'Project showcase not found.' };

  const hydrated = await hydrateShowcases([r], userId);
  return { data: hydrated[0] ?? null, error: null };
}

export async function createShowcase(params: {
  ownerId: string;
  teamId?: string | null;
  title: string;
  tagline?: string;
  description: string;
  category: ShowcaseCategory;
  status?: ShowcaseStatus;
  visibility?: ShowcaseVisibility;
  isFeatured?: boolean;
  techStack: string[];
  skills?: string[];
  outcomes?: string;
  demoUrl?: string;
  repoUrl?: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  mediaUrls?: string[];
}): Promise<{ id: string | null; error: string | null }> {
  if (!supabase) return { id: null, error: 'Supabase is not configured.' };

  const visibility = params.visibility ?? 'public';
  const { data, error } = await supabase
    .from('project_showcases')
    .insert({
      owner_id: params.ownerId,
      team_id: params.teamId ?? null,
      title: params.title.trim(),
      tagline: (params.tagline ?? '').trim(),
      description: params.description.trim(),
      category: params.category,
      status: params.status ?? 'completed',
      visibility,
      is_featured: Boolean(params.isFeatured),
      is_published: visibility === 'public',
      tech_stack: params.techStack,
      skills: params.skills ?? [],
      outcomes: (params.outcomes ?? '').trim(),
      demo_url: (params.demoUrl ?? '').trim(),
      repo_url: (params.repoUrl ?? '').trim(),
      video_url: (params.videoUrl ?? '').trim(),
      thumbnail_url: (params.thumbnailUrl ?? '').trim(),
      media_urls: params.mediaUrls ?? [],
    })
    .select('id')
    .single();

  if (error) return { id: null, error: error.message };
  const id = (data as { id: string }).id;

  // Automatically register creator as a contributor so they can control portfolio visibility
  await supabase.from('showcase_contributors').upsert(
    {
      showcase_id: id,
      user_id: params.ownerId,
      role: 'Project Lead',
      can_edit: true,
      show_on_profile: true,
    },
    { onConflict: 'showcase_id,user_id' }
  );

  return { id, error: null };
}

export async function updateShowcase(
  id: string,
  params: {
    title?: string;
    tagline?: string;
    description?: string;
    category?: ShowcaseCategory;
    status?: ShowcaseStatus;
    visibility?: ShowcaseVisibility;
    isFeatured?: boolean;
    techStack?: string[];
    skills?: string[];
    outcomes?: string;
    demoUrl?: string;
    repoUrl?: string;
    videoUrl?: string;
    thumbnailUrl?: string;
    mediaUrls?: string[];
  }
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (params.title !== undefined) patch.title = params.title.trim();
  if (params.tagline !== undefined) patch.tagline = params.tagline.trim();
  if (params.description !== undefined) patch.description = params.description.trim();
  if (params.category !== undefined) patch.category = params.category;
  if (params.status !== undefined) patch.status = params.status;
  if (params.visibility !== undefined) {
    patch.visibility = params.visibility;
    patch.is_published = params.visibility === 'public';
  }
  if (params.isFeatured !== undefined) patch.is_featured = params.isFeatured;
  if (params.techStack !== undefined) patch.tech_stack = params.techStack;
  if (params.skills !== undefined) patch.skills = params.skills;
  if (params.outcomes !== undefined) patch.outcomes = params.outcomes.trim();
  if (params.demoUrl !== undefined) patch.demo_url = params.demoUrl.trim();
  if (params.repoUrl !== undefined) patch.repo_url = params.repoUrl.trim();
  if (params.videoUrl !== undefined) patch.video_url = params.videoUrl.trim();
  if (params.thumbnailUrl !== undefined) patch.thumbnail_url = params.thumbnailUrl.trim();
  if (params.mediaUrls !== undefined) patch.media_urls = params.mediaUrls;

  const { error } = await supabase.from('project_showcases').update(patch).eq('id', id);
  return { error: error?.message ?? null };
}

export async function uploadShowcaseMedia(params: {
  userId: string;
  showcaseId: string;
  asset: PickedMedia;
}): Promise<{ path: string | null; signedUrl: string | null; error: string | null }> {
  const cleanName = params.asset.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${params.userId}/${params.showcaseId}/${Date.now()}_${cleanName}`;
  const res = await uploadToBucket({
    bucket: 'showcase-media',
    path: storagePath,
    uri: params.asset.uri,
    mimeType: params.asset.mimeType,
  });
  return { path: res.path, signedUrl: res.publicUrl, error: res.error };
}

export async function deleteShowcase(id: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.from('project_showcases').delete().eq('id', id);
  return { error: error?.message ?? null };
}

export async function toggleShowcaseLike(
  showcaseId: string,
  userId: string,
  currentlyLiked: boolean
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  if (currentlyLiked) {
    const { error } = await supabase
      .from('showcase_likes')
      .delete()
      .eq('showcase_id', showcaseId)
      .eq('user_id', userId);
    return { error: error?.message ?? null };
  }
  const { error } = await supabase
    .from('showcase_likes')
    .insert({ showcase_id: showcaseId, user_id: userId });
  return { error: error?.message ?? null };
}

// ── CONTRIBUTORS & CREDITS ─────────────────────────────────────────────────

export async function upsertShowcaseContributor(params: {
  showcaseId: string;
  userId: string;
  role: string;
  contributionSummary?: string;
  canEdit?: boolean;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.from('showcase_contributors').upsert(
    {
      showcase_id: params.showcaseId,
      user_id: params.userId,
      role: params.role.trim() || 'Contributor',
      contribution_summary: (params.contributionSummary ?? '').trim(),
      can_edit: Boolean(params.canEdit),
    },
    { onConflict: 'showcase_id,user_id' }
  );
  return { error: error?.message ?? null };
}

export async function removeShowcaseContributor(
  showcaseId: string,
  userId: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('showcase_contributors')
    .delete()
    .eq('showcase_id', showcaseId)
    .eq('user_id', userId);
  return { error: error?.message ?? null };
}

export async function togglePortfolioVisibility(
  showcaseId: string,
  userId: string,
  showOnProfile: boolean
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('showcase_contributors')
    .upsert(
      {
        showcase_id: showcaseId,
        user_id: userId,
        show_on_profile: showOnProfile,
      },
      { onConflict: 'showcase_id,user_id' }
    );
  return { error: error?.message ?? null };
}

export async function verifyShowcaseContributor(params: {
  showcaseId: string;
  userId: string;
  verifierId: string;
  verified: boolean;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('showcase_contributors')
    .update({
      is_verified: params.verified,
      verified_by: params.verified ? params.verifierId : null,
    })
    .eq('showcase_id', params.showcaseId)
    .eq('user_id', params.userId);
  return { error: error?.message ?? null };
}

// ── PROJECT UPDATES & MILESTONES ───────────────────────────────────────────

export async function fetchShowcaseUpdates(
  showcaseId: string
): Promise<ShowcaseUpdate[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('showcase_updates')
    .select(
      'id, showcase_id, author_id, title, body, milestone_label, created_at, author:profiles!showcase_updates_author_id_fkey(full_name)'
    )
    .eq('showcase_id', showcaseId)
    .order('created_at', { ascending: false });

  return ((data as any[]) ?? []).map((u) => ({
    id: u.id,
    showcase_id: u.showcase_id,
    author_id: u.author_id,
    title: u.title,
    body: u.body ?? '',
    milestone_label: u.milestone_label ?? '',
    created_at: u.created_at,
    author_name: u.author?.full_name ?? 'Contributor',
  }));
}

export async function addShowcaseUpdate(params: {
  showcaseId: string;
  authorId: string;
  title: string;
  body: string;
  milestoneLabel?: string;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.from('showcase_updates').insert({
    showcase_id: params.showcaseId,
    author_id: params.authorId,
    title: params.title.trim(),
    body: params.body.trim(),
    milestone_label: (params.milestoneLabel ?? '').trim(),
  });
  return { error: error?.message ?? null };
}
