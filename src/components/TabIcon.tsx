import React from 'react';
import { ColorValue, StyleSheet, View } from 'react-native';

import { TabIconName } from '../types/navigation';

interface TabIconProps {
  name: TabIconName;
  color: ColorValue;
  focused: boolean;
}

/**
 * Minimalist geometric tab icons built with native View primitives
 * to keep dependencies strictly limited to approved Expo Router packages.
 */
export function TabIcon({ name, color, focused }: TabIconProps) {
  const strokeWidth = focused ? 2.2 : 1.75;

  switch (name) {
    case 'home':
      return (
        <View style={styles.box}>
          <View
            style={[
              styles.homeRoof,
              {
                borderTopColor: color,
                borderLeftColor: color,
                borderTopWidth: strokeWidth,
                borderLeftWidth: strokeWidth,
              },
            ]}
          />
          <View
            style={[
              styles.homeBase,
              {
                borderColor: color,
                borderWidth: strokeWidth,
              },
            ]}
          />
        </View>
      );

    case 'search':
      return (
        <View style={styles.box}>
          <View
            style={[
              styles.searchCircle,
              { borderColor: color, borderWidth: strokeWidth },
            ]}
          />
          <View
            style={[
              styles.searchHandle,
              { backgroundColor: color, height: strokeWidth },
            ]}
          />
        </View>
      );

    case 'opportunities':
      return (
        <View style={styles.box}>
          <View
            style={[
              styles.compassOuter,
              { borderColor: color, borderWidth: strokeWidth },
            ]}
          >
            <View
              style={[
                styles.compassDiamond,
                {
                  borderColor: color,
                  borderWidth: strokeWidth,
                  backgroundColor: focused ? color : 'transparent',
                },
              ]}
            />
          </View>
        </View>
      );

    case 'teams':
      return (
        <View style={styles.box}>
          <View
            style={[
              styles.personHead,
              styles.personHeadBack,
              { borderColor: color, borderWidth: strokeWidth },
            ]}
          />
          <View
            style={[
              styles.personBody,
              styles.personBodyBack,
              { borderColor: color, borderWidth: strokeWidth },
            ]}
          />
          <View
            style={[
              styles.personHead,
              styles.personHeadFront,
              { borderColor: color, borderWidth: strokeWidth },
            ]}
          />
          <View
            style={[
              styles.personBody,
              styles.personBodyFront,
              { borderColor: color, borderWidth: strokeWidth },
            ]}
          />
        </View>
      );

    case 'messages':
      return (
        <View style={styles.box}>
          <View
            style={[
              styles.messageBubble,
              { borderColor: color, borderWidth: strokeWidth },
            ]}
          >
            <View style={[styles.messageLine, { backgroundColor: color }]} />
            <View
              style={[
                styles.messageLineShort,
                { backgroundColor: color },
              ]}
            />
          </View>
        </View>
      );
  }
}

const styles = StyleSheet.create({
  box: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeRoof: {
    width: 11,
    height: 11,
    transform: [{ rotate: '45deg' }],
    marginBottom: -5,
    borderTopLeftRadius: 2,
  },
  homeBase: {
    width: 14,
    height: 10,
    borderTopWidth: 0,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  searchCircle: {
    width: 14,
    height: 14,
    borderRadius: 7,
    position: 'absolute',
    top: 3,
    left: 3,
  },
  searchHandle: {
    width: 7,
    borderRadius: 2,
    position: 'absolute',
    bottom: 4,
    right: 2,
    transform: [{ rotate: '45deg' }],
  },
  compassOuter: {
    width: 19,
    height: 19,
    borderRadius: 9.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compassDiamond: {
    width: 7,
    height: 7,
    borderRadius: 1,
    transform: [{ rotate: '45deg' }],
  },
  personHead: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    position: 'absolute',
  },
  personBody: {
    width: 12,
    height: 7,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderBottomWidth: 0,
    position: 'absolute',
  },
  personHeadFront: {
    top: 3,
    left: 4,
  },
  personBodyFront: {
    bottom: 3,
    left: 2,
  },
  personHeadBack: {
    top: 4,
    right: 4,
  },
  personBodyBack: {
    bottom: 3,
    right: 2,
  },
  messageBubble: {
    width: 19,
    height: 16,
    borderRadius: 5,
    borderBottomLeftRadius: 2,
    paddingHorizontal: 3,
    justifyContent: 'center',
    gap: 2.5,
  },
  messageLine: {
    height: 1.75,
    width: '100%',
    borderRadius: 1,
  },
  messageLineShort: {
    height: 1.75,
    width: '65%',
    borderRadius: 1,
  },
});
