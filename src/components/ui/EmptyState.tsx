/**
 * EmptyState — centred empty / zero-data display for Dark Mode TeamUp UI 2.0.
 */
import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Colors, Radii, Spacing, Typography } from '../../constants/theme';
import { AppButton } from './AppButton';

interface EmptyStateProps {
  icon?: string;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: ViewStyle;
  compact?: boolean;
}

export function EmptyState({
  icon = '🔍',
  title,
  message,
  actionLabel,
  onAction,
  style,
  compact = false,
}: EmptyStateProps) {
  return (
    <View style={[styles.container, compact && styles.compact, style]}>
      {icon ? <Text style={[styles.icon, compact && styles.iconCompact]}>{icon}</Text> : null}
      <Text style={[styles.title, compact && styles.titleCompact]}>{title}</Text>
      {message ? (
        <Text style={[styles.message, compact && styles.messageCompact]}>{message}</Text>
      ) : null}
      {actionLabel && onAction ? (
        <AppButton
          label={actionLabel}
          onPress={onAction}
          variant="primary"
          size="md"
          style={styles.cta}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xxxl,
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.xl,
    marginVertical: Spacing.lg,
  },
  compact: {
    padding: Spacing.xl,
    marginHorizontal: 0,
    marginVertical: 0,
  },
  icon: {
    fontSize: 44,
    lineHeight: 52,
    marginBottom: Spacing.sm,
  },
  iconCompact: {
    fontSize: 32,
    lineHeight: 40,
  },
  title: {
    ...Typography.sectionTitle,
    textAlign: 'center',
  },
  titleCompact: {
    fontSize: 15,
  },
  message: {
    ...Typography.body,
    textAlign: 'center',
    maxWidth: 280,
  },
  messageCompact: {
    fontSize: 13,
  },
  cta: {
    marginTop: Spacing.sm,
  },
});
