import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '../src/constants/theme';
import { useAuth } from '../src/hooks/useAuth';
import { fetchMyProfile } from '../src/services/profiles';
import {
  BlockedUser,
  changeMyPassword,
  ContentReport,
  deleteMyAccount,
  fetchBlockedUsers,
  fetchMyReports,
  fetchMyVerificationRequests,
  fetchSecurityAuditLogs,
  LoginSessionItem,
  PrivacySettings,
  recordAndFetchLoginSessions,
  SecurityAuditLog,
  signOutOtherDevices,
  submitVerificationRequest,
  unblockUser,
  updatePrivacySettings,
  VerificationRequestItem,
  verifyCampusEmailDomain,
  verifyGithubAccount,
  verifyInstitutionalStudentEmail,
} from '../src/services/safety';
import { pickDocumentAsset, PickedMedia } from '../src/services/storage';
import { supabase } from '../src/services/supabase';

export default function SafetyScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [blocked, setBlocked] = useState<BlockedUser[]>([]);
  const [reports, setReports] = useState<ContentReport[]>([]);
  const [logs, setLogs] = useState<SecurityAuditLog[]>([]);
  const [sessions, setSessions] = useState<LoginSessionItem[]>([]);
  const [verifReqs, setVerifReqs] = useState<VerificationRequestItem[]>([]);

  const [isAdmin, setIsAdmin] = useState(false);
  const [isVerifiedStudent, setIsVerifiedStudent] = useState(false);
  const [verifiedInstitution, setVerifiedInstitution] = useState('');
  const [githubInput, setGithubInput] = useState('');
  const [verifiedDomain, setVerifiedDomain] = useState('');
  const [verifiedGithub, setVerifiedGithub] = useState(false);

  const [privacy, setPrivacy] = useState<PrivacySettings>({
    show_contact_links: true,
    show_online_status: true,
    show_portfolio_public: true,
    allow_team_invites: 'everyone',
  });

  const [institutionInput, setInstitutionInput] = useState('');
  const [idDoc, setIdDoc] = useState<PickedMedia | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [bRes, rRes, logList, profRes, sessList, reqList] = await Promise.all([
      fetchBlockedUsers(user.id),
      fetchMyReports(user.id),
      fetchSecurityAuditLogs(user.id),
      fetchMyProfile(user.id),
      recordAndFetchLoginSessions(user.id, Platform.OS),
      fetchMyVerificationRequests(user.id),
    ]);

    if (!bRes.error) setBlocked(bRes.data);
    if (!rRes.error) setReports(rRes.data);
    setLogs(logList);
    setSessions(sessList);
    setVerifReqs(reqList);

    if (profRes.data) {
      const p = profRes.data as any;
      setIsAdmin(Boolean(p.is_admin));
      setIsVerifiedStudent(Boolean(p.is_verified_student));
      setVerifiedInstitution(p.verified_institution || '');
      setGithubInput(p.github_url || '');
      setVerifiedDomain(p.verified_email_domain || '');
      setVerifiedGithub(Boolean(p.verified_github));
      setPrivacy({
        show_contact_links: p.show_contact_links !== false,
        show_online_status: p.show_online_status !== false,
        show_portfolio_public: p.show_portfolio_public !== false,
        allow_team_invites: p.allow_team_invites || 'everyone',
      });
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSavePrivacy = async (next: PrivacySettings) => {
    if (!user) return;
    setPrivacy(next);
    const res = await updatePrivacySettings(user.id, next);
    if (res.error) Alert.alert('Error', res.error);
  };

  const handleUnblock = (item: BlockedUser) => {
    if (!user) return;
    Alert.alert('Unblock User', `Unblock ${item.full_name || 'this user'}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Unblock',
        onPress: async () => {
          const res = await unblockUser(user.id, item.blocked_id);
          if (res.error) Alert.alert('Error', res.error);
          else load();
        },
      },
    ]);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account Permanently',
      'This permanently deletes your TeamUp profile, teams you own, and data. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Account',
          style: 'destructive',
          onPress: async () => {
            const res = await deleteMyAccount();
            if (res.error) Alert.alert('Error', res.error);
            else router.replace('/(auth)/sign-in');
          },
        },
      ]
    );
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.center}>
          <Text style={Typography.body}>Sign in to view security settings.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {isAdmin && (
            <Pressable
              onPress={() => router.push('/admin/moderation')}
              style={styles.adminBanner}
            >
              <Text style={styles.adminBannerText}>
                🛡 Open Admin Moderation Dashboard ›
              </Text>
            </Pressable>
          )}

          {/* Privacy Controls */}
          <View style={styles.section}>
            <Text style={Typography.sectionTitle}>Privacy Controls</Text>
            <View style={styles.reportCard}>
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Show GitHub/LinkedIn/Portfolio Links</Text>
                <Switch
                  value={privacy.show_contact_links}
                  onValueChange={(v) =>
                    handleSavePrivacy({ ...privacy, show_contact_links: v })
                  }
                />
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Show Online & Typing Status</Text>
                <Switch
                  value={privacy.show_online_status}
                  onValueChange={(v) =>
                    handleSavePrivacy({ ...privacy, show_online_status: v })
                  }
                />
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Show Portfolio on Public Profile</Text>
                <Switch
                  value={privacy.show_portfolio_public}
                  onValueChange={(v) =>
                    handleSavePrivacy({ ...privacy, show_portfolio_public: v })
                  }
                />
              </View>

              <Text style={[Typography.caption, { marginTop: 4 }]}>Who can send team invitations:</Text>
              <View style={styles.chipsRow}>
                {(['everyone', 'connections', 'none'] as const).map((opt) => (
                  <Pressable
                    key={opt}
                    onPress={() =>
                      handleSavePrivacy({ ...privacy, allow_team_invites: opt })
                    }
                    style={[
                      styles.chip,
                      privacy.allow_team_invites === opt && styles.chipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        privacy.allow_team_invites === opt && styles.chipTextActive,
                      ]}
                    >
                      {opt}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>

          {/* Identity & Student Verification */}
          <View style={styles.section}>
            <Text style={Typography.sectionTitle}>Identity & Student Verification</Text>
            <View style={styles.reportCard}>
              <Text style={styles.name}>
                Student Status:{' '}
                {isVerifiedStudent
                  ? `✅ Verified (${verifiedInstitution})`
                  : 'Not verified'}
              </Text>
              <Pressable
                onPress={async () => {
                  const res = await verifyInstitutionalStudentEmail();
                  if (res.error) Alert.alert('Academic Email', res.error);
                  else {
                    Alert.alert('Verified!', `Student status verified via ${res.domain}`);
                    load();
                  }
                }}
                style={styles.actionBtn}
              >
                <Text style={styles.actionBtnText}>
                  🎓 Verify Institutional Email (.edu / .ac.*)
                </Text>
              </Pressable>

              <Text style={[styles.name, { marginTop: 6 }]}>
                Manual Student / College ID Review
              </Text>
              <TextInput
                style={styles.input}
                placeholder="College / University Name"
                value={institutionInput}
                onChangeText={setInstitutionInput}
              />
              <Pressable
                onPress={async () => {
                  const res = await pickDocumentAsset();
                  if (res.asset) setIdDoc(res.asset);
                }}
                style={styles.unblockBtn}
              >
                <Text style={styles.unblockText}>
                  {idDoc ? `📎 ${idDoc.fileName}` : '⬆ Attach Student ID (Auto-purged 7d post-review)'}
                </Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  if (institutionInput.trim().length < 2) {
                    Alert.alert('Missing institution', 'Enter your college/university name.');
                    return;
                  }
                  const res = await submitVerificationRequest({
                    userId: user.id,
                    verificationType: 'student',
                    institutionName: institutionInput,
                    document: idDoc,
                  });
                  if (res.error) Alert.alert('Error', res.error);
                  else {
                    setInstitutionInput('');
                    setIdDoc(null);
                    Alert.alert('Submitted!', 'Verification request queued for admin review.');
                    load();
                  }
                }}
                style={styles.actionBtn}
              >
                <Text style={styles.actionBtnText}>Submit Verification Request</Text>
              </Pressable>

              {verifReqs.slice(0, 2).map((vr) => (
                <Text key={vr.id} style={Typography.caption}>
                  • {vr.institution_name}: {vr.status.toUpperCase()}
                </Text>
              ))}
            </View>
          </View>

          {/* Email Domain & GitHub Verification */}
          <View style={styles.section}>
            <Text style={Typography.sectionTitle}>Email & GitHub Verification</Text>
            <View style={styles.reportCard}>
              <Text style={styles.name}>
                Email Domain: {verifiedDomain ? `✅ ${verifiedDomain}` : 'Not verified'}
              </Text>
              <Pressable
                onPress={async () => {
                  const res = await verifyCampusEmailDomain();
                  if (res.error) Alert.alert('Verification', res.error);
                  else {
                    Alert.alert('Verified!', `Confirmed domain: ${res.domain}`);
                    load();
                  }
                }}
                style={styles.actionBtn}
              >
                <Text style={styles.actionBtnText}>Verify Confirmed Email Domain</Text>
              </Pressable>

              <Text style={[styles.name, { marginTop: 6 }]}>
                GitHub Profile: {verifiedGithub ? '✅ Verified' : 'Not verified'}
              </Text>
              <TextInput
                style={styles.input}
                placeholder="https://github.com/username"
                value={githubInput}
                onChangeText={setGithubInput}
                autoCapitalize="none"
              />
              <Pressable
                onPress={async () => {
                  const res = await verifyGithubAccount(githubInput);
                  if (res.error) Alert.alert('Invalid URL', res.error);
                  else {
                    Alert.alert('Verified!', 'Your GitHub profile is now verified.');
                    load();
                  }
                }}
                style={styles.actionBtn}
              >
                <Text style={styles.actionBtnText}>Verify GitHub Profile</Text>
              </Pressable>
            </View>
          </View>

          {/* Account Security, Password & Sessions */}
          <View style={styles.section}>
            <Text style={Typography.sectionTitle}>Password, Sessions & Account</Text>
            <View style={styles.reportCard}>
              <TextInput
                style={styles.input}
                placeholder="New password (min 8 chars)"
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry
              />
              <Pressable
                onPress={async () => {
                  const res = await changeMyPassword(newPassword);
                  if (res.error) Alert.alert('Error', res.error);
                  else {
                    setNewPassword('');
                    Alert.alert('Updated', 'Your password has been changed.');
                  }
                }}
                style={styles.actionBtn}
              >
                <Text style={styles.actionBtnText}>Update Password</Text>
              </Pressable>

              <Pressable
                onPress={async () => {
                  const res = await signOutOtherDevices();
                  Alert.alert(
                    res.error ? 'Error' : 'Done',
                    res.error || 'Signed out all other active devices.'
                  );
                }}
                style={styles.unblockBtn}
              >
                <Text style={styles.unblockText}>🔒 Sign Out All Other Devices</Text>
              </Pressable>

              {sessions.slice(0, 3).map((s) => (
                <Text key={s.id} style={Typography.caption}>
                  {s.is_suspicious ? '⚠️ New device: ' : '• '}
                  {s.device_label} ({new Date(s.created_at).toLocaleDateString()})
                </Text>
              ))}

              <Pressable onPress={handleDeleteAccount} style={styles.dangerBtn}>
                <Text style={styles.dangerText}>🗑 Delete My Account</Text>
              </Pressable>
            </View>
          </View>

          {logs.length > 0 && (
            <View style={styles.section}>
              <Text style={Typography.sectionTitle}>Recent Security Activity</Text>
              {logs.slice(0, 5).map((l) => (
                <View key={l.id} style={styles.reportCard}>
                  <Text style={styles.name}>{l.details}</Text>
                  <Text style={Typography.caption}>
                    {new Date(l.created_at).toLocaleString()}
                  </Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.section}>
            <Text style={Typography.sectionTitle}>Blocked Users ({blocked.length})</Text>
            {blocked.length === 0 ? (
              <Text style={Typography.caption}>You haven't blocked anyone.</Text>
            ) : (
              blocked.map((b) => (
                <View key={b.blocked_id} style={styles.rowCard}>
                  <View style={styles.meta}>
                    <Text style={styles.name}>{b.full_name}</Text>
                    {b.username ? (
                      <Text style={Typography.caption}>@{b.username}</Text>
                    ) : null}
                  </View>
                  <Pressable
                    onPress={() => handleUnblock(b)}
                    style={({ pressed }) => [styles.unblockBtn, pressed && styles.pressed]}
                  >
                    <Text style={styles.unblockText}>Unblock</Text>
                  </Pressable>
                </View>
              ))
            )}
          </View>

          <View style={styles.section}>
            <Text style={Typography.sectionTitle}>Submitted Reports ({reports.length})</Text>
            {reports.length === 0 ? (
              <Text style={Typography.caption}>No reports submitted.</Text>
            ) : (
              reports.map((r) => (
                <View key={r.id} style={styles.reportCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.name}>
                      {r.target_type.toUpperCase()} · {r.reason}
                    </Text>
                    <View style={styles.statusBadge}>
                      <Text style={styles.statusText}>{r.status}</Text>
                    </View>
                  </View>
                  {r.details ? <Text style={Typography.body}>{r.details}</Text> : null}
                  <Text style={Typography.caption}>
                    {new Date(r.created_at).toLocaleDateString()}
                  </Text>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: Spacing.xl, gap: Spacing.xl, paddingBottom: 60 },
  adminBanner: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radii.md,
    padding: Spacing.md,
    alignItems: 'center',
  },
  adminBannerText: { fontSize: 14, fontWeight: '700', color: Colors.primary },
  section: { gap: Spacing.sm },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  switchLabel: { flex: 1, fontSize: 13.5, color: Colors.textPrimary },
  chipsRow: { flexDirection: 'row', gap: 8 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceMuted,
  },
  chipActive: { backgroundColor: Colors.primary },
  chipText: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary },
  chipTextActive: { color: Colors.surface },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  meta: { flex: 1, gap: 2 },
  name: { fontSize: 14, fontWeight: '700', color: Colors.textPrimary },
  unblockBtn: {
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  unblockText: { fontSize: 12.5, fontWeight: '600', color: Colors.textSecondary },
  reportCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: 6,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statusBadge: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radii.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  statusText: { fontSize: 11, fontWeight: '700', color: Colors.primary },
  input: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  actionBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.sm,
    paddingVertical: 9,
    alignItems: 'center',
  },
  actionBtnText: { fontSize: 13, fontWeight: '700', color: Colors.surface },
  dangerBtn: {
    backgroundColor: '#FEF2F2',
    borderRadius: Radii.sm,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 4,
  },
  dangerText: { fontSize: 13, fontWeight: '700', color: '#DC2626' },
  pressed: { opacity: 0.82 },
});
