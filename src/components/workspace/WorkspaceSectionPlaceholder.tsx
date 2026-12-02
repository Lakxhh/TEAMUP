import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Colors, Radii, Spacing, Typography } from '../../constants/theme';

interface Props {
  icon: string;
  title: string;
  stage: string;
  description: string;
}

/**
 * Clean stage placeholder for upcoming workspace modules (Stages B-G).
 */
export function WorkspaceSectionPlaceholder({ icon, title, stage, description }: Props) {
  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <Text style={styles.icon}>{icon}</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{stage}</Text>
        </View>
        <Text style={Typography.sectionTitle}>{title}</Text>
        <Text style={[Typography.body, styles.centered]}>{description}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, padding: Spacing.xl, justifyContent: 'center' },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xxl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  icon: { fontSize: 40, marginBottom: 4 },
  badge: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radii.full,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  badgeText: { fontSize: 11, fontWeight: '700', color: Colors.primary },
  centered: { textAlign: 'center' },
});
