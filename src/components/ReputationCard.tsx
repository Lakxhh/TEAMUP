import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Colors, Radii, Spacing, Typography } from '../constants/theme';
import { useAuth } from '../hooks/useAuth';
import {
  fetchUserReputation,
  submitTeammateReview,
  toggleSkillEndorsement,
} from '../services/reputation';
import { submitContentReport } from '../services/safety';
import { ENDORSEMENT_OPTIONS, UserReputation } from '../types/reputation';

interface Props {
  targetUserId: string;
  profileSkills?: string[];
}

/**
 * Step 13: Trust, Reputation Score, Reliability Indicators, Skill Endorsements,
 * Achievement Badges, and Verified Collaboration Reviews.
 */
export function ReputationCard({ targetUserId, profileSkills = [] }: Props) {
  const { user } = useAuth();
  const [rep, setRep] = useState<UserReputation | null>(null);
  const [loading, setLoading] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [rating, setRating] = useState(5);
  const [endorsements, setEndorsements] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);

  const skillsKey = profileSkills.join('|');

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetchUserReputation(targetUserId, user?.id, profileSkills);
    if (!res.error) setRep(res.data);
    setLoading(false);
  }, [targetUserId, user?.id, skillsKey]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleEndorsement = (tag: string) => {
    setEndorsements((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleToggleSkillEndorse = async (skill: string, currentlyEndorsed: boolean) => {
    if (!user || user.id === targetUserId) return;
    const res = await toggleSkillEndorsement({
      endorserId: user.id,
      recipientId: targetUserId,
      skill,
      currentlyEndorsed,
    });
    if (res.error) Alert.alert('Error', res.error);
    else load();
  };

  const handleSubmit = async () => {
    if (!user) return;
    setSaving(true);
    const res = await submitTeammateReview({
      reviewerId: user.id,
      revieweeId: targetUserId,
      rating,
      endorsements,
      comment,
    });
    setSaving(false);
    if (res.error) {
      Alert.alert('Review Not Allowed', res.error);
      return;
    }
    setShowModal(false);
    setComment('');
    setEndorsements([]);
    load();
  };

  const handleReportReview = (reviewId: string) => {
    if (!user) return;
    Alert.alert('Report Review', 'Flag this review as fake, abusive, or misleading?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Report',
        style: 'destructive',
        onPress: async () => {
          const res = await submitContentReport({
            reporterId: user.id,
            targetType: 'review',
            targetId: reviewId,
            reason: 'inappropriate',
          });
          Alert.alert(res.error ? 'Error' : 'Reported', res.error || 'Review flagged for moderation.');
        },
      },
    ]);
  };

  if (loading || !rep) {
    return (
      <View style={styles.card}>
        <ActivityIndicator size="small" color={Colors.primary} />
      </View>
    );
  }

  const isOther = Boolean(user && user.id !== targetUserId);
  const canReview = isOther && rep.can_review_target;

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View>
          <Text style={styles.sectionLabel}>Trust & Reputation</Text>
          <Text style={styles.scoreLine}>
            🛡 Score: <Text style={styles.scoreNum}>{rep.reputation_score}</Text>/1000
          </Text>
        </View>
        {isOther && (
          <Pressable
            onPress={() => {
              if (!canReview) {
                Alert.alert(
                  'Collaborators Only',
                  'You can review teammates after collaborating together in a Team or Project Showcase.'
                );
                return;
              }
              setShowModal(true);
            }}
            style={({ pressed }) => [
              styles.rateBtn,
              !canReview && styles.rateBtnMuted,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.rateBtnText, !canReview && styles.rateBtnTextMuted]}>
              ⭐ Rate Teammate
            </Text>
          </Pressable>
        )}
      </View>

      {/* Reliability Indicators */}
      <View style={styles.statsRow}>
        <View style={styles.statPill}>
          <Text style={styles.statValue}>
            {rep.review_count > 0 ? `★ ${rep.avg_rating.toFixed(1)}` : '★ New'}
          </Text>
          <Text style={Typography.caption}>
            {rep.review_count} review{rep.review_count === 1 ? '' : 's'}
          </Text>
        </View>
        <View style={styles.statPill}>
          <Text style={styles.statValue}>{rep.completed_projects}</Text>
          <Text style={Typography.caption}>Completed</Text>
        </View>
        <View style={styles.statPill}>
          <Text style={styles.statValue}>{rep.verified_contribs}</Text>
          <Text style={Typography.caption}>Verified</Text>
        </View>
        <View style={styles.statPill}>
          <Text style={styles.statValue}>{rep.completed_tasks}</Text>
          <Text style={Typography.caption}>Tasks</Text>
        </View>
      </View>

      {/* Achievement Badges */}
      {rep.badges.length > 0 && (
        <View style={styles.subBlock}>
          <Text style={styles.subTitle}>Achievements</Text>
          <View style={styles.badgesWrap}>
            {rep.badges.map((b) => (
              <Pressable
                key={b.id}
                onPress={() => Alert.alert(`${b.emoji} ${b.label}`, b.description)}
                style={styles.badgeChip}
              >
                <Text style={styles.badgeText}>
                  {b.emoji} {b.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {/* Interactive Skill Endorsements */}
      {rep.skill_endorsements.length > 0 && (
        <View style={styles.subBlock}>
          <Text style={styles.subTitle}>
            Skill Endorsements {isOther ? '(Tap to endorse)' : ''}
          </Text>
          <View style={styles.badgesWrap}>
            {rep.skill_endorsements.map((se) => (
              <Pressable
                key={se.skill}
                disabled={!isOther}
                onPress={() => handleToggleSkillEndorse(se.skill, se.endorsed_by_me)}
                style={[styles.skillPill, se.endorsed_by_me && styles.skillPillActive]}
              >
                <Text
                  style={[
                    styles.skillPillText,
                    se.endorsed_by_me && styles.skillPillTextActive,
                  ]}
                >
                  {se.endorsed_by_me ? '✓ ' : '+ '}
                  {se.skill} · {se.count}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {/* Collaboration Reviews */}
      {rep.reviews.length > 0 && (
        <View style={styles.subBlock}>
          <Text style={styles.subTitle}>Collaboration Reviews</Text>
          {rep.reviews.slice(0, 4).map((r) => (
            <View key={r.id} style={styles.reviewItem}>
              <View style={styles.reviewHeader}>
                <Text style={styles.reviewerName}>{r.reviewer_name}</Text>
                <View style={styles.reviewActions}>
                  <Text style={styles.stars}>
                    {'★'.repeat(r.rating)}
                    {'☆'.repeat(5 - r.rating)}
                  </Text>
                  {user && user.id !== r.reviewer_id && (
                    <Pressable onPress={() => handleReportReview(r.id)}>
                      <Text style={styles.reportFlag}>🚩</Text>
                    </Pressable>
                  )}
                </View>
              </View>
              {r.skill_endorsements.length > 0 && (
                <Text style={styles.endorseText}>{r.skill_endorsements.join(' · ')}</Text>
              )}
              {r.comment ? <Text style={Typography.body}>{r.comment}</Text> : null}
            </View>
          ))}
        </View>
      )}

      {/* Rate Modal */}
      <Modal visible={showModal} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalWrap}>
          <View style={styles.modalHeader}>
            <Text style={Typography.sectionTitle}>Collaboration Review</Text>
            <Pressable onPress={() => setShowModal(false)}>
              <Text style={styles.closeText}>Cancel</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
            <Text style={styles.fieldLabel}>Rating</Text>
            <View style={styles.starRow}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable key={n} onPress={() => setRating(n)} style={styles.starBtn}>
                  <Text style={[styles.starIcon, n <= rating && styles.starActive]}>
                    {n <= rating ? '★' : '☆'}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Collaboration Strengths</Text>
            <View style={styles.badgesWrap}>
              {ENDORSEMENT_OPTIONS.map((tag) => {
                const active = endorsements.includes(tag);
                return (
                  <Pressable
                    key={tag}
                    onPress={() => toggleEndorsement(tag)}
                    style={[styles.endChip, active && styles.endChipActive]}
                  >
                    <Text style={[styles.endChipText, active && styles.endChipTextActive]}>
                      {tag}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Feedback (optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="How was collaborating with them?"
              placeholderTextColor={Colors.textMuted}
              value={comment}
              onChangeText={setComment}
              multiline
              textAlignVertical="top"
            />

            <Pressable
              onPress={handleSubmit}
              disabled={saving}
              style={({ pressed }) => [styles.submitBtn, pressed && styles.pressed]}
            >
              {saving ? (
                <ActivityIndicator color={Colors.surface} />
              ) : (
                <Text style={styles.submitBtnText}>Submit Verified Review</Text>
              )}
            </Pressable>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  sectionLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  scoreLine: { fontSize: 14, fontWeight: '600', color: Colors.textPrimary, marginTop: 2 },
  scoreNum: { fontSize: 17, fontWeight: '800', color: Colors.primary },
  rateBtn: {
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.full,
  },
  rateBtnMuted: { backgroundColor: Colors.surfaceMuted },
  rateBtnText: { fontSize: 12, fontWeight: '700', color: Colors.primary },
  rateBtnTextMuted: { color: Colors.textMuted },
  statsRow: { flexDirection: 'row', gap: 6 },
  statPill: {
    flex: 1,
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.md,
    paddingVertical: 8,
    alignItems: 'center',
  },
  statValue: { fontSize: 15, fontWeight: '800', color: Colors.textPrimary },
  subBlock: { gap: 6, marginTop: 4 },
  subTitle: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary },
  badgesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badgeChip: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  badgeText: { fontSize: 11.5, fontWeight: '700', color: '#92400E' },
  skillPill: {
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.full,
  },
  skillPillActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#059669',
  },
  skillPillText: { fontSize: 12, fontWeight: '600', color: Colors.textPrimary },
  skillPillTextActive: { color: '#065F46' },
  reviewItem: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: 8,
    gap: 3,
  },
  reviewHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reviewActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reviewerName: { fontSize: 13.5, fontWeight: '700', color: Colors.textPrimary },
  stars: { fontSize: 13, color: '#D97706' },
  reportFlag: { fontSize: 13 },
  endorseText: { fontSize: 11.5, fontWeight: '600', color: Colors.primary },
  pressed: { opacity: 0.82 },
  modalWrap: { flex: 1, backgroundColor: Colors.background },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.xl,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  closeText: { fontSize: 15, fontWeight: '600', color: Colors.primary },
  modalBody: { padding: Spacing.xl, gap: Spacing.md },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary, textTransform: 'uppercase' },
  starRow: { flexDirection: 'row', gap: 8 },
  starBtn: { padding: 4 },
  starIcon: { fontSize: 32, color: Colors.border },
  starActive: { color: '#F59E0B' },
  endChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  endChipActive: { backgroundColor: Colors.primarySoft, borderColor: Colors.primary },
  endChipText: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
  endChipTextActive: { color: Colors.primary },
  input: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    minHeight: 90,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  submitBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  submitBtnText: { fontSize: 15, fontWeight: '700', color: Colors.surface },
});
