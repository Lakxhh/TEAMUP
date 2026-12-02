import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { Colors, Radii, Spacing, Typography } from '../../src/constants/theme';
import { useAuth } from '../../src/hooks/useAuth';
import {
  applyToOpportunity,
  fetchOpportunityById,
  hasUserApplied,
} from '../../src/services/opportunities';
import {
  COMMITMENT_OPTIONS,
  Opportunity,
  OPPORTUNITY_CATEGORIES,
} from '../../src/types/opportunities';

function getCategoryDisplay(category: string): string {
  const found = OPPORTUNITY_CATEGORIES.find((c) => c.value === category);
  return found ? `${found.emoji} ${found.label}` : 'Other';
}

function getCommitmentDisplay(commitment: string): string {
  const found = COMMITMENT_OPTIONS.find((c) => c.value === commitment);
  return found?.label ?? '';
}

/**
 * Opportunity detail screen — view full details and apply.
 */
export default function OpportunityDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const [opportunity, setOpportunity] = useState<Opportunity | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [alreadyApplied, setAlreadyApplied] = useState(false);
  const [applyMessage, setApplyMessage] = useState('');
  const [applying, setApplying] = useState(false);
  const [showApplyForm, setShowApplyForm] = useState(false);

  const loadOpportunity = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    const result = await fetchOpportunityById(id);
    if (result.error) {
      setErrorMessage(result.error);
    } else {
      setOpportunity(result.data);
    }

    if (user && result.data) {
      const applied = await hasUserApplied(user.id, id);
      setAlreadyApplied(applied);
    }

    setLoading(false);
  }, [id, user]);

  useEffect(() => {
    loadOpportunity();
  }, [loadOpportunity]);

  const handleApply = async () => {
    if (!user || !id) return;
    setApplying(true);
    const result = await applyToOpportunity(user.id, id, applyMessage);
    setApplying(false);
    if (result.error) {
      Alert.alert('Error', result.error);
    } else {
      setAlreadyApplied(true);
      setShowApplyForm(false);
      Alert.alert('Applied!', 'Your application has been submitted.');
    }
  };

  if (loading) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (errorMessage || !opportunity) {
    return (
      <View style={styles.centerState}>
        <Text style={Typography.body}>{errorMessage ?? 'Opportunity not found.'}</Text>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        >
          <Text style={styles.backButtonText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const isCreator = user?.id === opportunity.creator_id;
  const commitmentLabel = getCommitmentDisplay(opportunity.commitment);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Category + Title */}
      <View style={styles.categoryRow}>
        <View style={styles.categoryBadge}>
          <Text style={styles.categoryText}>{getCategoryDisplay(opportunity.category)}</Text>
        </View>
        <View style={styles.statusBadge}>
          <Text style={styles.statusText}>{opportunity.status.toUpperCase()}</Text>
        </View>
      </View>

      <Text style={styles.title}>{opportunity.title}</Text>

      {/* Description */}
      {opportunity.description ? (
        <View style={styles.section}>
          <Text style={Typography.sectionTitle}>Description</Text>
          <Text style={Typography.body}>{opportunity.description}</Text>
        </View>
      ) : null}

      {/* Details */}
      <View style={styles.section}>
        <Text style={Typography.sectionTitle}>Details</Text>
        <View style={styles.detailsGrid}>
          {opportunity.is_remote ? (
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Location</Text>
              <Text style={styles.detailValue}>🌐 Remote{opportunity.location ? ` · ${opportunity.location}` : ''}</Text>
            </View>
          ) : opportunity.location ? (
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Location</Text>
              <Text style={styles.detailValue}>📍 {opportunity.location}</Text>
            </View>
          ) : null}
          {commitmentLabel ? (
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Commitment</Text>
              <Text style={styles.detailValue}>⏰ {commitmentLabel}</Text>
            </View>
          ) : null}
          {opportunity.deadline ? (
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Deadline</Text>
              <Text style={styles.detailValue}>📅 {new Date(opportunity.deadline).toLocaleDateString()}</Text>
            </View>
          ) : null}
          {opportunity.max_applicants ? (
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Max Team Size</Text>
              <Text style={styles.detailValue}>👥 {opportunity.max_applicants}</Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* Skills Required */}
      {opportunity.skills_required.length > 0 ? (
        <View style={styles.section}>
          <Text style={Typography.sectionTitle}>Skills Needed</Text>
          <View style={styles.chipsWrap}>
            {opportunity.skills_required.map((skill) => (
              <View key={skill} style={styles.skillChip}>
                <Text style={styles.skillChipText}>{skill}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {/* Roles Needed */}
      {opportunity.roles_needed.length > 0 ? (
        <View style={styles.section}>
          <Text style={Typography.sectionTitle}>Roles Needed</Text>
          <View style={styles.chipsWrap}>
            {opportunity.roles_needed.map((role) => (
              <View key={role} style={styles.roleChip}>
                <Text style={styles.roleChipText}>{role}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {/* Apply Section */}
      {!isCreator && opportunity.status === 'open' ? (
        <View style={styles.applySection}>
          {alreadyApplied ? (
            <View style={styles.appliedBadge}>
              <Text style={styles.appliedText}>✅ You have applied</Text>
            </View>
          ) : !user ? (
            <Pressable
              onPress={() => router.push('/(auth)/sign-in')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.applyButton, pressed && styles.pressed]}
            >
              <Text style={styles.applyButtonText}>Sign in to Apply</Text>
            </Pressable>
          ) : showApplyForm ? (
            <View style={styles.applyForm}>
              <Text style={Typography.sectionTitle}>Your Application</Text>
              <TextInput
                style={styles.applyInput}
                value={applyMessage}
                onChangeText={setApplyMessage}
                placeholder="Tell them why you're a great fit..."
                placeholderTextColor={Colors.textMuted}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
              <View style={styles.applyActions}>
                <Pressable
                  onPress={handleApply}
                  disabled={applying}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.applyButton, pressed && styles.pressed]}
                >
                  <Text style={styles.applyButtonText}>
                    {applying ? 'Submitting...' : 'Submit Application'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setShowApplyForm(false)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.cancelButton, pressed && styles.pressed]}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable
              onPress={() => setShowApplyForm(true)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.applyButton, pressed && styles.pressed]}
            >
              <Text style={styles.applyButtonText}>Apply Now</Text>
            </Pressable>
          )}
        </View>
      ) : null}

      {/* Creator controls */}
      {isCreator ? (
        <View style={styles.creatorSection}>
          <View style={styles.creatorBadge}>
            <Text style={styles.creatorBadgeText}>📝 You created this opportunity</Text>
          </View>
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/opportunities/applicants',
                params: { id: opportunity.id, title: opportunity.title },
              })
            }
            accessibilityRole="button"
            style={({ pressed }) => [styles.manageBtn, pressed && styles.pressed]}
          >
            <Text style={styles.manageBtnText}>View Applicants</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/opportunities/manage')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.cancelButton, pressed && styles.pressed]}
          >
            <Text style={styles.cancelText}>Manage All My Postings</Text>
          </Pressable>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
    gap: Spacing.md,
    padding: Spacing.xl,
  },
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: Spacing.xl,
    gap: Spacing.lg,
    paddingBottom: 60,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  categoryBadge: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
  },
  categoryText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.primary,
  },
  statusBadge: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textMuted,
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  section: {
    gap: Spacing.sm,
  },
  detailsGrid: {
    gap: Spacing.sm,
  },
  detailItem: {
    gap: 2,
  },
  detailLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '500',
    color: Colors.textPrimary,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  skillChip: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
  },
  skillChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.badgeText,
  },
  roleChip: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
  },
  roleChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primary,
  },
  applySection: {
    marginTop: Spacing.sm,
  },
  appliedBadge: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: Spacing.md,
    alignItems: 'center',
  },
  appliedText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#166534',
  },
  applyButton: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  applyButtonText: {
    color: Colors.surface,
    fontSize: 15,
    fontWeight: '700',
  },
  applyForm: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  applyInput: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.md,
    padding: Spacing.md,
    fontSize: 14,
    color: Colors.textPrimary,
    minHeight: 100,
  },
  applyActions: {
    gap: Spacing.sm,
  },
  cancelButton: {
    paddingVertical: Spacing.sm,
    alignItems: 'center',
  },
  cancelText: {
    color: Colors.textMuted,
    fontSize: 13,
    fontWeight: '500',
  },
  creatorSection: {
    marginTop: Spacing.sm,
  },
  creatorBadge: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radii.md,
    padding: Spacing.md,
    alignItems: 'center',
  },
  creatorBadgeText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
  manageBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 12,
    alignItems: 'center' as const,
  },
  manageBtnText: {
    color: Colors.surface,
    fontSize: 14,
    fontWeight: '700' as const,
  },
  backButton: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
  },
  backButtonText: {
    color: Colors.surface,
    fontSize: 14,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.82,
  },
});
