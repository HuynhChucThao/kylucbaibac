import React from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  ViewStyle,
} from 'react-native';
import { AppTouchable as TouchableOpacity } from './AppTouchable';
import { BRUTAL_BUTTON, THEME } from '../../theme/neoBrutal';

export type BrutalButtonVariant =
  | 'primary'
  | 'secondary'
  | 'cream'
  | 'amber'
  | 'slate'
  | 'danger';

interface BrutalButtonProps {
  label: string;
  onPress: () => void;
  variant?: BrutalButtonVariant;
  icon?: React.ReactNode;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

const VARIANT_BG: Record<BrutalButtonVariant, string> = {
  primary: THEME.sage,
  secondary: THEME.surface,
  cream: THEME.cream,
  amber: THEME.amber,
  slate: THEME.slateBlue,
  danger: THEME.loseBg,
};

const VARIANT_TEXT: Record<BrutalButtonVariant, string> = {
  primary: THEME.surface,
  secondary: THEME.ink,
  cream: THEME.ink,
  amber: THEME.ink,
  slate: THEME.surface,
  danger: THEME.loseText,
};

export function BrutalButton({
  label,
  onPress,
  variant = 'secondary',
  icon,
  disabled = false,
  style,
  textStyle,
  accessibilityLabel,
}: BrutalButtonProps) {
  return (
    <TouchableOpacity
      style={[
        styles.base,
        { backgroundColor: VARIANT_BG[variant] },
        disabled && styles.disabled,
        style,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel ?? label}
    >
      {icon}
      <Text
        style={[
          styles.label,
          { color: VARIANT_TEXT[variant] },
          textStyle,
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
    ...BRUTAL_BUTTON,
  },
  label: {
    fontSize: 13,
    fontWeight: '800',
  },
  disabled: {
    opacity: 0.45,
  },
});
