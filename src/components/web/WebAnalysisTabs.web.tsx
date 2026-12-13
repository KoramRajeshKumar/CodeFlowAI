import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Print from 'expo-print';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AlgorithmView } from '@/components/analysis/AlgorithmView';
import { DryRunView } from '@/components/analysis/DryRunView';
import { ExplanationView } from '@/components/analysis/ExplanationView';
import { OutputView } from '@/components/analysis/OutputView';
import { WebFlowchartViewer } from '@/components/web/WebFlowchartViewer.web';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing, Typography } from '@/theme/tokens';
import { AnalysisRecord, LogicalErrorItem } from '@/types/analysis';
import { showAlert } from '@/utils/alert';
import { buildFullLabReportHtml } from '@/utils/labReportPdf.web';

export type WebAnalysisTabId =
  | 'output'
  | 'algorithm'
  | 'flowchart'
  | 'dryrun'
  | 'explanation'
  | 'errors';

const WEB_TABS: {
  id: WebAnalysisTabId;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { id: 'output', label: 'Output', icon: 'terminal-outline' },
  { id: 'algorithm', label: 'Algorithm', icon: 'list-outline' },
  { id: 'flowchart', label: 'Flowchart', icon: 'git-network-outline' },
  { id: 'dryrun', label: 'Dry Run', icon: 'grid-outline' },
  { id: 'explanation', label: 'Code Explanation', icon: 'book-outline' },
  { id: 'errors', label: 'Error Analysis', icon: 'bug-outline' },
];

function ErrorAnalysisView({ errors }: { errors: LogicalErrorItem[] }) {
  const { colors } = useTheme();
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  if (errors.length === 0) {
    return (
      <View
        style={[
          styles.card,
          { backgroundColor: colors.successSoft, borderColor: colors.success },
        ]}
      >
        <Text style={[Typography.h2, { color: colors.success }]}>
          No Errors Detected
        </Text>
        <Text
          style={[
            Typography.body,
            { color: colors.textPrimary, marginTop: Spacing.xs },
          ]}
        >
          Your program compiled and executed without syntax, runtime, or logical
          errors.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.stack}>
      {errors.map((item, idx) => {
        const isErr = item.severity === 'error';
        const isWarn = item.severity === 'warning';
        const accent = isErr
          ? colors.error
          : isWarn
            ? colors.warning
            : colors.success;
        const soft = isErr
          ? colors.errorSoft
          : isWarn
            ? colors.warningSoft
            : colors.successSoft;

        return (
          <View
            key={`${idx}-${item.description}`}
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {/* Header Badge + Line */}
            <View style={styles.errorHeader}>
              <View style={[styles.sevBadge, { backgroundColor: soft }]}>
                <Text style={[styles.sevText, { color: accent }]}>
                  {item.severity.toUpperCase()}
                </Text>
              </View>
              {item.line ? (
                <Text
                  style={[
                    Typography.caption,
                    { color: colors.primary, fontWeight: '700' },
                  ]}
                >
                  Line {item.line}
                </Text>
              ) : null}
            </View>

            {/* Error Identification */}
            <Text
              style={[
                Typography.h2,
                { color: colors.textPrimary, marginTop: Spacing.sm },
              ]}
            >
              {item.description}
            </Text>

            {/* Why It Occurred */}
            {item.whyOccurred ? (
              <View style={styles.subSection}>
                <Text style={[styles.subTitle, { color: colors.textSecondary }]}>
                  WHY THIS OCCURRED
                </Text>
                <Text style={[Typography.body, { color: colors.textPrimary }]}>
                  {item.whyOccurred}
                </Text>
              </View>
            ) : null}

            {/* Suggested Correction */}
            <View style={styles.subSection}>
              <Text style={[styles.subTitle, { color: colors.textSecondary }]}>
                SUGGESTED CORRECTION
              </Text>
              <Text style={[Typography.body, { color: colors.textPrimary }]}>
                {item.suggestion}
              </Text>
            </View>

            {/* Corrected Code (never overwrites original editor) */}
            {item.correctedCode ? (
              <View style={styles.subSection}>
                <View style={styles.correctedHeader}>
                  <Text
                    style={[styles.subTitle, { color: colors.textSecondary }]}
                  >
                    CORRECTED CODE
                  </Text>
                  <Pressable
                    onPress={async () => {
                      await Clipboard.setStringAsync(item.correctedCode ?? '');
                      setCopiedIdx(idx);
                      setTimeout(() => setCopiedIdx(null), 1600);
                    }}
                    style={[
                      styles.copyBtn,
                      {
                        backgroundColor: colors.primarySoft,
                        borderColor: colors.primary,
                      },
                    ]}
                  >
                    <Ionicons
                      name={copiedIdx === idx ? 'checkmark' : 'copy-outline'}
                      size={13}
                      color={colors.primary}
                    />
                    <Text
                      style={{
                        color: colors.primary,
                        fontSize: 12,
                        fontWeight: '700',
                      }}
                    >
                      {copiedIdx === idx ? 'Copied' : 'Copy Code'}
                    </Text>
                  </Pressable>
                </View>

                <View
                  style={[
                    styles.codeBox,
                    {
                      backgroundColor: '#1E1E1E',
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text
                    selectable
                    style={[
                      styles.monoCode,
                      { fontFamily: Typography.monoFont },
                    ]}
                  >
                    {item.correctedCode}
                  </Text>
                </View>
              </View>
            ) : null}

            {/* Concept Explanation */}
            {item.conceptExplanation ? (
              <View
                style={[
                  styles.conceptBox,
                  {
                    backgroundColor: colors.primarySoft,
                    borderColor: colors.primary,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.subTitle,
                    { color: colors.primary, marginBottom: 4 },
                  ]}
                >
                  PROGRAMMING CONCEPT
                </Text>
                <Text style={[Typography.body, { color: colors.textPrimary }]}>
                  {item.conceptExplanation}
                </Text>
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

export function WebAnalysisTabs({
  record,
  initialTab = 'output',
}: {
  record: AnalysisRecord;
  initialTab?: WebAnalysisTabId;
}) {
  const { colors } = useTheme();
  const [activeTab, setActiveTab] = useState<WebAnalysisTabId>(initialTab);
  const [printingReport, setPrintingReport] = useState(false);

  const errorCount = record.logicalErrors.filter(
    (e) => e.severity !== 'info'
  ).length;

  const handleExportFullReport = async () => {
    setPrintingReport(true);
    try {
      const html = buildFullLabReportHtml(record);
      await Print.printAsync({ html });
    } catch (err) {
      showAlert(
        'PDF Export Failed',
        err instanceof Error ? err.message : 'Could not export lab report.'
      );
    } finally {
      setPrintingReport(false);
    }
  };

  return (
    <View style={styles.wrapper}>
      {/* 6-Tab Strip + Full Report PDF */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[
          styles.tabBar,
          { borderBottomColor: colors.border, backgroundColor: colors.surface },
        ]}
      >
        {WEB_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => setActiveTab(tab.id)}
              style={[
                styles.tabBtn,
                {
                  backgroundColor: active
                    ? colors.primary
                    : colors.surfaceElevated,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Ionicons
                name={tab.icon}
                size={14}
                color={active ? colors.primaryText : colors.textSecondary}
              />
              <Text
                style={[
                  styles.tabLabel,
                  { color: active ? colors.primaryText : colors.textPrimary },
                ]}
              >
                {tab.label}
              </Text>
              {tab.id === 'errors' && errorCount > 0 && (
                <View
                  style={[
                    styles.countBadge,
                    {
                      backgroundColor: active
                        ? colors.primaryText
                        : colors.error,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: '700',
                      color: active ? colors.primary : '#FFFFFF',
                    }}
                  >
                    {errorCount}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}

        <Pressable
          onPress={handleExportFullReport}
          disabled={printingReport}
          style={[
            styles.tabBtn,
            {
              backgroundColor: colors.primarySoft,
              borderColor: colors.primary,
            },
          ]}
        >
          <Ionicons name="download-outline" size={14} color={colors.primary} />
          <Text style={[styles.tabLabel, { color: colors.primary }]}>
            {printingReport ? 'Preparing...' : 'Lab Report PDF'}
          </Text>
        </Pressable>
      </ScrollView>

      {/* Active Tab Content */}
      <ScrollView
        style={styles.bodyScroll}
        contentContainerStyle={styles.bodyContent}
      >
        {activeTab === 'output' && <OutputView execution={record.execution} />}
        {activeTab === 'algorithm' && (
          <AlgorithmView steps={record.algorithm} />
        )}
        {activeTab === 'flowchart' && (
          <WebFlowchartViewer
            flowchart={record.flowchart}
            title={record.title}
          />
        )}
        {activeTab === 'dryrun' && <DryRunView dryRun={record.dryRun} />}
        {activeTab === 'explanation' && (
          <ExplanationView
            explanation={record.explanation}
            logicalErrors={[]}
          />
        )}
        {activeTab === 'errors' && (
          <ErrorAnalysisView errors={record.logicalErrors} />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
  },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  tabLabel: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  countBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: Radius.full,
  },
  bodyScroll: {
    flex: 1,
  },
  bodyContent: {
    padding: Spacing.md,
  },
  stack: {
    gap: Spacing.md,
  },
  card: {
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  errorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  sevBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
  },
  sevText: {
    fontSize: 11,
    fontWeight: '700',
  },
  subSection: {
    marginTop: Spacing.md,
    gap: 4,
  },
  subTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  correctedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  codeBox: {
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.md,
  },
  monoCode: {
    color: '#D4D4D4',
    fontSize: 13,
    lineHeight: 19,
  },
  conceptBox: {
    marginTop: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
});
