import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LearningPortfolioCard } from '../src/components/LearningPortfolioCard';
import { ReputationCard } from '../src/components/ReputationCard';
import { UserPortfolioSection } from '../src/components/UserPortfolioSection';
import { Radii, Spacing, ThemeColors, Typography } from '../src/constants/theme';
import { useTheme } from '../src/context/ThemeContext';
import { useAuth } from '../src/hooks/useAuth';
import { pickImageAsset, uploadToBucket } from '../src/services/storage';
import { supabase } from '../src/services/supabase';
import {
  fetchMyProfile,
  parseCommaListInput,
  upsertMyProfile,
} from '../src/services/profiles';
import { AVAILABILITY_OPTIONS, AvailabilityStatus } from '../src/types/profile';

const QUICK_SKILLS = [
  'React Native',
  'TypeScript',
  'Python',
  'Node.js',
  'Figma',
  'AI/ML',
  'PostgreSQL',
  'Next.js',
  'Java',
  'Flutter',
];

/**
 * Profile & Account Settings screen.
 * Allows guests to sign in, and lets authenticated users manage their TeamUp profile.
 */
export default function ProfileScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { isDark, toggleTheme, colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [migrationMissing, setMigrationMissing] = useState(false);

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState('');
  const [organization, setOrganization] = useState('');
  const [courseBranch, setCourseBranch] = useState('');
  const [cgpaText, setCgpaText] = useState('');
  const [experience, setExperience] = useState('');
  const [bio, setBio] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [interestsText, setInterestsText] = useState('');
  const [languagesText, setLanguagesText] = useState('');
  const [availability, setAvailability] =
    useState<AvailabilityStatus>('open_to_hackathons');
  const [isPublic, setIsPublic] = useState(false);
  const [githubUrl, setGithubUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    if (!user) {
      setLoadingProfile(false);
      return;
    }

    setLoadingProfile(true);
    setErrorMessage(null);
    const result = await fetchMyProfile(user.id);

    if (result.error) {
      setErrorMessage(result.error);
      setMigrationMissing(Boolean(result.migrationMissing));
    } else if (result.data) {
      setMigrationMissing(false);
      setFullName(result.data.full_name);
      setUsername(result.data.username ?? '');
      setRole(result.data.role);
      setOrganization(result.data.organization);
      setCourseBranch(result.data.course_branch ?? '');
      setCgpaText(result.data.cgpa !== null && result.data.cgpa !== undefined ? String(result.data.cgpa) : '');
      setExperience(result.data.experience ?? '');
      setBio(result.data.bio);
      setSkillsText((result.data.skills ?? []).join(', '));
      setInterestsText((result.data.interests ?? []).join(', '));
      setLanguagesText((result.data.languages ?? []).join(', '));
      setAvailability(result.data.availability);
      setIsPublic(Boolean(result.data.is_public));
      setGithubUrl(result.data.github_url);
      setLinkedinUrl(result.data.linkedin_url);
      setPortfolioUrl(result.data.portfolio_url);
      setAvatarUrl((result.data as any).avatar_url ?? '');
    }

    setLoadingProfile(false);
  }, [user]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSaveProfile = async () => {
    if (!user) {
      return;
    }

    setErrorMessage(null);
    setSuccessMessage(null);
    setSaving(true);

    try {
      const parsedSkills = parseCommaListInput(skillsText);
      const parsedInterests = parseCommaListInput(interestsText);
      const parsedLanguages = parseCommaListInput(languagesText);
      const trimmedCgpa = cgpaText.trim();
      const parsedCgpa = trimmedCgpa ? Number(trimmedCgpa) : null;
      if (trimmedCgpa && (Number.isNaN(parsedCgpa) || parsedCgpa! < 0 || parsedCgpa! > 10)) {
        setErrorMessage('CGPA must be a valid number between 0 and 10.');
        setSaving(false);
        return;
      }

      const result = await upsertMyProfile(user.id, {
        full_name: fullName,
        username,
        role,
        organization,
        course_branch: courseBranch,
        cgpa: parsedCgpa,
        bio,
        experience,
        skills: parsedSkills,
        interests: parsedInterests,
        languages: parsedLanguages,
        availability,
        is_public: isPublic,
        github_url: githubUrl,
        linkedin_url: linkedinUrl,
        portfolio_url: portfolioUrl,
      });

      if (result.error) {
        setErrorMessage(result.error);
      } else if (result.data) {
        setMigrationMissing(false);
        setUsername(result.data.username ?? '');
        setCourseBranch(result.data.course_branch ?? '');
        setCgpaText(result.data.cgpa !== null && result.data.cgpa !== undefined ? String(result.data.cgpa) : '');
        setSkillsText((result.data.skills ?? []).join(', '));
        setInterestsText((result.data.interests ?? []).join(', '));
        setLanguagesText((result.data.languages ?? []).join(', '));
        setIsPublic(Boolean(result.data.is_public));
        setGithubUrl(result.data.github_url);
        setLinkedinUrl(result.data.linkedin_url);
        setPortfolioUrl(result.data.portfolio_url);
        setSuccessMessage('Profile saved.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    setErrorMessage(null);
    setSigningOut(true);
    try {
      const result = await signOut();
      if (result.error) {
        setErrorMessage(result.error);
      }
    } finally {
      setSigningOut(false);
    }
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.profileBanner}>
            <View style={styles.avatarLarge}>
              <Text style={styles.avatarInitials}>ME</Text>
            </View>
            <View style={styles.bannerText}>
              <Text style={[Typography.sectionTitle, { color: colors.textPrimary }]}>Guest Browsing</Text>
              <Text style={[Typography.body, { color: colors.textSecondary }]}>
                Sign in or create an account to set up your profile, express interest in
                teammates, shortlist profiles, and collaborate.
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <View style={styles.buttonRow}>
              <Pressable
                onPress={() => router.push('/(auth)/sign-in')}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.guestPrimaryButton,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={styles.primaryButtonText}>Sign In</Text>
              </Pressable>

              <Pressable
                onPress={() => router.push('/(auth)/sign-up')}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.guestSecondaryButton,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={styles.secondaryButtonText}>Create Account</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const initials = (fullName.trim() || user.email || 'ME')
    .slice(0, 2)
    .toUpperCase();
  const parsedSkills = parseCommaListInput(skillsText);
  const parsedInterests = parseCommaListInput(interestsText);
  const parsedLanguages = parseCommaListInput(languagesText);

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* ── Banner ── */}
          <View style={styles.profileBanner}>
            <Pressable
              onPress={async () => {
                if (!user || uploadingAvatar) return;
                const picked = await pickImageAsset({ aspect: [1, 1], allowsEditing: true });
                if (picked.error) {
                  Alert.alert('Permission needed', picked.error);
                  return;
                }
                if (!picked.asset) return;
                setUploadingAvatar(true);
                const up = await uploadToBucket({
                  bucket: 'avatars',
                  path: `${user.id}/avatar.${picked.asset.fileName.split('.').pop() || 'jpg'}`,
                  uri: picked.asset.uri,
                  mimeType: picked.asset.mimeType,
                });
                if (up.publicUrl && supabase) {
                  await supabase
                    .from('profiles')
                    .update({ avatar_url: up.publicUrl })
                    .eq('id', user.id);
                  setAvatarUrl(up.publicUrl);
                } else if (up.error) {
                  Alert.alert('Upload failed', up.error);
                }
                setUploadingAvatar(false);
              }}
              style={styles.avatarLarge}
            >
              {uploadingAvatar ? (
                <ActivityIndicator color={colors.primary} />
              ) : avatarUrl ? (
                <Image source={{ uri: avatarUrl }} style={styles.avatarLargeImg} />
              ) : (
                <Text style={styles.avatarInitials}>{initials}</Text>
              )}
            </Pressable>
            <View style={styles.bannerText}>
              <Text style={[Typography.sectionTitle, { color: colors.textPrimary }]}>
                {fullName.trim() || 'Complete Your Profile'}
              </Text>
              <Text style={[Typography.body, { color: colors.textSecondary }]}>{user.email ?? ''}</Text>
              <Text style={[Typography.caption, { color: colors.textMuted }]}>Tap photo to update avatar</Text>
            </View>
          </View>

          {/* ── Profile Strength ── */}
          {!loadingProfile && (() => {
            const checks = [
              Boolean(avatarUrl),
              Boolean(fullName.trim()),
              Boolean(role.trim()),
              Boolean(bio.trim()),
              parsedSkills.length > 0,
              Boolean(githubUrl.trim() || portfolioUrl.trim()),
            ];
            const pct = Math.round((checks.filter(Boolean).length / checks.length) * 100);
            const barColor = pct === 100 ? '#10B981' : colors.primary;
            const badgeBg = pct === 100 ? '#D1FAE5' : colors.primarySoft;
            const badgeText = pct === 100 ? '#065F46' : colors.primary;
            return (
              <View style={styles.card}>
                <View style={styles.strengthTextRow}>
                  <Text style={[Typography.sectionTitle, { color: colors.textPrimary }]}>Profile Strength</Text>
                  <View style={[styles.pctBadge, { backgroundColor: badgeBg }]}>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: badgeText }}>{pct}%</Text>
                  </View>
                </View>
                <Text style={[Typography.caption, { color: colors.textMuted }]}>
                  {pct === 100 ? '✅ Ready for top matches' : 'Complete for better matches'}
                </Text>
                <View style={{ height: 8, borderRadius: 6, backgroundColor: colors.surfaceMuted, overflow: 'hidden' }}>
                  <View style={{ height: 8, width: `${pct}%` as any, borderRadius: 6, backgroundColor: barColor }} />
                </View>
              </View>
            );
          })()}

          {/* ── Migration Notice ── */}
          {migrationMissing ? (
            <View style={styles.noticeBox}>
              <Text style={styles.noticeTitle}>Database Update Needed</Text>
              <Text style={styles.noticeBody}>
                Run supabase/migrations/0002_discover_teammates.sql in your
                Supabase SQL Editor, then tap Reload Profile below.
              </Text>
              <Pressable
                onPress={loadProfile}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.reloadButton,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={styles.reloadButtonText}>Reload Profile</Text>
              </Pressable>
            </View>
          ) : null}

          {/* ── Error / Success ── */}
          {errorMessage && !migrationMissing ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          {successMessage ? (
            <View style={styles.successBox}>
              <Text style={styles.successText}>{successMessage}</Text>
            </View>
          ) : null}

          {/* ── Settings + Form ── */}
          {loadingProfile ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator color={colors.primary} />
              <Text style={[Typography.body, { color: colors.textSecondary }]}>Loading profile...</Text>
            </View>
          ) : (
            <View style={styles.card}>
              {/* Dark / Light Mode toggle */}
              <View style={styles.visibilityRow}>
                <View style={styles.visibilityText}>
                  <Text style={[Typography.sectionTitle, { color: colors.textPrimary }]}>
                    {isDark ? '🌙 Dark Mode' : '☀️ Light Mode'}
                  </Text>
                  <Text style={[Typography.caption, { color: colors.textMuted }]}>
                    Switch between Pure Black Dark Mode and Clean Light Mode.
                  </Text>
                </View>
                <Switch
                  value={isDark}
                  onValueChange={toggleTheme}
                  trackColor={{ false: colors.border, true: colors.primarySoft }}
                  thumbColor={isDark ? colors.primary : colors.surface}
                />
              </View>

              {/* Show Profile in Discover */}
              <View style={styles.visibilityRow}>
                <View style={styles.visibilityText}>
                  <Text style={[Typography.sectionTitle, { color: colors.textPrimary }]}>Show Profile in Discover</Text>
                  <Text style={[Typography.caption, { color: colors.textMuted }]}>
                    Only public fields are visible to others. Your email stays private.
                  </Text>
                </View>
                <Switch
                  value={isPublic}
                  onValueChange={setIsPublic}
                  disabled={saving}
                  trackColor={{ false: colors.border, true: colors.primarySoft }}
                  thumbColor={isPublic ? colors.primary : colors.surface}
                />
              </View>

              {/* Basic Details */}
              <Text style={[Typography.sectionTitle, styles.sectionDivider, { color: colors.textPrimary }]}>
                Basic Details
              </Text>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Full Name</Text>
                <TextInput
                  style={styles.input}
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="e.g. Aarav Sharma"
                  placeholderTextColor={colors.textMuted}
                  editable={!saving}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Username</Text>
                <TextInput
                  style={styles.input}
                  value={username}
                  onChangeText={setUsername}
                  placeholder="e.g. aarav_dev"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!saving}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Primary Role / Headline</Text>
                <TextInput
                  style={styles.input}
                  value={role}
                  onChangeText={setRole}
                  placeholder="e.g. Full-Stack Developer"
                  placeholderTextColor={colors.textMuted}
                  editable={!saving}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>College / University / Organization</Text>
                <TextInput
                  style={styles.input}
                  value={organization}
                  onChangeText={setOrganization}
                  placeholder="e.g. Delhi Technological University"
                  placeholderTextColor={colors.textMuted}
                  editable={!saving}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Course / Branch</Text>
                <TextInput
                  style={styles.input}
                  value={courseBranch}
                  onChangeText={setCourseBranch}
                  placeholder="e.g. B.Tech Computer Science"
                  placeholderTextColor={colors.textMuted}
                  editable={!saving}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>CGPA (optional)</Text>
                <TextInput
                  style={styles.input}
                  value={cgpaText}
                  onChangeText={setCgpaText}
                  placeholder="e.g. 8.75"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="decimal-pad"
                  editable={!saving}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Experience</Text>
                <TextInput
                  style={styles.input}
                  value={experience}
                  onChangeText={setExperience}
                  placeholder="e.g. 2 years • Built 3 hackathon projects"
                  placeholderTextColor={colors.textMuted}
                  editable={!saving}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Bio</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={bio}
                  onChangeText={setBio}
                  placeholder="What are you building or looking to collaborate on?"
                  placeholderTextColor={colors.textMuted}
                  multiline
                  textAlignVertical="top"
                  editable={!saving}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Availability</Text>
                <View style={styles.chipsWrap}>
                  {AVAILABILITY_OPTIONS.map((option) => {
                    const selected = availability === option.value;
                    return (
                      <Pressable
                        key={option.value}
                        onPress={() => setAvailability(option.value)}
                        disabled={saving}
                        accessibilityRole="button"
                        style={[
                          styles.optionPill,
                          selected && styles.optionPillSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.optionPillText,
                            selected && styles.optionPillTextSelected,
                          ]}
                        >
                          {option.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Skills (tap to add or type comma-separated)</Text>
                <View style={styles.chipsWrap}>
                  {QUICK_SKILLS.map((quick) => {
                    const active = parsedSkills.some(
                      (s) => s.toLowerCase() === quick.toLowerCase()
                    );
                    return (
                      <Pressable
                        key={quick}
                        onPress={() => {
                          const next = active
                            ? parsedSkills.filter((s) => s.toLowerCase() !== quick.toLowerCase())
                            : [...parsedSkills, quick];
                          setSkillsText(next.join(', '));
                        }}
                        disabled={saving}
                        style={[
                          styles.optionPill,
                          active && styles.optionPillSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.optionPillText,
                            active && styles.optionPillTextSelected,
                          ]}
                        >
                          {active ? `✓ ${quick}` : `+ ${quick}`}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <TextInput
                  style={styles.input}
                  value={skillsText}
                  onChangeText={setSkillsText}
                  placeholder="React Native, TypeScript, Figma, Python"
                  placeholderTextColor={colors.textMuted}
                  editable={!saving}
                />
                {parsedSkills.length > 0 ? (
                  <View style={styles.chipsWrap}>
                    {parsedSkills.map((skill) => (
                      <View key={skill} style={styles.skillChip}>
                        <Text style={styles.skillChipText}>{skill}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Interests (comma-separated)</Text>
                <TextInput
                  style={styles.input}
                  value={interestsText}
                  onChangeText={setInterestsText}
                  placeholder="AI/ML, FinTech, Open Source, Climate Tech"
                  placeholderTextColor={colors.textMuted}
                  editable={!saving}
                />
                {parsedInterests.length > 0 ? (
                  <View style={styles.chipsWrap}>
                    {parsedInterests.map((interest) => (
                      <View key={interest} style={styles.interestChip}>
                        <Text style={styles.interestChipText}>{interest}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Languages (comma-separated)</Text>
                <TextInput
                  style={styles.input}
                  value={languagesText}
                  onChangeText={setLanguagesText}
                  placeholder="English, Hindi"
                  placeholderTextColor={colors.textMuted}
                  editable={!saving}
                />
                {parsedLanguages.length > 0 ? (
                  <View style={styles.chipsWrap}>
                    {parsedLanguages.map((lang) => (
                      <View key={lang} style={styles.skillChip}>
                        <Text style={styles.skillChipText}>{lang}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>

              {/* Links */}
              <Text style={[Typography.sectionTitle, styles.sectionDivider, { color: colors.textPrimary }]}>
                Links
              </Text>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>GitHub URL</Text>
                <TextInput
                  style={styles.input}
                  value={githubUrl}
                  onChangeText={setGithubUrl}
                  placeholder="https://github.com/username"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  editable={!saving}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>LinkedIn URL</Text>
                <TextInput
                  style={styles.input}
                  value={linkedinUrl}
                  onChangeText={setLinkedinUrl}
                  placeholder="https://linkedin.com/in/username"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  editable={!saving}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Portfolio URL</Text>
                <TextInput
                  style={styles.input}
                  value={portfolioUrl}
                  onChangeText={setPortfolioUrl}
                  placeholder="https://yourportfolio.dev"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  editable={!saving}
                />
              </View>

              <Pressable
                onPress={handleSaveProfile}
                disabled={saving}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.primaryButton,
                  saving && styles.buttonDisabled,
                  pressed && !saving && styles.buttonPressed,
                ]}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryButtonText}>Save Profile</Text>
                )}
              </Pressable>
            </View>
          )}

          <ReputationCard targetUserId={user.id} profileSkills={parsedSkills} />

          <LearningPortfolioCard userId={user.id} />

          <UserPortfolioSection profileUserId={user.id} viewerUserId={user.id} />

          {/* Growth & Account */}
          <View style={styles.card}>
            <Text style={[Typography.sectionTitle, { color: colors.textPrimary }]}>Growth {'&'} Account</Text>
            <Pressable
              onPress={() => router.push('/onboarding')}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.secondaryButtonText}>✨ Guided Profile Setup</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/analytics')}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.secondaryButtonText}>📊 Creator Analytics {'&'} Insights</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/learning')}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.secondaryButtonText}>📚 Learning {'&'} Skill Hub</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/organizations')}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.secondaryButtonText}>🏛 Organizations {'&'} Campuses</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/safety')}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.secondaryButtonText}>🛡 Safety {'&'} Blocked Users</Text>
            </Pressable>

            <Pressable
              onPress={handleSignOut}
              disabled={signingOut}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.signOutButton,
                pressed && styles.buttonPressed,
              ]}
            >
              {signingOut ? (
                <ActivityIndicator color={colors.error ?? '#EF4444'} />
              ) : (
                <Text style={styles.signOutButtonText}>Sign Out</Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  container: {
    padding: Spacing.xl,
    gap: Spacing.lg,
    paddingBottom: 48,
  },
  profileBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatarLarge: {
    width: 60,
    height: 60,
    borderRadius: Radii.full,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarLargeImg: {
    width: 60,
    height: 60,
    borderRadius: Radii.full,
  },
  avatarInitials: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.primary,
  },
  bannerText: {
    flex: 1,
    gap: 4,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  guestPrimaryButton: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestSecondaryButton: {
    flex: 1,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: Radii.md,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Profile strength
  strengthTextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pctBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 99,
    overflow: 'hidden',
  },
  // Visibility / toggle rows
  visibilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingBottom: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  visibilityText: {
    flex: 1,
    gap: 3,
  },
  // Notices & messages
  noticeBox: {
    backgroundColor: colors.primarySoft,
    borderRadius: Radii.md,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  noticeTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  noticeBody: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  reloadButton: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primary,
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  reloadButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: Radii.sm,
    padding: Spacing.md,
  },
  errorText: {
    fontSize: 13,
    color: '#991B1B',
    lineHeight: 18,
  },
  successBox: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
    borderRadius: Radii.sm,
    padding: Spacing.md,
  },
  successText: {
    fontSize: 13,
    color: '#065F46',
    fontWeight: '600',
  },
  loadingCard: {
    backgroundColor: colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: Spacing.md,
  },
  sectionDivider: {
    marginTop: Spacing.xs,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  input: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    fontSize: 15,
    color: colors.textPrimary,
  },
  textArea: {
    minHeight: 88,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: 2,
  },
  optionPill: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  optionPillSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  optionPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  optionPillTextSelected: {
    color: colors.primary,
  },
  skillChip: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
  },
  skillChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  interestChip: {
    backgroundColor: '#D1FAE5',
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
  },
  interestChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#065F46',
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xs,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  secondaryButton: {
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: Radii.md,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  signOutButton: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: '#EF4444',
    borderRadius: Radii.md,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xs,
  },
  signOutButtonText: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: '700',
  },
  buttonPressed: {
    opacity: 0.80,
  },
  buttonDisabled: {
    opacity: 0.60,
  },
});
