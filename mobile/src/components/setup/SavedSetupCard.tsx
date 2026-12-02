import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppTouchable as TouchableOpacity } from '../common/AppTouchable';
import { SavedTableSetup } from '../../types/game';
import { BRUTAL_BORDER, BRUTAL_BUTTON, THEME } from '../../theme/neoBrutal';

interface SavedSetupCardProps {
  setup: SavedTableSetup;
  backgroundColor: string;
  selected: boolean;
  rankSummary: string;
  targetSummary: string;
  onSelect: () => void;
  onQuickPlay: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function SavedSetupCard({
  setup,
  backgroundColor,
  selected,
  rankSummary,
  targetSummary,
  onSelect,
  onQuickPlay,
  onEdit,
  onDelete,
}: SavedSetupCardProps) {
  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onSelect}
      style={[
        styles.card,
        { backgroundColor },
        selected && styles.cardSelected,
      ]}
    >
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={1}>
          {setup.name}
        </Text>
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{setup.playerCount} người</Text>
        </View>
      </View>

      <Text style={styles.players}>
        {setup.playerNames.slice(0, setup.playerCount).join(' · ')}
      </Text>

      <Text style={styles.meta}>
        {rankSummary}
        {'  •  '}
        Mục tiêu: {targetSummary}
      </Text>

      {(setup.preventNegativeScore || setup.showRoundDelta) && (
        <View style={styles.tagRow}>
          {setup.preventNegativeScore && (
            <View style={styles.tag}>
              <Text style={styles.tagText}>• Không âm điểm</Text>
            </View>
          )}
          {setup.showRoundDelta && (
            <View style={styles.tag}>
              <Text style={styles.tagText}>• Hiện +/- ván</Text>
            </View>
          )}
        </View>
      )}

      <View style={styles.actions}>
        <TouchableOpacity style={styles.quickPlayBtn} onPress={onQuickPlay}>
          <Ionicons name="play" size={14} color={THEME.surface} />
          <Text style={styles.quickPlayText}>Chơi nhanh</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.iconActionBtn}
          onPress={onEdit}
          accessibilityLabel="Chỉnh sửa thiết lập"
        >
          <Ionicons name="create-outline" size={18} color={THEME.ink} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.iconActionBtn, styles.deleteIconBtn]}
          onPress={onDelete}
          accessibilityLabel="Xóa thiết lập"
        >
          <Ionicons name="trash-outline" size={18} color={THEME.loseText} />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    padding: 14,
    ...BRUTAL_BORDER,
  },
  cardSelected: {
    borderWidth: 3,
    shadowOffset: { width: 4, height: 4 },
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  title: {
    flex: 1,
    fontSize: 16,
    fontWeight: '900',
    color: THEME.ink,
  },
  countBadge: {
    backgroundColor: THEME.surface,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  countText: {
    fontSize: 11,
    fontWeight: '800',
    color: THEME.ink,
  },
  players: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.ink,
    marginBottom: 4,
  },
  meta: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.muted,
    marginBottom: 8,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  tag: {
    backgroundColor: THEME.cream,
    borderWidth: 1,
    borderColor: THEME.ink,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '700',
    color: THEME.ink,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  quickPlayBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    backgroundColor: THEME.sage,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    ...BRUTAL_BUTTON,
  },
  quickPlayText: {
    color: THEME.surface,
    fontSize: 13,
    fontWeight: '800',
  },
  iconActionBtn: {
    width: 44,
    backgroundColor: THEME.surface,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    ...BRUTAL_BUTTON,
  },
  deleteIconBtn: {
    backgroundColor: THEME.loseBg,
  },
});
