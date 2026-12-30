import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { MonacoCodeEditor } from '@/components/web/MonacoCodeEditor.web';
import { WebAnalysisTabs } from '@/components/web/WebAnalysisTabs.web';
import { WebTerminalPanel } from '@/components/web/WebTerminalPanel.web';
import { SUPPORTED_LANGUAGES } from '@/constants/languages';
import { SampleProgram, WEB_SAMPLE_PROGRAMS } from '@/constants/webSamples';
import { useAuth } from '@/context/AuthContext';
import { analyzeCode } from '@/services/analysisService';
import { consumePendingEditorDraft } from '@/services/editorDraftStore';
import { executeCode } from '@/services/executionService';
import {
  appendTerminalEntry,
  getTerminalWsUrl,
  InteractiveExecutionSession,
  startInteractiveExecution,
  TerminalEntry,
  TerminalStatus,
} from '@/services/interactiveExecutionService';
import { saveAnalysis } from '@/services/historyService';
import { extractCodeFromImage } from '@/services/ocrService';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing, Typography } from '@/theme/tokens';
import {
  AnalysisRecord,
  ExecutionResult,
  SupportedLanguage,
} from '@/types/analysis';
import { showAlert, showConfirm } from '@/utils/alert';

interface EditorTab {
  id: string;
  fileName: string;
  language: SupportedLanguage;
  code: string;
  stdin: string;
  lastRunStdin: string;
  execution: ExecutionResult | null;
  terminalEntries: TerminalEntry[];
  terminalStatus: TerminalStatus;
  analysis: AnalysisRecord | null;
}

function getDefaultFileName(lang: SupportedLanguage, index: number): string {
  const cfg =
    SUPPORTED_LANGUAGES.find((l) => l.id === lang) ?? SUPPORTED_LANGUAGES[0];
  if (lang === 'java') {
    return index === 1 ? 'Main.java' : `Main${index}.java`;
  }
  return index === 1 ? `main${cfg.extension}` : `file${index}${cfg.extension}`;
}

function makeInitialTab(): EditorTab {
  const starter =
    SUPPORTED_LANGUAGES.find((l) => l.id === 'python')?.starterCode ?? '';
  return {
    id: 'tab-1',
    fileName: 'main.py',
    language: 'python',
    code: starter,
    stdin: '',
    lastRunStdin: '',
    execution: null,
    terminalEntries: [],
    terminalStatus: 'idle',
    analysis: null,
  };
}

export default function WebEditorScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { width, height } = useWindowDimensions();
  const isSplitScreen = width >= 1060;
  const isCompact = width < 768 || height < 520;

  const tabCounterRef = useRef(1);
  const [tabs, setTabs] = useState<EditorTab[]>(() => [makeInitialTab()]);
  const [activeTabId, setActiveTabId] = useState<string>('tab-1');

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];
  const { language, code, stdin, execution, terminalEntries, terminalStatus } =
    activeTab;
  const latestAnalysis = activeTab.analysis;

  const [isAnalysing, setIsAnalysing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const sessionRef = useRef<InteractiveExecutionSession | null>(null);
  const runningTabIdRef = useRef<string | null>(null);
  const waitInputTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recordedStdinRef = useRef<string[]>([]);

  const isRunning =
    terminalStatus === 'connecting' ||
    terminalStatus === 'compiling' ||
    terminalStatus === 'running' ||
    terminalStatus === 'waiting_input';

  const [editorHeight, setEditorHeight] = useState(380);
  const [splitPercent, setSplitPercent] = useState(54);
  const [samplesOpen, setSamplesOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showResultsPane, setShowResultsPane] = useState(true);
  const workspaceRef = useRef<HTMLDivElement | null>(null);

  const updateTabById = useCallback(
    (tabId: string, patch: Partial<EditorTab>) => {
      setTabs((prev) =>
        prev.map((t) => (t.id === tabId ? { ...t, ...patch } : t))
      );
    },
    []
  );

  const openInNewTab = useCallback(
    (
      lang: SupportedLanguage,
      nextCode: string,
      nextStdin = '',
      customName?: string
    ) => {
      tabCounterRef.current += 1;
      const num = tabCounterRef.current;
      const newTab: EditorTab = {
        id: `tab-${num}`,
        fileName: customName ?? getDefaultFileName(lang, num),
        language: lang,
        code: nextCode,
        stdin: nextStdin,
        lastRunStdin: '',
        execution: null,
        terminalEntries: [],
        terminalStatus: 'idle',
        analysis: null,
      };
      setTabs((prev) => [...prev, newTab]);
      setActiveTabId(newTab.id);
      setErrorBanner(null);
    },
    []
  );

  useFocusEffect(
    useCallback(() => {
      const draft = consumePendingEditorDraft();
      if (draft) {
        openInNewTab(draft.language, draft.sourceCode, draft.stdin);
      }
    }, [openInNewTab])
  );

  const activeConfig =
    SUPPORTED_LANGUAGES.find((l) => l.id === language) ??
    SUPPORTED_LANGUAGES[0];

  const programNeedsInput = (src: string): boolean =>
    /\b(scanf|gets|fgets|cin\s*>>|input\s*\(|Scanner)\b/.test(src);

  const clearWaitInputTimer = useCallback(() => {
    if (waitInputTimerRef.current) {
      clearTimeout(waitInputTimerRef.current);
      waitInputTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearWaitInputTimer();
      sessionRef.current?.dispose();
      sessionRef.current = null;
    };
  }, [clearWaitInputTimer]);

  const handleAddTab = () => {
    const starter =
      SUPPORTED_LANGUAGES.find((l) => l.id === language)?.starterCode ?? '';
    openInNewTab(language, starter, '');
  };

  const handleCloseTab = (tabId: string) => {
    if (tabs.length <= 1) return;
    setTabs((prev) => {
      const idx = prev.findIndex((t) => t.id === tabId);
      const nextList = prev.filter((t) => t.id !== tabId);
      if (activeTabId === tabId && nextList.length > 0) {
        const fallback = nextList[Math.max(0, idx - 1)];
        setActiveTabId(fallback.id);
      }
      return nextList;
    });
  };

  const handleLanguageSelect = (nextLang: SupportedLanguage) => {
    if (nextLang === language) return;
    const currentStarter = activeConfig.starterCode.trim();
    const isUnmodified =
      code.trim().length === 0 || code.trim() === currentStarter;
    const nextStarter =
      SUPPORTED_LANGUAGES.find((l) => l.id === nextLang)?.starterCode ?? '';
    const nextExt =
      SUPPORTED_LANGUAGES.find((l) => l.id === nextLang)?.extension ?? '.txt';
    const baseName = activeTab.fileName.replace(/\.[^.]+$/, '');
    const nextFileName =
      nextLang === 'java' ? 'Main.java' : `${baseName}${nextExt}`;

    if (isUnmodified) {
      updateTabById(activeTab.id, {
        language: nextLang,
        fileName: nextFileName,
        code: nextStarter,
        execution: null,
      });
      return;
    }

    showConfirm(
      'Load Starter Template?',
      `Switch to ${nextLang.toUpperCase()} and replace code in "${activeTab.fileName}" with the starter template?`,
      () => {
        updateTabById(activeTab.id, {
          language: nextLang,
          fileName: nextFileName,
          code: nextStarter,
          execution: null,
        });
      },
      'Load Template'
    );
  };

  const handleClear = () => {
    if (!code.trim()) return;
    showConfirm(
      'Clear Editor?',
      `Erase all code in "${activeTab.fileName}"?`,
      () => {
        updateTabById(activeTab.id, { code: '', execution: null });
        setErrorBanner(null);
      },
      'Clear'
    );
  };

  const scheduleWaitForInputCheck = useCallback(
    (tabId: string) => {
      clearWaitInputTimer();
      waitInputTimerRef.current = setTimeout(() => {
        setTabs((prev) =>
          prev.map((t) =>
            t.id === tabId && t.terminalStatus === 'running'
              ? { ...t, terminalStatus: 'waiting_input' }
              : t
          )
        );
      }, 220);
    },
    [clearWaitInputTimer]
  );

  const handleStop = useCallback(() => {
    clearWaitInputTimer();
    sessionRef.current?.stop();
  }, [clearWaitInputTimer]);

  const handleRun = useCallback(async () => {
    setErrorBanner(null);
    if (!code.trim()) {
      showAlert('Empty Code', 'Please write or paste a program first.');
      return;
    }
    if (sessionRef.current || isRunning || isAnalysing) {
      return;
    }

    const targetTabId = activeTab.id;
    const targetLang = activeTab.language;
    const targetCode = activeTab.code;

    const wsUrl = getTerminalWsUrl();
    if (!wsUrl) {
      if (programNeedsInput(targetCode)) {
        updateTabById(targetTabId, {
          terminalEntries: [
            {
              id: `sys-${Date.now()}`,
              kind: 'system',
              text:
                'Interactive terminal server is not configured for this deployed site (EXPO_PUBLIC_TERMINAL_WS_URL is unset).\n' +
                '• To run interactive scanf()/input() programs locally: run "npm run terminal-server" and "npm run web".\n' +
                '• To enable interactive mode on Vercel: deploy server/terminal-server.mjs (using server/Dockerfile) to Railway/Render/Fly.io and set EXPO_PUBLIC_TERMINAL_WS_URL.',
            },
          ],
          terminalStatus: 'error',
          execution: null,
        });
        return;
      }

      // Fallback for non-interactive programs on deployed site without WS server
      updateTabById(targetTabId, {
        terminalEntries: [
          {
            id: `sys-${Date.now()}`,
            kind: 'system',
            text: 'Running in cloud batch sandbox (interactive WS server not configured)...',
          },
        ],
        terminalStatus: 'running',
        execution: null,
      });
      try {
        const result = await executeCode(targetLang, targetCode, '');
        const entries: TerminalEntry[] = [];
        if (result.compileOutput) {
          entries.push({
            id: `ce-${Date.now()}`,
            kind: 'compile_error',
            text: result.compileOutput,
          });
        }
        if (result.stderr) {
          entries.push({
            id: `err-${Date.now()}`,
            kind: 'stderr',
            text: result.stderr,
          });
        }
        if (result.stdout) {
          entries.push({
            id: `out-${Date.now()}`,
            kind: 'stdout',
            text: result.stdout,
          });
        }
        const hasErr =
          Boolean(result.compileOutput) ||
          Boolean(result.stderr) ||
          result.timedOut ||
          (result.exitCode !== null && result.exitCode !== 0);
        updateTabById(targetTabId, {
          terminalEntries: entries,
          terminalStatus: hasErr ? 'error' : 'completed',
          execution: result,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Execution failed.';
        updateTabById(targetTabId, {
          terminalEntries: [
            { id: `sys-${Date.now()}`, kind: 'system', text: msg },
          ],
          terminalStatus: 'error',
          execution: null,
        });
      }
      return;
    }

    recordedStdinRef.current = [];
    runningTabIdRef.current = targetTabId;

    updateTabById(targetTabId, {
      terminalEntries: [],
      terminalStatus: 'connecting',
      execution: null,
    });

    sessionRef.current = startInteractiveExecution(targetLang, targetCode, {
      onStatus: (nextStatus) => {
        setTabs((prev) =>
          prev.map((t) =>
            t.id === targetTabId ? { ...t, terminalStatus: nextStatus } : t
          )
        );
        if (nextStatus === 'running') {
          scheduleWaitForInputCheck(targetTabId);
        } else {
          clearWaitInputTimer();
        }
      },
      onEntry: (kind, text) => {
        setTabs((prev) =>
          prev.map((t) => {
            if (t.id !== targetTabId) return t;
            const nextStatus =
              t.terminalStatus === 'waiting_input' ? 'running' : t.terminalStatus;
            return {
              ...t,
              terminalStatus: nextStatus,
              terminalEntries: appendTerminalEntry(t.terminalEntries, kind, text),
            };
          })
        );
        if (kind === 'stdout') {
          scheduleWaitForInputCheck(targetTabId);
        }
      },
      onError: (message) => {
        clearWaitInputTimer();
        setTabs((prev) =>
          prev.map((t) =>
            t.id === targetTabId
              ? {
                  ...t,
                  terminalEntries: appendTerminalEntry(
                    t.terminalEntries,
                    'system',
                    message
                  ),
                }
              : t
          )
        );
      },
      onExit: (_info, finalResult) => {
        clearWaitInputTimer();
        sessionRef.current = null;
        runningTabIdRef.current = null;
        const capturedStdin = recordedStdinRef.current.join('\n');
        setTabs((prev) =>
          prev.map((t) =>
            t.id === targetTabId
              ? {
                  ...t,
                  execution: finalResult,
                  lastRunStdin: capturedStdin,
                  stdin: capturedStdin || t.stdin,
                }
              : t
          )
        );
      },
    });
  }, [
    activeTab.id,
    activeTab.language,
    clearWaitInputTimer,
    code,
    isAnalysing,
    isRunning,
    scheduleWaitForInputCheck,
    updateTabById,
  ]);

  const handleSendInput = useCallback(
    (line: string) => {
      if (!sessionRef.current) return;
      const targetTabId = runningTabIdRef.current ?? activeTab.id;
      const sent = sessionRef.current.sendInput(line);
      if (!sent) return;

      recordedStdinRef.current.push(line);
      setTabs((prev) =>
        prev.map((t) =>
          t.id === targetTabId
            ? {
                ...t,
                terminalStatus: 'running',
                terminalEntries: appendTerminalEntry(
                  t.terminalEntries,
                  'stdin',
                  `${line}\n`
                ),
              }
            : t
        )
      );
      scheduleWaitForInputCheck(targetTabId);
    },
    [activeTab.id, scheduleWaitForInputCheck]
  );

  const runFullAnalysis = async (
    targetTabId: string,
    targetLang: SupportedLanguage,
    targetCode: string,
    targetStdin: string
  ) => {
    setErrorBanner(null);
    setIsAnalysing(true);
    setStatusMessage('Executing program in sandbox...');
    try {
      const realExecution = await executeCode(
        targetLang,
        targetCode,
        targetStdin
      );
      updateTabById(targetTabId, {
        lastRunStdin: targetStdin,
        execution: realExecution,
      });

      setStatusMessage(
        'Generating algorithm, flowchart, dry run & error insights...'
      );
      const ai = await analyzeCode(
        targetLang,
        targetCode,
        targetStdin,
        realExecution
      );

      const saved = await saveAnalysis(
        {
          userId: user?.id ?? 'local',
          title: ai.title,
          language: targetLang,
          sourceCode: targetCode,
          stdin: targetStdin,
          codeHash: ai.codeHash,
          execution: realExecution,
          algorithm: ai.algorithm,
          flowchart: ai.flowchart,
          dryRun: ai.dryRun,
          explanation: ai.explanation,
          logicalErrors: ai.logicalErrors,
        },
        user?.id
      );

      updateTabById(targetTabId, { analysis: saved });
      setShowResultsPane(true);
      setIsFullscreen(false);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to analyse program.';
      setErrorBanner(msg);
      showAlert('Analysis Error', msg);
    } finally {
      setIsAnalysing(false);
      setStatusMessage(null);
    }
  };

  const handleAnalyse = async () => {
    setErrorBanner(null);
    if (!code.trim()) {
      showAlert('Empty Code', 'Please write or paste a program first.');
      return;
    }
    if (isRunning || isAnalysing) {
      return;
    }
    let effectiveStdin = stdin;
    if (programNeedsInput(code) && !effectiveStdin.trim()) {
      const prompted =
        typeof window !== 'undefined'
          ? window.prompt(
              'This program reads from STDIN. Enter sample input for analysis (e.g. 10 20), or leave blank:',
              ''
            )
          : '';
      if (prompted === null) return;
      effectiveStdin = prompted;
      updateTabById(activeTab.id, { stdin: effectiveStdin });
    }
    await runFullAnalysis(activeTab.id, language, code, effectiveStdin);
  };

  const handleUploadImage = async () => {
    try {
      const pickerResult = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        base64: true,
        quality: 0.75,
      });
      if (pickerResult.canceled || !pickerResult.assets?.[0]) return;
      const asset = pickerResult.assets[0];
      if (!asset.base64) {
        showAlert('Image Error', 'Could not read image data.');
        return;
      }

      setIsAnalysing(true);
      setStatusMessage('Reading program from uploaded image...');
      const extracted = await extractCodeFromImage(
        asset.base64,
        asset.mimeType ?? 'image/jpeg'
      );

      if (!extracted.sourceCode.trim()) {
        setIsAnalysing(false);
        setStatusMessage(null);
        showAlert(
          'No Code Found',
          extracted.notes || 'Could not detect readable code in this image.'
        );
        return;
      }

      tabCounterRef.current += 1;
      const num = tabCounterRef.current;
      const newTabId = `tab-${num}`;
      const newTab: EditorTab = {
        id: newTabId,
        fileName: getDefaultFileName(extracted.language, num),
        language: extracted.language,
        code: extracted.sourceCode,
        stdin: '',
        lastRunStdin: '',
        execution: null,
        terminalEntries: [],
        terminalStatus: 'idle',
        analysis: null,
      };
      setTabs((prev) => [...prev, newTab]);
      setActiveTabId(newTabId);

      await runFullAnalysis(
        newTabId,
        extracted.language,
        extracted.sourceCode,
        ''
      );
    } catch (err) {
      setIsAnalysing(false);
      setStatusMessage(null);
      const msg = err instanceof Error ? err.message : 'Failed to scan image.';
      setErrorBanner(msg);
      showAlert('Image Scan Error', msg);
    }
  };

  const busy = isRunning || isAnalysing;

  const handleSelectSample = (sample: SampleProgram) => {
    setSamplesOpen(false);
    openInNewTab(sample.language, sample.code, sample.stdin);
  };

  const startSplitDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const container = workspaceRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();

    const onMove = (moveEvent: PointerEvent) => {
      const pct = ((moveEvent.clientX - rect.left) / rect.width) * 100;
      setSplitPercent(Math.max(34, Math.min(70, Math.round(pct))));
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Top IDE Toolbar */}
      <View
        style={[
          styles.toolbar,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            paddingHorizontal: isCompact ? Spacing.md : Spacing.lg,
          },
        ]}
      >
        <View style={styles.langGroup}>
          {SUPPORTED_LANGUAGES.map((lang) => {
            const active = lang.id === language;
            return (
              <Pressable
                key={lang.id}
                onPress={() => handleLanguageSelect(lang.id)}
                style={[
                  styles.langPill,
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
                    styles.langText,
                    { color: active ? colors.primaryText : colors.textPrimary },
                  ]}
                >
                  {lang.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.actionGroup}>
          <Pressable
            onPress={() => setSamplesOpen((v) => !v)}
            disabled={busy}
            style={[
              styles.secondaryBtn,
              {
                backgroundColor: samplesOpen
                  ? colors.primarySoft
                  : colors.surfaceElevated,
                borderColor: samplesOpen ? colors.primary : colors.border,
              },
            ]}
          >
            <Ionicons
              name="flask-outline"
              size={15}
              color={samplesOpen ? colors.primary : colors.textPrimary}
            />
            <Text
              style={[
                styles.btnText,
                { color: samplesOpen ? colors.primary : colors.textPrimary },
              ]}
            >
              Samples
            </Text>
          </Pressable>

          <Pressable
            onPress={handleUploadImage}
            disabled={busy}
            style={[
              styles.secondaryBtn,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
              },
            ]}
          >
            <Ionicons
              name="images-outline"
              size={15}
              color={colors.textPrimary}
            />
            <Text style={[styles.btnText, { color: colors.textPrimary }]}>
              Upload Image
            </Text>
          </Pressable>

          {isRunning ? (
            <Pressable
              onPress={handleStop}
              style={[
                styles.secondaryBtn,
                {
                  backgroundColor: '#450A0A',
                  borderColor: '#EF4444',
                },
              ]}
            >
              <Ionicons name="stop" size={15} color="#FCA5A5" />
              <Text style={[styles.btnText, { color: '#FCA5A5' }]}>Stop</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={handleRun}
              disabled={busy}
              style={[
                styles.secondaryBtn,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.primary,
                  opacity: busy ? 0.55 : 1,
                },
              ]}
            >
              <Ionicons name="play" size={15} color={colors.primary} />
              <Text style={[styles.btnText, { color: colors.primary }]}>Run</Text>
            </Pressable>
          )}

          <Pressable
            onPress={handleAnalyse}
            disabled={busy}
            style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
          >
            <Ionicons name="sparkles" size={15} color={colors.primaryText} />
            <Text style={[styles.btnText, { color: colors.primaryText }]}>
              {isAnalysing ? 'Analysing...' : 'Analyse'}
            </Text>
          </Pressable>

          {!isFullscreen && (
            <Pressable
              onPress={() => setShowResultsPane((v) => !v)}
              style={[
                styles.secondaryBtn,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons
                name={showResultsPane ? 'eye-off-outline' : 'eye-outline'}
                size={15}
                color={colors.textSecondary}
              />
              <Text style={[styles.btnText, { color: colors.textSecondary }]}>
                {showResultsPane ? 'Hide Results' : 'Show Results'}
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* Sample Programs Bar */}
      {samplesOpen && (
        <View
          style={[
            styles.samplesBar,
            { backgroundColor: colors.surface, borderBottomColor: colors.border },
          ]}
        >
          <Text style={[Typography.caption, { color: colors.textSecondary }]}>
            SAMPLES (opens in new tab):
          </Text>
          {WEB_SAMPLE_PROGRAMS.map((s) => (
            <Pressable
              key={s.id}
              onPress={() => handleSelectSample(s)}
              style={[
                styles.sampleChip,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.btnText, { color: colors.textPrimary }]}>
                {s.title}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      {/* Status & Error Banners */}
      {statusMessage && (
        <View
          style={[
            styles.banner,
            { backgroundColor: colors.primarySoft, borderColor: colors.primary },
          ]}
        >
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={[Typography.caption, { color: colors.primary }]}>
            {statusMessage}
          </Text>
        </View>
      )}

      {errorBanner && (
        <View
          style={[
            styles.banner,
            {
              backgroundColor: colors.errorSoft,
              borderColor: colors.error,
              justifyContent: 'space-between',
            },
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

      {/* Main Split Workspace */}
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.workspace,
          { padding: isCompact ? Spacing.md : Spacing.lg },
          isSplitScreen && !isFullscreen && showResultsPane
            ? styles.workspaceRow
            : styles.workspaceCol,
        ]}
      >
        <div
          ref={workspaceRef}
          style={{
            display: 'flex',
            flexDirection:
              isSplitScreen && !isFullscreen && showResultsPane
                ? 'row'
                : 'column',
            alignItems: 'stretch',
            gap: isSplitScreen && !isFullscreen && showResultsPane ? 0 : 16,
            width: '100%',
            flex: 1,
          }}
        >
          {/* Left Pane: Multi-Tab Monaco Editor + Terminal */}
          <View
            style={
              isSplitScreen && !isFullscreen && showResultsPane
                ? { width: `${splitPercent}%`, minWidth: 360, gap: Spacing.md }
                : styles.fullPane
            }
          >
            <MonacoCodeEditor
              tabs={tabs.map((t) => ({ id: t.id, fileName: t.fileName }))}
              activeTabId={activeTab.id}
              onSelectTab={(id) => {
                setActiveTabId(id);
              }}
              onAddTab={handleAddTab}
              onCloseTab={handleCloseTab}
              language={language}
              value={code}
              onChangeText={(next) =>
                updateTabById(activeTab.id, { code: next })
              }
              onClear={handleClear}
              height={editorHeight}
              onResizeHeight={setEditorHeight}
              isFullscreen={isFullscreen}
              onToggleFullscreen={() => setIsFullscreen((v) => !v)}
              onRunShortcut={handleRun}
              onAnalyseShortcut={handleAnalyse}
            />

            {!isFullscreen && (
              <WebTerminalPanel
                entries={terminalEntries}
                status={terminalStatus}
                execution={execution}
                isBusyExternally={isAnalysing}
                onRun={handleRun}
                onStop={handleStop}
                onSendInput={handleSendInput}
                onClearOutput={() => {
                  if (isRunning) return;
                  updateTabById(activeTab.id, {
                    stdin: '',
                    lastRunStdin: '',
                    execution: null,
                    terminalEntries: [],
                    terminalStatus: 'idle',
                  });
                }}
              />
            )}
          </View>

          {/* Draggable Horizontal Split Resizer */}
          {isSplitScreen && !isFullscreen && showResultsPane && (
            <div
              onPointerDown={startSplitDrag}
              title="Drag to resize panels"
              style={{
                width: 14,
                cursor: 'ew-resize',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <div
                style={{
                  width: 3,
                  height: 44,
                  borderRadius: 2,
                  backgroundColor: colors.border,
                }}
              />
            </div>
          )}

          {/* Right Pane: 6-Tab Analysis Results */}
          {!isFullscreen && showResultsPane && (
            <View
              style={[
                isSplitScreen ? styles.rightPane : styles.fullPane,
                styles.resultsShell,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              {latestAnalysis ? (
                <WebAnalysisTabs record={latestAnalysis} />
              ) : (
                <View style={styles.emptyResults}>
                  <Ionicons
                    name="analytics-outline"
                    size={40}
                    color={colors.primary}
                  />
                  <Text
                    style={[
                      Typography.h2,
                      { color: colors.textPrimary, marginTop: Spacing.md },
                    ]}
                  >
                    Analysis Workspace
                  </Text>
                  <Text
                    style={[
                      Typography.body,
                      {
                        color: colors.textSecondary,
                        textAlign: 'center',
                        marginTop: Spacing.xs,
                        maxWidth: 360,
                      },
                    ]}
                  >
                    Click &quot;Analyse&quot; (or press Ctrl+Shift+Enter) to
                    inspect Output, Algorithm, Interactive Flowchart, Dry Run
                    Table, Code Explanation, and Error Analysis in 6 organized
                    tabs.
                  </Text>
                </View>
              )}
            </View>
          )}
        </div>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, minHeight: 0 },
  flex: { flex: 1, minHeight: 0 },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
  },
  langGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  langPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  langText: {
    fontSize: 13,
    fontWeight: '700',
  },
  actionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: Radius.md,
  },
  btnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  samplesBar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
  },
  sampleChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  workspace: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    flexGrow: 1,
  },
  workspaceRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  workspaceCol: {
    flexDirection: 'column',
  },
  rightPane: {
    flex: 1,
    minWidth: 340,
    minHeight: 560,
  },
  fullPane: {
    width: '100%',
    gap: Spacing.md,
  },
  resultsShell: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  emptyResults: {
    flex: 1,
    minHeight: 420,
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
