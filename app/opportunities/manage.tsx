import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '../../src/constants/theme';
import { useAuth } from '../../src/hooks/useAuth';
import {
  closeOpportunity,
  fetchCreatorOpportunities,
  reopenOpportunity,
} from '../../src/services/opportunities';
import {
  Opportunity,
  OPPORTUNITY_CATEGORIES,
} from '../../src/types/opportunities';

function getCategoryEmoji(category: string): string {
  return OPPORTUNITY_CATEGORIES.find((c) => c.value === category)?.emoji ?? '✨';
}

function statusColor(status: string): string {
  if (status === 'open') return '#166534';
  if (status === 'closed') return '#991B1B';
  return '#92400E';
}

function statusBg(status: string): string {
  if (status === 'open') return '#F0FDF4';
  if (status === 'closed') return '#FEF2F2';
  return '#FFFBEB';
}

/**
 * Creator dashboard — list of all opportunities the signed-in user has posted,
 * with quick access to applicants and close/reopen controls.
 */
export default function ManageOpportunitiesScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setErrorMessage(null);
    const result = await fetchCreatorOpportunities(user.id);
    if (result.error) {
      setErrorMessage(result.error);
    } else {
      setOpportunities(result.data);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const handleClose = (opp: Opportunity) => {
    Alert.alert(
      'Close Opportunity',
      `Close "${opp.title}"? It will no longer appear in the public feed.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Close',
          style: 'destructive',
          onPress: async () => {
            const result = await closeOpportunity(opp.id);
            if (result.error) {
              Alert.alert('Error', result.error);
            } else {
              setOpportunities((prev) =>
                prev.map((o) => (o.id === opp.id ? { ...o, status: 'closed' } : o))
              );
            }
          },
        },
      ]
    );
  };

  const handleReopen = async (opp: Opportunity) => {
    const result = await reopenOpportunity(opp.id);
    if (result.error) {
      Alert.alert('Error', result.error);
    } else {
      setOpportunities((prev) =>
        prev.map((o) => (o.id === opp.id ? { ...o, status: 'open' } : o))
      );
    }
  };

  if (!user) {
    return (
      <View style={styles.centerState}>
        <Text style={Typography.body}>Sign in to manage your opportunities.</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <View style={styles.header}>
        <Text style={Typography.body}>
          {opportunities.length} {opportunities.length === 1 ? 'posting' : 'postings'}
        </Text>
        <Pressable
          onPress={() => router.push('/opportunities/create')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.postButton, pressed && styles.pressed]}
        >
          <Text style={styles.postButtonText}>+ Post</Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : errorMessage ? (
        <View style={styles.padded}>
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        </View>
      ) : (
        <FlatList
          data={opportunities}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <View style={styles.card}>
              {/* Top row */}
              <View style={styles.cardTop}>
                <Text style={styles.cardEmoji}>{getCategoryEmoji(item.category)}</Text>
                <View style={styles.cardMeta}>
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <View
                    style={[styles.statusPill, { backgroundColor: statusBg(item.status) }]}
                  >
                    <Text style={[styles.statusText, { color: statusColor(item.status) }]}>
                      {item.status.toUpperCase()}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Stats row */}
              <Text style={Typography.caption}>
                Posted {new Date(item.created_at).toLocaleDateString()}
              </Text>

              {/* Actions */}
              <View style={styles.actions}>
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/opportunities/[id]',
                      params: { id: item.id },
                    })
                  }
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.actionBtnText}>View</Text>
                </Pressable>

                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/opportunities/applicants',
                      params: { id: item.id, title: item.title },
                    })
                  }
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.actionBtn, styles.actionBtnPrimary, pressed && styles.pressed]}
                >
                  <Text style={styles.actionBtnTextPrimary}>Applicants</Text>
                </Pressable>

                {item.status === 'open' ? (
                  <Pressable
                    onPress={() => handleClose(item)}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.actionBtn, styles.actionBtnDanger, pressed && styles.pressed]}
                  >
                    <Text style={styles.actionBtnTextDanger}>Close</Text>
                  </Pressable>
                ) : item.status === 'closed' ? (
                  <Pressable
                    onPress={() => handleReopen(item)}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.actionBtn, styles.actionBtnPrimary, pressed && styles.pressed]}
                  >
                    <Text style={styles.actionBtnTextPrimary}>Reopen</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={Typography.sectionTitle}>No Postings Yet</Text>
              <Text style={[Typography.body, styles.centeredText]}>
                Tap "+ Post" to create your first hackathon, startup listing, or open-source project.
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    padding: Spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  headerLeft: { flex: 1, paddingRight: Spacing.md },
  subtitle: { marginTop: 2 },
  postButton: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  postButtonText: { color: Colors.surface, fontSize: 13, fontWeight: '700' },
  padded: { padding: Spacing.xl },
  listContent: { padding: Spacing.xl, gap: Spacing.md },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  cardTop: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' },
  cardEmoji: { fontSize: 22 },
  cardMeta: { flex: 1, gap: 4 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  statusPill: {
    alignSelf: 'flex-start',
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  statusText: { fontSize: 10.5, fontWeight: '700', letterSpacing: 0.5 },
  actions: { flexDirection: 'row', gap: Spacing.sm, flexWrap: 'wrap', marginTop: 4 },
  actionBtn: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  actionBtnText: { fontSize: 12.5, fontWeight: '600', color: Colors.textSecondary },
  actionBtnPrimary: { backgroundColor: Colors.primarySoft, borderColor: Colors.primary },
  actionBtnTextPrimary: { fontSize: 12.5, fontWeight: '600', color: Colors.primary },
  actionBtnDanger: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  actionBtnTextDanger: { fontSize: 12.5, fontWeight: '600', color: '#991B1B' },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  centeredText: { textAlign: 'center' },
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
