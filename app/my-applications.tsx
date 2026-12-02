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

import { Colors, Radii, Spacing, Typography } from '../src/constants/theme';
import { useAuth } from '../src/hooks/useAuth';
import {
  fetchMyApplications,
  updateApplicationStatus,
} from '../src/services/opportunities';
import {
  ApplicationStatus,
  OpportunityApplication,
  OPPORTUNITY_CATEGORIES,
} from '../src/types/opportunities';

type EnrichedApplication = OpportunityApplication & {
  opportunity_title: string;
  opportunity_category: string;
};

function statusLabel(status: ApplicationStatus): string {
  const map: Record<ApplicationStatus, string> = {
    pending: '⏳ Pending',
    accepted: '✅ Accepted',
    rejected: '❌ Rejected',
    withdrawn: '↩️ Withdrawn',
  };
  return map[status] ?? status;
}

function statusColor(status: ApplicationStatus): string {
  if (status === 'accepted') return '#166534';
  if (status === 'rejected') return '#991B1B';
  if (status === 'withdrawn') return '#64748B';
  return '#92400E';
}

function statusBg(status: ApplicationStatus): string {
  if (status === 'accepted') return '#F0FDF4';
  if (status === 'rejected') return '#FEF2F2';
  if (status === 'withdrawn') return Colors.surfaceMuted;
  return '#FFFBEB';
}

function getCategoryEmoji(category: string): string {
  return OPPORTUNITY_CATEGORIES.find((c) => c.value === category)?.emoji ?? '✨';
}

/**
 * My Applications — applicant's view of all submitted applications with status.
 */
export default function MyApplicationsScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [applications, setApplications] = useState<EnrichedApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [withdrawing, setWithdrawing] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setErrorMessage(null);
    const result = await fetchMyApplications(user.id);
    if (result.error) {
      setErrorMessage(result.error);
    } else {
      setApplications(result.data);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const handleWithdraw = (app: EnrichedApplication) => {
    Alert.alert(
      'Withdraw Application',
      `Withdraw your application to "${app.opportunity_title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Withdraw',
          style: 'destructive',
          onPress: async () => {
            setWithdrawing(app.id);
            const result = await updateApplicationStatus(app.id, 'withdrawn');
            setWithdrawing(null);
            if (result.error) {
              Alert.alert('Error', result.error);
            } else {
              setApplications((prev) =>
                prev.map((a) => (a.id === app.id ? { ...a, status: 'withdrawn' } : a))
              );
            }
          },
        },
      ]
    );
  };

  if (!user) {
    return (
      <View style={styles.centerState}>
        <Text style={Typography.body}>Sign in to view your applications.</Text>
        <Pressable
          onPress={() => router.push('/(auth)/sign-in')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.signInBtn, pressed && styles.pressed]}
        >
          <Text style={styles.signInBtnText}>Sign In</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <View style={styles.header}>
        <Text style={Typography.body}>
          Opportunities you have applied to
        </Text>
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{applications.length}</Text>
        </View>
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
          data={applications}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const isWithdrawing = withdrawing === item.id;
            return (
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/opportunities/[id]',
                    params: { id: item.opportunity_id },
                  })
                }
                accessibilityRole="button"
                style={({ pressed }) => [styles.card, pressed && styles.pressed]}
              >
                {/* Title row */}
                <View style={styles.cardTop}>
                  <Text style={styles.categoryEmoji}>
                    {getCategoryEmoji(item.opportunity_category)}
                  </Text>
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {item.opportunity_title}
                  </Text>
                </View>

                {/* Status + date */}
                <View style={styles.metaRow}>
                  <View style={[styles.statusPill, { backgroundColor: statusBg(item.status) }]}>
                    <Text style={[styles.statusText, { color: statusColor(item.status) }]}>
                      {statusLabel(item.status)}
                    </Text>
                  </View>
                  <Text style={Typography.caption}>
                    Applied {new Date(item.created_at).toLocaleDateString()}
                  </Text>
                </View>

                {/* Message preview */}
                {item.message ? (
                  <Text style={styles.messagePreview} numberOfLines={2}>
                    "{item.message}"
                  </Text>
                ) : null}

                {/* Withdraw — only if pending */}
                {item.status === 'pending' ? (
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation?.();
                      handleWithdraw(item);
                    }}
                    disabled={isWithdrawing}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.withdrawBtn,
                      (pressed || isWithdrawing) && styles.pressed,
                    ]}
                  >
                    <Text style={styles.withdrawBtnText}>
                      {isWithdrawing ? 'Withdrawing…' : 'Withdraw'}
                    </Text>
                  </Pressable>
                ) : null}
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={Typography.sectionTitle}>No Applications Yet</Text>
              <Text style={[Typography.body, styles.centeredText]}>
                Browse Opportunities and hit "Apply Now" to get started.
              </Text>
              <Pressable
                onPress={() => router.push('/(tabs)/opportunities')}
                accessibilityRole="button"
                style={({ pressed }) => [styles.browseBtn, pressed && styles.pressed]}
              >
                <Text style={styles.browseBtnText}>Browse Opportunities</Text>
              </Pressable>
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
    gap: Spacing.md,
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
  subtitle: { marginTop: 2 },
  countBadge: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radii.full,
    minWidth: 32,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    alignItems: 'center',
  },
  countText: { fontSize: 13, fontWeight: '700', color: Colors.primary },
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
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  categoryEmoji: { fontSize: 20 },
  cardTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flexWrap: 'wrap',
  },
  statusPill: {
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  statusText: { fontSize: 11.5, fontWeight: '700' },
  messagePreview: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontStyle: 'italic',
    lineHeight: 18,
  },
  withdrawBtn: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  withdrawBtnText: { fontSize: 12.5, fontWeight: '600', color: '#991B1B' },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
  },
  centeredText: { textAlign: 'center' },
  browseBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: 11,
  },
  browseBtnText: { color: Colors.surface, fontSize: 14, fontWeight: '600' },
  signInBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: 11,
  },
  signInBtnText: { color: Colors.surface, fontSize: 14, fontWeight: '600' },
  pressed: { opacity: 0.82 },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: Spacing.md,
  },
  errorText: {
    fontSize: 13,
    color: '#991B1B',
  },
});
