import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '../../src/constants/theme';
import { useAuth } from '../../src/hooks/useAuth';
import {
  createOrganization,
  fetchMyOrganizations,
  joinOrganizationByCode,
  ORG_TYPES,
  Organization,
  OrganizationType,
} from '../../src/services/organizations';

export default function OrganizationsListScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [orgType, setOrgType] = useState<OrganizationType>('university');
  const [domain, setDomain] = useState('');
  const [desc, setDesc] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const res = await fetchMyOrganizations(user.id);
    if (!res.error) setOrgs(res.data);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async () => {
    if (!user || name.trim().length < 2) {
      Alert.alert('Invalid name', 'Organization name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    const res = await createOrganization({
      ownerId: user.id,
      name,
      orgType,
      domain,
      description: desc,
    });
    setSaving(false);
    if (res.error) Alert.alert('Error', res.error);
    else {
      setShowCreate(false);
      setName('');
      setDomain('');
      setDesc('');
      load();
    }
  };

  const handleJoin = async () => {
    if (!inviteCode.trim()) return;
    const res = await joinOrganizationByCode(inviteCode);
    if (res.error) Alert.alert('Cannot join', res.error);
    else {
      setInviteCode('');
      Alert.alert('Joined!', 'You joined the organization workspace.');
      load();
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Join with Invite Code</Text>
          <View style={styles.joinRow}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Enter 8-char invite code…"
              value={inviteCode}
              onChangeText={setInviteCode}
              autoCapitalize="none"
            />
            <Pressable onPress={handleJoin} style={styles.joinBtn}>
              <Text style={styles.primaryBtnText}>Join</Text>
            </Pressable>
          </View>
        </View>

        <Pressable onPress={() => setShowCreate(true)} style={styles.primaryBtn}>
          <Text style={styles.primaryBtnText}>+ Create Organization Workspace</Text>
        </Pressable>

        {loading ? (
          <ActivityIndicator size="large" color={Colors.primary} />
        ) : orgs.length === 0 ? (
          <View style={styles.card}>
            <Text style={Typography.sectionTitle}>No Organizations Yet</Text>
            <Text style={Typography.body}>
              Create a workspace for your university, student club, incubator, or company to manage multiple teams.
            </Text>
          </View>
        ) : (
          orgs.map((o) => {
            const meta = ORG_TYPES.find((t) => t.value === o.org_type);
            return (
              <Pressable
                key={o.id}
                onPress={() =>
                  router.push({ pathname: '/organizations/[id]', params: { id: o.id } })
                }
                style={styles.card}
              >
                <View style={styles.rowBetween}>
                  <Text style={styles.badge}>
                    {meta?.emoji} {meta?.label} · {o.my_role}
                  </Text>
                  <Text style={Typography.caption}>Code: {o.invite_code}</Text>
                </View>
                <Text style={styles.title}>{o.name}</Text>
                {o.description ? <Text style={Typography.body}>{o.description}</Text> : null}
              </Pressable>
            );
          })
        )}
      </ScrollView>

      <Modal visible={showCreate} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalWrap}>
          <View style={styles.modalHeader}>
            <Text style={Typography.sectionTitle}>New Organization</Text>
            <Pressable onPress={() => setShowCreate(false)}>
              <Text style={styles.closeText}>Cancel</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <Text style={styles.sectionLabel}>Organization Name *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. IIT Innovation Hub"
              value={name}
              onChangeText={setName}
            />

            <Text style={styles.sectionLabel}>Type</Text>
            <View style={styles.chipsWrap}>
              {ORG_TYPES.map((t) => (
                <Pressable
                  key={t.value}
                  onPress={() => setOrgType(t.value)}
                  style={[styles.chip, orgType === t.value && styles.chipActive]}
                >
                  <Text style={[styles.chipText, orgType === t.value && styles.chipTextActive]}>
                    {t.emoji} {t.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.sectionLabel}>Official Domain (optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. university.edu"
              value={domain}
              onChangeText={setDomain}
              autoCapitalize="none"
            />

            <Text style={styles.sectionLabel}>Description</Text>
            <TextInput
              style={[styles.input, { minHeight: 80 }]}
              placeholder="Mission, cohorts, or community overview…"
              value={desc}
              onChangeText={setDesc}
              multiline
              textAlignVertical="top"
            />

            <Pressable onPress={handleCreate} disabled={saving} style={styles.primaryBtn}>
              {saving ? (
                <ActivityIndicator color={Colors.surface} />
              ) : (
                <Text style={styles.primaryBtnText}>Create Organization</Text>
              )}
            </Pressable>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: Spacing.xl, gap: Spacing.md, paddingBottom: 60 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  joinRow: { flexDirection: 'row', gap: 8 },
  input: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  joinBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  primaryBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: { fontSize: 14, fontWeight: '700', color: Colors.surface },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badge: { fontSize: 12, fontWeight: '700', color: Colors.primary },
  title: { fontSize: 17, fontWeight: '700', color: Colors.textPrimary },
  modalWrap: { flex: 1, backgroundColor: Colors.background },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.xl,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  closeText: { fontSize: 15, fontWeight: '600', color: Colors.primary },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceMuted,
  },
  chipActive: { backgroundColor: Colors.primary },
  chipText: { fontSize: 12.5, fontWeight: '600', color: Colors.textSecondary },
  chipTextActive: { color: Colors.surface },
});
