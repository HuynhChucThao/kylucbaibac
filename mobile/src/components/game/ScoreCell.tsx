import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../../theme/neoBrutal';

interface ScoreCellProps {
  cum: number;
  delta: number;
  rawDelta?: number;
  deltaStr: string;
  showDelta: boolean;
  hasBonus: boolean;
  isFirst: boolean;
  isLast: boolean;
  isWinner?: boolean;
  isWinnerFirstRow?: boolean;
  isWinnerLastRow?: boolean;
  isMinimalLastDeducted: boolean;
  isMinimalLastBlank: boolean;
}

export function ScoreCell({
  cum,
  delta,
  rawDelta,
  deltaStr,
  showDelta,
  hasBonus,
  isFirst,
  isLast,
  isWinner = false,
  isWinnerFirstRow = false,
  isWinnerLastRow = false,
  isMinimalLastDeducted,
  isMinimalLastBlank,
}: ScoreCellProps) {
  const scoreColor =
    cum > 0 ? THEME.winText : cum < 0 ? THEME.loseText : THEME.ink;

  const deltaColor =
    delta > 0 ? THEME.winText : delta < 0 ? THEME.loseText : THEME.muted;

  const netChange = rawDelta ?? delta;
  const bonusIconName =
    netChange > 0 ? 'flame' : netChange < 0 ? 'alert-outline' : null;
  const bonusIconColor =
    netChange > 0
      ? THEME.amber
      : netChange < 0
        ? THEME.loseText
        : scoreColor;

  return (
    <View
      style={[
        styles.cell,
        isWinner && styles.cellWinnerCol,
        isFirst && styles.cellFirst,
        isLast && styles.cellLast,
        isWinner && !isFirst && !isLast && styles.cellWinnerTint,
        isWinner && styles.cellWinnerBorder,
        isWinner && isWinnerFirstRow && styles.cellWinnerTop,
        isWinner && isWinnerLastRow && styles.cellWinnerBottom,
      ]}
    >
      {isMinimalLastDeducted ? (
        <View style={styles.deductedRow}>
          <View
            style={[
              styles.deductedUnderlineBox,
              { borderBottomColor: scoreColor },
            ]}
          >
            <Text
              style={[
                styles.total,
                { lineHeight: 20, color: scoreColor },
              ]}
            >
              {cum}
            </Text>
          </View>
          {!showDelta && hasBonus && bonusIconName && (
            <Ionicons
              name={bonusIconName}
              size={15}
              color={bonusIconColor}
              style={styles.iconTotal}
            />
          )}
        </View>
      ) : (
        <View style={styles.inlineRow}>
          <Text
            style={[
              styles.total,
              { color: isMinimalLastBlank ? THEME.ink : scoreColor },
            ]}
          >
            {isMinimalLastBlank ? '___' : cum}
          </Text>
          {!showDelta && hasBonus && bonusIconName && (
            <Ionicons
              name={bonusIconName}
              size={15}
              color={bonusIconColor}
              style={styles.iconTotal}
            />
          )}
        </View>
      )}

      {showDelta && (
        <View style={styles.inlineRow}>
          <Text style={[styles.delta, { color: deltaColor }]}>
            {deltaStr}
          </Text>
          {hasBonus && bonusIconName && (
            <Ionicons
              name={bonusIconName}
              size={12}
              color={bonusIconColor}
              style={styles.iconDelta}
            />
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
    borderRadius: 8,
    marginHorizontal: 2,
  },
  cellFirst: {
    backgroundColor: THEME.winBg,
  },
  cellLast: {
    backgroundColor: THEME.loseBg,
  },
  cellWinnerCol: {
    flex: 1.35,
  },
  cellWinnerTint: {
    backgroundColor: 'rgba(216, 158, 50, 0.12)',
  },
  cellWinnerBorder: {
    borderLeftWidth: 2.5,
    borderRightWidth: 2.5,
    borderColor: THEME.amber,
    borderRadius: 0,
  },
  cellWinnerTop: {
    borderTopWidth: 2.5,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
  cellWinnerBottom: {
    borderBottomWidth: 2.5,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  total: {
    fontSize: 17,
    fontWeight: '900',
  },
  deductedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deductedUnderlineBox: {
    borderBottomWidth: 3,
    paddingHorizontal: 2,
    alignItems: 'center',
  },
  delta: {
    fontSize: 11,
    color: THEME.muted,
    fontWeight: '600',
  },
  iconTotal: {
    marginLeft: 3,
  },
  iconDelta: {
    marginLeft: 2,
  },
});
