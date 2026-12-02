import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '../../src/constants/theme';
import { useAuth } from '../../src/hooks/useAuth';
import { createOpportunity } from '../../src/services/opportunities';
import {
  CommitmentType,
  COMMITMENT_OPTIONS,
  CreateOpportunityInput,
  OpportunityCategory,
  OPPORTUNITY_CATEGORIES,
} from '../../src/types/opportunities';

/**
 * Create Opportunity screen — form for posting a new opportunity.
 */
export default function CreateOpportunityScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<OpportunityCategory>('hackathon');
  const [skillsText, setSkillsText] = useState('');
  const [rolesText, setRolesText] = useState('');
  const [commitment, setCommitment] = useState<CommitmentType>('flexible');
  const [location, setLocation] = useState('');
  const [isRemote, setIsRemote] = useState(true);
  const [deadlineText, setDeadlineText] = useState('');
  const [maxApplicantsText, setMaxApplicantsText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            style={({ pressed }) => [pressed && styles.pressed]}
          >
            <Text style={styles.headerCancel}>Back</Text>
          </Pressable>
          <Text style={styles.headerTitle}>Post Opportunity</Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.guestState}>
          <Text style={Typography.sectionTitle}>Sign In to Post</Text>
          <Text style={[Typography.body, styles.guestBody]}>
            Create an account or sign in to post a project, hackathon, startup, or open-source opportunity.
          </Text>
          <Pressable
            onPress={() => router.push('/(auth)/sign-in')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.submitButton, styles.guestBtn, pressed && styles.pressed]}
          >
            <Text style={styles.submitText}>Sign In</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const handleSubmit = async () => {
    if (!user) {
      Alert.alert('Error', 'You must be signed in to post an opportunity.');
      return;
    }
    if (!title.trim()) {
      Alert.alert('Error', 'Please enter a title for your opportunity.');
      return;
    }

    const skills = skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const roles = rolesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    let parsedDeadline: string | null = null;
    const trimmedDeadline = deadlineText.trim();
    if (trimmedDeadline) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedDeadline)) {
        Alert.alert('Invalid Deadline', 'Please enter deadline as YYYY-MM-DD (e.g. 2026-12-15).');
        return;
      }
      const d = new Date(`${trimmedDeadline}T23:59:59Z`);
      if (Number.isNaN(d.getTime())) {
        Alert.alert('Invalid Deadline', 'Please enter a valid calendar date.');
        return;
      }
      parsedDeadline = d.toISOString();
    }

    let parsedMax: number | null = null;
    const trimmedMax = maxApplicantsText.trim();
    if (trimmedMax) {
      const n = Number(trimmedMax);
      if (!Number.isInteger(n) || n < 1 || n > 1000) {
        Alert.alert('Invalid Team Size', 'Max team size / applicants must be a whole number from 1 to 1000.');
        return;
      }
      parsedMax = n;
    }

    const input: CreateOpportunityInput = {
      title,
      description,
      category,
      skills_required: skills,
      roles_needed: roles,
      commitment,
      location,
      is_remote: isRemote,
      deadline: parsedDeadline,
      max_applicants: parsedMax,
    };

    setSubmitting(true);
    const result = await createOpportunity(user.id, input);
    setSubmitting(false);

    if (result.error) {
      Alert.alert('Error', result.error);
    } else {
      Alert.alert('Posted!', 'Your opportunity is now live.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          style={({ pressed }) => [pressed && styles.pressed]}
        >
          <Text style={styles.headerCancel}>Cancel</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Post Opportunity</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.form}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Title */}
        <View style={styles.field}>
          <Text style={styles.label}>Title *</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Frontend Dev for Climate Tech Hackathon"
            placeholderTextColor={Colors.textMuted}
            autoCapitalize="sentences"
          />
        </View>

        {/* Description */}
        <View style={styles.field}>
          <Text style={styles.label}>Description</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={description}
            onChangeText={setDescription}
            placeholder="Describe the opportunity, goals, and what you're looking for..."
            placeholderTextColor={Colors.textMuted}
            multiline
            numberOfLines={5}
            textAlignVertical="top"
          />
        </View>

        {/* Category */}
        <View style={styles.field}>
          <Text style={styles.label}>Category</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillRow}
          >
            {OPPORTUNITY_CATEGORIES.map((cat) => {
              const selected = category === cat.value;
              return (
                <Pressable
                  key={cat.value}
                  onPress={() => setCategory(cat.value)}
                  accessibilityRole="button"
                  style={[styles.pill, selected && styles.pillSelected]}
                >
                  <Text style={[styles.pillText, selected && styles.pillTextSelected]}>
                    {cat.emoji} {cat.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Skills Required */}
        <View style={styles.field}>
          <Text style={styles.label}>Skills Needed (comma-separated)</Text>
          <TextInput
            style={styles.input}
            value={skillsText}
            onChangeText={setSkillsText}
            placeholder="e.g. React, Python, UI Design"
            placeholderTextColor={Colors.textMuted}
            autoCapitalize="none"
          />
        </View>

        {/* Roles Needed */}
        <View style={styles.field}>
          <Text style={styles.label}>Roles Needed (comma-separated)</Text>
          <TextInput
            style={styles.input}
            value={rolesText}
            onChangeText={setRolesText}
            placeholder="e.g. Frontend Dev, Designer, PM"
            placeholderTextColor={Colors.textMuted}
            autoCapitalize="none"
          />
        </View>

        {/* Commitment */}
        <View style={styles.field}>
          <Text style={styles.label}>Commitment</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillRow}
          >
            {COMMITMENT_OPTIONS.filter((c) => c.value !== '').map((opt) => {
              const selected = commitment === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setCommitment(opt.value)}
                  accessibilityRole="button"
                  style={[styles.pill, selected && styles.pillSelected]}
                >
                  <Text style={[styles.pillText, selected && styles.pillTextSelected]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Location */}
        <View style={styles.field}>
          <Text style={styles.label}>Location</Text>
          <TextInput
            style={styles.input}
            value={location}
            onChangeText={setLocation}
            placeholder="e.g. San Francisco, CA"
            placeholderTextColor={Colors.textMuted}
          />
        </View>

        {/* Remote toggle */}
        <Pressable
          onPress={() => setIsRemote(!isRemote)}
          accessibilityRole="button"
          style={styles.toggleRow}
        >
          <View style={[styles.checkbox, isRemote && styles.checkboxChecked]}>
            {isRemote ? <Text style={styles.checkmark}>✓</Text> : null}
          </View>
          <Text style={styles.toggleLabel}>Remote friendly</Text>
        </Pressable>

        {/* Deadline */}
        <View style={styles.field}>
          <Text style={styles.label}>Application Deadline (optional, YYYY-MM-DD)</Text>
          <TextInput
            style={styles.input}
            value={deadlineText}
            onChangeText={setDeadlineText}
            placeholder="e.g. 2026-12-15"
            placeholderTextColor={Colors.textMuted}
            autoCapitalize="none"
          />
        </View>

        {/* Max Team Size */}
        <View style={styles.field}>
          <Text style={styles.label}>Max Team Size / Applicants (optional)</Text>
          <TextInput
            style={styles.input}
            value={maxApplicantsText}
            onChangeText={setMaxApplicantsText}
            placeholder="e.g. 4"
            placeholderTextColor={Colors.textMuted}
            keyboardType="number-pad"
          />
        </View>

        {/* Submit */}
        <Pressable
          onPress={handleSubmit}
          disabled={submitting || !title.trim()}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.submitButton,
            (!title.trim() || submitting) && styles.submitDisabled,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.submitText}>
            {submitting ? 'Posting...' : 'Post Opportunity'}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  headerCancel: {
    fontSize: 15,
    fontWeight: '500',
    color: Colors.primary,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  headerSpacer: {
    width: 50,
  },
  scrollView: {
    flex: 1,
  },
  form: {
    padding: Spacing.xl,
    gap: Spacing.lg,
    paddingBottom: 60,
  },
  field: {
    gap: Spacing.sm,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  input: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    fontSize: 14.5,
    color: Colors.textPrimary,
  },
  textArea: {
    minHeight: 110,
  },
  pillRow: {
    gap: Spacing.sm,
  },
  pill: {
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  pillSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primarySoft,
  },
  pillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  pillTextSelected: {
    color: Colors.primary,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  checkmark: {
    color: Colors.surface,
    fontSize: 14,
    fontWeight: '700',
  },
  toggleLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: Colors.textPrimary,
  },
  submitButton: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  submitDisabled: {
    opacity: 0.5,
  },
  submitText: {
    color: Colors.surface,
    fontSize: 15,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.82,
  },
  guestState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  guestBody: {
    textAlign: 'center',
  },
  guestBtn: {
    paddingHorizontal: Spacing.xl,
  },
});
