import React from 'react';
import {
  GestureResponderEvent,
  TouchableOpacity,
  TouchableOpacityProps,
} from 'react-native';
import { playSound, SoundEffectType } from '../../services/soundFeedback';

export interface AppTouchableProps extends TouchableOpacityProps {
  soundType?: SoundEffectType | 'none';
}

/**
 * Shared TouchableOpacity wrapper that plays the tap feedback sound by default.
 */
export function AppTouchable({
  soundType = 'tap',
  onPress,
  disabled,
  ...rest
}: AppTouchableProps) {
  const handlePress = (event: GestureResponderEvent) => {
    if (!disabled && soundType !== 'none') {
      playSound(soundType);
    }
    onPress?.(event);
  };

  return (
    <TouchableOpacity
      {...rest}
      disabled={disabled}
      onPress={onPress ? handlePress : undefined}
    />
  );
}
