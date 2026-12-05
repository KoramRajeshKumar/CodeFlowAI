import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlgorithmView } from '@/components/analysis/AlgorithmView';
import { DryRunView } from '@/components/analysis/DryRunView';
import { ExplanationView } from '@/components/analysis/ExplanationView';
import { FlowchartViewer } from '@/components/analysis/FlowchartViewer';
import { OutputView } from '@/components/analysis/OutputView';
import { useAuth } from '@/context/AuthContext';
import { setPendingEditorDraft } from '@/services/editorDraftStore';
import { getAnalysisById } from '@/services/historyService';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing, Typography } from '@/theme/tokens';
import { AnalysisRecord } from '@/types/analysis';

type AnalysisTab = 'output' | 'algorithm' | 'flowchart' | 'dryrun' | 'explain';

const TABS: { id: AnalysisTab; label: string }[] = [
  { id: 'output', label: 'Output' },
  { id: 'algorithm', label: 'Algorithm' },
  { id: 'flowchart', label: 'Flowchart' },
  { id: 'dryrun', label: 'Dry Run' },
  { id: 'explain', label: 'Explain' },
];

export default function AnalysisDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<AnalysisTab>('output');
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

  const handleLoadInEditor = () => {
    if (!record) return;
    setPendingEditorDraft({
      language: record.language,
      sourceCode: record.sourceCode,
      stdin: record.stdin,
    });
    router.replace('/(tabs)');
  };

  if (loading) {
    return (
      <View
        style={[
          styles.emptyContainer,
          { backgroundColor: colors.background },
        ]}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!record) {
    return (
      <View
        style={[
          styles.emptyContainer,
          { backgroundColor: colors.background },
        ]}
      >
        <Text style={[Typography.h2, { color: colors.textPrimary }]}>
          Analysis not found
        </Text>
        <Text
          style={[
            Typography.body,
            { color: colors.textSecondary, marginTop: Spacing.xs },
          ]}
        >
          Run &quot;Analyse&quot; from the Editor tab to generate a new
          analysis.
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaView
      edges={['bottom']}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      {/* Header Summary */}
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <View style={styles.titleRow}>
          <Text
            numberOfLines={1}
            style={[Typography.h2, { color: colors.textPrimary, flex: 1 }]}
          >
            {record.title}
          </Text>
          <View
            style={[styles.langPill, { backgroundColor: colors.primarySoft }]}
          >
            <Text style={[styles.langPillText, { color: colors.primary }]}>
              {record.language.toUpperCase()}
            </Text>
          </View>
          <Pressable
            onPress={handleLoadInEditor}
            style={[
              styles.reopenBtn,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
              },
            ]}
          >
            <Ionicons name="code-slash" size={14} color={colors.primary} />
            <Text style={[styles.reopenText, { color: colors.primary }]}>
              Edit
            </Text>
          </Pressable>
        </View>

        {/* Horizontal Tab Strip */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabStrip}
        >
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => setActiveTab(tab.id)}
                style={[
                  styles.tabButton,
                  {
                    backgroundColor: active
                      ? colors.primary
                      : colors.surfaceElevated,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.tabText,
                    {
                      color: active ? colors.primaryText : colors.textPrimary,
                    },
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Tab Body */}
      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        {activeTab === 'output' && (
          <OutputView execution={record.execution} />
        )}
        {activeTab === 'algorithm' && (
          <AlgorithmView steps={record.algorithm} />
        )}
        {activeTab === 'flowchart' && (
          <FlowchartViewer
            flowchart={record.flowchart}
            title={record.title}
          />
        )}
        {activeTab === 'dryrun' && <DryRunView dryRun={record.dryRun} />}
        {activeTab === 'explain' && (
          <ExplanationView
            explanation={record.explanation}
            logicalErrors={record.logicalErrors}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  emptyContainer: {
    flex: 1,
    padding: Spacing.xl,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    gap: Spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  langPill: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  langPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  reopenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  reopenText: {
    fontSize: 12,
    fontWeight: '700',
  },
  tabStrip: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  tabButton: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
  },
  body: {
    padding: Spacing.lg,
  },
});
