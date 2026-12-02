import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Radii, Spacing, Typography } from '../constants/theme';
import { DiscoverProfile } from '../types/discover';

interface MutualMatchModalProps {
  profile: DiscoverProfile | null;
  onViewProfile: (profile: DiscoverProfile) => void;
  onClose: () => void;
}

/**
 * Clean celebration modal shown when two collaborators both express interest.
 */
export function MutualMatchModal({
  profile,
  onViewProfile,
  onClose,
}: MutualMatchModalProps) {
  if (!profile) {
    return null;
  }

  const initials = (profile.full_name || 'TU').slice(0, 2).toUpperCase();

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.dialog}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>Mutual Interest</Text>
          </View>

          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>

          <Text style={styles.title}>You & {profile.full_name} Connected</Text>
          {profile.role ? <Text style={styles.role}>{profile.role}</Text> : null}

          <Text style={[Typography.body, styles.description]}>
            You both expressed interest in collaborating. You can review their full
            profile now and connect once messaging & teams are wired up.
          </Text>

          <View style={styles.actions}>
            <Pressable
              onPress={() => onViewProfile(profile)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
            >
              <Text style={styles.primaryText}>View Profile</Text>
            </Pressable>

            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.secondaryText}>Keep Discovering</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  dialog: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    gap: Spacing.md,
  },
  badge: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#065F46',
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: Radii.full,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.primary,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  role: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
    marginTop: -6,
  },
  description: {
    textAlign: 'center',
  },
  actions: {
    width: '100%',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  primaryButton: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryText: {
    color: Colors.surface,
    fontSize: 14,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryText: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.82,
  },
});
