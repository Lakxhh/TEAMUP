import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Colors } from '../src/constants/theme';
import { AuthProvider } from '../src/context/AuthContext';
import { ThemeProvider, useTheme } from '../src/context/ThemeContext';
import { useAuth } from '../src/hooks/useAuth';

function RootNavigator() {
  const { user, isLoading } = useAuth();
  const { isDark, colors } = useTheme();
  const segments = useSegments();
  const router = useRouter();

  const inAuthGroup = segments[0] === '(auth)';

  useEffect(() => {
    if (isLoading) {
      return;
    }

    if (user && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [user, isLoading, inAuthGroup, router]);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: colors.background },
        }}
      >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      <Stack.Screen
        name="discover/[id]"
        options={{
          title: 'Collaborator Profile',
          headerBackTitle: 'Discover',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: {
            fontWeight: '600',
            fontSize: 17,
          },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="shortlist"
        options={{
          title: 'Shortlisted Teammates',
          headerBackTitle: 'Discover',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: {
            fontWeight: '600',
            fontSize: 17,
          },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="connections"
        options={{
          title: 'Mutual Matches',
          headerBackTitle: 'Discover',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: {
            fontWeight: '600',
            fontSize: 17,
          },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="opportunities/[id]"
        options={{
          title: 'Opportunity Details',
          headerBackTitle: 'Opportunities',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: {
            fontWeight: '600',
            fontSize: 17,
          },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="opportunities/create"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="opportunities/manage"
        options={{
          title: 'My Postings',
          headerBackTitle: 'Opportunities',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="opportunities/applicants"
        options={{
          title: 'Applicants',
          headerBackTitle: 'My Postings',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="my-applications"
        options={{
          title: 'My Applications',
          headerBackTitle: 'Opportunities',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="profile"
        options={{
          title: 'Profile & Settings',
          headerBackTitle: 'Home',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: {
            fontWeight: '600',
            fontSize: 17,
          },
          headerShadowVisible: false,
        }}
      />
      {/* ── Teams ── */}
      <Stack.Screen
        name="teams/create"
        options={{
          title: 'Create Team',
          headerBackTitle: 'Teams',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="teams/[id]"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="teams/invite"
        options={{
          title: 'Invite Members',
          headerBackTitle: 'Team',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="teams/settings"
        options={{
          title: 'Team Settings',
          headerBackTitle: 'Team',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="teams/task-detail"
        options={{
          title: 'Task Details',
          headerBackTitle: 'Tasks',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="teams/meeting-detail"
        options={{
          title: 'Meeting Details',
          headerBackTitle: 'Meetings',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="messages/[userId]"
        options={{
          title: 'Direct Message',
          headerBackTitle: 'Messages',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="notifications"
        options={{
          title: 'Notifications',
          headerBackTitle: 'Back',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="showcase/index"
        options={{
          title: 'Project Showcase',
          headerBackTitle: 'Back',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="showcase/create"
        options={{
          title: 'Publish Project',
          headerBackTitle: 'Showcase',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="showcase/[id]"
        options={{
          title: 'Project Details',
          headerBackTitle: 'Showcase',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="events/index"
        options={{
          title: 'Hackathons & Events',
          headerBackTitle: 'Back',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="events/create"
        options={{
          title: 'Host Event',
          headerBackTitle: 'Events',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="matches/index"
        options={{
          title: 'Smart Matches',
          headerBackTitle: 'Back',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="analytics"
        options={{
          title: 'Creator Analytics',
          headerBackTitle: 'Profile',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="learning/index"
        options={{
          title: 'Learning Hub',
          headerBackTitle: 'Back',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="learning/path"
        options={{
          title: 'Learning Path',
          headerBackTitle: 'Learning',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="learning/quiz"
        options={{
          title: 'Skill Assessment',
          headerBackTitle: 'Learning',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="learning/challenge"
        options={{
          title: 'Practical Challenge',
          headerBackTitle: 'Learning',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="onboarding"
        options={{
          title: 'Quick Setup',
          headerBackTitle: 'Back',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="organizations/index"
        options={{
          title: 'Organizations',
          headerBackTitle: 'Profile',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="organizations/[id]"
        options={{
          title: 'Organization Workspace',
          headerBackTitle: 'Orgs',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="safety"
        options={{
          title: 'Security, Privacy & Safety',
          headerBackTitle: 'Profile',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="admin/moderation"
        options={{
          title: 'Admin Moderation',
          headerBackTitle: 'Security',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />
      </Stack>
    </>
  );
}

/**
 * Root Expo Router stack layout.
 * Provides safe-area context, theme state, auth session state, and route protection.
 */
export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
