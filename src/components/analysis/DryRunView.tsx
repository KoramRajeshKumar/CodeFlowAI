import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing, Typography } from '@/theme/tokens';
import { DryRunTable } from '@/types/analysis';

export function DryRunView({ dryRun }: { dryRun: DryRunTable | null }) {
  const { colors } = useTheme();

  if (!dryRun || dryRun.rows.length === 0) {
    return (
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[Typography.body, { color: colors.textMuted }]}>
          No dry run table available (program may have a compile error).
        </Text>
      </View>
    );
  }

  // Derive variable columns from columns list or union of row.variables keys
  const fixed = new Set(['Step', 'Line', 'Output', 'Note', 'Condition']);
  const fromColumns = dryRun.columns.filter((col) => !fixed.has(col));
  const varKeys =
    fromColumns.length > 0
      ? fromColumns
      : Array.from(
          new Set(dryRun.rows.flatMap((r) => Object.keys(r.variables ?? {})))
        );

  const hasCondition = dryRun.rows.some(
    (r) => Boolean(r.conditionResult && r.conditionResult.trim().length > 0)
  );

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <Text
        style={[
          Typography.caption,
          { color: colors.textSecondary, marginBottom: Spacing.md },
        ]}
      >
        ITERATION & VARIABLE TRACE
      </Text>

      <ScrollView horizontal showsHorizontalScrollIndicator>
        <View>
          {/* Header */}
          <View
            style={[
              styles.row,
              styles.headerRow,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.cell, styles.narrow, { color: colors.textPrimary }]}>
              Step
            </Text>
            <Text style={[styles.cell, styles.narrow, { color: colors.textPrimary }]}>
              Line
            </Text>
            {varKeys.map((key) => (
              <Text
                key={key}
                style={[
                  styles.cell,
                  styles.varCell,
                  { color: colors.primary, fontFamily: Typography.monoFont },
                ]}
              >
                {key}
              </Text>
            ))}
            {hasCondition && (
              <Text style={[styles.cell, styles.medCell, { color: colors.textPrimary }]}>
                Condition
              </Text>
            )}
            <Text style={[styles.cell, styles.medCell, { color: colors.textPrimary }]}>
              Output
            </Text>
            <Text style={[styles.cell, styles.wideCell, { color: colors.textPrimary }]}>
              Note
            </Text>
          </View>

          {/* Rows */}
          {dryRun.rows.map((row) => {
            const cond = row.conditionResult ?? '-';
            const condLower = cond.toLowerCase();
            const condColor =
              condLower === 'true' || condLower === 'yes'
                ? colors.success
                : condLower === 'false' || condLower === 'no'
                  ? colors.error
                  : colors.textSecondary;

            return (
              <View
                key={`${row.step}-${row.line}`}
                style={[styles.row, { borderColor: colors.border }]}
              >
                <Text
                  style={[
                    styles.cell,
                    styles.narrow,
                    { color: colors.textSecondary },
                  ]}
                >
                  {row.step}
                </Text>
                <Text
                  style={[
                    styles.cell,
                    styles.narrow,
                    { color: colors.textSecondary },
                  ]}
                >
                  {row.line}
                </Text>
                {varKeys.map((key) => (
                  <Text
                    key={key}
                    style={[
                      styles.cell,
                      styles.varCell,
                      {
                        color: colors.textPrimary,
                        fontFamily: Typography.monoFont,
                      },
                    ]}
                  >
                    {row.variables?.[key] ?? '-'}
                  </Text>
                ))}
                {hasCondition && (
                  <Text
                    style={[
                      styles.cell,
                      styles.medCell,
                      { color: condColor, fontWeight: '600' },
                    ]}
                  >
                    {cond}
                  </Text>
                )}
                <Text
                  style={[
                    styles.cell,
                    styles.medCell,
                    {
                      color: colors.textPrimary,
                      fontFamily: Typography.monoFont,
                    },
                  ]}
                >
                  {row.output || '-'}
                </Text>
                <Text
                  style={[
                    styles.cell,
                    styles.wideCell,
                    { color: colors.textSecondary },
                  ]}
                >
                  {row.note}
                </Text>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  row: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    alignItems: 'center',
  },
  headerRow: {
    borderTopWidth: 1,
    borderRadius: Radius.sm,
  },
  cell: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    fontSize: 13,
  },
  narrow: { width: 54, fontWeight: '600' },
  varCell: { width: 84, fontWeight: '600' },
  medCell: { width: 100 },
  wideCell: { width: 220 },
});
