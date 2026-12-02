import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';

import { Radii, ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../hooks/useAuth';
import {
  fetchUnreadNotificationCount,
  subscribeToNotifications,
} from '../services/notifications';

/**
 * Header bell button with live Realtime unread notification badge.
 */
export function NotificationBellButton() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(async () => {
    if (!user) {
      setUnread(0);
      return;
    }
    const count = await fetchUnreadNotificationCount(user.id);
    setUnread(count);
  }, [user]);

  useEffect(() => {
    refresh();
    if (!user) return;
    return subscribeToNotifications(user.id, refresh);
  }, [refresh, user]);

  if (!user) return null;

  return (
    <Pressable
      onPress={() => router.push('/notifications')}
      accessibilityRole="button"
      accessibilityLabel="Notifications"
      style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
    >
      <Text style={styles.bell}>🔔</Text>
      {unread > 0 ? (
        <Text style={styles.badge}>{unread > 99 ? '99+' : unread}</Text>
      ) : null}
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceMuted,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  bell: { fontSize: 14 },
  badge: { fontSize: 11.5, fontWeight: '800', color: colors.primary },
  pressed: { opacity: 0.78 },
});
