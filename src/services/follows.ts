/**
 * Supabase service layer for Follow / Following / Unfollow social graph.
 */

import { supabase } from './supabase';

export interface FollowStats {
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
  isFollowedBy: boolean;
}

export async function getFollowStats(
  targetUserId: string,
  viewerUserId?: string
): Promise<FollowStats> {
  if (!supabase) {
    return {
      followersCount: 0,
      followingCount: 0,
      isFollowing: false,
      isFollowedBy: false,
    };
  }

  const [followersRes, followingRes, viewerFollowsRes, followedByRes] =
    await Promise.all([
      supabase
        .from('user_follows')
        .select('id', { count: 'exact', head: true })
        .eq('following_id', targetUserId),
      supabase
        .from('user_follows')
        .select('id', { count: 'exact', head: true })
        .eq('follower_id', targetUserId),
      viewerUserId && viewerUserId !== targetUserId
        ? supabase
            .from('user_follows')
            .select('id')
            .eq('follower_id', viewerUserId)
            .eq('following_id', targetUserId)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      viewerUserId && viewerUserId !== targetUserId
        ? supabase
            .from('user_follows')
            .select('id')
            .eq('follower_id', targetUserId)
            .eq('following_id', viewerUserId)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);

  return {
    followersCount: followersRes.count ?? 0,
    followingCount: followingRes.count ?? 0,
    isFollowing: Boolean(viewerFollowsRes.data),
    isFollowedBy: Boolean(followedByRes.data),
  };
}

export async function followUser(
  followerId: string,
  followingId: string
): Promise<{ ok: boolean; error: string | null }> {
  if (!supabase) {
    return { ok: false, error: 'Supabase is not configured.' };
  }
  const { error } = await supabase
    .from('user_follows')
    .insert({ follower_id: followerId, following_id: followingId });

  if (error) {
    if (error.code === '42P01' || error.code === 'PGRST205') {
      return {
        ok: false,
        error:
          'Follow system setup is pending. Run supabase/migrations/0027_follows_and_activity_notifications.sql in Supabase SQL Editor.',
      };
    }
    return { ok: false, error: error.message };
  }

  return { ok: true, error: null };
}

export async function unfollowUser(
  followerId: string,
  followingId: string
): Promise<{ ok: boolean; error: string | null }> {
  if (!supabase) {
    return { ok: false, error: 'Supabase is not configured.' };
  }
  const { error } = await supabase
    .from('user_follows')
    .delete()
    .eq('follower_id', followerId)
    .eq('following_id', followingId);

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true, error: null };
}
