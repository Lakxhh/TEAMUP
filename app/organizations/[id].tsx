import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '../../src/constants/theme';
import { useAuth } from '../../src/hooks/useAuth';
import {
  fetchOrganizationDetail,
  linkTeamToOrganization,
  OrganizationDetail,
} from '../../src/services/organizations';
import { fetchMyTeams } from '../../src/services/teams';
import { MyTeam } from '../../src/types/teams';

export default function OrganizationDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [detail, setDetail] = useState<OrganizationDetail | null>(null);
  const [myTeams, setMyTeams] = useState<MyTeam[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    const [dRes, tRes] = await Promise.all([
      fetchOrganizationDetail(id),
      user ? fetchMyTeams() : Promise.resolve({ data: [], error: null }),
    ]);
    if (!dRes.error) setDetail(dRes.data);
    if (!tRes.error) setMyTeams(tRes.data);
    setLoading(false);
  }, [id, user]);

  useEffect(() => {
    load();
  }, [load]);

  const handleLinkTeam = () => {
    if (!detail) return;
    const owned = myTeams.filter((t) => t.my_role === 'owner' || t.my_role === 'admin');
    if (owned.length === 0) {
      Alert.alert('No Eligible Team', 'Create a team first to link it to this organization.');
      return;
    }
    Alert.alert('Link Team to Organization', 'Select a team:', [
      ...owned.slice(0, 5).map((t) => ({
        text: t.name,
        onPress: async () => {
          const res = await linkTeamToOrganization(t.id, detail.org.id);
          if (res.error) Alert.alert('Error', res.error);
          else load();
        },
      })),
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  if (loading || !detail) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <Text style={styles.badge}>
            {detail.org.org_type.toUpperCase()} · Invite Code: {detail.org.invite_code}
          </Text>
          <Text style={Typography.pageTitle}>{detail.org.name}</Text>
          {detail.org.domain ? (
            <Text style={Typography.caption}>Domain: {detail.org.domain}</Text>
          ) : null}
          {detail.org.description ? (
            <Text style={Typography.body}>{detail.org.description}</Text>
          ) : null}

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>{detail.members.length}</Text>
              <Text style={Typography.caption}>Members</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>{detail.teams.length}</Text>
              <Text style={Typography.caption}>Linked Teams</Text>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={Typography.sectionTitle}>Organization Teams</Text>
            <Pressable onPress={handleLinkTeam}>
              <Text style={styles.linkText}>+ Link Team</Text>
            </Pressable>
          </View>
          {detail.teams.length === 0 ? (
            <Text style={Typography.caption}>No teams linked to this organization yet.</Text>
          ) : (
            detail.teams.map((t) => (
              <Pressable
                key={t.id}
                onPress={() =>
                  router.push({ pathname: '/teams/[id]', params: { id: t.id } })
                }
                style={styles.rowItem}
              >
                <Text style={styles.itemTitle}>{t.name}</Text>
                <Text style={Typography.caption}>
                  {t.category} · {t.status}
                </Text>
              </Pressable>
            ))
          )}
        </View>

        <View style={styles.card}>
          <Text style={Typography.sectionTitle}>Members ({detail.members.length})</Text>
          {detail.members.map((m) => (
            <Pressable
              key={m.user_id}
              onPress={() =>
                router.push({ pathname: '/discover/[id]', params: { id: m.user_id } })
              }
              style={styles.rowItem}
            >
              <Text style={styles.itemTitle}>{m.full_name}</Text>
              <Text style={Typography.caption}>
                {m.role}
                {m.profile_role ? ` · ${m.profile_role}` : ''}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: Spacing.xl, gap: Spacing.md, paddingBottom: 60 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  badge: { fontSize: 12, fontWeight: '700', color: Colors.primary },
  statsRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  statBox: {
    flex: 1,
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.md,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statVal: { fontSize: 20, fontWeight: '800', color: Colors.primary },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  linkText: { fontSize: 13, fontWeight: '700', color: Colors.primary },
  rowItem: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: 8,
    gap: 2,
  },
  itemTitle: { fontSize: 14.5, fontWeight: '700', color: Colors.textPrimary },
});
