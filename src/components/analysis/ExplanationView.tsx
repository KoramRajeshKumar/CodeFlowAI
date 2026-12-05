import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing, Typography } from '@/theme/tokens';
import { CodeExplanation, LogicalErrorItem } from '@/types/analysis';

interface ExplanationViewProps {
  explanation: CodeExplanation | null;
  logicalErrors: LogicalErrorItem[];
}

export function ExplanationView({
  explanation,
  logicalErrors,
}: ExplanationViewProps) {
  const { colors } = useTheme();

  if (!explanation) {
    return (
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[Typography.body, { color: colors.textMuted }]}>
          No explanation generated yet.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.stack}>
      {/* Overall Summary */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[Typography.caption, { color: colors.textSecondary }]}>
          OVERALL LOGIC
        </Text>
        <Text
          style={[
            Typography.body,
            { color: colors.textPrimary, marginTop: Spacing.xs },
          ]}
        >
          {explanation.summary}
        </Text>
      </View>

      {/* Logical Error Analysis */}
      {logicalErrors.length > 0 && (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text
            style={[
              Typography.caption,
              { color: colors.textSecondary, marginBottom: Spacing.sm },
            ]}
          >
            LOGICAL ERROR ANALYSIS
          </Text>
          <View style={styles.list}>
            {logicalErrors.map((item, idx) => {
              const bg =
                item.severity === 'error'
                  ? colors.errorSoft
                  : item.severity === 'warning'
                    ? colors.warningSoft
                    : colors.primarySoft;
              const fg =
                item.severity === 'error'
                  ? colors.error
                  : item.severity === 'warning'
                    ? colors.warning
                    : colors.primary;

              return (
                <View
                  key={`${idx}-${item.description}`}
                  style={[styles.noticeBox, { backgroundColor: bg }]}
                >
                  <Text style={[styles.noticeTitle, { color: fg }]}>
                    {item.line ? `Line ${item.line}: ` : ''}
                    {item.description}
                  </Text>
                  <Text
                    style={[
                      Typography.caption,
                      { color: colors.textSecondary, marginTop: Spacing.xs },
                    ]}
                  >
                    Suggestion: {item.suggestion}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      )}

      {/* Important Variables */}
      {explanation.importantVariables.length > 0 && (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text
            style={[
              Typography.caption,
              { color: colors.textSecondary, marginBottom: Spacing.sm },
            ]}
          >
            IMPORTANT VARIABLES
          </Text>
          <View style={styles.list}>
            {explanation.importantVariables.map((v) => (
              <View key={v.name} style={styles.kvRow}>
                <Text
                  style={[
                    styles.codeBadge,
                    {
                      backgroundColor: colors.primarySoft,
                      color: colors.primary,
                      fontFamily: Typography.monoFont,
                    },
                  ]}
                >
                  {v.name}
                </Text>
                <Text
                  style={[
                    Typography.body,
                    { color: colors.textPrimary, flex: 1 },
                  ]}
                >
                  {v.role}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Operators Used */}
      {explanation.operatorsUsed.length > 0 && (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text
            style={[
              Typography.caption,
              { color: colors.textSecondary, marginBottom: Spacing.sm },
            ]}
          >
            OPERATORS USED
          </Text>
          <View style={styles.list}>
            {explanation.operatorsUsed.map((op) => (
              <View key={op.operator} style={styles.kvRow}>
                <Text
                  style={[
                    styles.codeBadge,
                    {
                      backgroundColor: colors.surfaceElevated,
                      color: colors.textPrimary,
                      fontFamily: Typography.monoFont,
                    },
                  ]}
                >
                  {op.operator}
                </Text>
                <Text
                  style={[
                    Typography.body,
                    { color: colors.textPrimary, flex: 1 },
                  ]}
                >
                  {op.meaning}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Line-by-Line Explanation */}
      {explanation.lineByLine.length > 0 && (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text
            style={[
              Typography.caption,
              { color: colors.textSecondary, marginBottom: Spacing.sm },
            ]}
          >
            LINE-BY-LINE EXPLANATION
          </Text>
          <View style={styles.list}>
            {explanation.lineByLine.map((line) => (
              <View
                key={`${line.line}-${line.code}`}
                style={[
                  styles.lineBox,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.lineCode,
                    {
                      color: colors.primary,
                      fontFamily: Typography.monoFont,
                    },
                  ]}
                >
                  L{line.line}: {line.code.trim()}
                </Text>
                <Text
                  style={[
                    Typography.body,
                    { color: colors.textPrimary, marginTop: 4 },
                  ]}
                >
                  {line.explanation}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.md },
  card: {
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  list: { gap: Spacing.sm },
  noticeBox: {
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
  noticeTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  kvRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  codeBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.sm,
    fontSize: 13,
    fontWeight: '700',
    minWidth: 44,
    textAlign: 'center',
  },
  lineBox: {
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  lineCode: {
    fontSize: 12.5,
    fontWeight: '600',
  },
});
