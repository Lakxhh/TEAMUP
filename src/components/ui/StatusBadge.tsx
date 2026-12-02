/**
 * StatusBadge — pill-shaped status indicator for Dark Mode TeamUp UI 2.0.
 */
import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Colors, Radii } from '../../constants/theme';

type StatusPreset = 'open' | 'closed' | 'active' | 'pending' | 'accepted' | 'rejected' | 'completed' | 'verified' | 'new' | string;

const PRESET_COLORS: Record<string, { bg: string; text: string }> = {
  open:      { bg: Colors.successSoft,   text: Colors.success },
  active:    { bg: Colors.successSoft,   text: Colors.success },
  accepted:  { bg: Colors.successSoft,   text: Colors.success },
  completed: { bg: Colors.successSoft,   text: Colors.success },
  verified:  { bg: Colors.successSoft,   text: Colors.success },
  closed:    { bg: Colors.surfaceMuted,  text: Colors.textMuted },
  rejected:  { bg: Colors.errorSoft,     text: Colors.error },
  pending:   { bg: Colors.warningSoft,   text: Colors.warning },
  new:       { bg: Colors.primarySoft,   text: Colors.secondary },
};

interface StatusBadgeProps {
  status: StatusPreset;
  customBg?: string;
  customText?: string;
  style?: ViewStyle;
}

export function StatusBadge({ status, customBg, customText, style }: StatusBadgeProps) {
  const preset = PRESET_COLORS[status.toLowerCase()] ?? {
    bg: Colors.surfaceMuted,
    text: Colors.textSecondary,
  };
  const bg = customBg ?? preset.bg;
  const textColor = customText ?? preset.text;

  return (
    <View style={[styles.badge, { backgroundColor: bg }, style]}>
      <Text style={[styles.text, { color: textColor }]}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: Radii.full,
    paddingHorizontal: 10,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
