import { Ionicons } from '@expo/vector-icons';
import { Link } from 'expo-router';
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
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing, Typography } from '@/theme/tokens';

export default function WebRegisterScreen() {
  const { colors } = useTheme();
  const { signUp } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;

  const handleRegister = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!fullName.trim() || !email.trim() || !password) {
      setErrorMsg('Please fill in all fields.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    const result = await signUp(fullName, email, password);
    setSubmitting(false);

    if (result.error) {
      setErrorMsg(result.error);
      return;
    }
    setSuccessMsg(
      result.message ?? 'Account created! Check your email for verification.'
    );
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
            Create Student Account
          </Text>
          <Text
            style={[
              Typography.body,
              { color: colors.textSecondary, marginTop: Spacing.xs },
            ]}
          >
            Your code and analyses are private to your account.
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
              FULL NAME
            </Text>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="e.g. Aarav Sharma"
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
              PASSWORD (MIN 6 CHARS)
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
                placeholder="Create a strong password"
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

          <View style={styles.fieldGroup}>
            <Text style={[Typography.caption, { color: colors.textSecondary }]}>
              CONFIRM PASSWORD
            </Text>
            <View
              style={[
                styles.passwordRow,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor:
                    confirmPassword.length === 0
                      ? colors.border
                      : passwordsMatch
                        ? colors.success
                        : colors.error,
                },
              ]}
            >
              <TextInput
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showConfirm}
                onSubmitEditing={handleRegister}
                placeholder="Re-enter password"
                placeholderTextColor={colors.textMuted}
                style={[styles.passwordInput, { color: colors.textPrimary }]}
              />
              <Pressable
                onPress={() => setShowConfirm((v) => !v)}
                hitSlop={8}
                style={styles.eyeBtn}
              >
                <Ionicons
                  name={showConfirm ? 'eye-off-outline' : 'eye-outline'}
                  size={19}
                  color={colors.textSecondary}
                />
              </Pressable>
            </View>
            {confirmPassword.length > 0 && (
              <Text
                style={[
                  Typography.caption,
                  { color: passwordsMatch ? colors.success : colors.error },
                ]}
              >
                {passwordsMatch ? 'Passwords match' : 'Passwords do not match'}
              </Text>
            )}
          </View>

          <Pressable
            onPress={handleRegister}
            disabled={submitting}
            style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
          >
            {submitting ? (
              <ActivityIndicator color={colors.primaryText} />
            ) : (
              <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
                Register
              </Text>
            )}
          </Pressable>

          <View style={styles.footerRow}>
            <Text style={[Typography.body, { color: colors.textSecondary }]}>
              Already registered?{' '}
            </Text>
            <Link
              href="/(auth)/login"
              style={[styles.footerLink, { color: colors.primary }]}
            >
              Sign In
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
