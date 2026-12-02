import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Colors, Radii, Spacing, Typography } from '../../constants/theme';
import {
  addTeamFile,
  deleteTeamFile,
  fetchTeamFiles,
  uploadAndAddTeamFile,
} from '../../services/files';
import { pickDocumentAsset } from '../../services/storage';
import { TeamFile } from '../../types/collaboration';
import { TeamRole } from '../../types/teams';

const DEFAULT_FOLDERS = ['All', 'General', 'Design', 'Docs', 'Code', 'Presentations'];

interface Props {
  teamId: string;
  userId: string;
  myRole: TeamRole | null;
}

/**
 * Shared Project Files & Document Links module (Stage F).
 */
export function WorkspaceFiles({ teamId, userId, myRole }: Props) {
  const [files, setFiles] = useState<TeamFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [folderFilter, setFolderFilter] = useState('All');

  const [showAdd, setShowAdd] = useState(false);
  const [fileName, setFileName] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [folder, setFolder] = useState('General');
  const [saving, setSaving] = useState(false);

  const isAdmin = myRole === 'owner' || myRole === 'admin';

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetchTeamFiles(teamId);
    if (!res.error) setFiles(res.data);
    setLoading(false);
  }, [teamId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async () => {
    if (!fileName.trim() || !fileUrl.trim()) {
      Alert.alert('Missing fields', 'Enter both a file name and a URL/link.');
      return;
    }
    setSaving(true);
    const res = await addTeamFile({
      teamId,
      uploadedBy: userId,
      folder,
      fileName,
      fileUrl,
    });
    setSaving(false);
    if (res.error) Alert.alert('Error', res.error);
    else {
      setFileName('');
      setFileUrl('');
      setFolder('General');
      setShowAdd(false);
      load();
    }
  };

  const folders = Array.from(new Set([...DEFAULT_FOLDERS, ...files.map((f) => f.folder)]));
  const visible =
    folderFilter === 'All' ? files : files.filter((f) => f.folder === folderFilter);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.topRow}>
          <Text style={Typography.sectionTitle}>Project Files ({visible.length})</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Pressable
              onPress={async () => {
                const picked = await pickDocumentAsset();
                if (picked.error) {
                  Alert.alert('Error', picked.error);
                  return;
                }
                if (!picked.asset) return;
                setSaving(true);
                const res = await uploadAndAddTeamFile({
                  teamId,
                  uploadedBy: userId,
                  folder: folderFilter === 'All' ? 'General' : folderFilter,
                  asset: picked.asset,
                });
                setSaving(false);
                if (res.error) Alert.alert('Upload failed', res.error);
                else load();
              }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}
            >
              <Text style={styles.addBtnText}>⬆ Upload</Text>
            </Pressable>
            <Pressable
              onPress={() => setShowAdd(true)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}
            >
              <Text style={styles.addBtnText}>+ Link</Text>
            </Pressable>
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.folderRow}>
          {folders.map((f) => {
            const active = folderFilter === f;
            return (
              <Pressable
                key={f}
                onPress={() => setFolderFilter(f)}
                style={[styles.folderPill, active && styles.folderPillActive]}
              >
                <Text style={[styles.folderText, active && styles.folderTextActive]}>
                  {f === 'All' ? 'All' : `📁 ${f}`}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {visible.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>📁</Text>
            <Text style={Typography.sectionTitle}>No Files Shared Yet</Text>
            <Text style={[Typography.body, styles.centered]}>
              Share Google Drive docs, Figma designs, GitHub repos, or project assets organized by folder.
            </Text>
          </View>
        ) : (
          visible.map((item) => {
            const canDelete = isAdmin || item.uploaded_by === userId;
            return (
              <View key={item.id} style={styles.fileCard}>
                <View style={styles.fileIconBox}>
                  <Text style={styles.fileIcon}>📄</Text>
                </View>
                <View style={styles.fileMeta}>
                  <Text style={styles.fileName} numberOfLines={1}>
                    {item.file_name}
                  </Text>
                  <Text style={Typography.caption}>
                    📁 {item.folder} · {item.uploader_name} ·{' '}
                    {new Date(item.created_at).toLocaleDateString()}
                  </Text>
                </View>
                <Pressable
                  onPress={() =>
                    item.file_url
                      ? Linking.openURL(item.file_url).catch(() =>
                          Alert.alert('Invalid URL', 'Could not open this link.')
                        )
                      : undefined
                  }
                  style={styles.openBtn}
                >
                  <Text style={styles.openBtnText}>Open</Text>
                </Pressable>
                {canDelete && (
                  <Pressable
                    onPress={() =>
                      Alert.alert('Remove File', `Delete "${item.file_name}"?`, [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete',
                          style: 'destructive',
                          onPress: async () => {
                            await deleteTeamFile(item.id);
                            load();
                          },
                        },
                      ])
                    }
                    style={styles.delBtn}
                  >
                    <Text style={styles.delText}>✕</Text>
                  </Pressable>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal visible={showAdd} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalWrap}>
          <View style={styles.modalHeader}>
            <Text style={Typography.sectionTitle}>Share Project File</Text>
            <Pressable onPress={() => setShowAdd(false)}>
              <Text style={styles.closeText}>Cancel</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
            <View style={styles.field}>
              <Text style={styles.label}>File Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Architecture Diagram, Pitch Deck"
                placeholderTextColor={Colors.textMuted}
                value={fileName}
                onChangeText={setFileName}
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>File / Document URL *</Text>
              <TextInput
                style={styles.input}
                placeholder="https://drive.google.com/… or figma.com/…"
                placeholderTextColor={Colors.textMuted}
                value={fileUrl}
                onChangeText={setFileUrl}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Folder</Text>
              <View style={styles.chipsWrap}>
                {DEFAULT_FOLDERS.filter((f) => f !== 'All').map((f) => {
                  const active = folder === f;
                  return (
                    <Pressable
                      key={f}
                      onPress={() => setFolder(f)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{f}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <Pressable
              onPress={handleAdd}
              disabled={saving}
              style={({ pressed }) => [styles.submitBtn, pressed && styles.pressed]}
            >
              {saving ? (
                <ActivityIndicator color={Colors.surface} />
              ) : (
                <Text style={styles.submitBtnText}>Share with Team</Text>
              )}
            </Pressable>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: Spacing.xl, gap: Spacing.md, paddingBottom: 80 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  addBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  addBtnText: { color: Colors.surface, fontSize: 12.5, fontWeight: '700' },
  folderRow: { gap: 8 },
  folderPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceMuted,
  },
  folderPillActive: { backgroundColor: Colors.primary },
  folderText: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary },
  folderTextActive: { color: Colors.surface },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xxl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emptyIcon: { fontSize: 36 },
  centered: { textAlign: 'center' },
  fileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  fileIconBox: {
    width: 38,
    height: 38,
    borderRadius: Radii.sm,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileIcon: { fontSize: 18 },
  fileMeta: { flex: 1, gap: 2 },
  fileName: { fontSize: 14, fontWeight: '700', color: Colors.textPrimary },
  openBtn: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  openBtnText: { fontSize: 12, fontWeight: '700', color: Colors.primary },
  delBtn: { paddingHorizontal: 6, paddingVertical: 6 },
  delText: { fontSize: 14, fontWeight: '700', color: '#B91C1C' },
  modalWrap: { flex: 1, backgroundColor: Colors.background },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.lg,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  closeText: { fontSize: 15, fontWeight: '600', color: Colors.primary },
  modalBody: { padding: Spacing.xl, gap: Spacing.md },
  field: { gap: 6 },
  label: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary, textTransform: 'uppercase' },
  input: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipActive: { backgroundColor: Colors.primarySoft, borderColor: Colors.primary },
  chipText: { fontSize: 12.5, fontWeight: '600', color: Colors.textSecondary },
  chipTextActive: { color: Colors.primary },
  submitBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  submitBtnText: { color: Colors.surface, fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.82 },
});
