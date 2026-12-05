import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing, Typography } from '@/theme/tokens';
import { ExecutionResult } from '@/types/analysis';

interface ConsolePanelProps {
  stdin: string;
  onChangeStdin: (text: string) => void;
  onSubmitInput: () => void;
  onClearTerminal: () => void;
  execution: ExecutionResult | null;
  lastRunStdin: string;
  isRunning: boolean;
  awaitingInput: boolean;
  promptLabel: string;
}

/**
 * Formats stdout so that if a prompt appears (e.g. "Enter an alphabet: ")
 * and the user entered stdin ("a"), it renders inline like a real VS Code terminal.
 */
function formatInteractiveStdout(
  stdout: string,
  lastRunStdin: string,
  promptLabel: string
): string {
  const input = lastRunStdin.trim();
  if (!input || !stdout) return stdout;

  const trimmedPrompt = promptLabel.trim();
  if (trimmedPrompt && stdout.includes(trimmedPrompt)) {
    return stdout.replace(trimmedPrompt, `${trimmedPrompt} ${input}\n`);
  }
  return `> ${input}\n${stdout}`;
}

export function ConsolePanel({
  stdin,
  onChangeStdin,
  onSubmitInput,
  onClearTerminal,
  execution,
  lastRunStdin,
  isRunning,
  awaitingInput,
  promptLabel,
}: ConsolePanelProps) {
  const { colors } = useTheme();

  const hasError =
    Boolean(execution?.stderr) ||
    Boolean(execution?.compileOutput) ||
    Boolean(execution?.timedOut);

  const formattedStdout = execution?.stdout
    ? formatInteractiveStdout(execution.stdout, lastRunStdin, promptLabel)
    : '';

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.editorBackground, borderColor: colors.border },
      ]}
    >
      {/* Unified Terminal Header */}
      <View
        style={[
          styles.headerRow,
          {
            backgroundColor: colors.surfaceElevated,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View style={styles.titleGroup}>
          <Ionicons
            name="terminal-outline"
            size={15}
            color={colors.textSecondary}
          />
          <Text style={[styles.headerTitle, { color: colors.textSecondary }]}>
            TERMINAL
          </Text>
        </View>

        <View style={styles.rightGroup}>
          {awaitingInput ? (
            <View
              style={[
                styles.statusPill,
                { backgroundColor: colors.primarySoft },
              ]}
            >
              <Text style={[styles.statusText, { color: colors.primary }]}>
                Waiting for input
              </Text>
            </View>
          ) : execution ? (
            <View
              style={[
                styles.statusPill,
                {
                  backgroundColor: hasError
                    ? colors.errorSoft
                    : colors.successSoft,
                },
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  { color: hasError ? colors.error : colors.success },
                ]}
              >
                {execution.timedOut
                  ? 'Timed Out'
                  : hasError
                    ? 'Error'
                    : `Exit 0 • ${execution.executionTimeMs ?? 0}ms`}
              </Text>
            </View>
          ) : null}

          {(execution || awaitingInput || stdin.length > 0) && (
            <Pressable onPress={onClearTerminal} hitSlop={8}>
              <Text style={[Typography.caption, { color: colors.textMuted }]}>
                Clear
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* Terminal Body */}
      <View style={styles.body}>
        {isRunning ? (
          <Text
            style={[
              styles.monoBlock,
              { color: colors.textSecondary, fontFamily: Typography.monoFont },
            ]}
          >
            Running program...
          </Text>
        ) : awaitingInput ? (
          <View style={styles.interactiveLine}>
            <Text
              style={[
                styles.monoBlock,
                { color: colors.textPrimary, fontFamily: Typography.monoFont },
              ]}
            >
              {promptLabel || 'Enter input:'}
            </Text>
            <View style={styles.inlineInputRow}>
              <TextInput
                value={stdin}
                onChangeText={onChangeStdin}
                onSubmitEditing={onSubmitInput}
                returnKeyType="done"
                autoFocus
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="type here & press Enter"
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.inlineInput,
                  {
                    color: colors.primary,
                    borderBottomColor: colors.primary,
                    fontFamily: Typography.monoFont,
                  },
                ]}
              />
              <Pressable
                onPress={onSubmitInput}
                style={[styles.enterBtn, { backgroundColor: colors.primary }]}
              >
                <Ionicons
                  name="return-down-back"
                  size={15}
                  color={colors.primaryText}
                />
              </Pressable>
            </View>
          </View>
        ) : execution ? (
          <View style={styles.outputStack}>
            {execution.compileOutput ? (
              <Text
                style={[
                  styles.monoBlock,
                  { color: colors.error, fontFamily: Typography.monoFont },
                ]}
              >
                {execution.compileOutput}
              </Text>
            ) : null}

            {execution.stderr ? (
              <Text
                style={[
                  styles.monoBlock,
                  { color: colors.error, fontFamily: Typography.monoFont },
                ]}
              >
                {execution.stderr}
              </Text>
            ) : null}

            {formattedStdout ? (
              <Text
                style={[
                  styles.monoBlock,
                  {
                    color: colors.textPrimary,
                    fontFamily: Typography.monoFont,
                  },
                ]}
              >
                {formattedStdout}
              </Text>
            ) : !execution.stderr && !execution.compileOutput ? (
              <Text style={[Typography.body, { color: colors.textMuted }]}>
                (Program finished with no output)
              </Text>
            ) : null}
          </View>
        ) : (
          <Text style={[Typography.caption, { color: colors.textMuted }]}>
            Tap &quot;Run&quot; to execute in the terminal. If your program uses
            scanf / input(), the terminal will pause and ask for input.
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  statusPill: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  body: {
    padding: Spacing.md,
    minHeight: 110,
  },
  outputStack: {
    gap: Spacing.xs,
  },
  monoBlock: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  interactiveLine: {
    gap: Spacing.sm,
  },
  inlineInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  inlineInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    borderBottomWidth: 1.5,
    paddingVertical: 4,
  },
  enterBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
