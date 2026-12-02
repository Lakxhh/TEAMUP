/**
 * SkeletonCard — animated shimmer placeholder for loading states.
 * Uses React Native's built-in Animated API — no extra packages needed.
 * Respects ReduceMotionEnabled accessibility setting.
 */
import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View, ViewStyle } from 'react-native';
import { Colors, Radii, Spacing } from '../../constants/theme';

interface SkeletonLineProps {
  width?: number | string;
  height?: number;
  style?: ViewStyle;
  opacity: Animated.Value;
}

function SkeletonLine({ width = '100%', height = 14, style, opacity }: SkeletonLineProps) {
  return (
    <Animated.View
      style={[
        styles.line,
        { width: width as any, height, opacity },
        style,
      ]}
    />
  );
}

interface SkeletonCardProps {
  style?: ViewStyle;
  variant?: 'default' | 'profile' | 'compact';
}

export function SkeletonCard({ style, variant = 'default' }: SkeletonCardProps) {
  const opacity = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    let animation: Animated.CompositeAnimation;

    AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (reduceMotion) {
        opacity.setValue(0.6);
        return;
      }
      animation = Animated.loop(
        Animated.sequence([
          Animated.timing(opacity, {
            toValue: 1,
            duration: 700,
            useNativeDriver: true,
          }),
          Animated.timing(opacity, {
            toValue: 0.4,
            duration: 700,
            useNativeDriver: true,
          }),
        ])
      );
      animation.start();
    });

    return () => animation?.stop();
  }, [opacity]);

  if (variant === 'compact') {
    return (
      <View style={[styles.card, style]}>
        <SkeletonLine width={60} height={60} style={styles.avatar} opacity={opacity} />
        <View style={styles.compactLines}>
          <SkeletonLine width="70%" height={14} opacity={opacity} />
          <SkeletonLine width="45%" height={12} opacity={opacity} />
        </View>
      </View>
    );
  }

  if (variant === 'profile') {
    return (
      <View style={[styles.card, style]}>
        <View style={styles.profileHeader}>
          <SkeletonLine width={52} height={52} style={styles.avatar} opacity={opacity} />
          <View style={styles.profileMeta}>
            <SkeletonLine width="65%" height={15} opacity={opacity} />
            <SkeletonLine width="40%" height={12} opacity={opacity} />
          </View>
        </View>
        <SkeletonLine width="90%" height={12} opacity={opacity} />
        <SkeletonLine width="75%" height={12} opacity={opacity} />
        <View style={styles.row}>
          <SkeletonLine width={70} height={26} style={styles.pill} opacity={opacity} />
          <SkeletonLine width={70} height={26} style={styles.pill} opacity={opacity} />
          <SkeletonLine width={50} height={26} style={styles.pill} opacity={opacity} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.card, style]}>
      <View style={styles.row}>
        <SkeletonLine width="55%" height={16} opacity={opacity} />
        <SkeletonLine width={60} height={22} style={styles.pill} opacity={opacity} />
      </View>
      <SkeletonLine width="90%" height={12} opacity={opacity} />
      <SkeletonLine width="70%" height={12} opacity={opacity} />
      <SkeletonLine width="40%" height={12} opacity={opacity} />
      <View style={styles.row}>
        <SkeletonLine width={80} height={26} style={styles.pill} opacity={opacity} />
        <SkeletonLine width={80} height={26} style={styles.pill} opacity={opacity} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xl,
    gap: Spacing.sm,
  },
  line: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.sm,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.sm,
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  pill: {
    borderRadius: Radii.full,
  },
  avatar: {
    borderRadius: Radii.full,
  },
  profileHeader: {
    flexDirection: 'row',
    gap: Spacing.md,
    alignItems: 'center',
  },
  profileMeta: {
    flex: 1,
    gap: Spacing.sm,
  },
  compactLines: {
    flex: 1,
    gap: Spacing.sm,
  },
});
