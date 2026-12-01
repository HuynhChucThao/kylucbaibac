import React from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BRUTAL_BUTTON, THEME } from '../../theme/neoBrutal';

interface ScreenHeaderProps {
  backLabel: string;
  onBack: () => void;
  rightLabel?: string;
  onRightPress?: () => void;
  rightStyle?: StyleProp<ViewStyle>;
  rightNode?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function ScreenHeader({
  backLabel,
  onBack,
  rightLabel,
  onRightPress,
  rightStyle,
  rightNode,
  style,
}: ScreenHeaderProps) {
  const cleanBackLabel = backLabel.replace(/^←\s*/, '');

  return (
    <View style={[styles.topNav, style]}>
      <TouchableOpacity style={styles.backBtn} onPress={onBack}>
        <Ionicons name="arrow-back" size={16} color={THEME.ink} />
        <Text style={styles.btnText}>{cleanBackLabel}</Text>
      </TouchableOpacity>

      {rightNode ??
        (rightLabel && onRightPress ? (
          <TouchableOpacity
            style={[styles.rightBtn, rightStyle]}
            onPress={onRightPress}
          >
            <Text style={styles.btnText}>{rightLabel}</Text>
          </TouchableOpacity>
        ) : null)}
    </View>
  );
}

const styles = StyleSheet.create({
  topNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.surface,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  rightBtn: {
    backgroundColor: THEME.cream,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    ...BRUTAL_BUTTON,
  },
  btnText: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '800',
  },
});
