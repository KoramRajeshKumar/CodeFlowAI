import React, { useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputSelectionChangeEvent,
  View,
} from 'react-native';
import { QUICK_CODE_SYMBOLS } from '@/constants/languages';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing, Typography } from '@/theme/tokens';

interface CodeEditorProps {
  value: string;
  onChangeText: (text: string) => void;
  fileName: string;
  onClear: () => void;
}

export function CodeEditor({
  value,
  onChangeText,
  fileName,
  onClear,
}: CodeEditorProps) {
  const { colors } = useTheme();
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [selection, setSelection] = useState({ start: 0, end: 0 });

  const lineNumbers = useMemo(() => {
    const count = Math.max(value.split('\n').length, 10);
    return Array.from({ length: count }, (_, i) => String(i + 1));
  }, [value]);

  const handleSelectionChange = (e: TextInputSelectionChangeEvent) => {
    setSelection(e.nativeEvent.selection);
  };

  const insertSymbol = (symbol: string) => {
    const textToInsert = symbol === '\\n' ? '\n' : symbol;
    const before = value.slice(0, selection.start);
    const after = value.slice(selection.end);
    const nextValue = `${before}${textToInsert}${after}`;
    onChangeText(nextValue);

    const nextCursor = selection.start + textToInsert.length;
    setSelection({ start: nextCursor, end: nextCursor });
    inputRef.current?.focus();
  };

  const insertIndent = () => {
    insertSymbol('    ');
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.editorBackground,
          borderColor: colors.border,
        },
      ]}
    >
      {/* Editor Header */}
      <View
        style={[
          styles.header,
          {
            backgroundColor: colors.surfaceElevated,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <Text
          style={[
            Typography.caption,
            { color: colors.textSecondary, fontFamily: Typography.monoFont },
          ]}
        >
          {fileName}
        </Text>
        <Pressable onPress={onClear} hitSlop={8}>
          <Text style={[Typography.caption, { color: colors.error }]}>
            Clear
          </Text>
        </Pressable>
      </View>

      {/* Code Area with Line Numbers */}
      <ScrollView
        style={styles.editorScroll}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.editorRow}>
          <View
            style={[
              styles.gutter,
              {
                backgroundColor: colors.editorGutter,
                borderRightColor: colors.border,
              },
            ]}
          >
            {lineNumbers.map((num) => (
              <Text
                key={num}
                style={[
                  styles.gutterText,
                  {
                    color: colors.textMuted,
                    fontFamily: Typography.monoFont,
                  },
                ]}
              >
                {num}
              </Text>
            ))}
          </View>

          <TextInput
            ref={inputRef}
            value={value}
            onChangeText={onChangeText}
            onSelectionChange={handleSelectionChange}
            multiline
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            textAlignVertical="top"
            placeholder="Write or paste your C, C++, Python, or Java code here..."
            placeholderTextColor={colors.textMuted}
            style={[
              styles.codeInput,
              {
                color: colors.textPrimary,
                fontFamily: Typography.monoFont,
              },
            ]}
          />
        </View>
      </ScrollView>

      {/* Mobile Quick-Insert Symbol Bar */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        contentContainerStyle={[
          styles.symbolBar,
          {
            backgroundColor: colors.surfaceElevated,
            borderTopColor: colors.border,
          },
        ]}
      >
        <Pressable
          onPress={insertIndent}
          style={[
            styles.symbolKey,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.symbolText,
              { color: colors.primary, fontFamily: Typography.monoFont },
            ]}
          >
            TAB
          </Text>
        </Pressable>

        {QUICK_CODE_SYMBOLS.map((sym) => (
          <Pressable
            key={sym}
            onPress={() => insertSymbol(sym)}
            style={[
              styles.symbolKey,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.symbolText,
                { color: colors.textPrimary, fontFamily: Typography.monoFont },
              ]}
            >
              {sym === '\\n' ? '↵' : sym}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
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
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
  },
  editorScroll: {
    minHeight: 240,
    maxHeight: 320,
  },
  editorRow: {
    flexDirection: 'row',
    minHeight: 240,
  },
  gutter: {
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    borderRightWidth: 1,
    alignItems: 'flex-end',
    minWidth: 38,
  },
  gutterText: {
    fontSize: 13,
    lineHeight: 20,
  },
  codeInput: {
    flex: 1,
    padding: Spacing.md,
    fontSize: 13.5,
    lineHeight: 20,
    minHeight: 240,
  },
  symbolBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderTopWidth: 1,
  },
  symbolKey: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  symbolText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
