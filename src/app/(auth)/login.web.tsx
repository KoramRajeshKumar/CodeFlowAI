import { Ionicons } from '@expo/vector-icons';
import { Link, router } from 'expo-router';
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
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing, Typography } from '@/theme/tokens';

export default function WebLoginScreen() {
  const { colors } = useTheme();
  const { signIn, resendVerification, isConfigured } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async () => {
    setErrorMsg(null);
    setInfoMsg(null);

    if (!email.trim() || !password) {
      setErrorMsg('Please enter both your email and password.');
      return;
    }

    setSubmitting(true);
    const result = await signIn(email, password);
    setSubmitting(false);

    if (result.error) {
      setErrorMsg(result.error);
      return;
    }
    router.replace('/(tabs)');
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    if (!supabase) {
      setErrorMsg('Supabase is not configured yet.');
      return;
    }
    const redirectTo =
      typeof window !== 'undefined' ? window.location.origin : undefined;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo },
    });
    if (error) {
      setErrorMsg(
        `${error.message}. Make sure Google OAuth is enabled in Supabase Authentication → Providers.`
      );
    }
  };

  const handleResend = async () => {
    if (!email.trim()) {
      setErrorMsg('Enter your email above first to resend verification.');
      return;
    }
    setErrorMsg(null);
    const res = await resendVerification(email);
    if (res.error) setErrorMsg(res.error);
    else if (res.message) setInfoMsg(res.message);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[Typography.h1, { color: colors.textPrimary }]}>
            Welcome to CodeFlow AI
          </Text>
          <Text
            style={[
              Typography.body,
              { color: colors.textSecondary, marginTop: Spacing.xs },
            ]}
          >
            Sign in to access your VS Code-style Web Studio and cloud history.
          </Text>

          {!isConfigured && (
            <View
              style={[
                styles.banner,
                { backgroundColor: colors.warningSoft, borderColor: colors.warning },
              ]}
            >
              <Text style={[Typography.caption, { color: colors.warning }]}>
                Supabase Anon Key is not set in environment variables yet.
              </Text>
            </View>
          )}

          {errorMsg && (
            <View
              style={[
                styles.banner,
                { backgroundColor: colors.errorSoft, borderColor: colors.error },
              ]}
            >
              <Text style={[Typography.caption, { color: colors.error }]}>
                {errorMsg}
              </Text>
              {errorMsg.toLowerCase().includes('confirm') && (
                <Pressable onPress={handleResend} style={styles.resendLink}>
                  <Text
                    style={[
                      Typography.caption,
                      { color: colors.primary, fontWeight: '700' },
                    ]}
                  >
                    Resend verification email
                  </Text>
                </Pressable>
              )}
            </View>
          )}

          {infoMsg && (
            <View
              style={[
                styles.banner,
                { backgroundColor: colors.successSoft, borderColor: colors.success },
              ]}
            >
              <Text style={[Typography.caption, { color: colors.success }]}>
                {infoMsg}
              </Text>
            </View>
          )}

          <Pressable
            onPress={handleGoogleSignIn}
            style={[
              styles.googleBtn,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
              },
            ]}
          >
            <Ionicons name="logo-google" size={18} color={colors.textPrimary} />
            <Text style={[styles.googleBtnText, { color: colors.textPrimary }]}>
              Continue with Google
            </Text>
          </Pressable>

          <View style={styles.dividerRow}>
            <View style={[styles.line, { backgroundColor: colors.border }]} />
            <Text style={[Typography.caption, { color: colors.textMuted }]}>
              OR
            </Text>
            <View style={[styles.line, { backgroundColor: colors.border }]} />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[Typography.caption, { color: colors.textSecondary }]}>
              EMAIL
            </Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="student@college.edu"
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[Typography.caption, { color: colors.textSecondary }]}>
              PASSWORD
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
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                onSubmitEditing={handleLogin}
                placeholder="Enter your password"
                placeholderTextColor={colors.textMuted}
                style={[styles.passwordInput, { color: colors.textPrimary }]}
              />
              <Pressable
                onPress={() => setShowPassword((v) => !v)}
                hitSlop={8}
                style={styles.eyeBtn}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={19}
                  color={colors.textSecondary}
                />
              </Pressable>
            </View>
          </View>

          <Link
            href="/(auth)/forgot-password"
            style={[styles.forgotLink, { color: colors.primary }]}
          >
            Forgot password?
          </Link>

          <Pressable
            onPress={handleLogin}
            disabled={submitting}
            style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
          >
            {submitting ? (
              <ActivityIndicator color={colors.primaryText} />
            ) : (
              <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
                Sign In
              </Text>
            )}
          </Pressable>

          <View style={styles.footerRow}>
            <Text style={[Typography.body, { color: colors.textSecondary }]}>
              New student?{' '}
            </Text>
            <Link
              href="/(auth)/register"
              style={[styles.footerLink, { color: colors.primary }]}
            >
              Create Account
            </Link>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, minHeight: 0 },
  scrollContent: {
    flexGrow: 1,
    padding: Spacing.lg,
    justifyContent: 'center',
  },
  card: {
    padding: Spacing.xl,
    borderRadius: Radius.lg,
    borderWidth: 1,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
  banner: {
    marginTop: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  resendLink: { marginTop: Spacing.xs },
  googleBtn: {
    marginTop: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  googleBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  line: {
    flex: 1,
    height: 1,
  },
  fieldGroup: {
    marginTop: Spacing.md,
    gap: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    fontSize: 15,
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
    paddingVertical: 12,
    fontSize: 15,
  },
  eyeBtn: {
    padding: 6,
  },
  forgotLink: {
    marginTop: Spacing.sm,
    alignSelf: 'flex-end',
    fontSize: 13,
    fontWeight: '600',
  },
  primaryBtn: {
    marginTop: Spacing.lg,
    paddingVertical: 14,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: Spacing.lg,
  },
  footerLink: {
    fontSize: 15,
    fontWeight: '700',
  },
});
