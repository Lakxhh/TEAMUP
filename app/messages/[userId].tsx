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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '../../src/constants/theme';
import { useAuth } from '../../src/hooks/useAuth';
import {
  fetchDirectMessages,
  markDirectMessagesRead,
  sendDirectMessage,
  subscribeToDirectMessages,
} from '../../src/services/chat';
import { buildInstantMeetingUrl } from '../../src/services/meetings';
import { DirectMessage } from '../../src/types/collaboration';

export default function DirectMessageScreen() {
  const { userId: peerId, name } = useLocalSearchParams<{ userId: string; name?: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const listRef = useRef<FlatList<DirectMessage>>(null);

  const load = useCallback(async () => {
    if (!user || !peerId) return;
    const res = await fetchDirectMessages(user.id, peerId);
    if (!res.error) {
      setMessages(res.data);
      await markDirectMessagesRead(user.id, peerId);
    }
    setLoading(false);
  }, [user, peerId]);

  useEffect(() => {
    load();
    if (!user) return;
    const unsub = subscribeToDirectMessages(user.id, () => {
      load();
    });
    return unsub;
  }, [load, user]);

  const handleSend = async () => {
    if (!user || !peerId) return;
    const trimmed = text.trim();
    if (!trimmed) return;
    setSending(true);
    const res = await sendDirectMessage(user.id, peerId, trimmed);
    setSending(false);
    if (res.error) {
      Alert.alert('Error', res.error);
      return;
    }
    setText('');
    if (res.data) {
      setMessages((prev) =>
        prev.some((m) => m.id === res.data!.id) ? prev : [...prev, res.data!]
      );
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    }
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.center}>
          <Text style={Typography.body}>Sign in to view messages.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 92 : 0}
      >
        <View style={styles.peerBanner}>
          <Pressable
            onPress={() => router.push({ pathname: '/discover/[id]', params: { id: peerId } })}
            style={{ flex: 1 }}
          >
            <Text style={styles.peerBannerText}>
              {name || 'Teammate'} · Profile ›
            </Text>
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable
              onPress={async () => {
                const url = buildInstantMeetingUrl(`${user.id}-${peerId}`);
                await sendDirectMessage(user.id, peerId, `🎙 Audio Call started: ${url}`);
                Linking.openURL(url).catch(() => {});
              }}
              style={{ backgroundColor: Colors.surface, borderRadius: Radii.full, paddingHorizontal: 10, paddingVertical: 4 }}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: Colors.primary }}>🎙 Call</Text>
            </Pressable>
            <Pressable
              onPress={async () => {
                const url = buildInstantMeetingUrl(`${user.id}-${peerId}`);
                await sendDirectMessage(user.id, peerId, `📹 Video Call started: ${url}`);
                Linking.openURL(url).catch(() => {});
              }}
              style={{ backgroundColor: Colors.surface, borderRadius: Radii.full, paddingHorizontal: 10, paddingVertical: 4 }}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: Colors.primary }}>📹 Video</Text>
            </Pressable>
          </View>
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={Colors.primary} />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
            renderItem={({ item }) => {
              const isMine = item.sender_id === user.id;
              const timeLabel = new Date(item.created_at).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              });
              return (
                <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleOther]}>
                  <Text style={[styles.msgText, isMine && styles.msgTextMine]}>
                    {item.content}
                  </Text>
                  <Text style={[styles.timeText, isMine && styles.timeTextMine]}>
                    {timeLabel}
                    {isMine && item.read_at ? ' · Read' : ''}
                  </Text>
                </View>
              );
            }}
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <Text style={Typography.sectionTitle}>Say Hello!</Text>
                <Text style={[Typography.body, styles.centered]}>
                  Start a direct conversation with {name || 'your teammate'}.
                </Text>
              </View>
            }
          />
        )}

        <View style={styles.composer}>
          <TextInput
            style={styles.input}
            placeholder="Write a message…"
            placeholderTextColor={Colors.textMuted}
            value={text}
            onChangeText={setText}
            multiline
            maxLength={2000}
          />
          <Pressable
            onPress={handleSend}
            disabled={sending || !text.trim()}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.sendBtn,
              (sending || !text.trim()) && styles.sendBtnDisabled,
              pressed && styles.pressed,
            ]}
          >
            {sending ? (
              <ActivityIndicator size="small" color={Colors.surface} />
            ) : (
              <Text style={styles.sendBtnText}>Send</Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  peerBanner: {
    flexDirection: 'row',
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  peerBannerText: { fontSize: 12.5, fontWeight: '600', color: Colors.primary },
  listContent: { padding: Spacing.lg, gap: Spacing.sm, flexGrow: 1 },
  bubble: {
    maxWidth: '80%',
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    gap: 4,
  },
  bubbleMine: {
    alignSelf: 'flex-end',
    backgroundColor: Colors.primary,
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderBottomLeftRadius: 4,
  },
  msgText: { fontSize: 14.5, color: Colors.textPrimary, lineHeight: 20 },
  msgTextMine: { color: Colors.surface },
  timeText: { fontSize: 10, color: Colors.textMuted, alignSelf: 'flex-end' },
  timeTextMine: { color: 'rgba(255,255,255,0.75)' },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: Spacing.xs,
  },
  centered: { textAlign: 'center' },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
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
