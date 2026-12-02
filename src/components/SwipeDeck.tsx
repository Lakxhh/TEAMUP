import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Dimensions,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Radii, Spacing, ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { computeTeammateMatch } from '../services/matching';
import { DiscoverDecision, DiscoverProfile } from '../types/discover';
import { UserProfile } from '../types/profile';
import { DiscoverCard } from './DiscoverCard';

const SCREEN_WIDTH = Dimensions.get('window').width;
const SWIPE_THRESHOLD = SCREEN_WIDTH * 0.26;

interface SwipeDeckProps {
  profiles: DiscoverProfile[];
  myProfile?: UserProfile | null;
  isAuthenticated: boolean;
  onDecision: (profile: DiscoverProfile, decision: DiscoverDecision) => void;
  onRequireAuth: (decision: DiscoverDecision) => void;
  onOpenProfile: (profile: DiscoverProfile) => void;
}

/**
 * Interactive swipe deck supporting right (Interested), left (Skip),
 * Shortlist, and accessible action buttons using React Native PanResponder.
 */
export function SwipeDeck({
  profiles,
  myProfile = null,
  isAuthenticated,
  onDecision,
  onRequireAuth,
  onOpenProfile,
}: SwipeDeckProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const position = useRef(new Animated.ValueXY()).current;
  const isAnimatingRef = useRef(false);

  const topProfile = profiles[0];
  const nextProfile = profiles[1];

  const topMatch = useMemo(
    () => (topProfile ? computeTeammateMatch(myProfile, topProfile) : null),
    [myProfile, topProfile]
  );
  const nextMatch = useMemo(
    () => (nextProfile ? computeTeammateMatch(myProfile, nextProfile) : null),
    [myProfile, nextProfile]
  );

  useEffect(() => {
    position.setValue({ x: 0, y: 0 });
    isAnimatingRef.current = false;
  }, [topProfile?.id, position]);

  const resetPosition = () => {
    Animated.spring(position, {
      toValue: { x: 0, y: 0 },
      friction: 6,
      useNativeDriver: true,
    }).start();
  };

  const triggerDecision = (decision: DiscoverDecision) => {
    if (!topProfile || isAnimatingRef.current) {
      return;
    }

    if (!isAuthenticated && decision !== 'skipped') {
      resetPosition();
      onRequireAuth(decision);
      return;
    }

    if (decision === 'shortlisted') {
      onDecision(topProfile, decision);
      return;
    }

    isAnimatingRef.current = true;
    const toX = decision === 'interested' ? SCREEN_WIDTH * 1.3 : -SCREEN_WIDTH * 1.3;

    Animated.timing(position, {
      toValue: { x: toX, y: 24 },
      duration: 210,
      useNativeDriver: true,
    }).start(() => {
      position.setValue({ x: 0, y: 0 });
      isAnimatingRef.current = false;
      onDecision(topProfile, decision);
    });
  };

  const actionRef = useRef({
    triggerDecision,
    resetPosition,
  });
  actionRef.current = { triggerDecision, resetPosition };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, gesture) =>
          !isAnimatingRef.current &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy) &&
          Math.abs(gesture.dx) > 10,
        onPanResponderMove: (_evt, gesture) => {
          position.setValue({ x: gesture.dx, y: gesture.dy * 0.25 });
        },
        onPanResponderRelease: (_evt, gesture) => {
          if (gesture.dx > SWIPE_THRESHOLD) {
            actionRef.current.triggerDecision('interested');
          } else if (gesture.dx < -SWIPE_THRESHOLD) {
            actionRef.current.triggerDecision('skipped');
          } else {
            actionRef.current.resetPosition();
          }
        },
        onPanResponderTerminate: () => {
          actionRef.current.resetPosition();
        },
      }),
    [position]
  );

  if (!topProfile) {
    return null;
  }

  const rotate = position.x.interpolate({
    inputRange: [-SCREEN_WIDTH * 0.7, 0, SCREEN_WIDTH * 0.7],
    outputRange: ['-8deg', '0deg', '8deg'],
    extrapolate: 'clamp',
  });

  const interestedOpacity = position.x.interpolate({
    inputRange: [20, SWIPE_THRESHOLD],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const skipOpacity = position.x.interpolate({
    inputRange: [-SWIPE_THRESHOLD, -20],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  return (
    <View style={styles.wrapper}>
      <View style={styles.deckArea}>
        {nextProfile ? (
          <View style={styles.nextCardContainer} pointerEvents="none">
            <DiscoverCard
              profile={nextProfile}
              matchScore={nextMatch?.score}
              matchReason={nextMatch?.reasons[0]}
              onPress={() => undefined}
            />
          </View>
        ) : null}

        <Animated.View
          {...panResponder.panHandlers}
          style={[
            styles.activeCardContainer,
            {
              transform: [
                { translateX: position.x },
                { translateY: position.y },
                { rotate },
              ],
            },
          ]}
        >
          <DiscoverCard
            profile={topProfile}
            matchScore={topMatch?.score}
            matchReason={topMatch?.reasons[0]}
            onPress={() => onOpenProfile(topProfile)}
          />

          <Animated.View
            pointerEvents="none"
            style={[styles.overlayBadge, styles.interestedBadge, { opacity: interestedOpacity }]}
          >
            <Text style={styles.interestedBadgeText}>INTERESTED</Text>
          </Animated.View>

          <Animated.View
            pointerEvents="none"
            style={[styles.overlayBadge, styles.skipBadge, { opacity: skipOpacity }]}
          >
            <Text style={styles.skipBadgeText}>SKIP</Text>
          </Animated.View>
        </Animated.View>
      </View>

      <View style={styles.actionsRow}>
        <Pressable
          onPress={() => triggerDecision('skipped')}
          accessibilityRole="button"
          accessibilityLabel="Skip profile"
          style={({ pressed }) => [
            styles.actionButton,
            styles.skipButton,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text style={styles.skipButtonText}>✕ Skip</Text>
        </Pressable>

        <Pressable
          onPress={() => triggerDecision('shortlisted')}
          accessibilityRole="button"
          accessibilityLabel="Shortlist profile for later"
          style={({ pressed }) => [
            styles.actionButton,
            styles.shortlistButton,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text style={styles.shortlistButtonText}>⭐ Shortlist</Text>
        </Pressable>

        <Pressable
          onPress={() => triggerDecision('interested')}
          accessibilityRole="button"
          accessibilityLabel="Express interest in teammate"
          style={({ pressed }) => [
            styles.actionButton,
            styles.interestedButton,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text style={styles.interestedButtonText}>♥ Connect</Text>
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  wrapper: {
    flex: 1,
    gap: Spacing.md,
  },
  deckArea: {
    flex: 1,
    minHeight: 380,
  },
  nextCardContainer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    transform: [{ scale: 0.96 }, { translateY: 10 }],
    opacity: 0.85,
  },
  activeCardContainer: {
    flex: 1,
  },
  overlayBadge: {
    position: 'absolute',
    top: Spacing.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radii.sm,
    borderWidth: 2,
  },
  interestedBadge: {
    left: Spacing.lg,
    backgroundColor: '#ECFDF5',
    borderColor: '#059669',
  },
  interestedBadgeText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#065F46',
    letterSpacing: 0.6,
  },
  skipBadge: {
    right: Spacing.lg,
    backgroundColor: '#FEF2F2',
    borderColor: '#DC2626',
  },
  skipBadgeText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#991B1B',
    letterSpacing: 0.6,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  actionButton: {
    flex: 1,
    borderRadius: Radii.full,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  skipButton: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  skipButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  shortlistButton: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
  },
  shortlistButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  interestedButton: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  interestedButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  buttonPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
});
