import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppTouchable as TouchableOpacity,
  ConfirmModal,
  SavedSetupCard,
  ScreenHeader,
} from '../components';
import {
  DEFAULT_PENALTY_RULES,
  PlayerCount,
  RANK_LABELS,
  RankPointsConfig,
  SavedTableSetup,
  TargetOption,
} from '../types/game';
import { useGameStore } from '../store/useGameStore';
import { BRUTAL_BORDER, BRUTAL_BUTTON, THEME } from '../theme/neoBrutal';

export const TARGET_LABELS: Record<TargetOption, string> = {
  unlimited: 'Không giới hạn',
  '50': '50 điểm',
  '100': '100 điểm',
  custom: 'Tùy chỉnh',
};

export function resolveTargetScoreValue(
  targetOption: TargetOption,
  customTarget: string,
): number | null {
  if (targetOption === 'unlimited') return null;
  if (targetOption === 'custom') {
    const parsed = parseInt(customTarget, 10);
    return Number.isNaN(parsed) || parsed <= 0 ? 10 : parsed;
  }
  return parseInt(targetOption, 10);
}

export function formatRankSummary(
  playerCount: PlayerCount,
  rankPoints: RankPointsConfig,
): string {
  return Array.from({ length: playerCount })
    .map((_, idx) => {
      const rank = idx + 1;
      const lbl = rank === playerCount ? 'Bét' : RANK_LABELS[rank];
      return `${lbl} ${rankPoints[rank] ?? 0}`;
    })
    .join(' / ');
}

export function formatTargetSummary(
  targetOption: TargetOption,
  customTarget: string,
): string {
  return targetOption === 'custom'
    ? `${customTarget || '10'} điểm`
    : TARGET_LABELS[targetOption];
}

export function SetupScreen() {
  const router = useRouter();
  const {
    selectedGame,
    savedSetups,
    customGames,
    startGame,
    deleteTableSetup,
    goHome,
    showToast,
  } = useGameStore();

  const currentGameType = selectedGame ?? 'tien_len';
  const customGameDef = customGames.find((g) => g.id === currentGameType);
  const isFreeMode =
    currentGameType === 'custom' ||
    customGameDef?.inputMode === 'direct_points';
  const filteredSetups = savedSetups.filter(
    (s) => (s.gameType ?? 'tien_len') === currentGameType,
  );

  const [selectedSetupId, setSelectedSetupId] = useState<string | null>(
    filteredSetups[0]?.id ?? null,
  );
  const [deletingSetup, setDeletingSetup] = useState<SavedTableSetup | null>(
    null,
  );

  const handleQuickPlay = (setup: SavedTableSetup) => {
    const useRules =
      setup.usePenaltyRules ??
      (setup.penaltyRules?.some((r) => r.enabled) ?? true);
    const rules = !useRules
      ? []
      : setup.penaltyRules?.length
        ? setup.penaltyRules
        : DEFAULT_PENALTY_RULES.map((r) => ({ ...r }));
    startGame(
      setup.playerCount,
      setup.playerNames.slice(0, setup.playerCount),
      setup.rankPoints,
      resolveTargetScoreValue(setup.targetOption, setup.customTarget),
      rules,
      setup.preventNegativeScore ?? false,
      setup.showRoundDelta ?? false,
      setup.gameType ?? currentGameType,
      setup.winCondition ?? customGameDef?.winCondition,
      setup.highlightMode ?? customGameDef?.highlightMode,
    );
    router.push('/game');
  };

  const handleConfirmDelete = async () => {
    if (!deletingSetup) return;
    const id = deletingSetup.id;
    setDeletingSetup(null);
    await deleteTableSetup(id);
    if (selectedSetupId === id) {
      setSelectedSetupId(null);
    }
    showToast('Đã xóa thiết lập!');
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.container}>
        <ScreenHeader
          title={
            customGameDef
              ? `Thiết Lập ${customGameDef.name}`
              : isFreeMode
                ? 'Thiết Lập Bàn Tự Do'
                : 'Thiết Lập Bàn Chơi'
          }
          backLabel="Trang chủ"
          onBack={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              goHome();
              router.replace('/');
            }
          }}
        />
        <Text style={styles.listSubtitle}>
          Chạm vào thẻ thiết lập cũ để chơi nhanh, chỉnh sửa hoặc xóa, hoặc tạo
          thiết lập mới.
        </Text>

        <TouchableOpacity
          style={styles.addSetupBtn}
          onPress={() => router.push('/setup-form')}
        >
          <Text style={styles.addSetupBtnText}>
            + Thêm thiết lập bàn chơi mới
          </Text>
        </TouchableOpacity>

        {filteredSetups.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>♠ ♥ ♦ ♣</Text>
            <Text style={styles.emptyTitle}>
              Chưa có thiết lập bàn chơi nào
            </Text>
            <Text style={styles.emptyDesc}>
              Nhấn nút phía trên để tạo và lưu thiết lập bàn chơi đầu tiên của
              bạn.
            </Text>
          </View>
        ) : (
          <View style={styles.setupList}>
            {filteredSetups.map((setup, idx) => (
              <SavedSetupCard
                key={setup.id}
                setup={setup}
                backgroundColor={THEME.pastels[idx % THEME.pastels.length]}
                selected={selectedSetupId === setup.id}
                rankSummary={
                  isFreeMode
                    ? 'Nhập điểm trực tiếp'
                    : formatRankSummary(setup.playerCount, setup.rankPoints)
                }
                targetSummary={formatTargetSummary(
                  setup.targetOption,
                  setup.customTarget,
                )}
                onSelect={() => setSelectedSetupId(setup.id)}
                onQuickPlay={() => handleQuickPlay(setup)}
                onEdit={() =>
                  router.push({
                    pathname: '/setup-form',
                    params: { setupId: setup.id },
                  })
                }
                onDelete={() => setDeletingSetup(setup)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <ConfirmModal
        visible={deletingSetup !== null}
        title="Xóa thiết lập?"
        description={`Bạn có chắc muốn xóa thiết lập "${deletingSetup?.name ?? ''}" không?`}
        confirmLabel="Xóa"
        confirmVariant="danger"
        onCancel={() => setDeletingSetup(null)}
        onConfirm={handleConfirmDelete}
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
    backgroundColor: THEME.bg,
    flexGrow: 1,
  },
  listSubtitle: {
    fontSize: 13,
    color: THEME.muted,
    marginBottom: 14,
    lineHeight: 19,
  },
  addSetupBtn: {
    backgroundColor: THEME.slateBlue,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginBottom: 16,
    ...BRUTAL_BUTTON,
  },
  addSetupBtnText: {
    color: THEME.surface,
    fontSize: 15,
    fontWeight: '900',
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
  setupList: {
    gap: 12,
  },
});
