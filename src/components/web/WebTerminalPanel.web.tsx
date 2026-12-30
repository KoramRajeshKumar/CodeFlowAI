import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  TerminalEntry,
  TerminalStatus,
} from '@/services/interactiveExecutionService';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing } from '@/theme/tokens';
import { ExecutionResult } from '@/types/analysis';

interface WebTerminalPanelProps {
  entries: TerminalEntry[];
  status: TerminalStatus;
  execution: ExecutionResult | null;
  isBusyExternally?: boolean;
  onRun: () => void;
  onStop: () => void;
  onSendInput: (line: string) => void;
  onClearOutput: () => void;
}

const MONO_FONT_FAMILY =
  '"JetBrains Mono", "Fira Code", "Cascadia Code", Consolas, "Courier New", monospace';

export function WebTerminalPanel({
  entries,
  status,
  execution,
  isBusyExternally = false,
  onRun,
  onStop,
  onSendInput,
  onClearOutput,
}: WebTerminalPanelProps) {
  const { colors } = useTheme();
  const [inputValue, setInputValue] = useState('');
  const [copied, setCopied] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const isActive =
    status === 'connecting' ||
    status === 'compiling' ||
    status === 'running' ||
    status === 'waiting_input';

  const canTypeInput = status === 'running' || status === 'waiting_input';

  // Auto-scroll to latest output whenever entries, status, or inline input changes
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [entries, status, canTypeInput]);

  // Auto-focus inline input when execution starts or enters waiting_input
  useEffect(() => {
    if (canTypeInput) {
      inputRef.current?.focus();
    }
  }, [canTypeInput]);

  const fullOutputText = useMemo(
    () => entries.map((e) => e.text).join(''),
    [entries]
  );

  const handleCopyOutput = async () => {
    if (!fullOutputText) return;
    await Clipboard.setStringAsync(fullOutputText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleSubmitLine = () => {
    if (!canTypeInput) return;
    onSendInput(inputValue);
    setInputValue('');
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSubmitLine();
    }
  };

  const statusMeta = useMemo(() => {
    switch (status) {
      case 'connecting':
        return {
          label: 'Connecting...',
          bg: '#1E1B4B',
          fg: '#C4B5FD',
          dot: '#8B5CF6',
        };
      case 'compiling':
        return {
          label: 'Compiling...',
          bg: '#451A03',
          fg: '#FCD34D',
          dot: '#F59E0B',
        };
      case 'running':
        return {
          label: 'Running',
          bg: '#064E3B',
          fg: '#6EE7B7',
          dot: '#10B981',
        };
      case 'waiting_input':
        return {
          label: 'Waiting for Input',
          bg: '#1E1B4B',
          fg: '#C4B5FD',
          dot: '#6366F1',
        };
      case 'completed': {
        const ms = execution?.executionTimeMs ?? 0;
        const code = execution?.exitCode ?? 0;
        return {
          label: `Completed • Exit ${code} • ${ms}ms`,
          bg: '#064E3B',
          fg: '#6EE7B7',
          dot: '#10B981',
        };
      }
      case 'stopped':
        return {
          label: 'Stopped',
          bg: '#451A03',
          fg: '#FCD34D',
          dot: '#F59E0B',
        };
      case 'error': {
        if (execution?.timedOut) {
          return {
            label: 'Timed Out',
            bg: '#450A0A',
            fg: '#FCA5A5',
            dot: '#EF4444',
          };
        }
        if (execution?.compileOutput) {
          return {
            label: 'Compilation Error',
            bg: '#450A0A',
            fg: '#FCA5A5',
            dot: '#EF4444',
          };
        }
        const code = execution?.exitCode;
        return {
          label: code !== null && code !== undefined ? `Error • Exit ${code}` : 'Error',
          bg: '#450A0A',
          fg: '#FCA5A5',
          dot: '#EF4444',
        };
      }
      case 'idle':
      default:
        return {
          label: 'Ready',
          bg: '#27272A',
          fg: '#A1A1AA',
          dot: '#71717A',
        };
    }
  }, [status, execution]);

  // Split entries so any compile_error or standalone stderr blocks stand out,
  // while stdout + stdin flow together inline like a real terminal.
  const hasAnyContent = entries.length > 0;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: '#0D1117',
          borderColor: isActive ? colors.primary : '#27273A',
        },
      ]}
    >
      {/* Terminal Header */}
      <View style={styles.header}>
        <View style={styles.titleGroup}>
          <Ionicons name="terminal-outline" size={15} color="#A78BFA" />
          <Text style={styles.headerTitle}>TERMINAL</Text>

          <View style={[styles.badge, { backgroundColor: statusMeta.bg }]}>
            <View
              style={[styles.statusDot, { backgroundColor: statusMeta.dot }]}
            />
            <Text style={[styles.badgeText, { color: statusMeta.fg }]}>
              {statusMeta.label}
            </Text>
          </View>
        </View>

        <View style={styles.actions}>
          {!isActive ? (
            <Pressable
              onPress={onRun}
              disabled={isBusyExternally}
              style={[
                styles.actionBtn,
                {
                  backgroundColor: colors.primary,
                  opacity: isBusyExternally ? 0.55 : 1,
                },
              ]}
            >
              <Ionicons name="play" size={13} color="#FFFFFF" />
              <Text style={styles.actionBtnText}>Run</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={onStop}
              style={[styles.actionBtn, { backgroundColor: '#DC2626' }]}
            >
              <Ionicons name="stop" size={13} color="#FFFFFF" />
              <Text style={styles.actionBtnText}>Stop</Text>
            </Pressable>
          )}

          {hasAnyContent && (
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
                {copied ? 'Copied' : 'Copy'}
              </Text>
            </Pressable>
          )}

          <Pressable
            onPress={onClearOutput}
            disabled={!hasAnyContent && status === 'idle'}
            style={[
              styles.toolBtn,
              !hasAnyContent && status === 'idle' ? { opacity: 0.5 } : undefined,
            ]}
          >
            <Ionicons name="trash-outline" size={13} color="#A1A1AA" />
            <Text style={styles.toolText}>Clear Output</Text>
          </Pressable>
        </View>
      </View>

      {/* Terminal Stream Body */}
      <div
        ref={scrollContainerRef}
        onClick={() => {
          if (canTypeInput) inputRef.current?.focus();
        }}
        style={{
          minHeight: 165,
          maxHeight: 280,
          overflowY: 'auto',
          padding: '12px 14px',
          fontFamily: MONO_FONT_FAMILY,
          fontSize: 13.5,
          lineHeight: '21px',
          color: '#E4E4E7',
          cursor: canTypeInput ? 'text' : 'default',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
          boxSizing: 'border-box',
        }}
      >
        {!hasAnyContent && status === 'idle' && (
          <div style={{ color: '#71717A' }}>
            Click <span style={{ color: '#A78BFA', fontWeight: 600 }}>Run</span>{' '}
            (or press <span style={{ color: '#A1A1AA' }}>Ctrl+Enter</span>) to
            execute your program in the interactive terminal.
          </div>
        )}

        {!hasAnyContent && (status === 'connecting' || status === 'compiling') && (
          <div style={{ color: '#A78BFA' }}>
            {status === 'connecting'
              ? 'Connecting to interactive execution sandbox...'
              : 'Compiling source code...'}
          </div>
        )}

        {entries.map((entry) => {
          if (entry.kind === 'compile_error') {
            return (
              <div
                key={entry.id}
                style={{
                  backgroundColor: '#2A1215',
                  borderLeft: '3px solid #EF4444',
                  padding: '8px 10px',
                  borderRadius: 4,
                  marginBottom: 8,
                }}
              >
                <div
                  style={{
                    color: '#FCA5A5',
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: 0.6,
                    marginBottom: 4,
                  }}
                >
                  COMPILATION ERROR
                </div>
                <div style={{ color: '#FECACA', whiteSpace: 'pre-wrap' }}>
                  {entry.text}
                </div>
              </div>
            );
          }

          if (entry.kind === 'stderr') {
            return (
              <span
                key={entry.id}
                style={{ color: '#FCA5A5', whiteSpace: 'pre-wrap' }}
              >
                {entry.text}
              </span>
            );
          }

          if (entry.kind === 'system') {
            return (
              <div
                key={entry.id}
                style={{
                  backgroundColor: '#1E1B4B',
                  borderLeft: '3px solid #6366F1',
                  padding: '6px 10px',
                  borderRadius: 4,
                  marginTop: 6,
                  marginBottom: 6,
                  color: '#C4B5FD',
                  fontSize: 12.5,
                }}
              >
                {entry.text}
              </div>
            );
          }

          if (entry.kind === 'stdin') {
            return (
              <span
                key={entry.id}
                style={{
                  color: '#C4B5FD',
                  fontWeight: 600,
                  whiteSpace: 'pre-wrap',
                }}
              >
                {entry.text}
              </span>
            );
          }

          return (
            <span
              key={entry.id}
              style={{ color: '#F4F4F5', whiteSpace: 'pre-wrap' }}
            >
              {entry.text}
            </span>
          );
        })}

        {/* Inline Interactive Input */}
        {canTypeInput && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              marginTop: 4,
              padding: '4px 8px',
              borderRadius: 6,
              backgroundColor: 'rgba(99, 102, 241, 0.10)',
              border: '1px solid rgba(99, 102, 241, 0.45)',
            }}
          >
            <span
              style={{
                color: '#A78BFA',
                fontWeight: 700,
                userSelect: 'none',
                flexShrink: 0,
              }}
            >
              ›
            </span>
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                status === 'waiting_input'
                  ? 'Program is waiting for input — type and press Enter...'
                  : 'Type input and press Enter...'
              }
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              style={{
                flex: 1,
                minWidth: 0,
                background: 'transparent',
                border: 'none',
                outline: 'none',
                color: '#F4F4F5',
                fontFamily: MONO_FONT_FAMILY,
                fontSize: 13.5,
                lineHeight: '20px',
              }}
            />
            <button
              type="button"
              onClick={handleSubmitLine}
              style={{
                backgroundColor: colors.primary,
                color: '#FFFFFF',
                border: 'none',
                borderRadius: 4,
                padding: '3px 9px',
                fontSize: 11.5,
                fontWeight: 600,
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              Enter ↵
            </button>
          </div>
        )}

        {/* Completion footer when program finished with no output */}
        {!hasAnyContent && status === 'completed' && (
          <div style={{ color: '#71717A', fontStyle: 'italic' }}>
            (Program finished with no output)
          </div>
        )}
      </div>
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
    backgroundColor: '#161B22',
    borderBottomWidth: 1,
    borderBottomColor: '#27273A',
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    flexWrap: 'wrap',
    gap: 8,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  headerTitle: {
    color: '#E4E4E7',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 5,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
  },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 5,
    backgroundColor: '#27272A',
  },
  toolText: {
    color: '#E4E4E7',
    fontSize: 11.5,
    fontWeight: '600',
  },
});
