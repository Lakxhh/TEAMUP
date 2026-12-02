import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Radii, Spacing, Typography } from '../constants/theme';
import {
  ProjectShowcase,
  SHOWCASE_CATEGORIES,
  SHOWCASE_STATUSES,
} from '../types/showcase';

interface Props {
  item: ProjectShowcase;
  onPress: () => void;
  onLike?: () => void;
  compact?: boolean;
}

/**
 * Reusable project showcase card with thumbnail, status badge, featured tag, and credits.
 */
export function ShowcaseCard({ item, onPress, onLike, compact = false }: Props) {
  const cat = SHOWCASE_CATEGORIES.find((c) => c.value === item.category);
  const statusMeta = SHOWCASE_STATUSES.find((s) => s.value === item.status);
  const thumbUri = item.resolved_thumbnail_url || item.thumbnail_url;
  const contribCount = item.contributors?.length ?? 0;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.card,
        compact && styles.compactCard,
        pressed && styles.pressed,
      ]}
    >
      {thumbUri ? (
        <Image
          source={{ uri: thumbUri }}
          style={[styles.thumb, compact && styles.compactThumb]}
          resizeMode="cover"
        />
      ) : null}

      <View style={styles.body}>
        <View style={styles.topRow}>
          <View style={styles.badges}>
            {item.is_featured && (
              <View style={styles.featuredBadge}>
                <Text style={styles.featuredText}>★ Featured</Text>
              </View>
            )}
            {cat && (
              <View style={styles.catBadge}>
                <Text style={styles.catText}>
                  {cat.emoji} {cat.label}
                </Text>
              </View>
            )}
            {statusMeta && (
              <View style={[styles.statusBadge, { borderColor: statusMeta.color }]}>
                <Text style={[styles.statusText, { color: statusMeta.color }]}>
                  {statusMeta.label}
                </Text>
              </View>
            )}
          </View>

          {onLike && (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                onLike();
              }}
              style={[styles.likeBtn, item.liked_by_me && styles.likeBtnActive]}
            >
              <Text style={[styles.likeText, item.liked_by_me && styles.likeTextActive]}>
                {item.liked_by_me ? '❤️' : '🤍'} {item.like_count}
              </Text>
            </Pressable>
          )}
        </View>

        <Text style={styles.title} numberOfLines={1}>
          {item.title}
        </Text>
        {item.tagline ? (
          <Text style={styles.tagline} numberOfLines={2}>
            {item.tagline}
          </Text>
        ) : null}

        {item.tech_stack.length > 0 && (
          <View style={styles.techRow}>
            {item.tech_stack.slice(0, compact ? 3 : 4).map((t) => (
              <View key={t} style={styles.techChip}>
                <Text style={styles.techText}>{t}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={styles.footer}>
          <Text style={Typography.caption} numberOfLines={1}>
            By {item.owner_name}
            {item.team_name ? ` · Team ${item.team_name}` : ''}
          </Text>
          {contribCount > 1 && (
            <Text style={styles.contribText}>+{contribCount - 1} contributors</Text>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  compactCard: {
    width: 280,
  },
  pressed: { opacity: 0.9 },
  thumb: {
    width: '100%',
    height: 150,
    backgroundColor: Colors.surfaceMuted,
  },
  compactThumb: {
    height: 120,
  },
  body: {
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  badges: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  featuredBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  featuredText: { fontSize: 11, fontWeight: '700', color: '#B45309' },
  catBadge: {
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  catText: { fontSize: 11, fontWeight: '700', color: Colors.primary },
  statusBadge: {
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radii.full,
  },
  statusText: { fontSize: 11, fontWeight: '700' },
  likeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceMuted,
  },
  likeBtnActive: { backgroundColor: '#FEE2E2' },
  likeText: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary },
  likeTextActive: { color: '#DC2626' },
  title: { fontSize: 17, fontWeight: '700', color: Colors.textPrimary, marginTop: 2 },
  tagline: { fontSize: 13, color: Colors.textSecondary, lineHeight: 19 },
  techRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  techChip: {
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.sm,
  },
  techText: { fontSize: 11, fontWeight: '600', color: Colors.textPrimary },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  contribText: { fontSize: 11, fontWeight: '600', color: Colors.primary },
});
