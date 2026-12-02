import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Colors, Radii, Spacing, Typography } from '../../constants/theme';
import {
  deleteTeamMessage,
  editTeamMessage,
  fetchTeamMessages,
  markTeamChatRead,
  PresencePeer,
  sendTeamMessage,
  subscribeToTeamMessages,
  subscribeToTeamPresence,
} from '../../services/chat';
import { pickDocumentAsset, pickImageAsset, uploadToBucket } from '../../services/storage';
import { TeamMessage } from '../../types/collaboration';

interface Props {
  teamId: string;
  userId: string;
  onRead?: () => void;
}

/**
 * Real-time Team Chat module inside the Team Workspace.
 */
export function WorkspaceChat({ teamId, userId, onRead }: Props) {
  const [messages, setMessages] = useState<TeamMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<TeamMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<TeamMessage | null>(null);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [onlinePeers, setOnlinePeers] = useState<PresencePeer[]>([]);
  const presenceRef = useRef<{ setTyping: (v: boolean) => void } | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const listRef = useRef<FlatList<TeamMessage>>(null);

  const loadMessages = useCallback(async () => {
    const res = await fetchTeamMessages(teamId);
    if (res.error) {
      setErrorMsg(res.error);
    } else {
      setErrorMsg(null);
      setMessages(res.data);
      await markTeamChatRead(teamId, userId);
      onRead?.();
    }
    setLoading(false);
  }, [teamId, userId, onRead]);

  useEffect(() => {
    setLoading(true);
    loadMessages();
    const unsub = subscribeToTeamMessages(teamId, () => {
      loadMessages();
    });
    const presence = subscribeToTeamPresence({
      teamId,
      userId,
      fullName: 'Teammate',
      onSync: (peers) => setOnlinePeers(peers),
    });
    presenceRef.current = presence;
    return () => {
      unsub();
      presence.unsubscribe();
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    };
  }, [teamId, userId, loadMessages]);

  const handleSend = async () => {
    const trimmed = text.trim();
    const cleanLink = linkUrl.trim();
    if (!trimmed && !cleanLink) return;

    setSending(true);
    if (editingMsg) {
      const res = await editTeamMessage(editingMsg.id, trimmed);
      setSending(false);
      if (res.error) {
        Alert.alert('Error', res.error);
        return;
      }
      setEditingMsg(null);
      setText('');
      loadMessages();
      return;
    }

    const res = await sendTeamMessage({
      teamId,
      senderId: userId,
      content: trimmed || cleanLink,
      replyToId: replyTo?.id ?? null,
      attachmentUrl: cleanLink,
      attachmentName: cleanLink ? 'Shared link' : '',
    });
    setSending(false);

    if (res.error) {
      Alert.alert('Could not send', res.error);
      return;
    }

    setText('');
    setReplyTo(null);
    setLinkUrl('');
    setShowLinkInput(false);
    if (res.data) {
      setMessages((prev) =>
        prev.some((m) => m.id === res.data!.id) ? prev : [...prev, res.data!]
      );
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    }
  };

  const handleMessageActions = (msg: TeamMessage) => {
    if (msg.deleted_at) return;
    const isMine = msg.sender_id === userId;
    const options: Array<{ text: string; style?: 'cancel' | 'destructive'; onPress?: () => void }> = [
      {
        text: 'Reply',
        onPress: () => {
          setEditingMsg(null);
          setReplyTo(msg);
        },
      },
    ];
    if (isMine) {
      options.push({
        text: 'Edit',
        onPress: () => {
          setReplyTo(null);
          setEditingMsg(msg);
          setText(msg.content);
        },
      });
      options.push({
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteTeamMessage(msg.id);
          if (res.error) Alert.alert('Error', res.error);
          else loadMessages();
        },
      });
    }
    options.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert('Message Options', undefined, options);
  };

  const msgById = new Map(messages.map((m) => [m.id, m]));

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={Typography.body}>Loading team chat…</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 92 : 0}
    >
      {errorMsg ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{errorMsg}</Text>
        </View>
      ) : null}

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        renderItem={({ item }) => {
          const isMine = item.sender_id === userId;
          const isDeleted = Boolean(item.deleted_at);
          const replied = item.reply_to_id ? msgById.get(item.reply_to_id) : undefined;
          const timeLabel = new Date(item.created_at).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          });

          return (
            <Pressable
              onLongPress={() => handleMessageActions(item)}
              onPress={() => handleMessageActions(item)}
              style={[styles.msgRow, isMine ? styles.msgRowMine : styles.msgRowOther]}
            >
              {!isMine && (
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {(item.sender_name ?? '?').slice(0, 2).toUpperCase()}
                  </Text>
                </View>
              )}

              <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleOther]}>
                {!isMine && (
                  <Text style={styles.senderName}>{item.sender_name ?? 'Teammate'}</Text>
                )}

                {replied && (
                  <View style={[styles.replyBox, isMine && styles.replyBoxMine]}>
                    <Text style={[styles.replyAuthor, isMine && styles.replyAuthorMine]}>
                      {replied.sender_name ?? 'Teammate'}
                    </Text>
                    <Text
                      style={[styles.replySnippet, isMine && styles.replySnippetMine]}
                      numberOfLines={1}
                    >
                      {replied.deleted_at ? 'Message deleted' : replied.content}
                    </Text>
                  </View>
                )}

                <Text
                  style={[
                    styles.msgText,
                    isMine && styles.msgTextMine,
                    isDeleted && styles.deletedText,
                  ]}
                >
                  {isDeleted ? 'This message was deleted' : item.content}
                </Text>

                {!isDeleted && item.attachment_url ? (
                  <Pressable
                    onPress={() => Linking.openURL(item.attachment_url).catch(() => {})}
                    style={[styles.linkPill, isMine && styles.linkPillMine]}
                  >
                    <Text
                      style={[styles.linkPillText, isMine && styles.linkPillTextMine]}
                      numberOfLines={1}
                    >
                      🔗 {item.attachment_url}
                    </Text>
                  </Pressable>
                ) : null}

                <View style={styles.metaLine}>
                  {item.edited_at && !isDeleted ? (
                    <Text style={[styles.timeText, isMine && styles.timeTextMine]}>
                      edited ·{' '}
                    </Text>
                  ) : null}
                  <Text style={[styles.timeText, isMine && styles.timeTextMine]}>
                    {timeLabel}
                  </Text>
                </View>
              </View>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyIcon}>💬</Text>
            <Text style={Typography.sectionTitle}>Start the Conversation</Text>
            <Text style={[Typography.body, styles.centered]}>
              Send a message to coordinate tasks, share links, and plan with your team.
            </Text>
          </View>
        }
      />

      {/* Reply / Edit Banner */}
      {(replyTo || editingMsg) && (
        <View style={styles.contextBanner}>
          <View style={styles.contextMeta}>
            <Text style={styles.contextLabel}>
              {editingMsg
                ? 'Editing message'
                : `Replying to ${replyTo?.sender_name ?? 'Teammate'}`}
            </Text>
            <Text style={Typography.caption} numberOfLines={1}>
              {editingMsg ? editingMsg.content : replyTo?.content}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              setReplyTo(null);
              setEditingMsg(null);
              if (editingMsg) setText('');
            }}
          >
            <Text style={styles.contextClose}>✕</Text>
          </Pressable>
        </View>
      )}

      {/* Optional link input */}
      {showLinkInput && !editingMsg && (
        <View style={styles.linkInputRow}>
          <TextInput
            style={styles.linkInput}
            placeholder="Paste URL (GitHub, Figma, Drive, Docs)…"
            placeholderTextColor={Colors.textMuted}
            value={linkUrl}
            onChangeText={setLinkUrl}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
      )}

      {onlinePeers.length > 0 && (
        <View style={{ backgroundColor: Colors.surface, paddingHorizontal: Spacing.lg, paddingVertical: 5, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border }}>
          <Text style={Typography.caption}>
            🟢 {onlinePeers.length} online
            {(() => {
              const typing = onlinePeers.filter((p) => p.isTyping && p.userId !== userId);
              return typing.length > 0
                ? ` · ${typing.map((p) => p.fullName).join(', ')} typing…`
                : '';
            })()}
          </Text>
        </View>
      )}

      {/* Composer */}
      <View style={styles.composer}>
        {!editingMsg && (
          <>
            <Pressable
              onPress={() => {
                Alert.alert('Attach to Chat', 'Choose what to share with the team:', [
                  {
                    text: '🖼 Photo / Screenshot',
                    onPress: async () => {
                      const picked = await pickImageAsset({ allowsEditing: false });
                      if (picked.error) return Alert.alert('Permission needed', picked.error);
                      if (!picked.asset) return;
                      setSending(true);
                      const clean = picked.asset.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
                      const up = await uploadToBucket({
                        bucket: 'team-files',
                        path: `${teamId}/chat_${Date.now()}_${clean}`,
                        uri: picked.asset.uri,
                        mimeType: picked.asset.mimeType,
                      });
                      if (up.publicUrl) {
                        await sendTeamMessage({
                          teamId,
                          senderId: userId,
                          content: text.trim() || `Shared image: ${picked.asset.fileName}`,
                          attachmentUrl: up.publicUrl,
                          attachmentName: picked.asset.fileName,
                        });
                        setText('');
                        loadMessages();
                      } else if (up.error) {
                        Alert.alert('Upload failed', up.error);
                      }
                      setSending(false);
                    },
                  },
                  {
                    text: '📄 Document / File',
                    onPress: async () => {
                      const picked = await pickDocumentAsset();
                      if (picked.error) return Alert.alert('Error', picked.error);
                      if (!picked.asset) return;
                      setSending(true);
                      const clean = picked.asset.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
                      const up = await uploadToBucket({
                        bucket: 'team-files',
                        path: `${teamId}/chat_${Date.now()}_${clean}`,
                        uri: picked.asset.uri,
                        mimeType: picked.asset.mimeType,
                      });
                      if (up.publicUrl) {
                        await sendTeamMessage({
                          teamId,
                          senderId: userId,
                          content: text.trim() || `Shared file: ${picked.asset.fileName}`,
                          attachmentUrl: up.publicUrl,
                          attachmentName: picked.asset.fileName,
                        });
                        setText('');
                        loadMessages();
                      } else if (up.error) {
                        Alert.alert('Upload failed', up.error);
                      }
                      setSending(false);
                    },
                  },
                  { text: 'Cancel', style: 'cancel' },
                ]);
              }}
              accessibilityRole="button"
              style={styles.attachBtn}
            >
              <Text style={styles.attachBtnText}>📎</Text>
            </Pressable>
            <Pressable
              onPress={() => setShowLinkInput((v) => !v)}
              accessibilityRole="button"
              style={[styles.attachBtn, showLinkInput && styles.attachBtnActive]}
            >
              <Text style={styles.attachBtnText}>🔗</Text>
            </Pressable>
          </>
        )}

        <TextInput
          style={styles.input}
          placeholder={editingMsg ? 'Edit your message…' : 'Message team…'}
          placeholderTextColor={Colors.textMuted}
          value={text}
          onChangeText={(val) => {
            setText(val);
            presenceRef.current?.setTyping(val.trim().length > 0);
            if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
            typingTimerRef.current = setTimeout(() => {
              presenceRef.current?.setTyping(false);
            }, 2500);
          }}
          multiline
          maxLength={2000}
        />

        <Pressable
          onPress={handleSend}
          disabled={sending || (!text.trim() && !linkUrl.trim())}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.sendBtn,
            (sending || (!text.trim() && !linkUrl.trim())) && styles.sendBtnDisabled,
            pressed && styles.pressed,
          ]}
        >
          {sending ? (
            <ActivityIndicator size="small" color={Colors.surface} />
          ) : (
            <Text style={styles.sendBtnText}>{editingMsg ? 'Save' : 'Send'}</Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  errorBanner: { backgroundColor: '#FEF2F2', padding: Spacing.sm, alignItems: 'center' },
  errorText: { fontSize: 12.5, color: '#991B1B' },
  listContent: { padding: Spacing.lg, gap: Spacing.sm, flexGrow: 1 },
  msgRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, maxWidth: '86%' },
  msgRowMine: { alignSelf: 'flex-end' },
  msgRowOther: { alignSelf: 'flex-start' },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: Radii.full,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 11, fontWeight: '700', color: Colors.primary },
  bubble: {
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    gap: 4,
    maxWidth: '100%',
  },
  bubbleMine: { backgroundColor: Colors.primary, borderBottomRightRadius: 4 },
  bubbleOther: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderBottomLeftRadius: 4,
  },
  senderName: { fontSize: 11.5, fontWeight: '700', color: Colors.primary },
  replyBox: {
    borderLeftWidth: 2,
    borderLeftColor: Colors.primary,
    paddingLeft: 8,
    marginBottom: 2,
  },
  replyBoxMine: { borderLeftColor: 'rgba(255,255,255,0.65)' },
  replyAuthor: { fontSize: 11, fontWeight: '700', color: Colors.primary },
  replyAuthorMine: { color: '#DBEAFE' },
  replySnippet: { fontSize: 11.5, color: Colors.textSecondary },
  replySnippetMine: { color: 'rgba(255,255,255,0.85)' },
  msgText: { fontSize: 14.5, color: Colors.textPrimary, lineHeight: 20 },
  msgTextMine: { color: Colors.surface },
  deletedText: { fontStyle: 'italic', opacity: 0.7 },
  linkPill: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginTop: 2,
  },
  linkPillMine: { backgroundColor: 'rgba(255,255,255,0.18)' },
  linkPillText: { fontSize: 12, color: Colors.primary, fontWeight: '600' },
  linkPillTextMine: { color: Colors.surface },
  metaLine: { flexDirection: 'row', justifyContent: 'flex-end' },
  timeText: { fontSize: 10, color: Colors.textMuted },
  timeTextMine: { color: 'rgba(255,255,255,0.75)' },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: Spacing.xl,
    gap: Spacing.sm,
  },
  emptyIcon: { fontSize: 40 },
  centered: { textAlign: 'center' },
  contextBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
    gap: Spacing.sm,
  },
  contextMeta: { flex: 1 },
  contextLabel: { fontSize: 11.5, fontWeight: '700', color: Colors.primary },
  contextClose: { fontSize: 16, fontWeight: '700', color: Colors.primary, padding: 4 },
  linkInputRow: {
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  linkInput: {
    backgroundColor: Colors.background,
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  attachBtn: {
    width: 38,
    height: 38,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachBtnActive: { backgroundColor: Colors.primarySoft },
  attachBtnText: { fontSize: 16 },
  input: {
    flex: 1,
    minHeight: 38,
    maxHeight: 110,
    backgroundColor: Colors.background,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    fontSize: 14.5,
    color: Colors.textPrimary,
  },
  sendBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.md,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: { opacity: 0.45 },
  sendBtnText: { color: Colors.surface, fontSize: 13.5, fontWeight: '700' },
  pressed: { opacity: 0.82 },
});
