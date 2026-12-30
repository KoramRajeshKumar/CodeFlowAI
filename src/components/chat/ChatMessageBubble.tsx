import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { setPendingEditorDraft } from '@/services/editorDraftStore';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing, Typography } from '@/theme/tokens';
import { SupportedLanguage } from '@/types/analysis';
import {
  humanizeLatex,
  InlineSpan,
  MarkdownBlock,
  parseMarkdownBlocks,
  parseMessageSegments,
} from '@/utils/chatFormatter';

function mapToSupportedLanguage(lang?: string): SupportedLanguage | null {
  if (!lang) return null;
  if (lang === 'c') return 'c';
  if (lang === 'cpp' || lang === 'c++') return 'cpp';
  if (lang === 'python' || lang === 'py') return 'python';
  if (lang === 'java') return 'java';
  return null;
}

async function copyText(text: string): Promise<void> {
  await Clipboard.setStringAsync(text);
}

async function shareText(text: string): Promise<void> {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
    if (navigator.share) {
      await navigator.share({ text });
      return;
    }
    await Clipboard.setStringAsync(text);
    return;
  }
  await Share.share({ message: text });
}

interface ChatMessageBubbleProps {
  role: 'user' | 'assistant';
  content: string;
}

export function ChatMessageBubble({ role, content }: ChatMessageBubbleProps) {
  const { colors } = useTheme();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const segments = useMemo(() => parseMessageSegments(content), [content]);
  const readableFullContent = useMemo(() => humanizeLatex(content), [content]);

  const markCopied = (key: string) => {
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, 1800);
  };

  if (role === 'user') {
    return (
      <View style={styles.userRow}>
        <View
          style={[
            styles.userBubble,
            { backgroundColor: colors.primary },
          ]}
        >
          <Text style={[Typography.body, { color: colors.primaryText }]}>
            {content}
          </Text>
        </View>
      </View>
    );
  }

  const renderInlineSpans = (spans: InlineSpan[], baseStyle?: object) =>
    spans.map((span, sIdx) => {
      if (span.kind === 'bold') {
        return (
          <Text key={`sp-${sIdx}`} style={[baseStyle, styles.boldText]}>
            {span.text}
          </Text>
        );
      }
      if (span.kind === 'italic') {
        return (
          <Text key={`sp-${sIdx}`} style={[baseStyle, styles.italicText]}>
            {span.text}
          </Text>
        );
      }
      if (span.kind === 'code') {
        return (
          <Text
            key={`sp-${sIdx}`}
            style={[
              styles.inlineCode,
              {
                color: colors.primary,
                backgroundColor: colors.primarySoft,
                fontFamily: Typography.monoFont,
              },
            ]}
          >
            {` ${span.text} `}
          </Text>
        );
      }
      return (
        <Text key={`sp-${sIdx}`} style={baseStyle}>
          {span.text}
        </Text>
      );
    });

  const renderMarkdownBlock = (block: MarkdownBlock, bIdx: number) => {
    const baseTextStyle = [Typography.body, { color: colors.textPrimary }];

    if (block.kind === 'heading') {
      const headingStyle =
        block.level === 1
          ? Typography.h1
          : block.level === 2
            ? Typography.h2
            : styles.h3Text;
      return (
        <Text
          key={`blk-${bIdx}`}
          selectable
          style={[headingStyle, { color: colors.textPrimary }]}
        >
          {renderInlineSpans(block.spans)}
        </Text>
      );
    }

    if (block.kind === 'bullet') {
      return (
        <View key={`blk-${bIdx}`} style={styles.listRow}>
          <Text style={[Typography.body, styles.bulletMarker, { color: colors.primary }]}>
            •
          </Text>
          <Text selectable style={[baseTextStyle, styles.listContent]}>
            {renderInlineSpans(block.spans)}
          </Text>
        </View>
      );
    }

    if (block.kind === 'numbered') {
      return (
        <View key={`blk-${bIdx}`} style={styles.listRow}>
          <Text style={[Typography.body, styles.numberMarker, { color: colors.primary }]}>
            {block.index}
          </Text>
          <Text selectable style={[baseTextStyle, styles.listContent]}>
            {renderInlineSpans(block.spans)}
          </Text>
        </View>
      );
    }

    if (block.kind === 'blockquote') {
      return (
        <View
          key={`blk-${bIdx}`}
          style={[
            styles.blockquote,
            {
              borderLeftColor: colors.primary,
              backgroundColor: colors.surfaceElevated,
            },
          ]}
        >
          <Text selectable style={[baseTextStyle, { color: colors.textSecondary }]}>
            {renderInlineSpans(block.spans)}
          </Text>
        </View>
      );
    }

    return (
      <Text key={`blk-${bIdx}`} selectable style={baseTextStyle}>
        {renderInlineSpans(block.spans)}
      </Text>
    );
  };

  return (
    <View style={styles.assistantRow}>
      <View
        style={[
          styles.assistantCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        {segments.map((seg, idx) => {
          if (seg.kind === 'text') {
            const blocks = parseMarkdownBlocks(seg.content);
            return (
              <View key={`txt-${idx}`} style={styles.proseContainer}>
                {blocks.map((block, bIdx) => renderMarkdownBlock(block, bIdx))}
              </View>
            );
          }

          const supported = mapToSupportedLanguage(seg.language);
          const codeKey = `code-${idx}`;
          const isCopied = copiedKey === codeKey;

          return (
            <View
              key={codeKey}
              style={[
                styles.codeCard,
                {
                  backgroundColor: colors.editorBackground,
                  borderColor: colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.codeHeader,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderBottomColor: colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.langTag,
                    {
                      color: colors.primary,
                      fontFamily: Typography.monoFont,
                    },
                  ]}
                >
                  {(seg.language || 'code').toUpperCase()}
                </Text>

                <View style={styles.codeActions}>
                  <Pressable
                    onPress={async () => {
                      await copyText(seg.content);
                      markCopied(codeKey);
                    }}
                    style={styles.miniAction}
                  >
                    <Ionicons
                      name={isCopied ? 'checkmark' : 'copy-outline'}
                      size={14}
                      color={isCopied ? colors.success : colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.miniActionText,
                        {
                          color: isCopied
                            ? colors.success
                            : colors.textSecondary,
                        },
                      ]}
                    >
                      {isCopied ? 'Copied' : 'Copy'}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => shareText(seg.content)}
                    style={styles.miniAction}
                  >
                    <Ionicons
                      name="share-social-outline"
                      size={14}
                      color={colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.miniActionText,
                        { color: colors.textSecondary },
                      ]}
                    >
                      Share
                    </Text>
                  </Pressable>

                  {supported && (
                    <Pressable
                      onPress={() => {
                        setPendingEditorDraft({
                          language: supported,
                          sourceCode: seg.content,
                          stdin: '',
                        });
                        router.replace('/(tabs)');
                      }}
                      style={[
                        styles.openEditorBtn,
                        { backgroundColor: colors.primarySoft },
                      ]}
                    >
                      <Ionicons
                        name="play-outline"
                        size={13}
                        color={colors.primary}
                      />
                      <Text
                        style={[
                          styles.miniActionText,
                          { color: colors.primary, fontWeight: '700' },
                        ]}
                      >
                        Run in Editor
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator>
                <Text
                  selectable
                  style={[
                    styles.codeText,
                    {
                      color: colors.textPrimary,
                      fontFamily: Typography.monoFont,
                    },
                  ]}
                >
                  {seg.content}
                </Text>
              </ScrollView>
            </View>
          );
        })}

        {/* Copy / Share Full Answer */}
        <View style={styles.footerActions}>
          <Pressable
            onPress={async () => {
              await copyText(readableFullContent);
              markCopied('full');
            }}
            style={styles.miniAction}
          >
            <Ionicons
              name={copiedKey === 'full' ? 'checkmark' : 'copy-outline'}
              size={14}
              color={
                copiedKey === 'full' ? colors.success : colors.textMuted
              }
            />
            <Text
              style={[
                styles.miniActionText,
                {
                  color:
                    copiedKey === 'full' ? colors.success : colors.textMuted,
                },
              ]}
            >
              {copiedKey === 'full' ? 'Copied' : 'Copy answer'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => shareText(readableFullContent)}
            style={styles.miniAction}
          >
            <Ionicons
              name="share-outline"
              size={14}
              color={colors.textMuted}
            />
            <Text style={[styles.miniActionText, { color: colors.textMuted }]}>
              Share
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  userRow: {
    alignItems: 'flex-end',
  },
  userBubble: {
    maxWidth: '85%',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.lg,
  },
  assistantRow: {
    alignItems: 'flex-start',
  },
  assistantCard: {
    width: '100%',
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    gap: Spacing.md,
  },
  proseContainer: {
    gap: Spacing.sm,
  },
  h3Text: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
  },
  boldText: {
    fontWeight: '700',
  },
  italicText: {
    fontStyle: 'italic',
  },
  inlineCode: {
    fontSize: 13.5,
    borderRadius: 4,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    paddingLeft: Spacing.xs,
  },
  bulletMarker: {
    fontWeight: '700',
    width: 14,
  },
  numberMarker: {
    fontWeight: '700',
    minWidth: 20,
  },
  listContent: {
    flex: 1,
  },
  blockquote: {
    borderLeftWidth: 3,
    paddingLeft: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.sm,
  },
  codeCard: {
    borderRadius: Radius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  codeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderBottomWidth: 1,
  },
  langTag: {
    fontSize: 11,
    fontWeight: '700',
  },
  codeActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  miniAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
  },
  miniActionText: {
    fontSize: 12,
    fontWeight: '600',
  },
  openEditorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.sm,
  },
  codeText: {
    padding: Spacing.md,
    fontSize: 13,
    lineHeight: 19,
  },
  footerActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.lg,
    paddingTop: Spacing.xs,
  },
});
