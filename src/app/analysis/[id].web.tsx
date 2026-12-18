import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { WebAnalysisTabs } from '@/components/web/WebAnalysisTabs.web';
import { useAuth } from '@/context/AuthContext';
import { setPendingEditorDraft } from '@/services/editorDraftStore';
import { getAnalysisById } from '@/services/historyService';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing, Typography } from '@/theme/tokens';
import { AnalysisRecord } from '@/types/analysis';

export default function WebAnalysisDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { user } = useAuth();

  const [record, setRecord] = useState<AnalysisRecord | null>(null);
  const [loading, setLoading] = useState(Boolean(id));

  useEffect(() => {
    let active = true;
    if (!id) return;

    getAnalysisById(id, user?.id)
      .then((res) => {
        if (active) setRecord(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, user?.id]);

  if (loading) {
    return (
      <View
        style={[styles.center, { backgroundColor: colors.background }]}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!record) {
    return (
      <View
        style={[styles.center, { backgroundColor: colors.background }]}
      >
        <Text style={[Typography.h2, { color: colors.textPrimary }]}>
          Analysis not found
        </Text>
        <Pressable
          onPress={() => router.replace('/(tabs)')}
          style={[styles.btn, { backgroundColor: colors.primary, marginTop: Spacing.md }]}
        >
          <Text style={{ color: colors.primaryText, fontWeight: '700' }}>
            Back to Code Studio
          </Text>
        </Pressable>
      </View>
    );
  }

  const handleLoadInEditor = () => {
    setPendingEditorDraft({
      language: record.language,
      sourceCode: record.sourceCode,
      stdin: record.stdin,
    });
    router.replace('/(tabs)');
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <View style={styles.headerLeft}>
          <Pressable
            onPress={() => router.back()}
            style={[
              styles.iconBtn,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}
          >
            <Ionicons name="arrow-back" size={16} color={colors.textPrimary} />
          </Pressable>
          <Text
            numberOfLines={1}
            style={[Typography.h2, { color: colors.textPrimary, flex: 1 }]}
          >
            {record.title}
          </Text>
          <View style={[styles.langPill, { backgroundColor: colors.primarySoft }]}>
            <Text style={[styles.langText, { color: colors.primary }]}>
              {record.language.toUpperCase()}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={handleLoadInEditor}
          style={[styles.btn, { backgroundColor: colors.primary }]}
        >
          <Ionicons name="code-slash" size={14} color={colors.primaryText} />
          <Text style={{ color: colors.primaryText, fontWeight: '700', fontSize: 13 }}>
            Open in Editor
          </Text>
        </Pressable>
      </View>

      <View style={styles.content}>
        <WebAnalysisTabs record={record} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, minHeight: 0 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    gap: Spacing.md,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  iconBtn: {
    padding: 8,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  langPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  langText: {
    fontSize: 11,
    fontWeight: '700',
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.md,
  },
  content: {
    flex: 1,
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
  },
});
