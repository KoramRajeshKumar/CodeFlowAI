import { Link } from 'expo-router';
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

export default function ForgotPasswordScreen() {
  const { colors } = useTheme();
  const { resetPassword } = useAuth();

  const [email, setEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleReset = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!email.trim()) {
      setErrorMsg('Please enter your registered email address.');
      return;
    }

    setSubmitting(true);
    const res = await resetPassword(email);
    setSubmitting(false);

    if (res.error) setErrorMsg(res.error);
    else setSuccessMsg(res.message ?? 'Password reset email sent.');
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
            Reset Password
          </Text>
          <Text
            style={[
              Typography.body,
              { color: colors.textSecondary, marginTop: Spacing.xs },
            ]}
          >
            Enter your email and we will send you a password reset link.
          </Text>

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
            </View>
          )}

          {successMsg && (
            <View
              style={[
                styles.banner,
                { backgroundColor: colors.successSoft, borderColor: colors.success },
              ]}
            >
              <Text style={[Typography.caption, { color: colors.success }]}>
                {successMsg}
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

          <Pressable
            onPress={handleReset}
            disabled={submitting}
            style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
          >
            {submitting ? (
              <ActivityIndicator color={colors.primaryText} />
            ) : (
              <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
                Send Reset Link
              </Text>
            )}
          </Pressable>

          <Link
            href="/(auth)/login"
            style={[styles.backLink, { color: colors.primary }]}
          >
            Back to Sign In
          </Link>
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
  backLink: {
    marginTop: Spacing.lg,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '600',
  },
});
