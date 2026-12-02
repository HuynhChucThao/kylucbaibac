import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import {
  AppTouchable as TouchableOpacity,
  ConfirmModal,
  ScreenHeader,
} from '../components';
import { useGameStore } from '../store/useGameStore';
import { BRUTAL_BORDER, BRUTAL_BUTTON, THEME } from '../theme/neoBrutal';
import { SavedGameSession } from '../types/game';

function formatSavedDate(iso: string): string {
  try {
    const d = new Date(iso);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm} • ${hh}:${min}`;
  } catch {
    return '';
  }
}

export function HistoryScreen() {
  const router = useRouter();
  const {
    gameHistory,
    closeHistory,
    openHistoryGame,
    deleteHistoryGame,
    showToast,
  } = useGameStore();
  const [deletingItem, setDeletingItem] = useState<SavedGameSession | null>(
    null,
  );

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.container}>
        <ScreenHeader
          title="Lịch Sử Bàn Chơi"
          backLabel="Trang chủ"
          onBack={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              closeHistory();
              router.replace('/');
            }
          }}
        />

        <Text style={styles.subtitle}>
          Xem lại kết quả tổng kết và bảng điểm từng ván của các trận đã hoàn
          tất.
        </Text>

        {gameHistory.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>♠ ♥ ♦ ♣</Text>
            <Text style={styles.emptyTitle}>Chưa có trận nào được lưu</Text>
            <Text style={styles.emptyDesc}>
              Sau khi hoàn tất bàn chơi và tổng kết, hãy bấm "Lưu vào Lịch sử"
              để lưu lại kết quả.
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {gameHistory.map((item, idx) => {
              const sorted = [...item.players].sort(
                (a, b) => b.currentScore - a.currentScore,
              );
              const winner =
                item.players.find((p) => p.id === item.winnerId) ?? sorted[0];
              const cardBg = THEME.pastels[idx % THEME.pastels.length];

              return (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.9}
                  style={[styles.card, { backgroundColor: cardBg }]}
                  onPress={() => {
                    openHistoryGame(item.id);
                    router.push('/summary');
                  }}
                >
                  <View style={styles.cardHeader}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {winner ? `👑 ${winner.displayName} thắng` : 'Đã tổng kết'}
                    </Text>
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>
                        {item.rounds.length} ván
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.playersText}>
                    {sorted
                      .map((p) => `${p.displayName}: ${p.currentScore}`)
                      .join(' · ')}
                  </Text>

                  <View style={styles.cardFooter}>
                    <Text style={styles.dateText}>
                      {formatSavedDate(item.savedAt)} • {item.playerCount} người
                    </Text>
                    <View style={styles.footerActions}>
                      <TouchableOpacity
                        style={styles.viewBtn}
                        onPress={() => {
                    openHistoryGame(item.id);
                    router.push('/summary');
                  }}
                      >
                        <Text style={styles.viewBtnText}>Xem lại →</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.deleteBtn}
                        onPress={() => setDeletingItem(item)}
                        accessibilityLabel="Xóa lịch sử trận này"
                      >
                        <Ionicons
                          name="trash-outline"
                          size={16}
                          color={THEME.loseText}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      <ConfirmModal
        visible={deletingItem !== null}
        title="Xóa lịch sử?"
        description="Bạn có chắc muốn xóa trận đấu này khỏi Lịch sử không?"
        confirmLabel="Xóa"
        confirmVariant="danger"
        onCancel={() => setDeletingItem(null)}
        onConfirm={() => {
          if (deletingItem) {
            deleteHistoryGame(deletingItem.id);
            showToast('Đã xóa khỏi Lịch sử!');
          }
          setDeletingItem(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  container: {
    padding: 20,
    paddingTop: 46,
    paddingBottom: 60,
    flexGrow: 1,
  },
  title: {
    fontSize: 26,
    fontWeight: '900',
    color: THEME.ink,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    color: THEME.muted,
    marginBottom: 18,
    lineHeight: 19,
  },
  emptyCard: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    ...BRUTAL_BORDER,
  },
  emptyIcon: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 6,
    color: THEME.ink,
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.ink,
    marginBottom: 4,
  },
  emptyDesc: {
    fontSize: 13,
    color: THEME.muted,
    textAlign: 'center',
    lineHeight: 19,
  },
  list: {
    gap: 12,
  },
  card: {
    borderRadius: 16,
    padding: 14,
    ...BRUTAL_BORDER,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  cardTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '900',
    color: THEME.ink,
  },
  badge: {
    backgroundColor: THEME.surface,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: THEME.ink,
  },
  playersText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.ink,
    marginBottom: 10,
    lineHeight: 18,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  dateText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.muted,
  },
  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  viewBtn: {
    backgroundColor: THEME.sage,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 7,
    ...BRUTAL_BUTTON,
  },
  viewBtnText: {
    color: THEME.surface,
    fontSize: 12,
    fontWeight: '800',
  },
  deleteBtn: {
    width: 36,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.loseBg,
    borderRadius: 9,
    ...BRUTAL_BUTTON,
  },
});
