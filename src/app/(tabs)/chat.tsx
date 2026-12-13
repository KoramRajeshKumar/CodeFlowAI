import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChatMessageBubble } from '@/components/chat/ChatMessageBubble';
import { useAuth } from '@/context/AuthContext';
import {
  ChatMessage,
  ChatSession,
  createChatSession,
  deleteChatSession,
  listChatMessages,
  listChatSessions,
  saveChatMessage,
  sendAiChatPrompt,
} from '@/services/chatService';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing, Typography } from '@/theme/tokens';
import { showAlert, showConfirm } from '@/utils/alert';

const STARTER_PROMPTS = [
  'Write a C program to check voting eligibility using ternary operator',
  'Explain recursion in Python with a simple example',
  'What is the difference between RAM and ROM?',
];

export default function AiChatScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const userId = user?.id;

  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const listRef = useRef<FlatList<ChatMessage>>(null);
  const msgSeqRef = useRef(0);

  const loadSessions = useCallback(async () => {
    if (!userId) return;
    try {
      const list = await listChatSessions(userId);
      setSessions(list);
    } catch {
      // Ignore silently if 002_ai_chat.sql hasn't been run yet
    }
  }, [userId]);

  useEffect(() => {
    let active = true;
    if (!userId) return;
    listChatSessions(userId)
      .then((list) => {
        if (active) setSessions(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userId]);

  const handleSelectSession = async (session: ChatSession) => {
    setHistoryOpen(false);
    setActiveSessionId(session.id);
    setErrorBanner(null);
    try {
      const msgs = await listChatMessages(session.id);
      setMessages(msgs);
    } catch (err) {
      showAlert(
        'Load Failed',
        err instanceof Error ? err.message : 'Could not load chat.'
      );
    }
  };

  const handleNewChat = () => {
    setActiveSessionId(null);
    setMessages([]);
    setErrorBanner(null);
    setHistoryOpen(false);
  };

  const handleDeleteSession = (session: ChatSession) => {
    showConfirm(
      'Delete Chat?',
      `Remove "${session.title}" from chat history?`,
      async () => {
        try {
          await deleteChatSession(session.id);
          setSessions((prev) => prev.filter((s) => s.id !== session.id));
          if (activeSessionId === session.id) {
            handleNewChat();
          }
        } catch (err) {
          showAlert(
            'Delete Failed',
            err instanceof Error ? err.message : 'Could not delete chat.'
          );
        }
      },
      'Delete'
    );
  };

  const handleSend = async (promptOverride?: string) => {
    const text = (promptOverride ?? input).trim();
    if (!text || sending) return;

    setErrorBanner(null);
    if (!promptOverride) setInput('');
    setSending(true);

    msgSeqRef.current += 1;
    const userSeq = msgSeqRef.current;
    const optimisticUserMsg: ChatMessage = {
      id: `tmp-u-${userSeq}`,
      sessionId: activeSessionId ?? 'local',
      role: 'user',
      content: text,
      createdAt: '',
    };

    const nextThread = [...messages, optimisticUserMsg];
    setMessages(nextThread);

    try {
      let currentSessionId = activeSessionId;
      if (userId && !currentSessionId) {
        try {
          const created = await createChatSession(userId, text);
          currentSessionId = created.id;
          setActiveSessionId(created.id);
          setSessions((prev) => [created, ...prev]);
        } catch {
          // Chat still works even if DB table isn't migrated yet
        }
      }

      if (userId && currentSessionId) {
        saveChatMessage(currentSessionId, userId, 'user', text).catch(() => {});
      }

      const reply = await sendAiChatPrompt(
        nextThread.map((m) => ({ role: m.role, content: m.content }))
      );

      msgSeqRef.current += 1;
      const aiSeq = msgSeqRef.current;
      const assistantMsg: ChatMessage = {
        id: `tmp-a-${aiSeq}`,
        sessionId: currentSessionId ?? 'local',
        role: 'assistant',
        content: reply,
        createdAt: '',
      };

      setMessages((prev) => [...prev, assistantMsg]);

      if (userId && currentSessionId) {
        saveChatMessage(currentSessionId, userId, 'assistant', reply).catch(
          () => {}
        );
      }

      setTimeout(() => {
        listRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to get AI response.';
      setErrorBanner(msg);
      showAlert('AI Chat Error', msg);
    } finally {
      setSending(false);
    }
  };

  const filteredSessions = sessions.filter((s) =>
    s.title.toLowerCase().includes(historySearch.trim().toLowerCase())
  );

  return (
    <SafeAreaView
      edges={['bottom']}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.innerWrapper}>
          {/* Top Bar */}
          <View
            style={[
              styles.topBar,
              {
                backgroundColor: colors.surface,
                borderBottomColor: colors.border,
              },
            ]}
          >
            <Pressable
              onPress={() => {
                loadSessions();
                setHistoryOpen(true);
              }}
              style={[
                styles.topBtn,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons
                name="time-outline"
                size={16}
                color={colors.textPrimary}
              />
              <Text style={[styles.topBtnText, { color: colors.textPrimary }]}>
                Chats ({sessions.length})
              </Text>
            </Pressable>

            <Pressable
              onPress={handleNewChat}
              style={[styles.topBtn, { backgroundColor: colors.primary }]}
            >
              <Ionicons name="add" size={16} color={colors.primaryText} />
              <Text style={[styles.topBtnText, { color: colors.primaryText }]}>
                New Chat
              </Text>
            </Pressable>
          </View>

          {errorBanner && (
            <View
              style={[
                styles.errorBanner,
                { backgroundColor: colors.errorSoft, borderColor: colors.error },
              ]}
            >
              <Text style={[Typography.caption, { color: colors.error, flex: 1 }]}>
                {errorBanner}
              </Text>
              <Pressable onPress={() => setErrorBanner(null)} hitSlop={8}>
                <Ionicons name="close" size={16} color={colors.error} />
              </Pressable>
            </View>
          )}

          {/* Chat Thread or Starter Prompts */}
          {messages.length === 0 ? (
            <ScrollView
              contentContainerStyle={styles.emptyState}
              showsVerticalScrollIndicator={false}
            >
              <View
                style={[
                  styles.heroIcon,
                  { backgroundColor: colors.primarySoft },
                ]}
              >
                <Ionicons name="sparkles" size={28} color={colors.primary} />
              </View>
              <Text
                style={[
                  Typography.h1,
                  { color: colors.textPrimary, textAlign: 'center' },
                ]}
              >
                Ask CodeFlow AI Anything
              </Text>
              <Text
                style={[
                  Typography.body,
                  {
                    color: colors.textSecondary,
                    textAlign: 'center',
                    marginTop: Spacing.xs,
                  },
                ]}
              >
                Generate programs, debug errors, or ask any academic or general
                question.
              </Text>

              <View style={styles.promptList}>
                {STARTER_PROMPTS.map((p) => (
                  <Pressable
                    key={p}
                    onPress={() => handleSend(p)}
                    style={[
                      styles.promptChip,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[Typography.body, { color: colors.textPrimary }]}
                    >
                      {p}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
          ) : (
            <FlatList
              ref={listRef}
              data={messages}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.messageList}
              renderItem={({ item }) => (
                <ChatMessageBubble role={item.role} content={item.content} />
              )}
              ListFooterComponent={
                sending ? (
                  <View style={styles.thinkingRow}>
                    <ActivityIndicator size="small" color={colors.primary} />
                    <Text
                      style={[
                        Typography.caption,
                        { color: colors.textSecondary },
                      ]}
                    >
                      Thinking...
                    </Text>
                  </View>
                ) : undefined
              }
            />
          )}

          {/* Input Bar */}
          <View
            style={[
              styles.inputBar,
              {
                backgroundColor: colors.surface,
                borderTopColor: colors.border,
              },
            ]}
          >
            <TextInput
              value={input}
              onChangeText={setInput}
              onSubmitEditing={() => handleSend()}
              multiline
              placeholder="Ask anything (code, math, study, general)..."
              placeholderTextColor={colors.textMuted}
              style={[
                styles.textInput,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
            />
            <Pressable
              onPress={() => handleSend()}
              disabled={sending || !input.trim()}
              style={[
                styles.sendBtn,
                {
                  backgroundColor:
                    sending || !input.trim()
                      ? colors.surfaceElevated
                      : colors.primary,
                },
              ]}
            >
              <Ionicons
                name="send"
                size={18}
                color={
                  sending || !input.trim()
                    ? colors.textMuted
                    : colors.primaryText
                }
              />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Cloud Chat History Modal */}
      <Modal
        visible={historyOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setHistoryOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[Typography.h2, { color: colors.textPrimary }]}>
                Chat History
              </Text>
              <Pressable onPress={() => setHistoryOpen(false)} hitSlop={8}>
                <Ionicons name="close" size={22} color={colors.textPrimary} />
              </Pressable>
            </View>

            <TextInput
              value={historySearch}
              onChangeText={setHistorySearch}
              placeholder="Search past chats..."
              placeholderTextColor={colors.textMuted}
              style={[
                styles.searchInput,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
            />

            <FlatList
              data={filteredSessions}
              keyExtractor={(s) => s.id}
              contentContainerStyle={styles.sessionList}
              ListEmptyComponent={
                <Text
                  style={[
                    Typography.body,
                    { color: colors.textMuted, textAlign: 'center', marginTop: Spacing.lg },
                  ]}
                >
                  No saved chats yet.
                </Text>
              }
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => handleSelectSession(item)}
                  style={[
                    styles.sessionRow,
                    {
                      backgroundColor:
                        item.id === activeSessionId
                          ? colors.primarySoft
                          : colors.surfaceElevated,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View style={styles.sessionInfo}>
                    <Text
                      numberOfLines={1}
                      style={[
                        Typography.body,
                        { color: colors.textPrimary, fontWeight: '600' },
                      ]}
                    >
                      {item.title}
                    </Text>
                    <Text
                      style={[Typography.caption, { color: colors.textMuted }]}
                    >
                      {new Date(item.updatedAt).toLocaleDateString()}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => handleDeleteSession(item)}
                    hitSlop={8}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={18}
                      color={colors.error}
                    />
                  </Pressable>
                </Pressable>
              )}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  innerWrapper: {
    flex: 1,
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
  },
  topBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  topBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    margin: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  emptyState: {
    flexGrow: 1,
    padding: Spacing.xl,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroIcon: {
    width: 56,
    height: 56,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  promptList: {
    width: '100%',
    marginTop: Spacing.xl,
    gap: Spacing.sm,
  },
  promptChip: {
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  messageList: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  thinkingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderTopWidth: 1,
  },
  textInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    fontSize: 15,
    maxHeight: 110,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '80%',
    alignSelf: 'center',
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  searchInput: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    fontSize: 14,
  },
  sessionList: {
    gap: Spacing.sm,
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: Spacing.md,
  },
  sessionInfo: {
    flex: 1,
  },
});
