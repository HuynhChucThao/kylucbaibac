import React from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppTouchable as TouchableOpacity } from './AppTouchable';
import { BRUTAL_BUTTON, THEME } from '../../theme/neoBrutal';

interface ScreenHeaderProps {
  title?: string;
  subtitle?: string;
  backLabel?: string;
  onBack: () => void;
  rightLabel?: string;
  onRightPress?: () => void;
  rightStyle?: StyleProp<ViewStyle>;
  rightNode?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function ScreenHeader({
  title,
  subtitle,
  backLabel,
  onBack,
  rightLabel,
  onRightPress,
  rightStyle,
  rightNode,
  style,
}: ScreenHeaderProps) {
  return (
    <View style={[styles.topNav, style]}>
      <View style={styles.leftGroup}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={onBack}
          accessibilityLabel={backLabel ?? 'Quay lại'}
        >
          <Ionicons name="chevron-back" size={20} color={THEME.ink} />
        </TouchableOpacity>
        {title ? (
          <View style={styles.titleWrap}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            {subtitle ? (
              <Text style={styles.subtitle} numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>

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
    gap: 10,
  },
  leftGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 999,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 21,
    fontWeight: '900',
    color: THEME.ink,
  },
  subtitle: {
    fontSize: 12,
    color: THEME.muted,
    marginTop: 1,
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
