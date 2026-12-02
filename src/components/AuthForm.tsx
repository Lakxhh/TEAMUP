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
import { Link, useRouter } from 'expo-router';

import { Colors, Radii, Spacing, Typography } from '../constants/theme';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../services/supabase';

interface AuthFormProps {
  mode: 'sign-in' | 'sign-up';
}

/**
 * Shared Email & Password authentication form used by Sign In and Sign Up screens.
 */
export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const { isConfigured, signInWithEmail, signUpWithEmail } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const isSignUp = mode === 'sign-up';

  const handleSubmit = async () => {
    setErrorMessage(null);
    setInfoMessage(null);
    setSubmitting(true);

    try {
      if (isSignUp) {
        const result = await signUpWithEmail(email, password);
        if (result.error) {
          setErrorMessage(result.error);
        } else if (result.needsEmailConfirmation) {
          setInfoMessage(
            'Account created. Check your inbox to confirm your email before signing in.'
          );
        } else {
          router.replace('/(tabs)');
        }
      } else {
        const result = await signInWithEmail(email, password);
        if (result.error) {
          setErrorMessage(result.error);
        } else {
          router.replace('/(tabs)');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerBlock}>
          <Text style={Typography.pageTitle}>
            {isSignUp ? 'Create your account' : 'Sign in to TeamUp'}
          </Text>
          <Text style={Typography.pageSubtitle}>
            {isSignUp
              ? 'Join TeamUp to collaborate on projects, teams, and hackathons.'
              : 'Welcome back. Sign in with your email and password.'}
          </Text>
        </View>

        {!isConfigured ? (
          <View style={styles.noticeBox}>
            <Text style={styles.noticeTitle}>Supabase Setup Required</Text>
            <Text style={styles.noticeBody}>
              Copy .env.example to .env.local and set EXPO_PUBLIC_SUPABASE_URL and
              EXPO_PUBLIC_SUPABASE_ANON_KEY, then restart Expo.
            </Text>
          </View>
        ) : null}

        <View style={styles.formCard}>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={Colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
              editable={!submitting}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder={isSignUp ? 'At least 6 characters' : 'Enter your password'}
              placeholderTextColor={Colors.textMuted}
              secureTextEntry
              autoCapitalize="none"
              textContentType={isSignUp ? 'newPassword' : 'password'}
              editable={!submitting}
            />
          </View>

          {errorMessage ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          {infoMessage ? (
            <View style={styles.infoBox}>
              <Text style={styles.infoText}>{infoMessage}</Text>
            </View>
          ) : null}

          <Pressable
            onPress={handleSubmit}
            disabled={submitting}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.submitButton,
              submitting && styles.submitButtonDisabled,
              pressed && !submitting && styles.submitButtonPressed,
            ]}
          >
            {submitting ? (
              <ActivityIndicator color={Colors.surface} />
            ) : (
              <Text style={styles.submitText}>
                {isSignUp ? 'Create Account' : 'Sign In'}
              </Text>
            )}
          </Pressable>

          {!isSignUp && (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
              <Pressable
                onPress={async () => {
                  setErrorMessage(null);
                  setInfoMessage(null);
                  if (!email.trim() || !supabase) {
                    setErrorMessage('Enter your email address first.');
                    return;
                  }
                  const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
                  if (error) setErrorMessage(error.message);
                  else setInfoMessage('Password reset link sent to your email.');
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '600', color: Colors.primary }}>
                  Forgot Password?
                </Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  setErrorMessage(null);
                  setInfoMessage(null);
                  if (!email.trim() || !supabase) {
                    setErrorMessage('Enter your email address first.');
                    return;
                  }
                  const { error } = await supabase.auth.resend({
                    type: 'signup',
                    email: email.trim(),
                  });
                  if (error) setErrorMessage(error.message);
                  else setInfoMessage('Confirmation email resent.');
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '600', color: Colors.textSecondary }}>
                  Resend Confirmation
                </Text>
              </Pressable>
            </View>
          )}
        </View>

        <View style={styles.footerRow}>
          <Text style={Typography.body}>
            {isSignUp ? 'Already have an account?' : "Don't have an account?"}
          </Text>
          <Link
            href={isSignUp ? '/(auth)/sign-in' : '/(auth)/sign-up'}
            replace
            style={styles.footerLink}
          >
            {isSignUp ? 'Sign In' : 'Create Account'}
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  container: {
    flexGrow: 1,
    padding: Spacing.xl,
    gap: Spacing.lg,
  },
  headerBlock: {
    gap: Spacing.xs,
    marginTop: Spacing.sm,
  },
  noticeBox: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radii.md,
    padding: Spacing.md,
    gap: 4,
  },
  noticeTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  noticeBody: {
    fontSize: 13,
    color: Colors.badgeText,
    lineHeight: 18,
  },
  formCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.md,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  input: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: Radii.sm,
    padding: Spacing.md,
  },
  errorText: {
    fontSize: 13,
    color: '#991B1B',
    lineHeight: 18,
  },
  infoBox: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
    borderRadius: Radii.sm,
    padding: Spacing.md,
  },
  infoText: {
    fontSize: 13,
    color: '#065F46',
    lineHeight: 18,
  },
  submitButton: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xs,
  },
  submitButtonPressed: {
    opacity: 0.88,
  },
  submitButtonDisabled: {
    opacity: 0.65,
  },
  submitText: {
    color: Colors.surface,
    fontSize: 15,
    fontWeight: '600',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
});
