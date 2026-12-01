import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BRUTAL_BORDER, THEME } from '../../theme/neoBrutal';

interface SuccessToastProps {
  message: string | null;
  onHide: () => void;
  durationMs?: number;
}

export function SuccessToast({
  message,
  onHide,
  durationMs = 2200,
}: SuccessToastProps) {
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!message) return;

    opacity.setValue(0);
    Animated.timing(opacity, {
      toValue: 1,
      duration: 180,
      useNativeDriver: true,
    }).start();

    const timer = setTimeout(() => {
      Animated.timing(opacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start(() => onHide());
    }, durationMs);

    return () => clearTimeout(timer);
  }, [message, durationMs, onHide, opacity]);

  if (!message) return null;

  return (
    <View pointerEvents="none" style={styles.wrapper}>
      <Animated.View style={[styles.toast, { opacity }]}>
        <Ionicons name="checkmark-circle" size={16} color={THEME.winBg} />
        <Text style={styles.text} numberOfLines={1}>
          {message}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 48,
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 999,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.sage,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    ...BRUTAL_BORDER,
  },
  text: {
    color: THEME.surface,
    fontSize: 13,
    fontWeight: '800',
  },
});
