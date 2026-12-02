/**
 * AppButton — reusable button primitive for TeamUp UI 2.0 (Dark Mode).
 * Variants: primary (Violet filled), secondary (outline), ghost, danger, accent (lavender).
 */
import React, { useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, ViewStyle } from 'react-native';
import { Colors, Radii, Spacing, Typography } from '../../constants/theme';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface AppButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  style?: ViewStyle;
  accessibilityLabel?: string;
}

const SIZE_MAP: Record<ButtonSize, { paddingH: number; paddingV: number; fontSize: number }> = {
  sm: { paddingH: Spacing.md, paddingV: 6, fontSize: 13 },
  md: { paddingH: Spacing.xl, paddingV: Spacing.sm + 2, fontSize: 15 },
  lg: { paddingH: Spacing.xxl, paddingV: Spacing.md, fontSize: 16 },
};

const VARIANT_STYLES: Record<ButtonVariant, { bg: string; text: string; borderColor?: string; borderWidth?: number }> = {
  primary: { bg: Colors.primary, text: '#FFFFFF' },
  secondary: { bg: 'transparent', text: Colors.secondary, borderColor: Colors.secondary, borderWidth: 1.5 },
  ghost: { bg: 'transparent', text: Colors.secondary },
  danger: { bg: Colors.error, text: '#FFFFFF' },
  accent: { bg: Colors.primarySoft, text: Colors.secondary },
};

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  style,
  accessibilityLabel,
}: AppButtonProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const vs = VARIANT_STYLES[variant];
  const ss = SIZE_MAP[size];

  const handlePressIn = () => {
    Animated.spring(scale, { toValue: 0.96, useNativeDriver: true, speed: 50 }).start();
  };
  const handlePressOut = () => {
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 50 }).start();
  };

  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        style={[
          styles.base,
          {
            backgroundColor: disabled ? Colors.surfaceMuted : vs.bg,
            borderColor: vs.borderColor ?? 'transparent',
            borderWidth: vs.borderWidth ?? 0,
            paddingHorizontal: ss.paddingH,
            paddingVertical: ss.paddingV,
            opacity: disabled ? 0.4 : 1,
          },
        ]}
      >
        <Text
          style={[
            Typography.button,
            {
              fontSize: ss.fontSize,
              color: disabled ? Colors.textMuted : vs.text,
              textAlign: 'center',
            },
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    minHeight: 44,
  },
});
