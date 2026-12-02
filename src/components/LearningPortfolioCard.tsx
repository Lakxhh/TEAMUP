import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Colors, Radii, Spacing, Typography } from '../constants/theme';
import {
  fetchUserLearningPortfolio,
  UserLearningPortfolio,
} from '../services/learning';

interface Props {
  userId: string;
}

/**
 * Displays TeamUp learning achievements, passed skill assessments,
 * practical challenges, and mentorship status on profiles.
 */
export function LearningPortfolioCard({ userId }: Props) {
  const [data, setData] = useState<UserLearningPortfolio | null>(null);

  useEffect(() => {
    fetchUserLearningPortfolio(userId).then(setData);
  }, [userId]);

  if (
    !data ||
    (data.completedPaths.length === 0 &&
      data.passedAssessments.length === 0 &&
      data.completedChallenges === 0 &&
      !data.isMentor)
  ) {
    return null;
  }

  return (
    <View style={styles.card}>
      <Text style={styles.sectionLabel}>TeamUp Learning Achievements</Text>
      <View style={styles.chipsWrap}>
        {data.isMentor && (
          <View style={styles.mentorPill}>
            <Text style={styles.mentorText}>🎓 Active Mentor</Text>
          </View>
        )}
        {data.passedAssessments.map((a) => (
          <View key={a.title} style={styles.badge}>
            <Text style={styles.badgeText}>
              ✅ {a.skill_tag} Assessment ({a.score}%)
            </Text>
          </View>
        ))}
        {data.completedPaths.map((p) => (
          <View key={p} style={styles.badge}>
            <Text style={styles.badgeText}>📘 {p}</Text>
          </View>
        ))}
        {data.completedChallenges > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>
              🛠 {data.completedChallenges} Challenge(s) Completed
            </Text>
          </View>
        )}
      </View>
      <Text style={Typography.caption}>
        Earned through TeamUp assessments & challenges.
      </Text>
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
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: {
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.full,
  },
  badgeText: { fontSize: 12, fontWeight: '700', color: Colors.primary },
  mentorPill: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.full,
  },
  mentorText: { fontSize: 12, fontWeight: '700', color: '#059669' },
});
