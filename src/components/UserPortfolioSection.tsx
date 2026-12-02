import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';

import { Colors, Radii, Spacing, Typography } from '../constants/theme';
import {
  fetchUserPortfolio,
  togglePortfolioVisibility,
} from '../services/showcase';
import { ProjectShowcase, SHOWCASE_STATUSES } from '../types/showcase';

interface Props {
  profileUserId: string;
  viewerUserId?: string;
}

/**
 * Personal Portfolio section shared between Profile (with visibility controls)
 * and Discover Profile Detail (public projects & roles).
 */
export function UserPortfolioSection({ profileUserId, viewerUserId }: Props) {
  const router = useRouter();
  const isOwn = Boolean(viewerUserId && viewerUserId === profileUserId);

  const [projects, setProjects] = useState<ProjectShowcase[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetchUserPortfolio(profileUserId, viewerUserId);
    if (!res.error) setProjects(res.data);
    setLoading(false);
  }, [profileUserId, viewerUserId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggleProfileVisible = async (item: ProjectShowcase, next: boolean) => {
    if (!viewerUserId) return;
    setProjects((prev) =>
      prev.map((p) => (p.id === item.id ? { ...p, my_show_on_profile: next } : p))
    );
    await togglePortfolioVisibility(item.id, viewerUserId, next);
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionLabel}>
          {isOwn ? 'My Project Portfolio' : 'Projects & Portfolio'} ({projects.length})
        </Text>
        {isOwn && (
          <Pressable onPress={() => router.push('/showcase/create')}>
            <Text style={styles.addLink}>+ Publish</Text>
          </Pressable>
        )}
      </View>

      {loading ? (
        <ActivityIndicator size="small" color={Colors.primary} />
      ) : projects.length === 0 ? (
        <Text style={Typography.caption}>
          {isOwn
            ? 'No projects published yet. Showcase your builds to stand out!'
            : 'No public projects showcased yet.'}
        </Text>
      ) : (
        projects.map((p) => {
          const thumb = p.resolved_thumbnail_url || p.thumbnail_url;
          const statusMeta = SHOWCASE_STATUSES.find((s) => s.value === p.status);
          const myContrib = p.contributors?.find((c) => c.user_id === profileUserId);

          return (
            <View key={p.id} style={styles.projectRow}>
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/showcase/[id]', params: { id: p.id } })
                }
                style={styles.projectTop}
              >
                {thumb ? (
                  <Image source={{ uri: thumb }} style={styles.miniThumb} />
                ) : (
                  <View style={[styles.miniThumb, styles.miniThumbEmpty]}>
                    <Text>🚀</Text>
                  </View>
                )}
                <View style={styles.projectInfo}>
                  <Text style={styles.projectTitle} numberOfLines={1}>
                    {p.title}
                  </Text>
                  <Text style={Typography.caption} numberOfLines={1}>
                    {myContrib?.role ?? 'Creator'}
                    {statusMeta ? ` · ${statusMeta.label}` : ''}
                    {p.visibility !== 'public' ? ` · ${p.visibility}` : ''}
                  </Text>
                  {p.tech_stack.length > 0 && (
                    <Text style={styles.techLine} numberOfLines={1}>
                      {p.tech_stack.slice(0, 3).join(' · ')}
                    </Text>
                  )}
                </View>
              </Pressable>

              {isOwn && (
                <View style={styles.toggleRow}>
                  <Text style={Typography.caption}>Show on public profile</Text>
                  <Switch
                    value={p.my_show_on_profile !== false}
                    onValueChange={(v) => handleToggleProfileVisible(p, v)}
                  />
                </View>
              )}
            </View>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  addLink: { fontSize: 13, fontWeight: '700', color: Colors.primary },
  projectRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
    gap: 6,
  },
  projectTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  miniThumb: {
    width: 52,
    height: 40,
    borderRadius: Radii.sm,
    backgroundColor: Colors.surfaceMuted,
  },
  miniThumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  projectInfo: { flex: 1, gap: 2 },
  projectTitle: { fontSize: 14, fontWeight: '700', color: Colors.textPrimary },
  techLine: { fontSize: 11, color: Colors.primary, fontWeight: '600' },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
