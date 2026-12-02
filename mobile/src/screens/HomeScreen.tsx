import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AppTouchable as TouchableOpacity, ConfirmModal } from '../components';
import { playSound } from '../services/soundFeedback';
import { useGameStore } from '../store/useGameStore';
import { BRUTAL_BORDER, BRUTAL_BUTTON, THEME } from '../theme/neoBrutal';
import {
  CustomGameDefinition,
  GameType,
  HighlightMode,
  RoundInputMode,
  SavedGameSession,
  WinCondition,
} from '../types/game';

interface GameCardItem {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  bg: string;
  available: boolean;
  isCustom?: boolean;
}

const GAME_CARDS: GameCardItem[] = [
  {
    id: 'tien_len',
    title: 'Tiến Lên',
    subtitle: '2–4 người',
    icon: '♥️',
    bg: THEME.pastels[0],
    available: true,
  },
  {
    id: 'custom',
    title: 'Tự Do',
    subtitle: 'Ghi điểm mọi trò chơi',
    icon: '🎲',
    bg: THEME.pastels[3],
    available: true,
  },
];

const GAME_ICONS = ['🎲', '🎴', '🎯', '♠️', '🏆'];

export function HomeScreen() {
  const router = useRouter();
  const {
    selectGame,
    openHistory,
    savedInProgressGames,
    gameHistory,
    customGames,
    addCustomGame,
    deleteCustomGame,
    resumeSavedGame,
    deleteSavedGame,
    soundEnabled,
    setSoundEnabled,
    showToast,
  } = useGameStore();

  const [deletingGame, setDeletingGame] = useState<SavedGameSession | null>(
    null,
  );
  const [deletingCustomGame, setDeletingCustomGame] =
    useState<CustomGameDefinition | null>(null);
  const [showHomeSettings, setShowHomeSettings] = useState<boolean>(false);

  // Create new game modal state
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [newGameName, setNewGameName] = useState<string>('');
  const [newGameNameError, setNewGameNameError] = useState<string | null>(null);
  const [newGameIcon, setNewGameIcon] = useState<string>('🎲');
  const [newInputMode, setNewInputMode] =
    useState<RoundInputMode>('direct_points');
  const [newWinCondition, setNewWinCondition] =
    useState<WinCondition>('highest_score');
  const [newHighlightMode, setNewHighlightMode] = useState<HighlightMode>(
    'highest_green_lowest_red',
  );

  const resolveGameTitle = (gameType?: GameType) => {
    if (!gameType || gameType === 'tien_len') return 'Tiến Lên';
    if (gameType === 'custom') return 'Tự Do';
    return customGames.find((g) => g.id === gameType)?.name ?? 'Trò chơi';
  };

  const handleOpenCreate = () => {
    setNewGameName('');
    setNewGameNameError(null);
    setNewGameIcon('🎲');
    setNewInputMode('direct_points');
    setNewWinCondition('highest_score');
    setNewHighlightMode('highest_green_lowest_red');
    setShowCreateModal(true);
  };

  const handleCreateGame = async () => {
    const name = newGameName.trim();
    if (!name) {
      setNewGameNameError('Vui lòng nhập tên trò chơi.');
      return;
    }
    const lower = name.toLowerCase();
    const isDuplicate =
      GAME_CARDS.some((g) => g.title.toLowerCase() === lower) ||
      customGames.some((g) => g.name.trim().toLowerCase() === lower);
    if (isDuplicate) {
      setNewGameNameError('Tên trò chơi này đã tồn tại.');
      return;
    }
    const created = await addCustomGame({
      name,
      icon: newGameIcon,
      inputMode: newInputMode,
      winCondition: newWinCondition,
      highlightMode: newHighlightMode,
    });
    setShowCreateModal(false);
    showToast(`Đã tạo trò chơi "${name}"!`);
    selectGame(created.id);
    router.push('/setup');
  };

  const allCards: GameCardItem[] = [
    ...GAME_CARDS,
    ...customGames.map((cg, idx) => ({
      id: cg.id,
      title: cg.name,
      subtitle: `${cg.inputMode === 'ranking' ? 'Thứ tự về' : 'Nhập điểm'} • ${cg.winCondition === 'lowest_score' ? 'Ít điểm thắng' : 'Cao điểm thắng'
        }`,
      icon: cg.icon,
      bg: THEME.pastels[idx % THEME.pastels.length],
      available: true,
      isCustom: true,
    })),
  ];

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.topRow}>
          <View style={styles.brandGroup}>
            <View style={styles.brandMark}>
              <Text style={styles.brandMarkText}>♠</Text>
            </View>
            <View>
              <Text style={styles.brandTitle}>KÝ SỰ BÀI BẠC</Text>
              <Text style={styles.brandSub}>Nhanh • Gọn • Lẹ</Text>
            </View>
          </View>
          <View style={styles.topActions}>
            <TouchableOpacity
              style={styles.settingsIconBtn}
              onPress={() => setShowHomeSettings(true)}
              accessibilityRole="button"
              accessibilityLabel="Cài đặt âm thanh"
            >
              <Ionicons name="settings-outline" size={16} color={THEME.ink} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.historyBtn}
              onPress={() => {
                openHistory();
                router.push('/history');
              }}
            >
              <Ionicons name="time-outline" size={15} color={THEME.ink} />
              <Text style={styles.historyBtnText}>
                Lịch sử{gameHistory.length > 0 ? ` (${gameHistory.length})` : ''}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.headerDivider} />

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
                      {resolveGameTitle(game.gameType)} • {game.playerCount}{' '}
                      người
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
                      onPress={() => {
                        resumeSavedGame(game.id);
                        router.push('/game');
                      }}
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
          {allCards.map((card) => (
            <TouchableOpacity
              key={card.id}
              activeOpacity={card.available ? 0.85 : 1}
              style={[
                styles.card,
                { backgroundColor: card.bg },
                !card.available && styles.cardDisabled,
              ]}
              onPress={() => {
                if (card.available) {
                  selectGame(card.id);
                  router.push('/setup');
                }
              }}
            >
              {card.isCustom && (
                <TouchableOpacity
                  style={styles.cardDeleteBtn}
                  onPress={() => {
                    const found = customGames.find((g) => g.id === card.id);
                    if (found) setDeletingCustomGame(found);
                  }}
                  accessibilityLabel="Xóa trò chơi"
                >
                  <Ionicons name="close" size={13} color={THEME.ink} />
                </TouchableOpacity>
              )}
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

          {/* Add New Game Card */}
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.addGameCard}
            onPress={handleOpenCreate}
          >
            <View style={styles.addGameIconWrap}>
              <Ionicons name="add" size={26} color={THEME.surface} />
            </View>
            <Text style={styles.cardTitle}>Tạo game mới</Text>
            <Text style={styles.cardSubtitle}>
              Tự chọn cách nhập & cách thắng
            </Text>
          </TouchableOpacity>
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
            showToast('Đã xóa bàn đang lưu!');
          }
          setDeletingGame(null);
        }}
      />

      <ConfirmModal
        visible={deletingCustomGame !== null}
        title="Xóa trò chơi?"
        description={`Bạn có chắc muốn xóa trò chơi "${deletingCustomGame?.name ?? ''}" khỏi Trang chủ không?`}
        confirmLabel="Xóa"
        confirmVariant="danger"
        onCancel={() => setDeletingCustomGame(null)}
        onConfirm={() => {
          if (deletingCustomGame) {
            deleteCustomGame(deletingCustomGame.id);
            showToast('Đã xóa trò chơi!');
          }
          setDeletingCustomGame(null);
        }}
      />

      {/* Create Game Modal */}
      <Modal
        visible={showCreateModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCreateModal(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalCard}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.modalTitle}>Tạo Trò Chơi Mới</Text>

              <Text style={styles.modalLabel}>Tên trò chơi</Text>
              <TextInput
                style={[
                  styles.modalInput,
                  newGameNameError && styles.modalInputError,
                ]}
                value={newGameName}
                onChangeText={(txt) => {
                  setNewGameName(txt);
                  if (newGameNameError && txt.trim()) {
                    setNewGameNameError(null);
                  }
                }}
                placeholder="VD: Đếm lá, Xì Dách, Cào..."
                placeholderTextColor={THEME.subtle}
              />
              {newGameNameError && (
                <Text style={styles.modalErrorText}>{newGameNameError}</Text>
              )}

              <Text style={styles.modalLabel}>Biểu tượng</Text>
              <View style={styles.iconRow}>
                {GAME_ICONS.map((ic) => (
                  <TouchableOpacity
                    key={ic}
                    style={[
                      styles.iconPickBtn,
                      newGameIcon === ic && styles.iconPickBtnActive,
                    ]}
                    onPress={() => setNewGameIcon(ic)}
                  >
                    <Text style={styles.iconPickText}>{ic}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.modalLabel}>1. Cách nhập điểm mỗi ván</Text>
              <View style={styles.optRow}>
                <TouchableOpacity
                  style={[
                    styles.optChip,
                    newInputMode === 'direct_points' && styles.optChipActive,
                  ]}
                  onPress={() => setNewInputMode('direct_points')}
                >
                  <Text
                    style={[
                      styles.optChipText,
                      newInputMode === 'direct_points' &&
                      styles.optChipTextActive,
                    ]}
                  >
                    Nhập điểm số
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.optChip,
                    newInputMode === 'ranking' && styles.optChipActive,
                  ]}
                  onPress={() => setNewInputMode('ranking')}
                >
                  <Text
                    style={[
                      styles.optChipText,
                      newInputMode === 'ranking' && styles.optChipTextActive,
                    ]}
                  >
                    Chọn Nhất, Nhì...
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.modalLabel}>2. Cách thắng chung cuộc</Text>
              <View style={styles.optRow}>
                <TouchableOpacity
                  style={[
                    styles.optChip,
                    newWinCondition === 'highest_score' && styles.optChipActive,
                  ]}
                  onPress={() => {
                    setNewWinCondition('highest_score');
                    setNewHighlightMode('highest_green_lowest_red');
                  }}
                >
                  <Text
                    style={[
                      styles.optChipText,
                      newWinCondition === 'highest_score' &&
                      styles.optChipTextActive,
                    ]}
                  >
                    Cao điểm nhất thắng
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.optChip,
                    newWinCondition === 'lowest_score' && styles.optChipActive,
                  ]}
                  onPress={() => {
                    setNewWinCondition('lowest_score');
                    setNewHighlightMode('lowest_green_highest_red');
                  }}
                >
                  <Text
                    style={[
                      styles.optChipText,
                      newWinCondition === 'lowest_score' &&
                      styles.optChipTextActive,
                    ]}
                  >
                    Nhỏ điểm nhất thắng
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.modalCancelBtn}
                  onPress={() => setShowCreateModal(false)}
                >
                  <Text style={styles.modalCancelText}>Hủy</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.modalSaveBtn}
                  onPress={handleCreateGame}
                >
                  <Text style={styles.modalSaveText}>Tạo & Mở bàn →</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Home Quick Settings Modal */}
      <Modal
        visible={showHomeSettings}
        transparent
        animationType="fade"
        onRequestClose={() => setShowHomeSettings(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.settingsModalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Cài đặt</Text>
              <TouchableOpacity
                onPress={() => setShowHomeSettings(false)}
                accessibilityLabel="Đóng cài đặt"
              >
                <Ionicons name="close" size={22} color={THEME.ink} />
              </TouchableOpacity>
            </View>

            <View style={styles.settingRow}>
              <View style={styles.settingIconBox}>
                <Ionicons
                  name={soundEnabled ? 'volume-high' : 'volume-mute'}
                  size={18}
                  color={THEME.ink}
                />
              </View>
              <View style={styles.settingInfo}>
                <Text style={styles.settingLabel}>Âm thanh hiệu ứng</Text>
                <Text style={styles.settingDesc}>
                  Tiếng bấm nút, chốt ván, phạt & chiến thắng
                </Text>
              </View>
              <Switch
                value={soundEnabled}
                onValueChange={(nextVal) => {
                  void setSoundEnabled(nextVal);
                  if (nextVal) {
                    playSound('confirm', { force: true });
                  }
                }}
                trackColor={{ false: '#D4D4D8', true: THEME.sage }}
                thumbColor={THEME.surface}
              />
            </View>

            <TouchableOpacity
              style={styles.settingsDoneBtn}
              onPress={() => setShowHomeSettings(false)}
            >
              <Text style={styles.settingsDoneText}>Xong</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
    paddingTop: 34,
    paddingBottom: 40,
    backgroundColor: THEME.bg,
    flexGrow: 1,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    gap: 10,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
  },
  brandMark: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: THEME.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkText: {
    color: THEME.cream,
    fontSize: 18,
    fontWeight: '900',
  },
  brandTitle: {
    color: THEME.ink,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  brandSub: {
    color: THEME.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  headerDivider: {
    height: 1.5,
    backgroundColor: THEME.ink,
    opacity: 0.12,
    marginBottom: 14,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  settingsIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 999,
    backgroundColor: THEME.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...BRUTAL_BUTTON,
  },
  historyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: THEME.cream,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    ...BRUTAL_BUTTON,
  },
  historyBtnText: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '800',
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
    position: 'relative',
    ...BRUTAL_BORDER,
  },
  cardDisabled: {
    opacity: 0.65,
  },
  cardDeleteBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 999,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.ink,
    alignItems: 'center',
    justifyContent: 'center',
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
  addGameCard: {
    width: '48%',
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.surfaceAlt,
    borderStyle: 'dashed',
    ...BRUTAL_BORDER,
  },
  addGameIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: THEME.slateBlue,
    borderWidth: 2,
    borderColor: THEME.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 390,
    maxHeight: '88%',
    backgroundColor: THEME.surface,
    borderRadius: 18,
    padding: 18,
    ...BRUTAL_BORDER,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: THEME.ink,
    marginBottom: 12,
  },
  modalLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.ink,
    marginTop: 10,
    marginBottom: 6,
  },
  modalInput: {
    backgroundColor: THEME.bg,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    fontWeight: '700',
    color: THEME.ink,
    ...BRUTAL_BORDER,
  },
  modalInputError: {
    borderColor: THEME.loseText,
  },
  modalErrorText: {
    color: THEME.loseText,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
  },
  iconRow: {
    flexDirection: 'row',
    gap: 8,
  },
  iconPickBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: THEME.bg,
    ...BRUTAL_BORDER,
  },
  iconPickBtnActive: {
    backgroundColor: THEME.cream,
    borderColor: THEME.amber,
    borderWidth: 2.5,
  },
  iconPickText: {
    fontSize: 18,
  },
  optRow: {
    flexDirection: 'row',
    gap: 8,
  },
  optCol: {
    gap: 6,
  },
  optChip: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: THEME.bg,
    alignItems: 'center',
    ...BRUTAL_BORDER,
  },
  optChipActive: {
    backgroundColor: THEME.slateBlue,
  },
  optChipText: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.ink,
    textAlign: 'center',
  },
  optChipTextActive: {
    color: THEME.surface,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: THEME.cream,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    ...BRUTAL_BUTTON,
  },
  modalCancelText: {
    color: THEME.ink,
    fontWeight: '800',
    fontSize: 13,
  },
  modalSaveBtn: {
    flex: 1.5,
    backgroundColor: THEME.sage,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    ...BRUTAL_BUTTON,
  },
  modalSaveText: {
    color: THEME.surface,
    fontWeight: '800',
    fontSize: 13,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  settingsModalCard: {
    width: '100%',
    maxWidth: 360,
    alignSelf: 'center',
    backgroundColor: THEME.surface,
    borderRadius: 18,
    padding: 16,
    ...BRUTAL_BORDER,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: THEME.bg,
    borderRadius: 12,
    padding: 12,
    ...BRUTAL_BORDER,
  },
  settingIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: THEME.cream,
    alignItems: 'center',
    justifyContent: 'center',
    ...BRUTAL_BORDER,
  },
  settingInfo: {
    flex: 1,
  },
  settingLabel: {
    color: THEME.ink,
    fontSize: 14,
    fontWeight: '800',
  },
  settingDesc: {
    color: THEME.muted,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  settingsDoneBtn: {
    marginTop: 14,
    backgroundColor: THEME.sage,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    ...BRUTAL_BUTTON,
  },
  settingsDoneText: {
    color: THEME.surface,
    fontWeight: '900',
    fontSize: 13,
  },
});
