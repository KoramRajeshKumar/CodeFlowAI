import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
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

export default function WebEditorScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const isSplitScreen = width >= 1060;

  const [language, setLanguage] = useState<SupportedLanguage>('python');
  const [code, setCode] = useState<string>(
    SUPPORTED_LANGUAGES.find((l) => l.id === 'python')?.starterCode ?? ''
  );
  const [stdin, setStdin] = useState<string>('');
  const [lastRunStdin, setLastRunStdin] = useState<string>('');
  const [execution, setExecution] = useState<ExecutionResult | null>(null);
  const [latestAnalysis, setLatestAnalysis] = useState<AnalysisRecord | null>(
    null
  );

  const [isRunning, setIsRunning] = useState(false);
  const [isAnalysing, setIsAnalysing] = useState(false);
  const [awaitingInput, setAwaitingInput] = useState(false);
  const [pendingAction, setPendingAction] = useState<'run' | 'analyse' | null>(
    null
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [editorHeight, setEditorHeight] = useState(380);
  const [splitPercent, setSplitPercent] = useState(54);
  const [samplesOpen, setSamplesOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showResultsPane, setShowResultsPane] = useState(true);
  const workspaceRef = React.useRef<HTMLDivElement | null>(null);

  useFocusEffect(
    useCallback(() => {
      const draft = consumePendingEditorDraft();
      if (draft) {
        setLanguage(draft.language);
        setCode(draft.sourceCode);
        setStdin(draft.stdin);
        setExecution(null);
      }
    }, [])
  );

  const activeConfig =
    SUPPORTED_LANGUAGES.find((l) => l.id === language) ??
    SUPPORTED_LANGUAGES[0];

  const extractPromptLabel = (src: string): string => {
    const match = src.match(
      /(?:printf|cout\s*<<|print|System\.out\.print(?:ln)?)\s*\(?\s*"([^"]+)"/
    );
    if (!match?.[1]) return 'Enter input:';
    return match[1].replace(/\\n/g, '').trim() || 'Enter input:';
  };

  const programNeedsInput = (src: string): boolean =>
    /\b(scanf|gets|fgets|cin\s*>>|input\s*\(|Scanner)\b/.test(src);

  const handleLanguageSelect = (nextLang: SupportedLanguage) => {
    if (nextLang === language) return;
    const currentStarter = activeConfig.starterCode.trim();
    const isUnmodified =
      code.trim().length === 0 || code.trim() === currentStarter;
    const nextStarter =
      SUPPORTED_LANGUAGES.find((l) => l.id === nextLang)?.starterCode ?? '';

    if (isUnmodified) {
      setLanguage(nextLang);
      setCode(nextStarter);
      setExecution(null);
      return;
    }

    showConfirm(
      'Load Starter Template?',
      `Switch to ${nextLang.toUpperCase()} and replace current code with the starter template? (Click Cancel to keep your code and only switch language.)`,
      () => {
        setLanguage(nextLang);
        setCode(nextStarter);
        setExecution(null);
      },
      'Load Template'
    );
  };

  const handleClear = () => {
    if (!code.trim()) return;
    showConfirm(
      'Clear Editor?',
      'Erase all code in the editor?',
      () => {
        setCode('');
        setExecution(null);
        setErrorBanner(null);
      },
      'Clear'
    );
  };

  const executeWithStdin = async (inputVal: string) => {
    setErrorBanner(null);
    setAwaitingInput(false);
    setIsRunning(true);
    try {
      const result = await executeCode(language, code, inputVal);
      setLastRunStdin(inputVal);
      setExecution(result);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Code execution failed.';
      setErrorBanner(msg);
      showAlert('Execution Error', msg);
    } finally {
      setIsRunning(false);
    }
  };

  const runFullAnalysis = async (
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
      setLastRunStdin(targetStdin);
      setExecution(realExecution);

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

      setLatestAnalysis(saved);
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

  const handleRun = async () => {
    setErrorBanner(null);
    if (!code.trim()) {
      showAlert('Empty Code', 'Please write or paste a program first.');
      return;
    }
    if (programNeedsInput(code) && !stdin.trim()) {
      setExecution(null);
      setPendingAction('run');
      setAwaitingInput(true);
      return;
    }
    await executeWithStdin(stdin);
  };

  const handleAnalyse = async () => {
    setErrorBanner(null);
    if (!code.trim()) {
      showAlert('Empty Code', 'Please write or paste a program first.');
      return;
    }
    if (programNeedsInput(code) && !stdin.trim()) {
      setExecution(null);
      setPendingAction('analyse');
      setAwaitingInput(true);
      return;
    }
    await runFullAnalysis(language, code, stdin);
  };

  const handleTerminalSubmit = async () => {
    const action = pendingAction ?? 'run';
    setAwaitingInput(false);
    setPendingAction(null);
    if (action === 'analyse') {
      await runFullAnalysis(language, code, stdin);
    } else {
      await executeWithStdin(stdin);
    }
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

      setLanguage(extracted.language);
      setCode(extracted.sourceCode);
      setExecution(null);
      await runFullAnalysis(extracted.language, extracted.sourceCode, stdin);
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
    setLanguage(sample.language);
    setCode(sample.code);
    setStdin(sample.stdin);
    setExecution(null);
    setErrorBanner(null);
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
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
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

          <Pressable
            onPress={handleRun}
            disabled={busy}
            style={[
              styles.secondaryBtn,
              {
                backgroundColor: colors.surface,
                borderColor: colors.primary,
              },
            ]}
          >
            <Ionicons name="play" size={15} color={colors.primary} />
            <Text style={[styles.btnText, { color: colors.primary }]}>
              {isRunning ? 'Running...' : 'Run'}
            </Text>
          </Pressable>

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
            SAMPLES:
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
          {/* Left Pane: Monaco Editor + Terminal */}
          <View
            style={
              isSplitScreen && !isFullscreen && showResultsPane
                ? { width: `${splitPercent}%`, minWidth: 360, gap: Spacing.md }
                : styles.fullPane
            }
          >
            <MonacoCodeEditor
              language={language}
              fileName={
                language === 'java'
                  ? 'Main.java'
                  : `main${activeConfig.extension}`
              }
              value={code}
              onChangeText={setCode}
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
                stdin={stdin}
                onChangeStdin={setStdin}
                onSubmitInput={handleTerminalSubmit}
                onClearOutput={() => {
                  setStdin('');
                  setLastRunStdin('');
                  setExecution(null);
                  setAwaitingInput(false);
                  setPendingAction(null);
                }}
                execution={execution}
                lastRunStdin={lastRunStdin}
                isRunning={isRunning}
                awaitingInput={awaitingInput}
                promptLabel={extractPromptLabel(code)}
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
  container: { flex: 1 },
  flex: { flex: 1 },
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
