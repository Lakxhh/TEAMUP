import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '../../src/constants/theme';
import { useAuth } from '../../src/hooks/useAuth';
import {
  createShowcase,
  fetchShowcaseById,
  updateShowcase,
  uploadShowcaseMedia,
  upsertShowcaseContributor,
} from '../../src/services/showcase';
import { pickImageAsset, PickedMedia } from '../../src/services/storage';
import { fetchMyTeams, fetchTeamById } from '../../src/services/teams';
import {
  SHOWCASE_CATEGORIES,
  SHOWCASE_STATUSES,
  SHOWCASE_VISIBILITIES,
  ShowcaseCategory,
  ShowcaseStatus,
  ShowcaseVisibility,
} from '../../src/types/showcase';
import { MyTeam, TeamMember } from '../../src/types/teams';

interface CreditDraft {
  userId: string;
  fullName: string;
  selected: boolean;
  role: string;
  canEdit: boolean;
}

export default function CreateOrEditShowcaseScreen() {
  const { teamId: initialTeamId, showcaseId } = useLocalSearchParams<{
    teamId?: string;
    showcaseId?: string;
  }>();
  const isEditing = Boolean(showcaseId);
  const router = useRouter();
  const { user } = useAuth();

  const [loadingInit, setLoadingInit] = useState(isEditing);
  const [title, setTitle] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [outcomes, setOutcomes] = useState('');
  const [category, setCategory] = useState<ShowcaseCategory>('project');
  const [status, setStatus] = useState<ShowcaseStatus>('completed');
  const [visibility, setVisibility] = useState<ShowcaseVisibility>('public');
  const [isFeatured, setIsFeatured] = useState(false);

  const [techInput, setTechInput] = useState('');
  const [skillsInput, setSkillsInput] = useState('');
  const [demoUrl, setDemoUrl] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');

  const [thumbLocal, setThumbLocal] = useState<PickedMedia | null>(null);
  const [thumbExistingPath, setThumbExistingPath] = useState('');
  const [thumbPreviewUri, setThumbPreviewUri] = useState('');

  const [galleryLocal, setGalleryLocal] = useState<PickedMedia[]>([]);
  const [galleryExistingPaths, setGalleryExistingPaths] = useState<string[]>([]);

  const [teamId, setTeamId] = useState<string | null>(initialTeamId ?? null);
  const [myTeams, setMyTeams] = useState<MyTeam[]>([]);
  const [credits, setCredits] = useState<CreditDraft[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    fetchMyTeams().then((res) => {
      if (!res.error) setMyTeams(res.data);
    });
  }, [user]);

  useEffect(() => {
    if (!showcaseId || !user) return;
    fetchShowcaseById(showcaseId, user.id).then((res) => {
      if (res.data) {
        const s = res.data;
        setTitle(s.title);
        setTagline(s.tagline);
        setDescription(s.description);
        setOutcomes(s.outcomes);
        setCategory(s.category);
        setStatus(s.status);
        setVisibility(s.visibility);
        setIsFeatured(s.is_featured);
        setTechInput(s.tech_stack.join(', '));
        setSkillsInput(s.skills.join(', '));
        setDemoUrl(s.demo_url);
        setRepoUrl(s.repo_url);
        setVideoUrl(s.video_url);
        setThumbExistingPath(s.thumbnail_url);
        setThumbPreviewUri(s.resolved_thumbnail_url || s.thumbnail_url);
        setGalleryExistingPaths(s.media_urls);
        setTeamId(s.team_id);
      }
      setLoadingInit(false);
    });
  }, [showcaseId, user]);

  // Load team members for contributor credits when a team is selected
  useEffect(() => {
    if (!teamId || !user) {
      setCredits([]);
      return;
    }
    fetchTeamById(teamId, user.id).then((res) => {
      if (res.data?.members) {
        setCredits(
          res.data.members.map((m: TeamMember) => ({
            userId: m.user_id,
            fullName: m.full_name || 'Teammate',
            selected: true,
            role: m.role === 'owner' ? 'Team Lead' : 'Contributor',
            canEdit: m.role === 'owner' || m.role === 'admin' || m.role === 'lead',
          }))
        );
      }
    });
  }, [teamId, user]);

  const handlePickThumbnail = async () => {
    const res = await pickImageAsset({ aspect: [16, 9], allowsEditing: true });
    if (res.error) Alert.alert('Permission needed', res.error);
    else if (res.asset) {
      setThumbLocal(res.asset);
      setThumbPreviewUri(res.asset.uri);
    }
  };

  const handleAddScreenshot = async () => {
    const res = await pickImageAsset({ aspect: [16, 9], allowsEditing: false });
    if (res.error) Alert.alert('Permission needed', res.error);
    else if (res.asset) {
      setGalleryLocal((prev) => [...prev, res.asset!]);
    }
  };

  const handleSave = async () => {
    if (!user) return;
    if (title.trim().length < 2) {
      Alert.alert('Invalid title', 'Project title must be at least 2 characters.');
      return;
    }

    const techStack = techInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const skills = skillsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setSaving(true);

    let targetId = showcaseId ?? null;
    if (!targetId) {
      const createRes = await createShowcase({
        ownerId: user.id,
        teamId,
        title,
        tagline,
        description,
        category,
        status,
        visibility,
        isFeatured,
        techStack,
        skills,
        outcomes,
        demoUrl,
        repoUrl,
        videoUrl,
      });
      if (createRes.error || !createRes.id) {
        setSaving(false);
        Alert.alert('Error', createRes.error || 'Could not create showcase.');
        return;
      }
      targetId = createRes.id;
    }

    // Upload thumbnail and gallery images to showcase-media bucket
    let nextThumbPath = thumbExistingPath;
    if (thumbLocal) {
      const up = await uploadShowcaseMedia({
        userId: user.id,
        showcaseId: targetId,
        asset: thumbLocal,
      });
      if (up.path) nextThumbPath = up.path;
    }

    const nextGallery = [...galleryExistingPaths];
    for (const img of galleryLocal) {
      const up = await uploadShowcaseMedia({
        userId: user.id,
        showcaseId: targetId,
        asset: img,
      });
      if (up.path) nextGallery.push(up.path);
    }

    const updateRes = await updateShowcase(targetId, {
      title,
      tagline,
      description,
      category,
      status,
      visibility,
      isFeatured,
      techStack,
      skills,
      outcomes,
      demoUrl,
      repoUrl,
      videoUrl,
      thumbnailUrl: nextThumbPath,
      mediaUrls: nextGallery,
    });

    // Save selected team contributor credits
    for (const c of credits) {
      if (c.selected) {
        await upsertShowcaseContributor({
          showcaseId: targetId,
          userId: c.userId,
          role: c.role,
          canEdit: c.canEdit,
        });
      }
    }

    setSaving(false);
    if (updateRes.error) {
      Alert.alert('Error', updateRes.error);
      return;
    }
    router.replace({ pathname: '/showcase/[id]', params: { id: targetId } });
  };

  if (loadingInit) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={Typography.pageTitle}>
            {isEditing ? 'Edit Project Showcase' : 'Publish to Showcase'}
          </Text>
          <Text style={Typography.pageSubtitle}>
            Present your project, team credits, media, and outcomes.
          </Text>

          {/* Cover Thumbnail Picker */}
          <View style={styles.field}>
            <Text style={styles.label}>Cover Thumbnail</Text>
            {thumbPreviewUri ? (
              <Image source={{ uri: thumbPreviewUri }} style={styles.thumbPreview} />
            ) : null}
            <View style={styles.mediaRow}>
              <Pressable onPress={handlePickThumbnail} style={styles.mediaBtn}>
                <Text style={styles.mediaBtnText}>
                  {thumbPreviewUri ? '🖼 Change Cover Image' : '🖼 Upload Cover Image'}
                </Text>
              </Pressable>
              <Pressable onPress={handleAddScreenshot} style={styles.mediaBtn}>
                <Text style={styles.mediaBtnText}>
                  + Screenshot ({galleryExistingPaths.length + galleryLocal.length})
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Project Title *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. EcoTrack AI"
              placeholderTextColor={Colors.textMuted}
              value={title}
              onChangeText={setTitle}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>One-line Tagline</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Real-time carbon footprint tracker for campuses"
              placeholderTextColor={Colors.textMuted}
              value={tagline}
              onChangeText={setTagline}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Category</Text>
            <View style={styles.chipsWrap}>
              {SHOWCASE_CATEGORIES.map((c) => {
                const active = category === c.value;
                return (
                  <Pressable
                    key={c.value}
                    onPress={() => setCategory(c.value)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {c.emoji} {c.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Project Status</Text>
            <View style={styles.chipsWrap}>
              {SHOWCASE_STATUSES.map((s) => {
                const active = status === s.value;
                return (
                  <Pressable
                    key={s.value}
                    onPress={() => setStatus(s.value)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {s.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Visibility</Text>
            <View style={styles.chipsWrap}>
              {SHOWCASE_VISIBILITIES.map((v) => {
                const active = visibility === v.value;
                return (
                  <Pressable
                    key={v.value}
                    onPress={() => setVisibility(v.value)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {v.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={Typography.caption}>
              {SHOWCASE_VISIBILITIES.find((v) => v.value === visibility)?.hint}
            </Text>
          </View>

          <View style={styles.switchRow}>
            <View style={styles.flex}>
              <Text style={styles.label}>Highlight as Featured Project</Text>
              <Text style={Typography.caption}>Pin this project in the Featured strip</Text>
            </View>
            <Switch value={isFeatured} onValueChange={setIsFeatured} />
          </View>

          {!isEditing && myTeams.length > 0 && (
            <View style={styles.field}>
              <Text style={styles.label}>Link Team (optional)</Text>
              <View style={styles.chipsWrap}>
                <Pressable
                  onPress={() => setTeamId(null)}
                  style={[styles.chip, teamId === null && styles.chipActive]}
                >
                  <Text style={[styles.chipText, teamId === null && styles.chipTextActive]}>
                    Personal Project
                  </Text>
                </Pressable>
                {myTeams.map((t) => {
                  const active = teamId === t.id;
                  return (
                    <Pressable
                      key={t.id}
                      onPress={() => setTeamId(t.id)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {t.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          {credits.length > 0 && (
            <View style={styles.field}>
              <Text style={styles.label}>Team Credits & Roles</Text>
              {credits.map((c, idx) => (
                <View key={c.userId} style={styles.creditRow}>
                  <Pressable
                    onPress={() =>
                      setCredits((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, selected: !x.selected } : x))
                      )
                    }
                    style={styles.creditCheck}
                  >
                    <Text>{c.selected ? '✅' : '⬜'}</Text>
                    <Text style={styles.creditName}>{c.fullName}</Text>
                  </Pressable>
                  {c.selected && (
                    <TextInput
                      style={styles.roleInput}
                      value={c.role}
                      placeholder="Role (e.g. Backend)"
                      onChangeText={(txt) =>
                        setCredits((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, role: txt } : x))
                        )
                      }
                    />
                  )}
                </View>
              ))}
            </View>
          )}

          <View style={styles.field}>
            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Problem solved, architecture, highlights…"
              placeholderTextColor={Colors.textMuted}
              value={description}
              onChangeText={setDescription}
              multiline
              textAlignVertical="top"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Outcomes & Impact</Text>
            <TextInput
              style={[styles.input, styles.textAreaSmall]}
              placeholder="e.g. Won 1st place at CampusHack, 400+ active users…"
              placeholderTextColor={Colors.textMuted}
              value={outcomes}
              onChangeText={setOutcomes}
              multiline
              textAlignVertical="top"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Technologies (comma-separated)</Text>
            <TextInput
              style={styles.input}
              placeholder="React Native, Supabase, TypeScript"
              placeholderTextColor={Colors.textMuted}
              value={techInput}
              onChangeText={setTechInput}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Skills Demonstrated (comma-separated)</Text>
            <TextInput
              style={styles.input}
              placeholder="UI/UX Design, Realtime Sync, API Architecture"
              placeholderTextColor={Colors.textMuted}
              value={skillsInput}
              onChangeText={setSkillsInput}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Live Demo URL</Text>
            <TextInput
              style={styles.input}
              placeholder="https://…"
              placeholderTextColor={Colors.textMuted}
              value={demoUrl}
              onChangeText={setDemoUrl}
              autoCapitalize="none"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>GitHub / Repo URL</Text>
            <TextInput
              style={styles.input}
              placeholder="https://github.com/…"
              placeholderTextColor={Colors.textMuted}
              value={repoUrl}
              onChangeText={setRepoUrl}
              autoCapitalize="none"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Demo Video URL (YouTube / Loom)</Text>
            <TextInput
              style={styles.input}
              placeholder="https://youtu.be/…"
              placeholderTextColor={Colors.textMuted}
              value={videoUrl}
              onChangeText={setVideoUrl}
              autoCapitalize="none"
            />
          </View>

          <Pressable
            onPress={handleSave}
            disabled={saving}
            style={({ pressed }) => [styles.submitBtn, pressed && styles.pressed]}
          >
            {saving ? (
              <ActivityIndicator color={Colors.surface} />
            ) : (
              <Text style={styles.submitBtnText}>
                {isEditing ? 'Save Changes' : 'Publish Showcase'}
              </Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  content: { padding: Spacing.xl, gap: Spacing.md, paddingBottom: 60 },
  field: { gap: 6 },
  label: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary, textTransform: 'uppercase' },
  input: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  textArea: { minHeight: 96 },
  textAreaSmall: { minHeight: 70 },
  thumbPreview: {
    width: '100%',
    height: 160,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceMuted,
  },
  mediaRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  mediaBtn: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  mediaBtnText: { fontSize: 13, fontWeight: '600', color: Colors.primary },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipActive: { backgroundColor: Colors.primarySoft, borderColor: Colors.primary },
  chipText: { fontSize: 12.5, fontWeight: '600', color: Colors.textSecondary },
  chipTextActive: { color: Colors.primary },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: 10,
  },
  creditRow: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.sm,
    gap: 6,
  },
  creditCheck: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  creditName: { fontSize: 14, fontWeight: '600', color: Colors.textPrimary },
  roleInput: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  submitBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  submitBtnText: { color: Colors.surface, fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.82 },
});
