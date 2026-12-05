import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAuth } from '@/context/AuthContext';
import {
  deleteAnalysis,
  listAnalyses,
  renameAnalysis,
} from '@/services/historyService';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing, Typography } from '@/theme/tokens';
import { AnalysisRecord } from '@/types/analysis';

export default function HistoryScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const userId = user?.id;

  const [items, setItems] = useState<AnalysisRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const loadHistory = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const data = await listAnalyses(userId);
        setItems(data);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Could not load history.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [userId]
  );

  useFocusEffect(
    useCallback(() => {
      loadHistory(false);
    }, [loadHistory])
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.language.toLowerCase().includes(q) ||
        item.sourceCode.toLowerCase().includes(q)
    );
  }, [items, search]);

  const handleRenameSubmit = async (id: string) => {
    const trimmed = editingTitle.trim();
    if (trimmed) {
      try {
        await renameAnalysis(id, trimmed, user?.id);
        setItems((prev) =>
          prev.map((it) => (it.id === id ? { ...it, title: trimmed } : it))
        );
      } catch (err) {
        Alert.alert(
          'Rename Failed',
          err instanceof Error ? err.message : 'Could not rename analysis.'
        );
      }
    }
    setEditingId(null);
    setEditingTitle('');
  };

  const handleDelete = (id: string, title: string) => {
    Alert.alert('Delete Analysis?', `Remove "${title}" from history?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteAnalysis(id, user?.id);
            setItems((prev) => prev.filter((it) => it.id !== id));
          } catch (err) {
            Alert.alert(
              'Delete Failed',
              err instanceof Error ? err.message : 'Could not delete analysis.'
            );
          }
        },
      },
    ]);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Search Bar */}
      <View
        style={[
          styles.searchBar,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search analyses by title, language, or code..."
          placeholderTextColor={colors.textMuted}
          style={[styles.searchInput, { color: colors.textPrimary }]}
        />
        {search.length > 0 && (
          <Pressable onPress={() => setSearch('')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        )}
      </View>

      {errorMsg && (
        <View
          style={[
            styles.errorBanner,
            { backgroundColor: colors.errorSoft, borderColor: colors.error },
          ]}
        >
          <Text style={[Typography.caption, { color: colors.error }]}>
            {errorMsg}
          </Text>
        </View>
      )}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadHistory(true)}
              tintColor={colors.primary}
            />
          }
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons
                name="folder-open-outline"
                size={38}
                color={colors.primary}
              />
              <Text
                style={[
                  Typography.h2,
                  { color: colors.textPrimary, marginTop: Spacing.md },
                ]}
              >
                {items.length === 0 ? 'No Analyses Yet' : 'No Matching Results'}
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
                {items.length === 0
                  ? 'Tap "Analyse" in the Editor tab to save and inspect your first program.'
                  : 'Try a different search keyword.'}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isEditing = editingId === item.id;

            return (
              <Pressable
                onPress={() => {
                  if (!isEditing) {
                    router.push(`/analysis/${item.id}`);
                  }
                }}
                style={[
                  styles.itemCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.itemHeader}>
                  <View
                    style={[
                      styles.langBadge,
                      { backgroundColor: colors.primarySoft },
                    ]}
                  >
                    <Text
                      style={[styles.langBadgeText, { color: colors.primary }]}
                    >
                      {item.language.toUpperCase()}
                    </Text>
                  </View>

                  <Text
                    style={[Typography.caption, { color: colors.textMuted }]}
                  >
                    {new Date(item.createdAt).toLocaleDateString()} •{' '}
                    {new Date(item.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>

                {isEditing ? (
                  <View style={styles.renameRow}>
                    <TextInput
                      value={editingTitle}
                      onChangeText={setEditingTitle}
                      autoFocus
                      onSubmitEditing={() => handleRenameSubmit(item.id)}
                      style={[
                        styles.renameInput,
                        {
                          color: colors.textPrimary,
                          borderColor: colors.primary,
                        },
                      ]}
                    />
                    <Pressable onPress={() => handleRenameSubmit(item.id)}>
                      <Text
                        style={{ color: colors.primary, fontWeight: '700' }}
                      >
                        Save
                      </Text>
                    </Pressable>
                  </View>
                ) : (
                  <Text
                    numberOfLines={1}
                    style={[
                      Typography.h2,
                      { color: colors.textPrimary, marginTop: Spacing.sm },
                    ]}
                  >
                    {item.title}
                  </Text>
                )}

                <Text
                  numberOfLines={2}
                  style={[
                    styles.codeSnippet,
                    {
                      color: colors.textSecondary,
                      fontFamily: Typography.monoFont,
                    },
                  ]}
                >
                  {item.sourceCode.trim()}
                </Text>

                <View style={styles.itemActions}>
                  <Pressable
                    onPress={() => {
                      setEditingId(item.id);
                      setEditingTitle(item.title);
                    }}
                    style={styles.iconAction}
                  >
                    <Ionicons
                      name="pencil-outline"
                      size={16}
                      color={colors.textSecondary}
                    />
                    <Text
                      style={[
                        Typography.caption,
                        { color: colors.textSecondary },
                      ]}
                    >
                      Rename
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => handleDelete(item.id, item.title)}
                    style={styles.iconAction}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={16}
                      color={colors.error}
                    />
                    <Text
                      style={[Typography.caption, { color: colors.error }]}
                    >
                      Delete
                    </Text>
                  </Pressable>
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: Spacing.lg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    marginBottom: Spacing.md,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 4,
  },
  errorBanner: {
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    marginBottom: Spacing.md,
  },
  listContent: {
    gap: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  emptyCard: {
    padding: Spacing.xl,
    borderRadius: Radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    marginTop: Spacing.xl,
  },
  itemCard: {
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  langBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.sm,
  },
  langBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  renameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  renameInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    fontSize: 15,
  },
  codeSnippet: {
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: Spacing.xs,
  },
  itemActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.lg,
    marginTop: Spacing.md,
  },
  iconAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
