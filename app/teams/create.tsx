import React, { useState } from 'react';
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
import { createTeam } from '../../src/services/teams';
import {
  SUGGESTED_OPEN_ROLES,
  TEAM_CATEGORIES,
  TeamCategory,
  TeamVisibility,
} from '../../src/types/teams';

export default function CreateTeamScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    prefillName?: string;
    prefillDesc?: string;
    prefillCategory?: string;
  }>();
  const { user } = useAuth();

  const [name, setName] = useState(
    typeof params.prefillName === 'string' ? params.prefillName : ''
  );
  const [description, setDescription] = useState(
    typeof params.prefillDesc === 'string' ? params.prefillDesc : ''
  );
  const [category, setCategory] = useState<TeamCategory>(
    params.prefillCategory === 'hackathon' ? 'hackathon' : 'project'
  );
  const [projectInfo, setProjectInfo] = useState('');
  const [visibility, setVisibility] = useState<TeamVisibility>('public');
  const [openRoles, setOpenRoles] = useState<string[]>([]);
  const [roleInput, setRoleInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [nameError, setNameError] = useState('');

  const addRole = (role: string) => {
    const trimmed = role.trim();
    if (!trimmed) return;
    if (openRoles.some((r) => r.toLowerCase() === trimmed.toLowerCase())) return;
    if (openRoles.length >= 10) {
      Alert.alert('Limit reached', 'You can add up to 10 open positions.');
      return;
    }
    setOpenRoles((prev) => [...prev, trimmed]);
    setRoleInput('');
  };

  const removeRole = (role: string) => {
    setOpenRoles((prev) => prev.filter((r) => r !== role));
  };

  const handleCreate = async () => {
    setNameError('');
    if (!user) {
      Alert.alert('Not signed in', 'Please sign in to create a team.');
      return;
    }
    if (name.trim().length < 2) {
      setNameError('Team name must be at least 2 characters.');
      return;
    }

    setLoading(true);
    const result = await createTeam(user.id, {
      name,
      description,
      category,
      project_info: projectInfo,
      visibility,
      open_roles: openRoles,
    });
    setLoading(false);

    if (result.error) {
      Alert.alert('Error', result.error);
      return;
    }

    router.replace({ pathname: '/teams/[id]', params: { id: result.teamId! } });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={Typography.pageTitle}>Create a Team</Text>
          <Text style={Typography.pageSubtitle}>
            Set up your team, project details, and open positions.
          </Text>

          {/* Name */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Team Name *</Text>
            <TextInput
              style={[styles.input, nameError ? styles.inputError : null]}
              placeholder="e.g. HackSquad, Project Orion…"
              placeholderTextColor={Colors.textMuted}
              value={name}
              onChangeText={(t) => {
                setName(t);
                setNameError('');
              }}
              maxLength={80}
              returnKeyType="next"
            />
            {nameError ? <Text style={styles.errorText}>{nameError}</Text> : null}
          </View>

          {/* Category */}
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

          {/* Description */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="What is this team building? (optional)"
              placeholderTextColor={Colors.textMuted}
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={3}
              maxLength={500}
              textAlignVertical="top"
            />
            <Text style={styles.charCount}>{description.length}/500</Text>
          </View>

          {/* Project Info */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Project Info & Tech Stack</Text>
            <TextInput
              style={[styles.input, styles.textAreaSmall]}
              placeholder="e.g. React Native + Supabase, targeting Smart India Hackathon…"
              placeholderTextColor={Colors.textMuted}
              value={projectInfo}
              onChangeText={setProjectInfo}
              multiline
              numberOfLines={2}
              maxLength={300}
              textAlignVertical="top"
            />
          </View>

          {/* Open Positions */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Open Positions Needed</Text>
            <View style={styles.roleInputRow}>
              <TextInput
                style={[styles.input, styles.flex]}
                placeholder="e.g. Backend Dev, UI/UX Designer…"
                placeholderTextColor={Colors.textMuted}
                value={roleInput}
                onChangeText={setRoleInput}
                returnKeyType="done"
                onSubmitEditing={() => addRole(roleInput)}
              />
              <Pressable
                onPress={() => addRole(roleInput)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.addRoleBtn, pressed && styles.pressed]}
              >
                <Text style={styles.addRoleBtnText}>Add</Text>
              </Pressable>
            </View>

            {openRoles.length > 0 && (
              <View style={styles.chipsWrap}>
                {openRoles.map((r) => (
                  <Pressable
                    key={r}
                    onPress={() => removeRole(r)}
                    accessibilityRole="button"
                    style={styles.selectedRoleChip}
                  >
                    <Text style={styles.selectedRoleText}>{r} ✕</Text>
                  </Pressable>
                ))}
              </View>
            )}

            <Text style={styles.subLabel}>Quick add:</Text>
            <View style={styles.chipsWrap}>
              {SUGGESTED_OPEN_ROLES.filter((r) => !openRoles.includes(r))
                .slice(0, 6)
                .map((r) => (
                  <Pressable
                    key={r}
                    onPress={() => addRole(r)}
                    accessibilityRole="button"
                    style={styles.suggestChip}
                  >
                    <Text style={styles.suggestChipText}>+ {r}</Text>
                  </Pressable>
                ))}
            </View>
          </View>

          {/* Visibility */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Visibility</Text>
            <View style={styles.visibilityRow}>
              {(
                [
                  { value: 'public', title: '🌐 Public', desc: 'Visible in Search & open positions' },
                  { value: 'private', title: '🔒 Private', desc: 'Invite-only, hidden from Search' },
                ] as const
              ).map((opt) => {
                const selected = visibility === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => setVisibility(opt.value)}
                    accessibilityRole="button"
                    style={[styles.visCard, selected && styles.visCardSelected]}
                  >
                    <Text style={[styles.visTitle, selected && styles.visTitleSelected]}>
                      {opt.title}
                    </Text>
                    <Text style={Typography.caption}>{opt.desc}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Pressable
            onPress={handleCreate}
            disabled={loading}
            accessibilityRole="button"
            style={({ pressed }) => [styles.createBtn, (loading || pressed) && styles.pressed]}
          >
            {loading ? (
              <ActivityIndicator color={Colors.surface} />
            ) : (
              <Text style={styles.createBtnText}>Create Team</Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  content: { padding: Spacing.xl, gap: Spacing.lg, paddingBottom: 60 },
  fieldGroup: { gap: 8 },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  subLabel: { fontSize: 11, fontWeight: '600', color: Colors.textMuted },
  input: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  inputError: { borderColor: '#FECACA' },
  textArea: { minHeight: 88 },
  textAreaSmall: { minHeight: 64 },
  charCount: { fontSize: 11, color: Colors.textMuted, alignSelf: 'flex-end' },
  errorText: { fontSize: 12, color: '#B91C1C' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipSelected: { backgroundColor: Colors.primarySoft, borderColor: Colors.primary },
  chipText: { fontSize: 12.5, fontWeight: '600', color: Colors.textSecondary },
  chipTextSelected: { color: Colors.primary },
  roleInputRow: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'center' },
  addRoleBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
  },
  addRoleBtnText: { color: Colors.surface, fontSize: 13.5, fontWeight: '700' },
  selectedRoleChip: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
    borderWidth: 1,
    borderRadius: Radii.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  selectedRoleText: { fontSize: 12.5, fontWeight: '700', color: '#166534' },
  suggestChip: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  suggestChipText: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary },
  visibilityRow: { flexDirection: 'row', gap: Spacing.sm },
  visCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: 4,
  },
  visCardSelected: { borderColor: Colors.primary, backgroundColor: Colors.primarySoft },
  visTitle: { fontSize: 14, fontWeight: '700', color: Colors.textPrimary },
  visTitleSelected: { color: Colors.primary },
  createBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  createBtnText: { color: Colors.surface, fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.82 },
});
