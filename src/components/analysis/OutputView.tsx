import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing, Typography } from '@/theme/tokens';
import { ExecutionResult } from '@/types/analysis';

export function OutputView({ execution }: { execution: ExecutionResult | null }) {
  const { colors } = useTheme();

  if (!execution) {
    return (
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[Typography.body, { color: colors.textMuted }]}>
          No execution output available yet.
        </Text>
      </View>
    );
  }

  const hasError =
    Boolean(execution.stderr) ||
    Boolean(execution.compileOutput) ||
    execution.timedOut;

  return (
    <View style={styles.stack}>
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[Typography.caption, { color: colors.textSecondary }]}>
          EXECUTION STATUS
        </Text>
        <Text
          style={[
            Typography.h2,
            {
              color: hasError ? colors.error : colors.success,
              marginTop: Spacing.xs,
            },
          ]}
        >
          {execution.timedOut
            ? 'Execution Timed Out'
            : hasError
              ? `Failed (Exit ${execution.exitCode ?? '?'})`
              : `Success (Exit ${execution.exitCode ?? 0}) • ${execution.executionTimeMs ?? 0} ms`}
        </Text>
      </View>

      {execution.compileOutput ? (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.errorSoft, borderColor: colors.error },
          ]}
        >
          <Text style={[Typography.caption, { color: colors.error }]}>
            COMPILER OUTPUT
          </Text>
          <Text
            style={[
              styles.mono,
              { color: colors.error, fontFamily: Typography.monoFont },
            ]}
          >
            {execution.compileOutput}
          </Text>
        </View>
      ) : null}

      {execution.stderr ? (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.errorSoft, borderColor: colors.error },
          ]}
        >
          <Text style={[Typography.caption, { color: colors.error }]}>
            RUNTIME ERROR (STDERR)
          </Text>
          <Text
            style={[
              styles.mono,
              { color: colors.error, fontFamily: Typography.monoFont },
            ]}
          >
            {execution.stderr}
          </Text>
        </View>
      ) : null}

      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.editorBackground,
            borderColor: colors.border,
          },
        ]}
      >
        <Text style={[Typography.caption, { color: colors.textSecondary }]}>
          STANDARD OUTPUT (STDOUT)
        </Text>
        <Text
          style={[
            styles.mono,
            {
              color: execution.stdout ? colors.textPrimary : colors.textMuted,
              fontFamily: Typography.monoFont,
            },
          ]}
        >
          {execution.stdout || '(No output printed)'}
        </Text>
      </View>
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
  mono: {
    marginTop: Spacing.sm,
    fontSize: 13.5,
    lineHeight: 20,
  },
});
