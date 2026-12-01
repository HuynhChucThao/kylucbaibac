import React, { useEffect } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useGameStore } from '../src/store/useGameStore';
import { SuccessToast } from '../src/components';
import { THEME } from '../src/theme/neoBrutal';

export default function RootLayout() {
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;

  const { toastMessage, clearToast, loadSavedSetup } = useGameStore();

  useEffect(() => {
    loadSavedSetup();
  }, [loadSavedSetup]);

  return (
    <View
      style={
        Platform.OS === 'web'
          ? [styles.webOuter, isLandscape && styles.webOuterLandscape]
          : styles.nativeRoot
      }
    >
      <StatusBar style="dark" />
      <View
        style={
          Platform.OS === 'web'
            ? [
                styles.webPhoneFrame,
                isLandscape && {
                  maxWidth: Math.min(width - 24, 880),
                  borderRadius: 20,
                },
              ]
            : styles.nativeRoot
        }
      >
        <Stack
          screenOptions={{
            headerShown: false,
            animation: 'slide_from_right',
            contentStyle: { backgroundColor: THEME.bg },
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="setup" />
          <Stack.Screen name="setup-form" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="history" />
          <Stack.Screen
            name="game"
            options={{ gestureEnabled: false }}
          />
          <Stack.Screen
            name="summary"
            options={{ gestureEnabled: false }}
          />
        </Stack>
        <SuccessToast message={toastMessage} onHide={clearToast} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  nativeRoot: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  webOuter: {
    flex: 1,
    backgroundColor: '#E8E2D5',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
  webOuterLandscape: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  webPhoneFrame: {
    flex: 1,
    width: '100%',
    maxWidth: 430,
    maxHeight: 900,
    backgroundColor: THEME.bg,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: THEME.ink,
    overflow: 'hidden',
  },
});
