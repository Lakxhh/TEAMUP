import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';

import { ShowcaseCard } from '../ShowcaseCard';
import { Colors, Radii, Spacing, Typography } from '../../constants/theme';
import { fetchPublicShowcases, toggleShowcaseLike } from '../../services/showcase';
import { ProjectShowcase } from '../../types/showcase';

interface Props {
  teamId: string;
  userId?: string;
  isMember: boolean;
  canPublish: boolean;
}

/**
 * Team Portfolio tab inside the Team Workspace (Step 12).
 * Displays completed & ongoing team projects, outcomes, and team credits.
 */
export function WorkspacePortfolio({ teamId, userId, isMember, canPublish }: Props) {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectShowcase[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetchPublicShowcases({ userId, teamId });
    if (!res.error) {
      setProjects(
        isMember ? res.data : res.data.filter((p) => p.visibility === 'public')
      );
    }
    setLoading(false);
  }, [teamId, userId, isMember]);

  useEffect(() => {
    load();
  }, [load]);

  const handleLike = async (item: ProjectShowcase) => {
    if (!userId) {
      router.push('/(auth)/sign-in');
      return;
    }
    const nextLiked = !item.liked_by_me;
    setProjects((prev) =>
      prev.map((p) =>
        p.id === item.id
          ? {
              ...p,
              liked_by_me: nextLiked,
              like_count: Math.max(0, p.like_count + (nextLiked ? 1 : -1)),
            }
          : p
      )
    );
    await toggleShowcaseLike(item.id, userId, item.liked_by_me);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={Typography.sectionTitle}>Team Portfolio</Text>
          <Text style={Typography.caption}>
            Completed & ongoing projects shipped by this team.
          </Text>
        </View>
        {isMember && canPublish && (
          <Pressable
            onPress={() =>
              router.push({ pathname: '/showcase/create', params: { teamId } })
            }
            style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}
          >
            <Text style={styles.addBtnText}>+ Publish</Text>
          </Pressable>
        )}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="small" color={Colors.primary} />
        </View>
      ) : projects.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyIcon}>🚀</Text>
          <Text style={Typography.sectionTitle}>No Team Projects Yet</Text>
          <Text style={[Typography.body, styles.centered]}>
            {isMember
              ? 'Publish a team project to showcase what you built together.'
              : 'This team has not published public projects yet.'}
          </Text>
        </View>
      ) : (
        projects.map((p) => (
          <View key={p.id} style={styles.projectWrap}>
            {p.visibility !== 'public' && (
              <Text style={styles.visTag}>
                {p.visibility === 'team_only' ? '🔒 Team Only' : '🛡 Private'}
              </Text>
            )}
            <ShowcaseCard
              item={p}
              onPress={() =>
                router.push({ pathname: '/showcase/[id]', params: { id: p.id } })
              }
              onLike={() => handleLike(p)}
            />
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.xl, gap: Spacing.md, paddingBottom: 50 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  headerText: { flex: 1, gap: 2 },
  addBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  addBtnText: { fontSize: 13, fontWeight: '700', color: Colors.surface },
  pressed: { opacity: 0.85 },
  center: { paddingVertical: 32, alignItems: 'center' },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xxl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emptyIcon: { fontSize: 32 },
  centered: { textAlign: 'center' },
  projectWrap: { gap: 4 },
  visTag: { fontSize: 11, fontWeight: '700', color: Colors.textSecondary },
});
