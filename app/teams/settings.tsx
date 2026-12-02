import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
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
import {
  archiveTeam,
  deleteTeam,
  fetchTeamById,
  leaveTeam,
  transferOwnership,
  updateTeam,
} from '../../src/services/teams';
import {
  TEAM_CATEGORIES,
  TeamCategory,
  TeamDetailResult,
  TeamMember,
  TeamVisibility,
} from '../../src/types/teams';

export default function TeamSettingsScreen() {
  const { id: teamId } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const [detail, setDetail] = useState<TeamDetailResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TeamCategory>('project');
  const [projectInfo, setProjectInfo] = useState('');
  const [visibility, setVisibility] = useState<TeamVisibility>('public');
  const [nameError, setNameError] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user || !teamId) return;
    setLoading(true);
    const result = await fetchTeamById(teamId, user.id);
    if (result.error) {
      setErrorMsg(result.error);
      setLoading(false);
      return;
    }
    if (result.data) {
      setDetail(result.data);
      setName(result.data.team.name);
      setDescription(result.data.team.description);
      setCategory(result.data.team.category ?? 'project');
      setProjectInfo(result.data.team.project_info ?? '');
      setVisibility(result.data.team.visibility ?? 'public');
    }
    setLoading(false);
  }, [user, teamId]);

  useEffect(() => {
    load();
  }, [load]);

  const isOwner = detail?.my_role === 'owner';

  const handleSave = async () => {
    if (!teamId) return;
    if (name.trim().length < 2) {
      setNameError('Name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    const result = await updateTeam(teamId, {
      name,
      description,
      category,
      project_info: projectInfo,
      visibility,
    });
    setSaving(false);
    if (result.error) Alert.alert('Error', result.error);
    else {
      Alert.alert('Saved', 'Team details updated.');
      load();
    }
  };

  const handleLeave = () => {
    if (!user || !teamId) return;
    Alert.alert('Leave Team', 'Are you sure you want to leave this team?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: async () => {
          const result = await leaveTeam(teamId, user.id);
          if (result.error) Alert.alert('Cannot leave', result.error);
          else router.replace('/(tabs)/teams');
        },
      },
    ]);
  };

  const handleTransferOwnership = () => {
    if (!detail || !user) return;
    const otherMembers: TeamMember[] = detail.members.filter(
      (m) => m.user_id !== user.id && m.status === 'active'
    );
    if (otherMembers.length === 0) {
      Alert.alert('No other members', 'Add members before transferring ownership.');
      return;
    }
    Alert.alert('Transfer Ownership', 'Select a member to become the new owner:', [
      ...otherMembers.map((m) => ({
        text: m.full_name ?? m.username ?? 'Member',
        onPress: async () => {
          const result = await transferOwnership(teamId, user.id, m.user_id);
          if (result.error) Alert.alert('Error', result.error);
          else {
            Alert.alert('Done', 'Ownership transferred.');
            load();
          }
        },
      })),
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const handleArchive = () => {
    if (!teamId) return;
    Alert.alert('Archive Team', 'Archive this team? Members will still be able to view it.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Archive',
        style: 'destructive',
        onPress: async () => {
          const result = await archiveTeam(teamId);
          if (result.error) Alert.alert('Error', result.error);
          else {
            Alert.alert('Archived', 'Team has been archived.');
            load();
          }
        },
      },
    ]);
  };

  const handleDelete = () => {
    if (!teamId) return;
    Alert.alert(
      'Delete Team',
      'This will permanently delete the team and all its data. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Permanently',
          style: 'destructive',
          onPress: async () => {
            const result = await deleteTeam(teamId);
            if (result.error) Alert.alert('Error', result.error);
            else router.replace('/(tabs)/teams');
          },
        },
      ]
    );
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.centerState}>
          <Text style={Typography.body}>Sign in to view settings.</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (errorMsg || !detail) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.centerState}>
          <Text style={styles.errorText}>{errorMsg ?? 'Team not found.'}</Text>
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
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {isOwner && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Edit Team</Text>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Team Name *</Text>
                <TextInput
                  style={[styles.input, nameError ? styles.inputError : null]}
                  value={name}
                  onChangeText={(t) => {
                    setName(t);
                    setNameError('');
                  }}
                  maxLength={80}
                  returnKeyType="next"
                  placeholderTextColor={Colors.textMuted}
                />
                {nameError ? <Text style={styles.errorText}>{nameError}</Text> : null}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Category</Text>
                <View style={styles.chipsWrap}>
                  {TEAM_CATEGORIES.map((cat) => {
                    const selected = category === cat.value;
                    return (
                      <Pressable
                        key={cat.value}
                        onPress={() => setCategory(cat.value)}
                        accessibilityRole="button"
                        style={[styles.chip, selected && styles.chipSelected]}
                      >
                        <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                          {cat.emoji} {cat.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Description</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  numberOfLines={3}
                  maxLength={500}
                  textAlignVertical="top"
                  placeholderTextColor={Colors.textMuted}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Project Info & Tech Stack</Text>
                <TextInput
                  style={[styles.input, styles.textAreaSmall]}
                  value={projectInfo}
                  onChangeText={setProjectInfo}
                  multiline
                  numberOfLines={2}
                  maxLength={300}
                  textAlignVertical="top"
                  placeholder="Tech stack, goal, timeline…"
                  placeholderTextColor={Colors.textMuted}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Visibility</Text>
                <View style={styles.visRow}>
                  {(['public', 'private'] as const).map((v) => {
                    const selected = visibility === v;
                    return (
                      <Pressable
                        key={v}
                        onPress={() => setVisibility(v)}
                        accessibilityRole="button"
                        style={[styles.visBtn, selected && styles.visBtnSelected]}
                      >
                        <Text style={[styles.visBtnText, selected && styles.visBtnTextSelected]}>
                          {v === 'public' ? '🌐 Public' : '🔒 Private'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <Pressable
                onPress={handleSave}
                disabled={saving}
                accessibilityRole="button"
                style={({ pressed }) => [styles.saveBtn, (saving || pressed) && styles.pressed]}
              >
                {saving ? (
                  <ActivityIndicator color={Colors.surface} />
                ) : (
                  <Text style={styles.saveBtnText}>Save Changes</Text>
                )}
              </Pressable>
            </View>
          )}

          {/* ── Danger zone ── */}
          <View style={styles.dangerSection}>
            <Text style={styles.dangerTitle}>Danger Zone</Text>

            <Pressable
              onPress={handleLeave}
              accessibilityRole="button"
              style={({ pressed }) => [styles.dangerBtn, pressed && styles.pressed]}
            >
              <Text style={styles.dangerBtnText}>🚪 Leave Team</Text>
            </Pressable>

            {isOwner && (
              <>
                <Pressable
                  onPress={handleTransferOwnership}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.dangerBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.dangerBtnText}>👑 Transfer Ownership</Text>
                </Pressable>

                <Pressable
                  onPress={handleArchive}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.dangerBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.dangerBtnText}>📦 Archive Team</Text>
                </Pressable>

                <Pressable
                  onPress={handleDelete}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.dangerBtn,
                    styles.deleteBtn,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.dangerBtnText, styles.deleteBtnText]}>🗑 Delete Team</Text>
                </Pressable>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  scroll: { padding: Spacing.xl, gap: Spacing.lg, paddingBottom: 80 },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  errorText: { fontSize: 13, color: '#B91C1C' },
  section: {
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  fieldGroup: { gap: 6 },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  input: {
    backgroundColor: Colors.background,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  inputError: { borderColor: '#FECACA' },
  textArea: { minHeight: 84 },
  textAreaSmall: { minHeight: 60 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.full,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipSelected: { backgroundColor: Colors.primarySoft, borderColor: Colors.primary },
  chipText: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary },
  chipTextSelected: { color: Colors.primary },
  visRow: { flexDirection: 'row', gap: Spacing.sm },
  visBtn: {
    flex: 1,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
    paddingVertical: 10,
    alignItems: 'center',
  },
  visBtnSelected: { borderColor: Colors.primary, backgroundColor: Colors.primarySoft },
  visBtnText: { fontSize: 13.5, fontWeight: '600', color: Colors.textSecondary },
  visBtnTextSelected: { color: Colors.primary, fontWeight: '700' },
  saveBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  saveBtnText: { color: Colors.surface, fontSize: 14, fontWeight: '700' },
  dangerSection: {
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: Spacing.lg,
  },
  dangerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#B91C1C',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  dangerBtn: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.sm,
    paddingVertical: 12,
    paddingHorizontal: Spacing.md,
  },
  dangerBtnText: { fontSize: 14, fontWeight: '600', color: Colors.textPrimary },
  deleteBtn: { borderColor: '#FECACA', backgroundColor: '#FEF2F2' },
  deleteBtnText: { color: '#B91C1C' },
  pressed: { opacity: 0.82 },
});
