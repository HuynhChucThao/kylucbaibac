import React from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AppTouchable as TouchableOpacity } from './AppTouchable';
import { BRUTAL_BORDER, BRUTAL_BUTTON, THEME } from '../../theme/neoBrutal';

export type ConfirmVariant = 'primary' | 'danger' | 'amber';

interface ConfirmModalProps {
  visible: boolean;
  title: string;
  description: string;
  cancelLabel?: string;
  confirmLabel: string;
  confirmVariant?: ConfirmVariant;
  onCancel: () => void;
  onConfirm: () => void;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
}

const CONFIRM_BG: Record<ConfirmVariant, string> = {
  primary: THEME.sage,
  danger: THEME.loseBg,
  amber: THEME.amber,
};

const CONFIRM_TEXT: Record<ConfirmVariant, string> = {
  primary: THEME.surface,
  danger: THEME.loseText,
  amber: THEME.ink,
};

export function ConfirmModal({
  visible,
  title,
  description,
  cancelLabel = 'Hủy',
  confirmLabel,
  confirmVariant = 'danger',
  onCancel,
  onConfirm,
  primaryActionLabel,
  onPrimaryAction,
}: ConfirmModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.desc}>{description}</Text>

          {primaryActionLabel && onPrimaryAction && (
            <TouchableOpacity
              style={styles.topActionBtn}
              onPress={onPrimaryAction}
            >
              <Text style={styles.topActionText}>{primaryActionLabel}</Text>
            </TouchableOpacity>
          )}

          <View style={styles.actions}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onCancel}>
              <Text style={styles.cancelText}>{cancelLabel}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.confirmBtn,
                { backgroundColor: CONFIRM_BG[confirmVariant] },
              ]}
              onPress={onConfirm}
            >
              <Text
                style={[
                  styles.confirmText,
                  { color: CONFIRM_TEXT[confirmVariant] },
                ]}
              >
                {confirmLabel}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: THEME.surface,
    borderRadius: 18,
    padding: 18,
    ...BRUTAL_BORDER,
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    color: THEME.ink,
    marginBottom: 6,
  },
  desc: {
    fontSize: 13,
    color: THEME.muted,
    lineHeight: 19,
    marginBottom: 16,
  },
  topActionBtn: {
    backgroundColor: THEME.sage,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    marginBottom: 10,
    ...BRUTAL_BUTTON,
  },
  topActionText: {
    color: THEME.surface,
    fontWeight: '800',
    fontSize: 13,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: THEME.cream,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    ...BRUTAL_BUTTON,
  },
  cancelText: {
    color: THEME.ink,
    fontWeight: '800',
    fontSize: 13,
  },
  confirmBtn: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    ...BRUTAL_BUTTON,
  },
  confirmText: {
    fontWeight: '800',
    fontSize: 13,
  },
});
