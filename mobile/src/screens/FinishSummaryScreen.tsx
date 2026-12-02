import React, { useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import {
  AppTouchable as TouchableOpacity,
  ConfirmModal,
} from '../components';
import { playSound } from '../services/soundFeedback';
import { useGameStore } from '../store/useGameStore';
import { BRUTAL_BORDER, BRUTAL_BUTTON, THEME } from '../theme/neoBrutal';

interface AwardCardItem {
  id: string;
  icon: string;
  shortLabel: string;
  title: string;
  winnersText: string;
  statText: string;
  accentColor: string;
  statColor: string;
}

export function FinishSummaryScreen() {
  const router = useRouter();
  const { width: winWidth, height: winHeight } = useWindowDimensions();
  const isLandscape = winWidth > winHeight && winWidth >= 560;

  const {
    sessionId,
    players,
    rounds,
    playerCount,
    winnerId,
    winCondition,
    viewingHistory,
    gameHistory,
    soundEnabled,
    openBoardReview,
    resetGame,
    saveCurrentGameToHistory,
    exitHistoryGameView,
    undoLastRound,
  } = useGameStore();

  useEffect(() => {
    if (!viewingHistory) {
      playSound('win', { enabled: soundEnabled });
    }
    // Play victory fanfare once on initial mount when finishing a match
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [confirmUndoRound, setConfirmUndoRound] = useState<boolean>(false);
  const isSavedToHistory = Boolean(
    sessionId && gameHistory.some((g) => g.id === sessionId),
  );

  const summary = useMemo(() => {
    const sorted = [...players].sort((a, b) => {
      if (b.currentScore !== a.currentScore) {
        return winCondition === 'lowest_score'
          ? a.currentScore - b.currentScore
          : b.currentScore - a.currentScore;
      }
      return a.seatOrder - b.seatOrder;
    });

    let currentRank = 1;
    const standings = sorted.map((player, idx) => {
      if (
        idx > 0 &&
        (winCondition === 'lowest_score'
          ? player.currentScore > sorted[idx - 1].currentScore
          : player.currentScore < sorted[idx - 1].currentScore)
      ) {
        currentRank = idx + 1;
      }
      return { player, rank: currentRank };
    });

    const statsByPlayer: Record<
      string,
      {
        firstCount: number;
        lastCount: number;
        rewardPoints: number;
        penaltyPoints: number;
      }
    > = {};
    players.forEach((p) => {
      statsByPlayer[p.id] = {
        firstCount: 0,
        lastCount: 0,
        rewardPoints: 0,
        penaltyPoints: 0,
      };
    });

    rounds.forEach((round) => {
      round.entries.forEach((entry) => {
        const st = statsByPlayer[entry.playerId];
        if (!st) return;
        if (entry.rank === 1) st.firstCount += 1;
        if (entry.rank === playerCount) st.lastCount += 1;
        if (entry.bonusPoints > 0) st.rewardPoints += entry.bonusPoints;
        if (entry.bonusPoints < 0)
          st.penaltyPoints += Math.abs(entry.bonusPoints);
      });
    });

    const pickLeaders = (
      selector: (s: (typeof statsByPlayer)[string]) => number,
    ) => {
      let maxVal = 0;
      let leaders: string[] = [];
      players.forEach((p) => {
        const val = selector(statsByPlayer[p.id]);
        if (val > maxVal) {
          maxVal = val;
          leaders = [p.displayName];
        } else if (val > 0 && val === maxVal) {
          leaders.push(p.displayName);
        }
      });
      return { maxVal, leaders };
    };

    const awards: AwardCardItem[] = [];

    const mostFirst = pickLeaders((s) => s.firstCount);
    if (mostFirst.maxVal > 0) {
      awards.push({
        id: 'most-first',
        icon: '👑',
        shortLabel: 'NHẤT',
        title: 'Về Nhất nhiều nhất',
        winnersText: mostFirst.leaders.join(', '),
        statText: `${mostFirst.maxVal} ván`,
        accentColor: THEME.sage,
        statColor: THEME.winText,
      });
    }

    const mostReward = pickLeaders((s) => s.rewardPoints);
    if (mostReward.maxVal > 0) {
      awards.push({
        id: 'most-reward',
        icon: '💰',
        shortLabel: 'THƯỞNG',
        title: 'Thưởng nhiều nhất',
        winnersText: mostReward.leaders.join(', '),
        statText: `+${mostReward.maxVal}`,
        accentColor: THEME.amber,
        statColor: THEME.ink,
      });
    }

    const mostPenalty = pickLeaders((s) => s.penaltyPoints);
    if (mostPenalty.maxVal > 0) {
      awards.push({
        id: 'most-penalty',
        icon: '💥',
        shortLabel: 'PHẠT',
        title: 'Bị phạt nhiều nhất',
        winnersText: mostPenalty.leaders.join(', '),
        statText: `-${mostPenalty.maxVal}`,
        accentColor: THEME.berry,
        statColor: THEME.loseText,
      });
    }

    const mostLast = pickLeaders((s) => s.lastCount);
    if (mostLast.maxVal > 0) {
      awards.push({
        id: 'most-last',
        icon: '🐢',
        shortLabel: 'BÉT',
        title: 'Về Bét nhiều nhất',
        winnersText: mostLast.leaders.join(', '),
        statText: `${mostLast.maxVal} ván`,
        accentColor: THEME.slateBlue,
        statColor: THEME.slateBlue,
      });
    }

    const topScore = standings[0]?.player.currentScore ?? 0;
    const topWinners = standings
      .filter((s) => s.player.currentScore === topScore)
      .map((s) => s.player.displayName);

    return { standings, awards, topWinners };
  }, [players, rounds, playerCount, winCondition]);

  const winner = players.find((p) => p.id === winnerId);
  const lastRoundNumber =
    rounds[rounds.length - 1]?.roundNumber ?? rounds.length;

  const podiumItems =
    summary.standings.length >= 3
      ? [
          {
            item: summary.standings[1],
            boxStyle: styles.podiumSecond,
            medal: '🥈',
            isTop: false,
          },
          {
            item: summary.standings[0],
            boxStyle: styles.podiumFirst,
            medal: '🥇',
            isTop: true,
          },
          {
            item: summary.standings[2],
            boxStyle: styles.podiumThird,
            medal: '🥉',
            isTop: false,
          },
        ]
      : summary.standings.map((item, idx) => ({
          item,
          boxStyle: idx === 0 ? styles.podiumFirst : styles.podiumSecond,
          medal: idx === 0 ? '🥇' : '🥈',
          isTop: idx === 0,
        }));

  return (
    <View style={[styles.screen, isLandscape && styles.screenLandscape]}>
      {/* Top Navigation */}
      <View style={styles.topBar}>
        {viewingHistory ? (
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
              } else {
                exitHistoryGameView();
                router.replace('/history');
              }
            }}
            accessibilityLabel="Quay lại Lịch sử"
          >
            <Ionicons name="chevron-back" size={20} color={THEME.ink} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => {
              openBoardReview();
              router.push('/game');
            }}
            accessibilityLabel="Xem lại bảng điểm"
          >
            <Ionicons name="chevron-back" size={20} color={THEME.ink} />
          </TouchableOpacity>
        )}
        <Text style={styles.topHeaderTitle} numberOfLines={1}>
          Tổng Kết Bàn
        </Text>
        <View style={styles.topPill}>
          <Text style={styles.topPillText}>
            🏆 {rounds.length} VÁN
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Celebration + Podium Card */}
        <View style={styles.heroCard}>
          <Text style={styles.heroTitle}>
            {summary.topWinners.length > 1
              ? `🎉 Đồng hạng Nhất: ${summary.topWinners.join(', ')}!`
              : winner
                ? `🎉 Chúc mừng ${winner.displayName}!`
                : '🎉 Kết thúc bàn chơi!'}
          </Text>
          <Text style={styles.heroSub}>
            Bảng xếp hạng chung cuộc ({playerCount} người chơi)
          </Text>

          <View style={styles.podiumRow}>
            {podiumItems.map(({ item, boxStyle, medal, isTop }) => (
              <View
                key={item.player.id}
                style={[styles.podiumBox, boxStyle]}
              >
                {isTop && <Text style={styles.podiumCrown}>👑</Text>}
                <Text style={styles.podiumRank}>
                  {medal} #{item.rank}
                </Text>
                <Text style={styles.podiumName}>
                  {item.player.displayName}
                </Text>
                <Text style={styles.podiumScore}>
                  {item.player.currentScore} điểm
                </Text>
              </View>
            ))}
          </View>

          {summary.standings[3] && (
            <View style={styles.podiumFourthPill}>
              <Text style={styles.podiumFourthText}>
                #{summary.standings[3].rank} •{' '}
                {summary.standings[3].player.displayName} •{' '}
                {summary.standings[3].player.currentScore} điểm
              </Text>
            </View>
          )}
        </View>

        {/* Prominent Award Cards */}
        {summary.awards.length > 0 && (
          <View style={styles.awardsSection}>
            <Text style={styles.sectionTitle}>🏅 Huy hiệu nổi bật</Text>
            <View style={styles.awardsList}>
              {summary.awards.map((award) => (
                <View key={award.id} style={styles.awardCard}>
                  <View
                    style={[
                      styles.awardAccentBar,
                      { backgroundColor: award.accentColor },
                    ]}
                  />
                  <View style={styles.awardLeftCol}>
                    <Text style={styles.awardShortLabel}>
                      {award.shortLabel}
                    </Text>
                    <Text style={styles.awardIcon}>{award.icon}</Text>
                  </View>
                  <View style={styles.awardBody}>
                    <Text style={styles.awardTitle}>{award.title}</Text>
                    <Text style={styles.awardWinners}>
                      {award.winnersText}
                    </Text>
                  </View>
                  <Text
                    style={[styles.awardStat, { color: award.statColor }]}
                  >
                    {award.statText}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      {/* Bottom Action Bar */}
      <View style={styles.bottomActions}>
        {viewingHistory ? (
          <TouchableOpacity
            style={[
              styles.newGameBtn,
              { flexDirection: 'row', justifyContent: 'center', gap: 6 },
            ]}
            onPress={() => {
              openBoardReview();
              router.push('/game');
            }}
          >
            <Ionicons name="grid-outline" size={16} color={THEME.ink} />
            <Text style={styles.newGameText}>Xem bảng điểm →</Text>
          </TouchableOpacity>
        ) : (
          <>
            <TouchableOpacity
              style={styles.newGameBtn}
              onPress={() => {
                if (router.canGoBack()) {
                  router.back();
                } else {
                  resetGame();
                  router.replace('/setup');
                }
              }}
            >
              <Text style={styles.newGameText}>Ván mới</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.continueBtn,
                isSavedToHistory && { opacity: 0.7 },
              ]}
              disabled={isSavedToHistory}
              onPress={async () => {
                await saveCurrentGameToHistory();
                useGameStore.getState().showToast('Đã lưu vào Lịch sử!');
              }}
            >
              <Text style={styles.continueText}>
                {isSavedToHistory ? '✓ Đã lưu Lịch sử' : 'Lưu vào Lịch sử'}
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      {/* Confirm Undo Modal */}
      <ConfirmModal
        visible={confirmUndoRound}
        title="Hoàn tác ván gần nhất?"
        description={`Bạn có chắc muốn hoàn tác và xóa Ván ${lastRoundNumber} khỏi bảng điểm?`}
        cancelLabel="Hủy"
        confirmLabel="Hoàn tác"
        confirmVariant="danger"
        onCancel={() => setConfirmUndoRound(false)}
        onConfirm={() => {
          setConfirmUndoRound(false);
          undoLastRound();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: THEME.bg,
    paddingTop: 42,
  },
  screenLandscape: {
    paddingTop: 10,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingBottom: 10,
    gap: 8,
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
  topHeaderTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '900',
    color: THEME.ink,
  },
  topPill: {
    backgroundColor: THEME.cream,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    flexShrink: 1,
  },
  topPillText: {
    color: THEME.ink,
    fontSize: 10,
    fontWeight: '900',
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingBottom: 20,
    gap: 16,
  },
  heroCard: {
    backgroundColor: THEME.surface,
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
    ...BRUTAL_BORDER,
  },
  heroTitle: {
    color: THEME.ink,
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'center',
  },
  heroSub: {
    color: THEME.muted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
  },
  podiumRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
    width: '100%',
  },
  podiumBox: {
    flex: 1,
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    ...BRUTAL_BUTTON,
  },
  podiumFirst: {
    backgroundColor: THEME.cream,
    minHeight: 112,
  },
  podiumSecond: {
    backgroundColor: THEME.pastels[0],
    minHeight: 90,
  },
  podiumThird: {
    backgroundColor: THEME.pastels[2],
    minHeight: 80,
  },
  podiumCrown: {
    fontSize: 20,
    marginBottom: 2,
  },
  podiumRank: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '900',
  },
  podiumName: {
    color: THEME.ink,
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
    textAlign: 'center',
  },
  podiumScore: {
    color: THEME.muted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  podiumFourthPill: {
    marginTop: 10,
    backgroundColor: THEME.surfaceAlt,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  podiumFourthText: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '800',
  },
  awardsSection: {
    gap: 10,
  },
  sectionTitle: {
    color: THEME.ink,
    fontSize: 15,
    fontWeight: '900',
    paddingHorizontal: 2,
  },
  awardsList: {
    gap: 10,
  },
  awardCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.surface,
    borderRadius: 14,
    overflow: 'hidden',
    paddingRight: 14,
    minHeight: 62,
    ...BRUTAL_BUTTON,
  },
  awardAccentBar: {
    width: 7,
    alignSelf: 'stretch',
  },
  awardLeftCol: {
    width: 60,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRightWidth: 1,
    borderRightColor: '#E4E4E7',
  },
  awardShortLabel: {
    color: THEME.muted,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  awardIcon: {
    fontSize: 18,
    marginTop: 2,
  },
  awardBody: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  awardTitle: {
    color: THEME.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  awardWinners: {
    color: THEME.ink,
    fontSize: 15,
    fontWeight: '900',
    marginTop: 1,
  },
  awardStat: {
    fontSize: 17,
    fontWeight: '900',
  },
  bottomActions: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 18,
    backgroundColor: THEME.surfaceAlt,
    borderTopWidth: 2,
    borderColor: THEME.ink,
  },
  newGameBtn: {
    flex: 1,
    backgroundColor: THEME.amber,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    ...BRUTAL_BUTTON,
  },
  newGameText: {
    color: THEME.ink,
    fontWeight: '900',
    fontSize: 14,
  },
  continueBtn: {
    flex: 1,
    backgroundColor: THEME.slateBlue,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    ...BRUTAL_BUTTON,
  },
  continueText: {
    color: THEME.surface,
    fontWeight: '900',
    fontSize: 14,
  },
  undoBtn: {
    backgroundColor: THEME.surface,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    ...BRUTAL_BUTTON,
  },
  undoText: {
    color: THEME.ink,
    fontWeight: '800',
    fontSize: 13,
  },
  btnDisabled: {
    opacity: 0.45,
  },
  confirmOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(24, 24, 27, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    zIndex: 50,
  },
  confirmCard: {
    width: '100%',
    backgroundColor: THEME.bg,
    borderRadius: 18,
    padding: 18,
    ...BRUTAL_BORDER,
  },
  confirmTitle: {
    color: THEME.ink,
    fontSize: 18,
    fontWeight: '900',
    marginBottom: 6,
  },
  confirmDesc: {
    color: THEME.muted,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  confirmRow: {
    flexDirection: 'row',
    gap: 10,
  },
  confirmStayBtn: {
    flex: 1,
    backgroundColor: THEME.surface,
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: 'center',
    ...BRUTAL_BUTTON,
  },
  confirmStayText: {
    color: THEME.ink,
    fontWeight: '800',
    fontSize: 13,
  },
  confirmResetBtn: {
    flex: 1,
    backgroundColor: THEME.loseBg,
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: 'center',
    ...BRUTAL_BUTTON,
  },
  confirmResetText: {
    color: THEME.loseText,
    fontWeight: '800',
    fontSize: 13,
  },
});
