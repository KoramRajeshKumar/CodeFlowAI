import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CodeEditor } from '@/components/editor/CodeEditor';
import { ConsolePanel } from '@/components/editor/ConsolePanel';
import { SUPPORTED_LANGUAGES } from '@/constants/languages';
import { useAuth } from '@/context/AuthContext';
import { analyzeCode } from '@/services/analysisService';
import { consumePendingEditorDraft } from '@/services/editorDraftStore';
import { executeCode } from '@/services/executionService';
import { saveAnalysis } from '@/services/historyService';
import { extractCodeFromImage } from '@/services/ocrService';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing, Typography } from '@/theme/tokens';
import { ExecutionResult, SupportedLanguage } from '@/types/analysis';
import { showAlert, showConfirm } from '@/utils/alert';

export default function EditorScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();

  const [language, setLanguage] = useState<SupportedLanguage>('python');
  const [code, setCode] = useState<string>(
    SUPPORTED_LANGUAGES.find((l) => l.id === 'python')?.starterCode ?? ''
  );
  const [stdin, setStdin] = useState<string>('');
  const [lastRunStdin, setLastRunStdin] = useState<string>('');
  const [execution, setExecution] = useState<ExecutionResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [awaitingInput, setAwaitingInput] = useState(false);
  const [pendingAction, setPendingAction] = useState<'run' | 'analyse' | null>(
    null
  );
  const [isAnalysing, setIsAnalysing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const extractPromptLabel = (src: string): string => {
    const match = src.match(
      /(?:printf|cout\s*<<|print|System\.out\.print(?:ln)?)\s*\(?\s*"([^"]+)"/
    );
    if (!match?.[1]) return 'Enter input:';
    return match[1].replace(/\\n/g, '').trim() || 'Enter input:';
  };

  const programNeedsInput = (src: string): boolean =>
    /\b(scanf|gets|fgets|cin\s*>>|input\s*\(|Scanner)\b/.test(src);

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

    Alert.alert(
      'Switch Language?',
      'Keep your current code or load the starter template for the new language?',
      [
        {
          text: 'Keep Code',
          onPress: () => {
            setLanguage(nextLang);
            setExecution(null);
          },
        },
        {
          text: 'Load Template',
          onPress: () => {
            setLanguage(nextLang);
            setCode(nextStarter);
            setExecution(null);
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const handleClear = () => {
    if (!code.trim()) return;
    showConfirm(
      'Clear Code?',
      'This will erase the current editor content.',
      () => {
        setCode('');
        setExecution(null);
        setErrorBanner(null);
      },
      'Clear'
    );
  };

  const runFullAnalysis = async (
    targetLang: SupportedLanguage,
    targetCode: string,
    targetStdin: string
  ) => {
    setErrorBanner(null);
    setIsAnalysing(true);
    setStatusMessage('Executing program...');
    try {
      const realExecution = await executeCode(
        targetLang,
        targetCode,
        targetStdin
      );
      setExecution(realExecution);

      setStatusMessage('Generating algorithm, flowchart & dry run...');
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
      router.push(`/analysis/${saved.id}`);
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

  const handleRun = async () => {
    setErrorBanner(null);
    if (!code.trim()) {
      showAlert('Empty Code', 'Please write or paste a program first.');
      return;
    }

    if (programNeedsInput(code)) {
      // Pause in the terminal like VS Code so the student can type fresh input
      setStdin('');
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
      setStdin('');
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

  const handleImageCodeCapture = async (source: 'camera' | 'gallery') => {
    try {
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert(
            'Camera Permission Needed',
            'Please allow camera access to scan a photo of your program.'
          );
          return;
        }
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert(
            'Gallery Permission Needed',
            'Please allow photo library access to upload a program image.'
          );
          return;
        }
      }

      const pickerResult =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ['images'],
              base64: true,
              quality: 0.7,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              base64: true,
              quality: 0.7,
            });

      if (pickerResult.canceled || !pickerResult.assets?.[0]) {
        return;
      }

      const asset = pickerResult.assets[0];
      if (!asset.base64) {
        Alert.alert('Image Error', 'Could not read image data. Try again.');
        return;
      }

      setIsAnalysing(true);
      setStatusMessage('Reading code from image...');

      const extracted = await extractCodeFromImage(
        asset.base64,
        asset.mimeType ?? 'image/jpeg'
      );

      if (!extracted.sourceCode.trim()) {
        setIsAnalysing(false);
        setStatusMessage(null);
        Alert.alert(
          'No Code Found',
          extracted.notes ||
            'Could not detect readable code in this image. Please try a clearer photo.'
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
      const msg =
        err instanceof Error ? err.message : 'Failed to process image.';
      Alert.alert('Image Scan Error', msg);
    }
  };

  const busy = isRunning || isAnalysing;

  return (
    <SafeAreaView
      edges={['bottom']}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Language Selector */}
          <View style={styles.languageRow}>
            {SUPPORTED_LANGUAGES.map((lang) => {
              const selected = lang.id === language;
              return (
                <Pressable
                  key={lang.id}
                  onPress={() => handleLanguageSelect(lang.id)}
                  style={[
                    styles.langChip,
                    {
                      backgroundColor: selected
                        ? colors.primary
                        : colors.surface,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.langText,
                      {
                        color: selected
                          ? colors.primaryText
                          : colors.textPrimary,
                      },
                    ]}
                  >
                    {lang.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Camera / Gallery Code Import */}
          <View style={styles.captureRow}>
            <Pressable
              onPress={() => handleImageCodeCapture('camera')}
              disabled={busy}
              style={[
                styles.captureBtn,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons
                name="camera-outline"
                size={16}
                color={colors.primary}
              />
              <Text style={[styles.captureText, { color: colors.textPrimary }]}>
                Scan Photo
              </Text>
            </Pressable>

            <Pressable
              onPress={() => handleImageCodeCapture('gallery')}
              disabled={busy}
              style={[
                styles.captureBtn,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons
                name="images-outline"
                size={16}
                color={colors.primary}
              />
              <Text style={[styles.captureText, { color: colors.textPrimary }]}>
                Upload Image
              </Text>
            </Pressable>
          </View>

          {statusMessage && (
            <View
              style={[
                styles.statusBanner,
                {
                  backgroundColor: colors.primarySoft,
                  borderColor: colors.primary,
                },
              ]}
            >
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={[Typography.caption, { color: colors.primary }]}>
                {statusMessage}
              </Text>
            </View>
          )}

          {awaitingInput && !statusMessage && (
            <View
              style={[
                styles.statusBanner,
                {
                  backgroundColor: colors.primarySoft,
                  borderColor: colors.primary,
                },
              ]}
            >
              <Ionicons name="terminal-outline" size={16} color={colors.primary} />
              <Text style={[Typography.caption, { color: colors.primary }]}>
                Waiting for your input in the Terminal below...
              </Text>
            </View>
          )}

          {errorBanner && (
            <View
              style={[
                styles.statusBanner,
                {
                  backgroundColor: colors.errorSoft,
                  borderColor: colors.error,
                  justifyContent: 'space-between',
                },
              ]}
            >
              <Text
                style={[Typography.caption, { color: colors.error, flex: 1 }]}
              >
                {errorBanner}
              </Text>
              <Pressable onPress={() => setErrorBanner(null)} hitSlop={8}>
                <Ionicons name="close" size={16} color={colors.error} />
              </Pressable>
            </View>
          )}

          {/* Code Editor */}
          <CodeEditor
            value={code}
            onChangeText={setCode}
            fileName={`main${activeConfig.extension}`}
            onClear={handleClear}
          />

          {/* Action Buttons */}
          <View style={styles.actionRow}>
            <Pressable
              onPress={handleRun}
              disabled={busy}
              style={[
                styles.actionButton,
                styles.runButton,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.primary,
                },
              ]}
            >
              <Ionicons name="play" size={16} color={colors.primary} />
              <Text style={[styles.actionText, { color: colors.primary }]}>
                {isRunning ? 'Running...' : 'Run'}
              </Text>
            </Pressable>

            <Pressable
              onPress={handleAnalyse}
              disabled={busy}
              style={[
                styles.actionButton,
                styles.analyseButton,
                { backgroundColor: colors.primary },
              ]}
            >
              <Ionicons name="sparkles" size={16} color={colors.primaryText} />
              <Text style={[styles.actionText, { color: colors.primaryText }]}>
                {isAnalysing ? 'Analysing...' : 'Analyse'}
              </Text>
            </Pressable>
          </View>

          {/* Unified Terminal (Output + Input) */}
          <ConsolePanel
            stdin={stdin}
            onChangeStdin={setStdin}
            onSubmitInput={handleTerminalSubmit}
            onClearTerminal={() => {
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
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  content: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  languageRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  langChip: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  langText: {
    fontSize: 14,
    fontWeight: '600',
  },
  captureRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  captureBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  captureText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: 12,
    borderRadius: Radius.md,
  },
  runButton: {
    borderWidth: 1.5,
  },
  analyseButton: {},
  actionText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
