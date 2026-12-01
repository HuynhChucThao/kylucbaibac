import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ConfirmModal } from '../components';
import { useGameStore } from '../store/useGameStore';
import { BRUTAL_BORDER, BRUTAL_BUTTON, THEME } from '../theme/neoBrutal';
import { SavedGameSession } from '../types/game';

interface GameCardItem {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  bg: string;
  available: boolean;
}

const GAME_CARDS: GameCardItem[] = [
  {
    id: 'tien_len',
    title: 'Tiến Lên',
    subtitle: '2–4 người',
    icon: '🃏',
    bg: THEME.pastels[0],
    available: true,
  },
  {
    id: 'phom',
    title: 'Phỏm / Tá Lả',
    subtitle: 'Ù, móm, đền chốt',
    icon: '🂡',
    bg: THEME.pastels[1],
    available: false,
  },
  {
    id: 'mau_binh',
    title: 'Mậu Binh',
    subtitle: 'Tính chi, sập hầm',
    icon: '🎴',
    bg: THEME.pastels[2],
    available: false,
  },
  {
    id: 'custom',
    title: 'Tự Do',
    subtitle: 'Ghi điểm mọi trò chơi',
    icon: '✨',
    bg: THEME.pastels[3],
    available: false,
  },
];

export function HomeScreen() {
  const {
    selectGame,
    openHistory,
    savedInProgressGames,
    gameHistory,
    resumeSavedGame,
    deleteSavedGame,
  } = useGameStore();

  const [deletingGame, setDeletingGame] = useState<SavedGameSession | null>(
    null,
  );

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.topRow}>
          <View style={styles.heroPill}>
            <Text style={styles.heroPillText}>
              SỔ GHI ĐIỂM ĐÁNH BÀI • NHANH & GỌN
            </Text>
          </View>
          <TouchableOpacity style={styles.historyBtn} onPress={openHistory}>
            <Ionicons name="time-outline" size={15} color={THEME.ink} />
            <Text style={styles.historyBtnText}>
              Lịch sử{gameHistory.length > 0 ? ` (${gameHistory.length})` : ''}
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.title}>Chọn Trò Chơi Để Bắt Đầu.</Text>
        <Text style={styles.subtitle}>
          Lưu điểm từng ván, tự động cộng dồn, hỗ trợ luật phạt riêng cho nhóm
          bạn.
        </Text>

        {savedInProgressGames.length > 0 && (
          <View style={styles.resumeSection}>
            <Text style={styles.resumeHeading}>Chơi tiếp bàn đang dở</Text>
            <View style={styles.resumeList}>
              {savedInProgressGames.map((game) => (
                <View key={game.id} style={styles.resumeCard}>
                  <View style={styles.resumeTopRow}>
                    <Text style={styles.resumeTitle} numberOfLines={1}>
                      Tiến Lên • {game.playerCount} người
                    </Text>
                    <View style={styles.resumeBadge}>
                      <Text style={styles.resumeBadgeText}>
                        {game.rounds.length} ván
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.resumePlayers}>
                    {game.players
                      .map((p) => `${p.displayName} (${p.currentScore})`)
                      .join(' · ')}
                  </Text>
                  <View style={styles.resumeActions}>
                    <TouchableOpacity
                      style={styles.resumePlayBtn}
                      onPress={() => resumeSavedGame(game.id)}
                    >
                      <Ionicons name="play" size={14} color={THEME.surface} />
                      <Text style={styles.resumePlayText}>Chơi tiếp</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.resumeDeleteBtn}
                      onPress={() => setDeletingGame(game)}
                      accessibilityLabel="Xóa bàn đang lưu"
                    >
                      <Ionicons
                        name="trash-outline"
                        size={17}
                        color={THEME.loseText}
                      />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        <View style={styles.grid}>
          {GAME_CARDS.map((card) => (
            <TouchableOpacity
              key={card.id}
              activeOpacity={card.available ? 0.85 : 1}
              style={[
                styles.card,
                { backgroundColor: card.bg },
                !card.available && styles.cardDisabled,
              ]}
              onPress={() => {
                if (card.available && card.id === 'tien_len') {
                  selectGame('tien_len');
                }
              }}
            >
              <Text style={styles.cardIcon}>{card.icon}</Text>
              <Text style={styles.cardTitle}>{card.title}</Text>
              <Text style={styles.cardSubtitle}>{card.subtitle}</Text>

              <View
                style={[
                  styles.cardBadge,
                  card.available ? styles.badgeActive : styles.badgeSoon,
                ]}
              >
                <Text
                  style={[
                    styles.cardBadgeText,
                    card.available && styles.cardBadgeTextActive,
                  ]}
                >
                  {card.available ? 'Mở bàn →' : 'Sắp ra mắt'}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      <ConfirmModal
        visible={deletingGame !== null}
        title="Xóa bàn đang lưu?"
        description="Bạn có chắc muốn xóa bàn chơi dở dang này khỏi mục Chơi tiếp không?"
        confirmLabel="Xóa"
        confirmVariant="danger"
        onCancel={() => setDeletingGame(null)}
        onConfirm={() => {
          if (deletingGame) {
            deleteSavedGame(deletingGame.id);
          }
          setDeletingGame(null);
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
    paddingTop: 56,
    paddingBottom: 40,
    backgroundColor: THEME.bg,
    flexGrow: 1,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
  },
  heroPill: {
    flexShrink: 1,
    backgroundColor: THEME.badgeBg,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  historyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: THEME.cream,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    ...BRUTAL_BUTTON,
  },
  historyBtnText: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '800',
  },
  heroPillText: {
    color: THEME.ink,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  title: {
    fontSize: 30,
    fontWeight: '900',
    color: THEME.ink,
    lineHeight: 36,
  },
  subtitle: {
    fontSize: 14,
    color: THEME.muted,
    marginTop: 8,
    marginBottom: 20,
    lineHeight: 20,
  },
  resumeSection: {
    marginBottom: 20,
  },
  resumeHeading: {
    fontSize: 13,
    fontWeight: '900',
    color: THEME.ink,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  resumeList: {
    gap: 10,
  },
  resumeCard: {
    backgroundColor: THEME.cream,
    borderRadius: 14,
    padding: 12,
    ...BRUTAL_BORDER,
  },
  resumeTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
    gap: 8,
  },
  resumeTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '900',
    color: THEME.ink,
  },
  resumeBadge: {
    backgroundColor: THEME.surface,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  resumeBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: THEME.ink,
  },
  resumePlayers: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.muted,
    marginBottom: 10,
  },
  resumeActions: {
    flexDirection: 'row',
    gap: 8,
  },
  resumePlayBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: THEME.sage,
    borderRadius: 10,
    paddingVertical: 8,
    ...BRUTAL_BUTTON,
  },
  resumePlayText: {
    color: THEME.surface,
    fontSize: 13,
    fontWeight: '800',
  },
  resumeDeleteBtn: {
    width: 42,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.loseBg,
    borderRadius: 10,
    paddingVertical: 8,
    ...BRUTAL_BUTTON,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  card: {
    width: '48%',
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
    ...BRUTAL_BORDER,
  },
  cardDisabled: {
    opacity: 0.65,
  },
  cardIcon: {
    fontSize: 40,
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: THEME.ink,
    textAlign: 'center',
  },
  cardSubtitle: {
    fontSize: 12,
    color: THEME.muted,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 14,
    minHeight: 32,
  },
  cardBadge: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    width: '100%',
    alignItems: 'center',
  },
  badgeActive: {
    backgroundColor: THEME.sage,
    ...BRUTAL_BUTTON,
  },
  badgeSoon: {
    backgroundColor: THEME.surface,
    borderWidth: 1.5,
    borderColor: THEME.ink,
  },
  cardBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.muted,
  },
  cardBadgeTextActive: {
    color: THEME.surface,
  },
});
