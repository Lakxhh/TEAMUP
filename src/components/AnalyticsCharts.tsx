import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Colors, Radii, Spacing, Typography } from '../constants/theme';
import { TrendBucket } from '../services/analytics';

interface BarChartProps {
  title: string;
  buckets: TrendBucket[];
  emptyText?: string;
}

/**
 * Lightweight, zero-dependency bar trend chart for Expo Go & native builds.
 */
export function TrendBarChart({
  title,
  buckets,
  emptyText = 'No completed tasks in this timeframe yet.',
}: BarChartProps) {
  const maxVal = Math.max(1, ...buckets.map((b) => b.count));
  const hasAny = buckets.some((b) => b.count > 0);

  return (
    <View style={styles.card}>
      <Text style={styles.sectionLabel}>{title}</Text>
      {!hasAny ? (
        <Text style={Typography.caption}>{emptyText}</Text>
      ) : (
        <View style={styles.barsRow}>
          {buckets.map((b) => {
            const heightPct = Math.max(8, Math.round((b.count / maxVal) * 100));
            return (
              <View key={b.label} style={styles.barCol}>
                <Text style={styles.barCount}>{b.count}</Text>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { height: `${heightPct}%` }]} />
                </View>
                <Text style={styles.barLabel}>{b.label}</Text>
              </View>
            );
          })}
        </View>
      )}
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
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 120,
    gap: 8,
    paddingTop: 10,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    height: '100%',
  },
  barCount: { fontSize: 11, fontWeight: '700', color: Colors.textPrimary },
  barTrack: {
    flex: 1,
    width: '65%',
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.sm,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    backgroundColor: Colors.primary,
    borderRadius: Radii.sm,
  },
  barLabel: { fontSize: 10.5, fontWeight: '600', color: Colors.textSecondary },
});
