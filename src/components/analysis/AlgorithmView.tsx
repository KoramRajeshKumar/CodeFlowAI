import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing, Typography } from '@/theme/tokens';

export function AlgorithmView({ steps }: { steps: string[] }) {
  const { colors } = useTheme();

  if (steps.length === 0) {
    return (
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[Typography.body, { color: colors.textMuted }]}>
          No algorithm steps generated yet.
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
      <Text
        style={[
          Typography.caption,
          { color: colors.textSecondary, marginBottom: Spacing.md },
        ]}
      >
        STEP-BY-STEP ALGORITHM
      </Text>

      <View style={styles.list}>
        {steps.map((step, index) => {
          const isTerminal = index === 0 || index === steps.length - 1;
          return (
            <View key={`${index}-${step}`} style={styles.row}>
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor: isTerminal
                      ? colors.primary
                      : colors.primarySoft,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    { color: isTerminal ? colors.primaryText : colors.primary },
                  ]}
                >
                  {index + 1}
                </Text>
              </View>
              <Text
                style={[
                  Typography.body,
                  styles.stepText,
                  {
                    color: colors.textPrimary,
                    fontWeight: isTerminal ? '600' : '400',
                  },
                ]}
              >
                {step}
              </Text>
            </View>
          );
        })}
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
  list: {
    gap: Spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  badge: {
    width: 28,
    height: 28,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  stepText: {
    flex: 1,
  },
});
