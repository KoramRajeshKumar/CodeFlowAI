import { Link, router } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing, Typography } from '@/theme/tokens';

export default function LoginScreen() {
  const { colors } = useTheme();
  const { signIn, resendVerification, isConfigured } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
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
            Welcome Back
          </Text>
          <Text
            style={[
              Typography.body,
              { color: colors.textSecondary, marginTop: Spacing.xs },
            ]}
          >
            Sign in to access your cloud coding history.
          </Text>

          {!isConfigured && (
            <View
              style={[
                styles.banner,
                { backgroundColor: colors.warningSoft, borderColor: colors.warning },
              ]}
            >
              <Text style={[Typography.caption, { color: colors.warning }]}>
                Supabase Anon Key is not set in .env yet. Add
                EXPO_PUBLIC_SUPABASE_ANON_KEY to enable live login.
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
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Enter your password"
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
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    padding: Spacing.lg,
    justifyContent: 'center',
  },
  card: {
    padding: Spacing.xl,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  banner: {
    marginTop: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  resendLink: {
    marginTop: Spacing.xs,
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
