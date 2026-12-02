import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '../../src/constants/theme';
import { useAuth } from '../../src/hooks/useAuth';
import { submitContentReport } from '../../src/services/safety';
import {
  addShowcaseUpdate,
  deleteShowcase,
  fetchShowcaseById,
  fetchShowcaseUpdates,
  toggleShowcaseLike,
  verifyShowcaseContributor,
} from '../../src/services/showcase';
import {
  ProjectShowcase,
  SHOWCASE_CATEGORIES,
  SHOWCASE_STATUSES,
  ShowcaseUpdate,
} from '../../src/types/showcase';

export default function ShowcaseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const [item, setItem] = useState<ProjectShowcase | null>(null);
  const [updates, setUpdates] = useState<ShowcaseUpdate[]>([]);
  const [loading, setLoading] = useState(true);

  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [updateTitle, setUpdateTitle] = useState('');
  const [updateBody, setUpdateBody] = useState('');
  const [milestoneLabel, setMilestoneLabel] = useState('');
  const [postingUpdate, setPostingUpdate] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    const [res, upd] = await Promise.all([
      fetchShowcaseById(id, user?.id),
      fetchShowcaseUpdates(id),
    ]);
    if (!res.error) setItem(res.data);
    setUpdates(upd);
    setLoading(false);
  }, [id, user?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleLike = async () => {
    if (!item) return;
    if (!user) {
      router.push('/(auth)/sign-in');
      return;
    }
    const nextLiked = !item.liked_by_me;
    setItem({
      ...item,
      liked_by_me: nextLiked,
      like_count: Math.max(0, item.like_count + (nextLiked ? 1 : -1)),
    });
    await toggleShowcaseLike(item.id, user.id, item.liked_by_me);
  };

  const handleDelete = () => {
    if (!item) return;
    Alert.alert('Delete Showcase', 'Remove this project from Showcase?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteShowcase(item.id);
          if (res.error) Alert.alert('Error', res.error);
          else router.back();
        },
      },
    ]);
  };

  const handlePostUpdate = async () => {
    if (!item || !user) return;
    if (updateTitle.trim().length < 2) {
      Alert.alert('Invalid title', 'Enter an update title.');
      return;
    }
    setPostingUpdate(true);
    const res = await addShowcaseUpdate({
      showcaseId: item.id,
      authorId: user.id,
      title: updateTitle,
      body: updateBody,
      milestoneLabel,
    });
    setPostingUpdate(false);
    if (res.error) {
      Alert.alert('Error', res.error);
      return;
    }
    setUpdateTitle('');
    setUpdateBody('');
    setMilestoneLabel('');
    setShowUpdateModal(false);
    load();
  };

  if (loading || !item) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const cat = SHOWCASE_CATEGORIES.find((c) => c.value === item.category);
  const statusMeta = SHOWCASE_STATUSES.find((s) => s.value === item.status);
  const isOwner = user?.id === item.owner_id;
  const canEdit =
    isOwner ||
    Boolean(user && item.contributors?.some((c) => c.user_id === user.id && c.can_edit));
  const thumbUri = item.resolved_thumbnail_url || item.thumbnail_url;
  const galleryUris = item.resolved_media_urls ?? item.media_urls;

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {thumbUri ? (
          <Image source={{ uri: thumbUri }} style={styles.heroImage} resizeMode="cover" />
        ) : null}

        <View style={styles.card}>
          <View style={styles.rowBetween}>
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
            <Pressable
              onPress={handleLike}
              style={[styles.likeBtn, item.liked_by_me && styles.likeBtnActive]}
            >
              <Text style={[styles.likeText, item.liked_by_me && styles.likeTextActive]}>
                {item.liked_by_me ? '❤️' : '🤍'} {item.like_count}
              </Text>
            </Pressable>
          </View>

          <Text style={styles.title}>{item.title}</Text>
          {item.tagline ? <Text style={styles.tagline}>{item.tagline}</Text> : null}
          {item.description ? <Text style={Typography.body}>{item.description}</Text> : null}

          {item.outcomes ? (
            <View style={styles.outcomesBox}>
              <Text style={styles.outcomesLabel}>🏆 Outcomes & Impact</Text>
              <Text style={Typography.body}>{item.outcomes}</Text>
            </View>
          ) : null}

          {item.tech_stack.length > 0 && (
            <View style={styles.techRow}>
              {item.tech_stack.map((t) => (
                <View key={t} style={styles.techChip}>
                  <Text style={styles.techText}>{t}</Text>
                </View>
              ))}
            </View>
          )}

          {item.skills.length > 0 && (
            <View style={styles.techRow}>
              {item.skills.map((s) => (
                <View key={s} style={styles.skillChip}>
                  <Text style={styles.skillText}>#{s}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Gallery Screenshots */}
        {galleryUris.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.sectionHeader}>Project Gallery</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.galleryRow}>
              {galleryUris.map((uri, idx) => (
                <Image key={`${uri}_${idx}`} source={{ uri }} style={styles.galleryImg} />
              ))}
            </ScrollView>
          </View>
        )}

        {/* Creator, Team & Contributors */}
        <View style={styles.card}>
          <Text style={styles.sectionHeader}>Team & Credits</Text>
          <Pressable
            onPress={() =>
              router.push({ pathname: '/discover/[id]', params: { id: item.owner_id } })
            }
          >
            <Text style={styles.linkRow}>👤 Lead: {item.owner_name} ›</Text>
          </Pressable>
          {item.team_id && item.team_name ? (
            <Pressable
              onPress={() =>
                router.push({ pathname: '/teams/[id]', params: { id: item.team_id! } })
              }
            >
              <Text style={styles.linkRow}>🤝 Team: {item.team_name} ›</Text>
            </Pressable>
          ) : null}
          {(item.contributors ?? []).map((c) => (
            <View key={c.id} style={styles.contribRow}>
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/discover/[id]', params: { id: c.user_id } })
                }
                style={{ flex: 1 }}
              >
                <Text style={styles.contribName}>
                  {c.full_name} {c.is_verified ? '✅' : ''}
                </Text>
              </Pressable>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={styles.rolePill}>
                  <Text style={styles.rolePillText}>{c.role}</Text>
                </View>
                {canEdit && user && c.user_id !== user.id && (
                  <Pressable
                    onPress={async () => {
                      const res = await verifyShowcaseContributor({
                        showcaseId: item.id,
                        userId: c.user_id,
                        verifierId: user.id,
                        verified: !c.is_verified,
                      });
                      if (res.error) Alert.alert('Error', res.error);
                      else load();
                    }}
                    style={[
                      styles.rolePill,
                      c.is_verified && { backgroundColor: '#ECFDF5' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.rolePillText,
                        c.is_verified && { color: '#059669' },
                      ]}
                    >
                      {c.is_verified ? 'Verified' : 'Verify'}
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>
          ))}
        </View>

        {/* External Links */}
        {(item.demo_url || item.repo_url || item.video_url) && (
          <View style={styles.linksRow}>
            {item.demo_url ? (
              <Pressable
                onPress={() => Linking.openURL(item.demo_url).catch(() => {})}
                style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
              >
                <Text style={styles.primaryBtnText}>🌐 Live Demo</Text>
              </Pressable>
            ) : null}
            {item.repo_url ? (
              <Pressable
                onPress={() => Linking.openURL(item.repo_url).catch(() => {})}
                style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
              >
                <Text style={styles.secondaryBtnText}>💻 Source Repo</Text>
              </Pressable>
            ) : null}
            {item.video_url ? (
              <Pressable
                onPress={() => Linking.openURL(item.video_url).catch(() => {})}
                style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
              >
                <Text style={styles.secondaryBtnText}>🎬 Video</Text>
              </Pressable>
            ) : null}
          </View>
        )}

        {/* Project Updates & Milestones */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionHeader}>Updates & Milestones ({updates.length})</Text>
            {canEdit && (
              <Pressable onPress={() => setShowUpdateModal(true)}>
                <Text style={styles.addUpdateLink}>+ Post Update</Text>
              </Pressable>
            )}
          </View>
          {updates.length === 0 ? (
            <Text style={Typography.caption}>No progress updates published yet.</Text>
          ) : (
            updates.map((u) => (
              <View key={u.id} style={styles.updateItem}>
                <View style={styles.rowBetween}>
                  <Text style={styles.updateTitle}>{u.title}</Text>
                  {u.milestone_label ? (
                    <Text style={styles.milestoneTag}>{u.milestone_label}</Text>
                  ) : null}
                </View>
                {u.body ? <Text style={Typography.body}>{u.body}</Text> : null}
                <Text style={Typography.caption}>
                  {u.author_name} · {new Date(u.created_at).toLocaleDateString()}
                </Text>
              </View>
            ))
          )}
        </View>

        {canEdit && (
          <Pressable
            onPress={() =>
              router.push({ pathname: '/showcase/create', params: { showcaseId: item.id } })
            }
            style={styles.editBtn}
          >
            <Text style={styles.editBtnText}>✏️ Edit Project Showcase</Text>
          </Pressable>
        )}

        {isOwner ? (
          <Pressable onPress={handleDelete} style={styles.delBtn}>
            <Text style={styles.delBtnText}>🗑 Delete Showcase</Text>
          </Pressable>
        ) : user ? (
          <Pressable
            onPress={async () => {
              const res = await submitContentReport({
                reporterId: user.id,
                targetType: 'showcase',
                targetId: item.id,
                reason: 'inappropriate',
              });
              Alert.alert(res.error ? 'Error' : 'Reported', res.error || 'Report submitted.');
            }}
            style={{ alignItems: 'center', paddingVertical: 10 }}
          >
            <Text style={{ fontSize: 13, fontWeight: '600', color: Colors.textMuted }}>
              🚩 Report Project
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>

      {/* Post Milestone Update Modal */}
      <Modal visible={showUpdateModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={Typography.sectionTitle}>Post Project Update</Text>
            <TextInput
              style={styles.input}
              placeholder="Update title (e.g. Beta v1.0 Shipped)"
              value={updateTitle}
              onChangeText={setUpdateTitle}
            />
            <TextInput
              style={styles.input}
              placeholder="Milestone tag (optional, e.g. MVP)"
              value={milestoneLabel}
              onChangeText={setMilestoneLabel}
            />
            <TextInput
              style={[styles.input, { minHeight: 80 }]}
              placeholder="What changed, metrics, or next milestone…"
              value={updateBody}
              onChangeText={setUpdateBody}
              multiline
              textAlignVertical="top"
            />
            <View style={styles.linksRow}>
              <Pressable
                onPress={() => setShowUpdateModal(false)}
                style={styles.secondaryBtn}
              >
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handlePostUpdate}
                disabled={postingUpdate}
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnText}>
                  {postingUpdate ? 'Posting…' : 'Publish Update'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: Spacing.xl, gap: Spacing.md, paddingBottom: 60 },
  heroImage: {
    width: '100%',
    height: 200,
    borderRadius: Radii.lg,
    backgroundColor: Colors.surfaceMuted,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  badges: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  featuredBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  featuredText: { fontSize: 11, fontWeight: '700', color: '#B45309' },
  catBadge: {
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  catText: { fontSize: 12, fontWeight: '700', color: Colors.primary },
  statusBadge: {
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  statusText: { fontSize: 11, fontWeight: '700' },
  likeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceMuted,
  },
  likeBtnActive: { backgroundColor: '#FEE2E2' },
  likeText: { fontSize: 13, fontWeight: '700', color: Colors.textSecondary },
  likeTextActive: { color: '#DC2626' },
  title: { fontSize: 22, fontWeight: '800', color: Colors.textPrimary },
  tagline: { fontSize: 15, fontWeight: '500', color: Colors.textSecondary },
  outcomesBox: {
    backgroundColor: '#ECFDF5',
    borderRadius: Radii.md,
    padding: Spacing.md,
    gap: 4,
  },
  outcomesLabel: { fontSize: 12, fontWeight: '800', color: '#065F46' },
  techRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  techChip: {
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.sm,
  },
  techText: { fontSize: 12, fontWeight: '600', color: Colors.textPrimary },
  skillChip: {
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  skillText: { fontSize: 11, fontWeight: '600', color: Colors.primary },
  sectionHeader: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  galleryRow: { gap: 10 },
  galleryImg: { width: 220, height: 135, borderRadius: Radii.md, backgroundColor: Colors.surfaceMuted },
  linkRow: { fontSize: 14, fontWeight: '600', color: Colors.primary, paddingVertical: 4 },
  contribRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  contribName: { fontSize: 14, fontWeight: '600', color: Colors.textPrimary },
  rolePill: {
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  rolePillText: { fontSize: 11.5, fontWeight: '600', color: Colors.textSecondary },
  linksRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  primaryBtn: {
    flex: 1,
    minWidth: 110,
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: { fontSize: 14, fontWeight: '700', color: Colors.surface },
  secondaryBtn: {
    flex: 1,
    minWidth: 110,
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 13,
    alignItems: 'center',
  },
  secondaryBtnText: { fontSize: 14, fontWeight: '700', color: Colors.textPrimary },
  addUpdateLink: { fontSize: 13, fontWeight: '700', color: Colors.primary },
  updateItem: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
    gap: 4,
  },
  updateTitle: { fontSize: 14, fontWeight: '700', color: Colors.textPrimary },
  milestoneTag: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radii.full,
  },
  editBtn: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.primary,
    paddingVertical: 12,
    alignItems: 'center',
  },
  editBtnText: { fontSize: 14, fontWeight: '700', color: Colors.primary },
  delBtn: { paddingVertical: 10, alignItems: 'center' },
  delBtnText: { fontSize: 14, fontWeight: '700', color: '#DC2626' },
  pressed: { opacity: 0.82 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radii.lg,
    borderTopRightRadius: Radii.lg,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  input: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    fontSize: 14,
    color: Colors.textPrimary,
  },
});
