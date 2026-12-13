import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing, Typography } from '@/theme/tokens';
import { ExecutionResult } from '@/types/analysis';

interface WebTerminalPanelProps {
  stdin: string;
  onChangeStdin: (text: string) => void;
  onSubmitInput: () => void;
  onClearOutput: () => void;
  execution: ExecutionResult | null;
  lastRunStdin: string;
  isRunning: boolean;
  awaitingInput: boolean;
  promptLabel: string;
}

export function WebTerminalPanel({
  stdin,
  onChangeStdin,
  onSubmitInput,
  onClearOutput,
  execution,
  lastRunStdin,
  isRunning,
  awaitingInput,
  promptLabel,
}: WebTerminalPanelProps) {
  const { colors } = useTheme();
  const [copied, setCopied] = useState(false);

  const hasError =
    Boolean(execution?.stderr) ||
    Boolean(execution?.compileOutput) ||
    Boolean(execution?.timedOut);

  const fullOutputText = [
    execution?.compileOutput,
    execution?.stderr,
    execution?.stdout,
  ]
    .filter(Boolean)
    .join('\n');

  const handleCopyOutput = async () => {
    if (!fullOutputText) return;
    await Clipboard.setStringAsync(fullOutputText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: '#18181B', borderColor: '#2E2E32' },
      ]}
    >
      {/* Terminal Toolbar */}
      <View style={styles.header}>
        <View style={styles.titleGroup}>
          <Ionicons name="terminal-outline" size={15} color="#A1A1AA" />
          <Text style={styles.headerTitle}>TERMINAL & OUTPUT</Text>

          {awaitingInput ? (
            <View style={[styles.badge, { backgroundColor: '#1E3A8A' }]}>
              <Text style={[styles.badgeText, { color: '#93C5FD' }]}>
                Waiting for input
              </Text>
            </View>
          ) : execution ? (
            <View
              style={[
                styles.badge,
                { backgroundColor: hasError ? '#450A0A' : '#064E3B' },
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  { color: hasError ? '#FCA5A5' : '#6EE7B7' },
                ]}
              >
                {execution.timedOut
                  ? 'Timed Out'
                  : hasError
                    ? `Exit ${execution.exitCode ?? 1}`
                    : `Exit 0 • ${execution.executionTimeMs ?? 0}ms`}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.actions}>
          {fullOutputText.length > 0 && (
            <Pressable onPress={handleCopyOutput} style={styles.toolBtn}>
              <Ionicons
                name={copied ? 'checkmark' : 'copy-outline'}
                size={13}
                color={copied ? '#6EE7B7' : '#D4D4D8'}
              />
              <Text
                style={[
                  styles.toolText,
                  copied ? { color: '#6EE7B7' } : undefined,
                ]}
              >
                {copied ? 'Copied' : 'Copy Output'}
              </Text>
            </Pressable>
          )}

          <Pressable onPress={onClearOutput} style={styles.toolBtn}>
            <Ionicons name="trash-outline" size={13} color="#A1A1AA" />
            <Text style={styles.toolText}>Clear Output</Text>
          </Pressable>
        </View>
      </View>

      {/* Output Stream */}
      <ScrollView style={styles.outputScroll} nestedScrollEnabled>
        {isRunning ? (
          <Text style={styles.mutedMono}>Executing in isolated sandbox...</Text>
        ) : awaitingInput ? (
          <View style={styles.interactiveBox}>
            <Text style={styles.stdoutMono}>
              {promptLabel || 'Enter program input:'}
            </Text>
            <Text style={styles.hintMono}>
              Type your input in the STDIN box below and press Enter (or click
              Send) to continue.
            </Text>
          </View>
        ) : execution ? (
          <View style={styles.outputStack}>
            {execution.compileOutput ? (
              <View style={styles.errorBlock}>
                <Text style={styles.errorHeading}>COMPILATION ERROR</Text>
                <Text selectable style={styles.errorMono}>
                  {execution.compileOutput}
                </Text>
              </View>
            ) : null}

            {execution.stderr ? (
              <View style={styles.errorBlock}>
                <Text style={styles.errorHeading}>RUNTIME ERROR</Text>
                <Text selectable style={styles.errorMono}>
                  {execution.stderr}
                </Text>
              </View>
            ) : null}

            {lastRunStdin.trim().length > 0 && (
              <Text style={styles.stdinEcho}>
                {`[stdin] ${lastRunStdin.trim()}`}
              </Text>
            )}

            {execution.stdout ? (
              <Text selectable style={styles.stdoutMono}>
                {execution.stdout}
              </Text>
            ) : !execution.stderr && !execution.compileOutput ? (
              <Text style={styles.mutedMono}>
                (Program finished with no output)
              </Text>
            ) : null}
          </View>
        ) : (
          <Text style={styles.mutedMono}>
            Click &quot;Run&quot; to execute your code or &quot;Analyse&quot;
            for step-by-step algorithm, flowchart, dry run & error insights.
          </Text>
        )}
      </ScrollView>

      {/* Input (STDIN) Bar */}
      <View style={styles.stdinBar}>
        <Text style={styles.stdinLabel}>STDIN</Text>
        <TextInput
          value={stdin}
          onChangeText={onChangeStdin}
          onSubmitEditing={onSubmitInput}
          placeholder="Enter program input (e.g. 101 Rahul 92.5) and press Enter..."
          placeholderTextColor="#71717A"
          autoCapitalize="none"
          autoCorrect={false}
          style={[
            styles.stdinInput,
            { fontFamily: Typography.monoFont },
          ]}
        />
        <Pressable
          onPress={onSubmitInput}
          disabled={isRunning}
          style={[styles.runStdinBtn, { backgroundColor: colors.primary }]}
        >
          <Ionicons name="return-down-back" size={14} color={colors.primaryText} />
          <Text style={[styles.runStdinText, { color: colors.primaryText }]}>
            Send
          </Text>
        </Pressable>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#27272A',
    borderBottomWidth: 1,
    borderBottomColor: '#3F3F46',
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    flexWrap: 'wrap',
    gap: 8,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    color: '#D4D4D8',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 5,
    backgroundColor: '#3F3F46',
  },
  toolText: {
    color: '#E4E4E7',
    fontSize: 11.5,
    fontWeight: '600',
  },
  outputScroll: {
    minHeight: 110,
    maxHeight: 200,
    padding: Spacing.md,
  },
  outputStack: {
    gap: Spacing.sm,
  },
  interactiveBox: {
    gap: 4,
  },
  errorBlock: {
    backgroundColor: '#2A1215',
    borderLeftWidth: 3,
    borderLeftColor: '#EF4444',
    padding: 8,
    borderRadius: 4,
    gap: 4,
  },
  errorHeading: {
    color: '#FCA5A5',
    fontSize: 11,
    fontWeight: '700',
  },
  errorMono: {
    color: '#FECACA',
    fontSize: 13,
    lineHeight: 19,
    fontFamily: 'monospace',
  },
  stdinEcho: {
    color: '#93C5FD',
    fontSize: 13,
    fontFamily: 'monospace',
  },
  stdoutMono: {
    color: '#F4F4F5',
    fontSize: 13.5,
    lineHeight: 20,
    fontFamily: 'monospace',
  },
  mutedMono: {
    color: '#71717A',
    fontSize: 13,
    lineHeight: 19,
    fontFamily: 'monospace',
  },
  hintMono: {
    color: '#93C5FD',
    fontSize: 12.5,
    fontFamily: 'monospace',
  },
  stdinBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#27272A',
    borderTopWidth: 1,
    borderTopColor: '#3F3F46',
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
  },
  stdinLabel: {
    color: '#A1A1AA',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  stdinInput: {
    flex: 1,
    color: '#F4F4F5',
    fontSize: 13,
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: '#3F3F46',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  runStdinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  runStdinText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
