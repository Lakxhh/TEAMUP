import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Colors, Radii, Spacing, Typography } from '../constants/theme';
import { DiscoverDecision } from '../types/discover';

export type GuestPendingAction =
  | DiscoverDecision
  | 'post_opportunity'
  | 'apply_opportunity'
  | 'view_connections'
  | null;

interface GuestAuthModalProps {
  visible: boolean;
  pendingAction: GuestPendingAction;
  onClose: () => void;
}

function getActionLabel(action: GuestPendingAction): string {
  switch (action) {
    case 'shortlisted':
      return 'shortlist teammates';
    case 'post_opportunity':
      return 'post opportunities';
    case 'apply_opportunity':
      return 'apply to opportunities';
    case 'view_connections':
      return 'view your mutual connections';
    default:
      return 'express interest in teammates';
  }
}

/**
 * Reusable sign-in prompt shown when a guest attempts a protected collaboration action.
 */
export function GuestAuthModal({
  visible,
  pendingAction,
  onClose,
}: GuestAuthModalProps) {
  const router = useRouter();
  const actionLabel = getActionLabel(pendingAction);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.dialog}>
          <Text style={Typography.sectionTitle}>Sign in to Continue</Text>
          <Text style={Typography.body}>
            Create a free TeamUp account or sign in to {actionLabel}, save your
            shortlist, and collaborate.
          </Text>

          <View style={styles.actions}>
            <Pressable
              onPress={() => {
                onClose();
                router.push('/(auth)/sign-in');
              }}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.primaryText}>Sign In</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                onClose();
                router.push('/(auth)/sign-up');
              }}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.secondaryText}>Create Account</Text>
            </Pressable>

            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              style={({ pressed }) => [styles.cancelButton, pressed && styles.pressed]}
            >
              <Text style={styles.cancelText}>Continue Browsing as Guest</Text>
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
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  dialog: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.xl,
    gap: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  actions: {
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  primaryButton: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryText: {
    color: Colors.surface,
    fontSize: 14,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryText: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  cancelButton: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  cancelText: {
    color: Colors.textMuted,
    fontSize: 13,
    fontWeight: '500',
  },
  pressed: {
    opacity: 0.8,
  },
});
