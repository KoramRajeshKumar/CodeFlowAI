import { router } from 'expo-router';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { ThemePreference, useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing, Typography } from '@/theme/tokens';

const THEME_OPTIONS: { id: ThemePreference; label: string }[] = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

export default function SettingsScreen() {
  const { colors, preference, setPreference } = useTheme();
  const { user, isConfigured, signOut } = useAuth();

  const handleSignOut = () => {
    Alert.alert('Sign Out?', 'You can sign back in anytime to access your history.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  const fullName =
    (user?.user_metadata?.full_name as string | undefined) ?? 'Student';

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Appearance */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[Typography.h2, { color: colors.textPrimary }]}>
          Appearance
        </Text>
        <Text
          style={[
            Typography.caption,
            { color: colors.textSecondary, marginTop: Spacing.xs },
          ]}
        >
          Choose Light, Dark, or match your Android device theme.
        </Text>

        <View style={styles.themeRow}>
          {THEME_OPTIONS.map((option) => {
            const active = preference === option.id;
            return (
              <Pressable
                key={option.id}
                onPress={() => setPreference(option.id)}
                style={[
                  styles.themeButton,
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
                    styles.themeButtonText,
                    { color: active ? colors.primaryText : colors.textPrimary },
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Student Account */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[Typography.h2, { color: colors.textPrimary }]}>
          Student Account
        </Text>

        {user ? (
          <View style={styles.accountInfo}>
            <Text style={[Typography.body, { color: colors.textPrimary, fontWeight: '600' }]}>
              {fullName}
            </Text>
            <Text style={[Typography.caption, { color: colors.textSecondary }]}>
              {user.email}
            </Text>
            <Pressable
              onPress={handleSignOut}
              style={[
                styles.actionButton,
                { backgroundColor: colors.errorSoft, borderColor: colors.error },
              ]}
            >
              <Text style={[styles.actionText, { color: colors.error }]}>
                Sign Out
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.accountInfo}>
            <Text style={[Typography.body, { color: colors.textSecondary }]}>
              {isConfigured
                ? 'Not signed in.'
                : 'Add EXPO_PUBLIC_SUPABASE_ANON_KEY in .env to enable live student accounts.'}
            </Text>
            <Pressable
              onPress={() => router.push('/(auth)/login')}
              style={[
                styles.actionButton,
                {
                  backgroundColor: colors.primarySoft,
                  borderColor: colors.primary,
                },
              ]}
            >
              <Text style={[styles.actionText, { color: colors.primary }]}>
                Sign In / Register
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: Spacing.lg,
    gap: Spacing.lg,
  },
  card: {
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  themeRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  themeButton: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  themeButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  accountInfo: {
    marginTop: Spacing.sm,
    gap: Spacing.xs,
  },
  actionButton: {
    marginTop: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  actionText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
