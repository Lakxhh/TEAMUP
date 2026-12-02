import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SearchResultCard } from '../src/components/SearchResultCard';
import { Radii, Spacing, ThemeColors } from '../src/constants/theme';
import { useTheme } from '../src/context/ThemeContext';
import { useAuth } from '../src/hooks/useAuth';
import { fetchMyConnections } from '../src/services/discover';
import { DiscoverProfile } from '../src/types/discover';

/**
 * Displays all mutual Discover connections for the signed-in user.
 */
export default function ConnectionsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [connections, setConnections] = useState<DiscoverProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setConnections([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMessage(null);
    const result = await fetchMyConnections(user.id);
    if (result.error) {
      setErrorMessage(result.error);
      setConnections([]);
    } else {
      setConnections(result.data);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.centered}>
          <Text style={styles.emptyTitle}>Sign In to View Matches</Text>
          <Text style={[styles.emptyBody, styles.centeredText]}>
            Sign in to view collaborators who mutually expressed interest in working together.
          </Text>
          <Pressable
            onPress={() => router.push('/(auth)/sign-in')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          >
            <Text style={styles.primaryBtnText}>Sign In</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.emptyBody}>Loading your mutual matches...</Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.padded}>
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        </View>
      ) : (
        <FlatList
          data={connections}
          keyExtractor={(item) => item.id}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={5}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <SearchResultCard
              profile={item}
              onPress={() =>
                router.push({
                  pathname: '/discover/[id]',
                  params: { id: item.id },
                })
              }
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No Mutual Matches Yet</Text>
              <Text style={[styles.emptyBody, styles.centeredText]}>
                When both you and a teammate tap Interested in Discover, they will appear here.
              </Text>
              <Pressable
                onPress={() => router.push('/(tabs)')}
                accessibilityRole="button"
                style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
              >
                <Text style={styles.primaryBtnText}>Back to Discover</Text>
              </Pressable>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  centeredText: { textAlign: 'center' },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: colors.textPrimary },
  emptyBody: { fontSize: 14, color: colors.textSecondary, lineHeight: 20 },
  padded: { padding: Spacing.xl },
  listContent: { padding: Spacing.xl, gap: Spacing.md },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: 11,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: Spacing.md,
  },
  errorText: { fontSize: 13, color: '#991B1B' },
  pressed: { opacity: 0.82 },
});
