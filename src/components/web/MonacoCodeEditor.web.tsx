import { Ionicons } from '@expo/vector-icons';
import MonacoEditor, { Monaco } from '@monaco-editor/react';
import * as Clipboard from 'expo-clipboard';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SupportedLanguage } from '@/types/analysis';

export interface CodeTabSummary {
  id: string;
  fileName: string;
}

interface MonacoCodeEditorProps {
  tabs: CodeTabSummary[];
  activeTabId: string;
  onSelectTab: (id: string) => void;
  onAddTab: () => void;
  onCloseTab: (id: string) => void;
  language: SupportedLanguage;
  value: string;
  onChangeText: (next: string) => void;
  onClear: () => void;
  height: number;
  onResizeHeight: (nextHeight: number) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onRunShortcut?: () => void;
  onAnalyseShortcut?: () => void;
}

type MonacoEditorInstance = Parameters<
  NonNullable<React.ComponentProps<typeof MonacoEditor>['onMount']>
>[0];

function defineCodeFlowDarkPlus(monaco: Monaco) {
  monaco.editor.defineTheme('codeflow-dark-plus', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'keyword', foreground: 'C586C0' },
      { token: 'keyword.control', foreground: 'C586C0' },
      { token: 'type', foreground: '4EC9B0' },
      { token: 'type.identifier', foreground: '4EC9B0' },
      { token: 'string', foreground: 'CE9178' },
      { token: 'number', foreground: 'B5CEA8' },
      { token: 'comment', foreground: '6A9955', fontStyle: 'italic' },
      { token: 'identifier', foreground: '9CDCFE' },
      { token: 'delimiter', foreground: 'D4D4D4' },
      { token: 'operator', foreground: 'D4D4D4' },
      { token: 'meta.preprocessor', foreground: 'C586C0' },
      { token: 'keyword.directive', foreground: 'C586C0' },
    ],
    colors: {
      'editor.background': '#1E1E1E',
      'editor.foreground': '#D4D4D4',
      'editorLineNumber.foreground': '#858585',
      'editorLineNumber.activeForeground': '#C6C6C6',
      'editor.lineHighlightBackground': '#2A2D2E',
      'editor.selectionBackground': '#264F78',
      'editorCursor.foreground': '#AEAFAD',
      'editorBracketMatch.background': '#0064001a',
      'editorBracketMatch.border': '#888888',
    },
  });
}

const MONACO_LANGUAGE_MAP: Record<SupportedLanguage, string> = {
  c: 'c',
  cpp: 'cpp',
  python: 'python',
  java: 'java',
};

export function MonacoCodeEditor({
  tabs,
  activeTabId,
  onSelectTab,
  onAddTab,
  onCloseTab,
  language,
  value,
  onChangeText,
  onClear,
  height,
  onResizeHeight,
  isFullscreen,
  onToggleFullscreen,
  onRunShortcut,
  onAnalyseShortcut,
}: MonacoCodeEditorProps) {
  const editorRef = useRef<MonacoEditorInstance | null>(null);
  const runRef = useRef(onRunShortcut);
  const analyseRef = useRef(onAnalyseShortcut);
  useEffect(() => {
    runRef.current = onRunShortcut;
    analyseRef.current = onAnalyseShortcut;
  }, [onRunShortcut, onAnalyseShortcut]);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await Clipboard.setStringAsync(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleFormat = () => {
    const action = editorRef.current?.getAction('editor.action.formatDocument');
    if (action) {
      action.run();
    }
  };

  const startResizeDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = height;

    const onMove = (moveEvent: PointerEvent) => {
      const delta = moveEvent.clientY - startY;
      const next = Math.max(220, Math.min(720, startH + delta));
      onResizeHeight(next);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <View style={styles.container}>
      {/* VS Code Multi-Tab & Action Header (Always Dark) */}
      <View style={styles.header}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsRow}
        >
          {tabs.map((tab) => {
            const active = tab.id === activeTabId;
            return (
              <Pressable
                key={tab.id}
                onPress={() => onSelectTab(tab.id)}
                style={[
                  styles.tabBadge,
                  active ? styles.tabBadgeActive : styles.tabBadgeInactive,
                ]}
              >
                <Ionicons
                  name="document-text-outline"
                  size={13}
                  color={active ? '#4FC1FF' : '#9CA3AF'}
                />
                <Text
                  style={[
                    styles.fileName,
                    !active ? { color: '#9CA3AF' } : undefined,
                  ]}
                >
                  {tab.fileName}
                </Text>
                {tabs.length > 1 && (
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      onCloseTab(tab.id);
                    }}
                    hitSlop={6}
                  >
                    <Ionicons name="close" size={13} color="#9CA3AF" />
                  </Pressable>
                )}
              </Pressable>
            );
          })}

          <Pressable
            onPress={onAddTab}
            style={styles.addTabBtn}
            hitSlop={6}
          >
            <Ionicons name="add" size={16} color="#D4D4D4" />
          </Pressable>
        </ScrollView>

        <View style={styles.actions}>
          <Pressable onPress={handleFormat} style={styles.toolBtn}>
            <Ionicons name="sparkles-outline" size={14} color="#CCCCCC" />
            <Text style={styles.toolText}>Format</Text>
          </Pressable>

          <Pressable onPress={handleCopy} style={styles.toolBtn}>
            <Ionicons
              name={copied ? 'checkmark' : 'copy-outline'}
              size={14}
              color={copied ? '#4EC9B0' : '#CCCCCC'}
            />
            <Text
              style={[
                styles.toolText,
                copied ? { color: '#4EC9B0' } : undefined,
              ]}
            >
              {copied ? 'Copied' : 'Copy'}
            </Text>
          </Pressable>

          <Pressable onPress={onClear} style={styles.toolBtn}>
            <Ionicons name="trash-outline" size={14} color="#F48771" />
            <Text style={[styles.toolText, { color: '#F48771' }]}>Clear</Text>
          </Pressable>

          <Pressable onPress={onToggleFullscreen} style={styles.toolBtn}>
            <Ionicons
              name={isFullscreen ? 'contract-outline' : 'expand-outline'}
              size={14}
              color="#CCCCCC"
            />
            <Text style={styles.toolText}>
              {isFullscreen ? 'Exit Full' : 'Fullscreen'}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Monaco Editor Surface */}
      <View style={{ height: isFullscreen ? 560 : height, width: '100%' }}>
        <MonacoEditor
          height="100%"
          language={MONACO_LANGUAGE_MAP[language]}
          value={value}
          theme="codeflow-dark-plus"
          beforeMount={defineCodeFlowDarkPlus}
          onMount={(editor, monaco) => {
            editorRef.current = editor;
            editor.addCommand(
              monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter,
              () => runRef.current?.()
            );
            editor.addCommand(
              monaco.KeyMod.CtrlCmd |
                monaco.KeyMod.Shift |
                monaco.KeyCode.Enter,
              () => analyseRef.current?.()
            );
          }}
          onChange={(val) => onChangeText(val ?? '')}
          options={{
            fontSize: 14,
            fontFamily:
              "'Cascadia Code', 'Fira Code', 'JetBrains Mono', Consolas, monospace",
            fontLigatures: true,
            lineNumbers: 'on',
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            automaticLayout: true,
            autoIndent: 'full',
            tabSize: 4,
            insertSpaces: true,
            matchBrackets: 'always',
            autoClosingBrackets: 'always',
            autoClosingQuotes: 'always',
            folding: true,
            bracketPairColorization: { enabled: true },
            renderLineHighlight: 'all',
            padding: { top: 12, bottom: 12 },
          }}
        />
      </View>

      {/* Resizable Drag Handle */}
      {!isFullscreen && (
        <div
          onPointerDown={startResizeDrag}
          title="Drag to resize editor"
          style={{
            height: 8,
            backgroundColor: '#252526',
            borderTop: '1px solid #333333',
            cursor: 'ns-resize',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              width: 36,
              height: 3,
              borderRadius: 2,
              backgroundColor: '#555555',
            }}
          />
        </div>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#333333',
    backgroundColor: '#1E1E1E',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#252526',
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexWrap: 'wrap',
    gap: 8,
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingRight: 8,
  },
  tabBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
  },
  tabBadgeActive: {
    backgroundColor: '#1E1E1E',
    borderColor: '#3C3C3C',
  },
  tabBadgeInactive: {
    backgroundColor: '#2D2D30',
    borderColor: 'transparent',
  },
  addTabBtn: {
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 5,
    backgroundColor: '#2D2D30',
    marginLeft: 2,
  },
  fileName: {
    color: '#E5E7EB',
    fontSize: 12.5,
    fontWeight: '600',
    fontFamily: 'monospace',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 5,
    backgroundColor: '#2D2D30',
  },
  toolText: {
    color: '#CCCCCC',
    fontSize: 12,
    fontWeight: '600',
  },
});
