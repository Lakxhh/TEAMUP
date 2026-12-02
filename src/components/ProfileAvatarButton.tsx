import React, { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Radii, ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../hooks/useAuth';
import { fetchMyProfile, subscribeToProfileUpdates } from '../services/profiles';

/**
 * Top-right profile access button shown on the Home screen.
 * Uses saved profile avatar or full_name initials when available, falling back to email.
 */
export function ProfileAvatarButton() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [fullName, setFullName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');

  useEffect(() => {
    let active = true;
    if (!user) {
      setFullName('');
      setAvatarUrl('');
      return;
    }

    fetchMyProfile(user.id).then((res) => {
      if (active && res.data) {
        if (res.data.full_name) setFullName(res.data.full_name);
        if ((res.data as any).avatar_url) setAvatarUrl((res.data as any).avatar_url);
      }
    });

    const unsub = subscribeToProfileUpdates((updated) => {
      if (updated.id === user.id) {
        setFullName(updated.full_name);
        setAvatarUrl((updated as any).avatar_url ?? '');
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }, [user?.id]);

  const source = fullName.trim() || user?.email || 'ME';
  const initials = source.slice(0, 2).toUpperCase();

  return (
    <Pressable
      onPress={() => router.push('/profile')}
      accessibilityRole="button"
      accessibilityLabel="Open profile and account settings"
      style={({ pressed }) => [
        styles.button,
        pressed && styles.buttonPressed,
      ]}
    >
      <View style={styles.avatar}>
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={styles.avatarImg} />
        ) : (
          <Text style={styles.initials}>{initials}</Text>
        )}
      </View>
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  button: {
    borderRadius: Radii.full,
    padding: 2,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  buttonPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.96 }],
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: Radii.full,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: 36,
    height: 36,
    borderRadius: Radii.full,
  },
  initials: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 0.4,
  },
});
