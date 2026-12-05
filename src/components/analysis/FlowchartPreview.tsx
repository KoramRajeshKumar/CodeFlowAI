import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing, Typography } from '@/theme/tokens';
import { FlowchartData, FlowchartNodeType } from '@/types/analysis';

const SHAPE_LABEL: Record<FlowchartNodeType, string> = {
  start: 'OVAL • Start',
  end: 'OVAL • Stop',
  input: 'PARALLELOGRAM • Input',
  output: 'PARALLELOGRAM • Output',
  process: 'RECTANGLE • Process',
  decision: 'DIAMOND • Decision',
};

export function FlowchartPreview({
  flowchart,
}: {
  flowchart: FlowchartData | null;
}) {
  const { colors } = useTheme();

  if (!flowchart || flowchart.nodes.length === 0) {
    return (
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[Typography.body, { color: colors.textMuted }]}>
          No flowchart data available.
        </Text>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <Text style={[Typography.caption, { color: colors.textSecondary }]}>
        FLOWCHART STRUCTURE (PHASE 2 PREVIEW)
      </Text>
      <Text
        style={[
          Typography.caption,
          { color: colors.textMuted, marginTop: 4, marginBottom: Spacing.md },
        ]}
      >
        Interactive SVG symbols, zoom/pan, and PNG/PDF export will be rendered
        here in Phase 7.
      </Text>

      <View style={styles.nodeList}>
        {flowchart.nodes.map((node) => (
          <View
            key={node.id}
            style={[
              styles.nodeBox,
              {
                backgroundColor:
                  node.type === 'decision'
                    ? colors.warningSoft
                    : node.type === 'start' || node.type === 'end'
                      ? colors.primarySoft
                      : colors.surfaceElevated,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.shapeTag, { color: colors.textSecondary }]}>
              {SHAPE_LABEL[node.type]}
            </Text>
            <Text
              style={[
                Typography.body,
                { color: colors.textPrimary, fontWeight: '600' },
              ]}
            >
              {node.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  nodeList: {
    gap: Spacing.sm,
  },
  nodeBox: {
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  shapeTag: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
});
