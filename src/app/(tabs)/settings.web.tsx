import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/services/supabase';
import { ThemePreference, useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing, Typography } from '@/theme/tokens';
import {
  AccentColorId,
  WEB_ACCENT_PRESETS,
  WEB_THEME_PRESETS,
  WebThemePreference,
} from '@/theme/webPresets';
import { showConfirm } from '@/utils/alert';

export default function WebSettingsScreen() {
  const { colors, isDark, preference, setPreference } = useTheme();
  const themeCtx = useTheme() as ReturnType<typeof useTheme> & {
    accentId?: AccentColorId;
    setAccentId?: (id: AccentColorId) => void;
  };
  const accentId = themeCtx.accentId ?? 'indigo';
  const setAccentId = themeCtx.setAccentId ?? (() => {});
  const { user, isConfigured, signOut } = useAuth();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);
  const [updatingPwd, setUpdatingPwd] = useState(false);

  const handleSignOut = () => {
    showConfirm(
      'Sign Out?',
      'You can sign back in anytime to access your history.',
      async () => {
        await signOut();
        router.replace('/(auth)/login');
      },
      'Sign Out'
    );
  };

  const handleChangePassword = async () => {
    setPwdError(null);
    setPwdSuccess(null);

    if (!supabase || !user?.email) {
      setPwdError('Please sign in first to change your password.');
      return;
    }
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPwdError('Please fill in all password fields.');
      return;
    }
    if (newPassword.length < 6) {
      setPwdError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('New passwords do not match.');
      return;
    }

    setUpdatingPwd(true);
    try {
      // Verify current password first
      const { error: verifyErr } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });
      if (verifyErr) {
        setPwdError('Current password is incorrect.');
        return;
      }

      const { error: updateErr } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (updateErr) {
        setPwdError(updateErr.message);
        return;
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwdSuccess('Password updated successfully!');
    } finally {
      setUpdatingPwd(false);
    }
  };

  const fullName =
    (user?.user_metadata?.full_name as string | undefined) || 'Student';

  const newPasswordsMatch =
    confirmPassword.length > 0 && newPassword === confirmPassword;

  return (
    <ScrollView
      style={{ flex: 1, minHeight: 0, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      {/* Theme & Appearance */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[Typography.h2, { color: colors.textPrimary }]}>
          Theme & Appearance
        </Text>
        <Text
          style={[
            Typography.caption,
            { color: colors.textSecondary, marginTop: Spacing.xs },
          ]}
        >
          Customize Light/Dark mode and pick your favorite accent color.
        </Text>

        <Text
          style={[
            Typography.caption,
            {
              color: colors.textSecondary,
              marginTop: Spacing.lg,
              marginBottom: Spacing.sm,
            },
          ]}
        >
          THEME PRESET
        </Text>
        <View style={styles.swatchGrid}>
          {WEB_THEME_PRESETS.map((preset) => {
            const active = (preference as WebThemePreference) === preset.id;
            return (
              <Pressable
                key={preset.id}
                onPress={() => setPreference(preset.id as ThemePreference)}
                style={[
                  styles.swatchItem,
                  {
                    backgroundColor: active
                      ? colors.primarySoft
                      : colors.surfaceElevated,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <View
                  style={[
                    styles.swatchCircle,
                    {
                      backgroundColor: preset.previewBg,
                      borderWidth: 1,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 5,
                      backgroundColor: preset.previewCard,
                    }}
                  />
                </View>
                <Text
                  style={[
                    styles.swatchLabel,
                    {
                      color: active ? colors.primary : colors.textPrimary,
                      fontWeight: active ? '700' : '500',
                    },
                  ]}
                >
                  {preset.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text
          style={[
            Typography.caption,
            {
              color: colors.textSecondary,
              marginTop: Spacing.lg,
              marginBottom: Spacing.sm,
            },
          ]}
        >
          ACCENT COLOR
        </Text>
        <View style={styles.swatchGrid}>
          {WEB_ACCENT_PRESETS.map((preset) => {
            const selected = preset.id === accentId;
            const swatchColor = isDark
              ? preset.darkPrimary
              : preset.lightPrimary;
            const checkColor =
              isDark && preset.darkPrimaryText
                ? preset.darkPrimaryText
                : '#FFFFFF';

            return (
              <Pressable
                key={preset.id}
                onPress={() => setAccentId(preset.id)}
                style={[
                  styles.swatchItem,
                  {
                    backgroundColor: selected
                      ? colors.primarySoft
                      : colors.surfaceElevated,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}
              >
                <View
                  style={[styles.swatchCircle, { backgroundColor: swatchColor }]}
                >
                  {selected && (
                    <Ionicons name="checkmark" size={14} color={checkColor} />
                  )}
                </View>
                <Text
                  style={[
                    styles.swatchLabel,
                    {
                      color: selected ? colors.primary : colors.textPrimary,
                      fontWeight: selected ? '700' : '500',
                    },
                  ]}
                >
                  {preset.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Change Password */}
      {user && (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[Typography.h2, { color: colors.textPrimary }]}>
            Change Password
          </Text>
          <Text
            style={[
              Typography.caption,
              { color: colors.textSecondary, marginTop: Spacing.xs },
            ]}
          >
            Verify your current password and set a new one. (For security, stored
            passwords are encrypted and cannot be viewed once saved.)
          </Text>

          {pwdError && (
            <View
              style={[
                styles.banner,
                { backgroundColor: colors.errorSoft, borderColor: colors.error },
              ]}
            >
              <Text style={[Typography.caption, { color: colors.error }]}>
                {pwdError}
              </Text>
            </View>
          )}

          {pwdSuccess && (
            <View
              style={[
                styles.banner,
                {
                  backgroundColor: colors.successSoft,
                  borderColor: colors.success,
                },
              ]}
            >
              <Text style={[Typography.caption, { color: colors.success }]}>
                {pwdSuccess}
              </Text>
            </View>
          )}

          <View style={styles.fieldGroup}>
            <Text style={[Typography.caption, { color: colors.textSecondary }]}>
              CURRENT PASSWORD
            </Text>
            <View
              style={[
                styles.passwordRow,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                },
              ]}
            >
              <TextInput
                value={currentPassword}
                onChangeText={setCurrentPassword}
                secureTextEntry={!showCurrent}
                placeholder="Enter current password"
                placeholderTextColor={colors.textMuted}
                style={[styles.passwordInput, { color: colors.textPrimary }]}
              />
              <Pressable
                onPress={() => setShowCurrent((v) => !v)}
                hitSlop={8}
                style={styles.eyeBtn}
              >
                <Ionicons
                  name={showCurrent ? 'eye-off-outline' : 'eye-outline'}
                  size={19}
                  color={colors.textSecondary}
                />
              </Pressable>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[Typography.caption, { color: colors.textSecondary }]}>
              NEW PASSWORD (MIN 6 CHARS)
            </Text>
            <View
              style={[
                styles.passwordRow,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                },
              ]}
            >
              <TextInput
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry={!showNew}
                placeholder="Enter new password"
                placeholderTextColor={colors.textMuted}
                style={[styles.passwordInput, { color: colors.textPrimary }]}
              />
              <Pressable
                onPress={() => setShowNew((v) => !v)}
                hitSlop={8}
                style={styles.eyeBtn}
              >
                <Ionicons
                  name={showNew ? 'eye-off-outline' : 'eye-outline'}
                  size={19}
                  color={colors.textSecondary}
                />
              </Pressable>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[Typography.caption, { color: colors.textSecondary }]}>
              CONFIRM NEW PASSWORD
            </Text>
            <View
              style={[
                styles.passwordRow,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor:
                    confirmPassword.length === 0
                      ? colors.border
                      : newPasswordsMatch
                        ? colors.success
                        : colors.error,
                },
              ]}
            >
              <TextInput
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showConfirmPwd}
                placeholder="Re-enter new password"
                placeholderTextColor={colors.textMuted}
                style={[styles.passwordInput, { color: colors.textPrimary }]}
              />
              <Pressable
                onPress={() => setShowConfirmPwd((v) => !v)}
                hitSlop={8}
                style={styles.eyeBtn}
              >
                <Ionicons
                  name={showConfirmPwd ? 'eye-off-outline' : 'eye-outline'}
                  size={19}
                  color={colors.textSecondary}
                />
              </Pressable>
            </View>
          </View>

          <Pressable
            onPress={handleChangePassword}
            disabled={updatingPwd}
            style={[
              styles.updateBtn,
              { backgroundColor: colors.primary },
            ]}
          >
            {updatingPwd ? (
              <ActivityIndicator color={colors.primaryText} />
            ) : (
              <Text style={[styles.actionText, { color: colors.primaryText }]}>
                Update Password
              </Text>
            )}
          </Pressable>
        </View>
      )}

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
            <Text
              style={[
                Typography.body,
                { color: colors.textPrimary, fontWeight: '600' },
              ]}
            >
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
  },
  card: {
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  themeRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  themeButton: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  swatchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  swatchItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  swatchCircle: {
    width: 22,
    height: 22,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchLabel: {
    fontSize: 13,
  },
  banner: {
    marginTop: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  fieldGroup: {
    marginTop: Spacing.md,
    gap: 6,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingRight: Spacing.sm,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    fontSize: 15,
  },
  eyeBtn: {
    padding: 6,
  },
  updateBtn: {
    marginTop: Spacing.lg,
    paddingVertical: 12,
    borderRadius: Radius.md,
    alignItems: 'center',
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
