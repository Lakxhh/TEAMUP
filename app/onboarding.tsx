import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '../src/constants/theme';
import { useAuth } from '../src/hooks/useAuth';
import { upsertMyProfile } from '../src/services/profiles';
import { pickImageAsset, uploadToBucket } from '../src/services/storage';
import { supabase } from '../src/services/supabase';
import { AVAILABILITY_OPTIONS, AvailabilityStatus } from '../src/types/profile';

const QUICK_SKILLS = [
  'React Native',
  'TypeScript',
  'Python',
  'Node.js',
  'Supabase',
  'UI/UX Design',
  'Figma',
  'Machine Learning',
  'Flutter',
  'Product Management',
];

const QUICK_INTERESTS = [
  'Hackathons',
  'AI / ML',
  'Mobile Apps',
  'FinTech',
  'Open Source',
  'EdTech',
  'Climate Tech',
  'Startups',
];

export default function OnboardingScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('');
  const [organization, setOrganization] = useState('');
  const [availability, setAvailability] =
    useState<AvailabilityStatus>('open_to_hackathons');

  const [skills, setSkills] = useState<string[]>([]);
  const [interests, setInterests] = useState<string[]>([]);
  const [bio, setBio] = useState('');

  const [avatarUrl, setAvatarUrl] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [saving, setSaving] = useState(false);

  const toggleItem = (
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    item: string
  ) => {
    setter(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  };

  const handleUploadAvatar = async () => {
    if (!user) return;
    const picked = await pickImageAsset({ aspect: [1, 1], allowsEditing: true });
    if (picked.error) {
      Alert.alert('Permission needed', picked.error);
      return;
    }
    if (!picked.asset) return;
    const up = await uploadToBucket({
      bucket: 'avatars',
      path: `${user.id}/avatar.${picked.asset.fileName.split('.').pop() || 'jpg'}`,
      uri: picked.asset.uri,
      mimeType: picked.asset.mimeType,
    });
    if (up.publicUrl) setAvatarUrl(up.publicUrl);
    else if (up.error) Alert.alert('Upload failed', up.error);
  };

  const handleFinish = async () => {
    if (!user) return;
    setSaving(true);
    const res = await upsertMyProfile(user.id, {
      full_name: fullName.trim() || 'TeamUp Builder',
      username: '',
      role: role.trim(),
      organization: organization.trim(),
      course_branch: '',
      cgpa: null,
      experience: '',
      bio: bio.trim(),
      skills,
      interests,
      languages: ['English'],
      availability,
      is_public: isPublic,
      github_url: '',
      linkedin_url: '',
      portfolio_url: '',
    });

    if (!res.error && avatarUrl && supabase) {
      await supabase
        .from('profiles')
        .update({ avatar_url: avatarUrl })
        .eq('id', user.id);
    }

    setSaving(false);
    if (res.error) {
      Alert.alert('Error', res.error);
      return;
    }
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.progressRow}>
          {[1, 2, 3].map((n) => (
            <View
              key={n}
              style={[styles.stepDot, step >= n && styles.stepDotActive]}
            />
          ))}
        </View>
        <Text style={Typography.caption}>Step {step} of 3</Text>

        {step === 1 && (
          <View style={styles.card}>
            <Text style={Typography.pageTitle}>Welcome to TeamUp</Text>
            <Text style={Typography.pageSubtitle}>
              Tell us who you are so we can match you with the right teams.
            </Text>

            <Text style={styles.label}>Full Name</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Alex Sharma"
              value={fullName}
              onChangeText={setFullName}
            />

            <Text style={styles.label}>Primary Role</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Mobile Dev, UI/UX Designer, ML Engineer"
              value={role}
              onChangeText={setRole}
            />

            <Text style={styles.label}>College / Organization</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. IIT Delhi / Acme Labs"
              value={organization}
              onChangeText={setOrganization}
            />

            <Text style={styles.label}>Availability</Text>
            <View style={styles.chipsWrap}>
              {AVAILABILITY_OPTIONS.map((opt) => (
                <Pressable
                  key={opt.value}
                  onPress={() => setAvailability(opt.value)}
                  style={[
                    styles.chip,
                    availability === opt.value && styles.chipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      availability === opt.value && styles.chipTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Pressable onPress={() => setStep(2)} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>Next: Skills & Interests ›</Text>
            </Pressable>
          </View>
        )}

        {step === 2 && (
          <View style={styles.card}>
            <Text style={Typography.pageTitle}>Skills & Interests</Text>
            <Text style={Typography.pageSubtitle}>
              Tap your top skills and collaboration interests for Smart Matching.
            </Text>

            <Text style={styles.label}>Skills</Text>
            <View style={styles.chipsWrap}>
              {QUICK_SKILLS.map((s) => {
                const active = skills.includes(s);
                return (
                  <Pressable
                    key={s}
                    onPress={() => toggleItem(skills, setSkills, s)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {active ? '✓ ' : ''}
                      {s}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Interests</Text>
            <View style={styles.chipsWrap}>
              {QUICK_INTERESTS.map((i) => {
                const active = interests.includes(i);
                return (
                  <Pressable
                    key={i}
                    onPress={() => toggleItem(interests, setInterests, i)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {active ? '✓ ' : ''}
                      {i}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.navRow}>
              <Pressable onPress={() => setStep(1)} style={styles.secondaryBtn}>
                <Text style={styles.secondaryBtnText}>‹ Back</Text>
              </Pressable>
              <Pressable onPress={() => setStep(3)} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>Next: Photo & Finish ›</Text>
              </Pressable>
            </View>
          </View>
        )}

        {step === 3 && (
          <View style={styles.card}>
            <Text style={Typography.pageTitle}>Profile Photo & Bio</Text>
            <Text style={Typography.pageSubtitle}>
              Add a photo and short bio so teammates know what you love building.
            </Text>

            <Pressable onPress={handleUploadAvatar} style={styles.avatarBtn}>
              {avatarUrl ? (
                <Image source={{ uri: avatarUrl }} style={styles.avatarImg} />
              ) : (
                <Text style={styles.avatarPrompt}>📷 Upload Profile Photo</Text>
              )}
            </Pressable>

            <Text style={styles.label}>Short Bio</Text>
            <TextInput
              style={[styles.input, { minHeight: 80 }]}
              placeholder="Building mobile apps and AI tools…"
              value={bio}
              onChangeText={setBio}
              multiline
              textAlignVertical="top"
            />

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Show Profile in Discover</Text>
                <Text style={Typography.caption}>
                  Required to appear in Smart Matches
                </Text>
              </View>
              <Switch value={isPublic} onValueChange={setIsPublic} />
            </View>

            <View style={styles.navRow}>
              <Pressable onPress={() => setStep(2)} style={styles.secondaryBtn}>
                <Text style={styles.secondaryBtnText}>‹ Back</Text>
              </Pressable>
              <Pressable
                onPress={handleFinish}
                disabled={saving}
                style={styles.primaryBtn}
              >
                {saving ? (
                  <ActivityIndicator color={Colors.surface} />
                ) : (
                  <Text style={styles.primaryBtnText}>Complete Setup ✓</Text>
                )}
              </Pressable>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: Spacing.xl, gap: Spacing.md, paddingBottom: 60 },
  progressRow: { flexDirection: 'row', gap: 8 },
  stepDot: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.border,
  },
  stepDotActive: { backgroundColor: Colors.primary },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    marginTop: 4,
  },
  input: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceMuted,
  },
  chipActive: { backgroundColor: Colors.primary },
  chipText: { fontSize: 12.5, fontWeight: '600', color: Colors.textSecondary },
  chipTextActive: { color: Colors.surface },
  avatarBtn: {
    height: 110,
    borderRadius: Radii.lg,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: 110, height: 110, borderRadius: Radii.full },
  avatarPrompt: { fontSize: 14, fontWeight: '700', color: Colors.primary },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  navRow: { flexDirection: 'row', gap: 8, marginTop: Spacing.sm },
  primaryBtn: {
    flex: 1,
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: { fontSize: 14, fontWeight: '700', color: Colors.surface },
  secondaryBtn: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.md,
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  secondaryBtnText: { fontSize: 14, fontWeight: '600', color: Colors.textPrimary },
});
