import React, { useEffect } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useGameStore } from './src/store/useGameStore';
import { HomeScreen } from './src/screens/HomeScreen';
import { SetupScreen } from './src/screens/SetupScreen';
import { GameBoardScreen } from './src/screens/GameBoardScreen';
import { FinishSummaryScreen } from './src/screens/FinishSummaryScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { SuccessToast } from './src/components';
import { THEME } from './src/theme/neoBrutal';

export default function App() {
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;

  const {
    sessionId,
    selectedGame,
    showSettings,
    showHistory,
    isFinished,
    reviewingBoard,
    toastMessage,
    clearToast,
    loadSavedSetup,
  } = useGameStore();

  useEffect(() => {
    loadSavedSetup();
  }, [loadSavedSetup]);

  const content = showSettings ? (
    <SettingsScreen />
  ) : showHistory ? (
    <HistoryScreen />
  ) : sessionId ? (
    isFinished && !reviewingBoard ? (
      <FinishSummaryScreen />
    ) : (
      <GameBoardScreen />
    )
  ) : selectedGame ? (
    <SetupScreen />
  ) : (
    <HomeScreen />
  );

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
        {content}
        <SuccessToast message={toastMessage} onHide={clearToast} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  nativeRoot: {
    flex: 1,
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
