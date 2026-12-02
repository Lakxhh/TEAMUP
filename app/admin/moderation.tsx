import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '../../src/constants/theme';
import {
  adminReviewVerification,
  adminTakeModerationAction,
  ContentReport,
  fetchAdminModerationOverview,
  VerificationRequestItem,
} from '../../src/services/safety';

export default function AdminModerationScreen() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [reports, setReports] = useState<ContentReport[]>([]);
  const [verifications, setVerifications] = useState<VerificationRequestItem[]>([]);
  const [tab, setTab] = useState<'reports' | 'verifications'>('reports');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetchAdminModerationOverview();
    setIsAdmin(res.isAdmin);
    setReports(res.reports);
    setVerifications(res.verifications);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!isAdmin) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.center}>
          <Text style={Typography.sectionTitle}>Admin Access Required</Text>
          <Text style={[Typography.body, { textAlign: 'center' }]}>
            Only authorized TeamUp administrators can access moderation tools.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => setTab('reports')}
          style={[styles.pill, tab === 'reports' && styles.pillActive]}
        >
          <Text style={[styles.pillText, tab === 'reports' && styles.pillTextActive]}>
            🚩 Reports ({reports.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setTab('verifications')}
          style={[styles.pill, tab === 'verifications' && styles.pillActive]}
        >
          <Text style={[styles.pillText, tab === 'verifications' && styles.pillTextActive]}>
            🎓 Verifications ({verifications.length})
          </Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {tab === 'reports' ? (
          reports.length === 0 ? (
            <Text style={Typography.body}>No reports in queue.</Text>
          ) : (
            reports.map((r) => (
              <View key={r.id} style={styles.card}>
                <Text style={styles.title}>
                  {r.target_type.toUpperCase()} · {r.reason} ({r.status})
                </Text>
                <Text style={Typography.caption}>Target ID: {r.target_id}</Text>
                {r.details ? <Text style={Typography.body}>{r.details}</Text> : null}
                {r.status !== 'resolved' && (
                  <View style={styles.actionsRow}>
                    <Pressable
                      onPress={async () => {
                        await adminTakeModerationAction({
                          reportId: r.id,
                          targetUserId: r.target_type === 'user' ? r.target_id : null,
                          action: 'dismiss_report',
                          reason: 'Reviewed by admin',
                        });
                        load();
                      }}
                      style={styles.secondaryBtn}
                    >
                      <Text style={styles.secondaryBtnText}>Resolve</Text>
                    </Pressable>
                    {r.target_type === 'user' && (
                      <Pressable
                        onPress={async () => {
                          await adminTakeModerationAction({
                            reportId: r.id,
                            targetUserId: r.target_id,
                            action: 'restrict',
                            reason: r.reason,
                          });
                          Alert.alert('Restricted', 'Account restricted.');
                          load();
                        }}
                        style={styles.dangerBtn}
                      >
                        <Text style={styles.dangerBtnText}>Restrict User</Text>
                      </Pressable>
                    )}
                  </View>
                )}
              </View>
            ))
          )
        ) : verifications.length === 0 ? (
          <Text style={Typography.body}>No verification requests yet.</Text>
        ) : (
          verifications.map((v) => (
            <View key={v.id} style={styles.card}>
              <Text style={styles.title}>
                {v.applicant_name} · {v.verification_type} ({v.status})
              </Text>
              <Text style={Typography.body}>Institution: {v.institution_name}</Text>
              {v.signed_doc_url ? (
                <Pressable
                  onPress={() => Linking.openURL(v.signed_doc_url!).catch(() => {})}
                >
                  <Text style={{ color: Colors.primary, fontWeight: '700' }}>
                    📄 View Submitted Document ↗
                  </Text>
                </Pressable>
              ) : null}
              {v.status === 'pending' && (
                <View style={styles.actionsRow}>
                  <Pressable
                    onPress={async () => {
                      await adminReviewVerification({
                        requestId: v.id,
                        approved: true,
                        note: 'Verified by admin',
                      });
                      load();
                    }}
                    style={styles.approveBtn}
                  >
                    <Text style={styles.approveBtnText}>Approve</Text>
                  </Pressable>
                  <Pressable
                    onPress={async () => {
                      await adminReviewVerification({
                        requestId: v.id,
                        approved: false,
                        note: 'Document unclear',
                      });
                      load();
                    }}
                    style={styles.dangerBtn}
                  >
                    <Text style={styles.dangerBtnText}>Reject</Text>
                  </Pressable>
                </View>
              )}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl, gap: 8 },
  topBar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceMuted,
  },
  pillActive: { backgroundColor: Colors.primary },
  pillText: { fontSize: 12.5, fontWeight: '600', color: Colors.textSecondary },
  pillTextActive: { color: Colors.surface },
  scroll: { padding: Spacing.xl, gap: Spacing.md, paddingBottom: 60 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  title: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  approveBtn: {
    flex: 1,
    backgroundColor: '#ECFDF5',
    borderRadius: Radii.md,
    paddingVertical: 9,
    alignItems: 'center',
  },
  approveBtnText: { fontSize: 13, fontWeight: '700', color: '#059669' },
  secondaryBtn: {
    flex: 1,
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.md,
    paddingVertical: 9,
    alignItems: 'center',
  },
  secondaryBtnText: { fontSize: 13, fontWeight: '700', color: Colors.textPrimary },
  dangerBtn: {
    flex: 1,
    backgroundColor: '#FEF2F2',
    borderRadius: Radii.md,
    paddingVertical: 9,
    alignItems: 'center',
  },
  dangerBtnText: { fontSize: 13, fontWeight: '700', color: '#DC2626' },
});
