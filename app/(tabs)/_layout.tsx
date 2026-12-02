import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabIcon } from '../../src/components/TabIcon';
import { useTheme } from '../../src/context/ThemeContext';
import { MainTabConfig } from '../../src/types/navigation';

const MAIN_TABS: MainTabConfig[] = [
  { name: 'index', title: 'Home', icon: 'home' },
  { name: 'search', title: 'Search', icon: 'search' },
  { name: 'opportunities', title: 'Opportunities', icon: 'opportunities' },
  { name: 'teams', title: 'My Teams', icon: 'teams' },
  { name: 'messages', title: 'Messages', icon: 'messages' },
];

/**
 * Primary five-tab bottom navigation for TeamUp.
 */
export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const bottomPadding = Math.max(insets.bottom, 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarItemStyle: {
          paddingHorizontal: 0,
        },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 60 + bottomPadding,
          paddingTop: 6,
          paddingBottom: bottomPadding,
        },
      }}
    >
      {MAIN_TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarLabel: ({ color }) => (
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={{
                  color,
                  fontSize: 11,
                  fontWeight: '600',
                  marginTop: 2,
                  textAlign: 'center',
                  letterSpacing: 0.1,
                }}
              >
                {tab.title}
              </Text>
            ),
            tabBarIcon: ({ color, focused }) => (
              <TabIcon name={tab.icon} color={color} focused={focused} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
