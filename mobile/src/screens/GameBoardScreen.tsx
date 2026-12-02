import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import {
  AppTouchable as TouchableOpacity,
  ConfirmModal,
  ConfirmVariant,
  ScoreCell,
} from '../components';
import { playSound } from '../services/soundFeedback';
import { useGameStore } from '../store/useGameStore';
import { PenaltyRule, RANK_LABELS, Round, RoundEvent } from '../types/game';
import { BRUTAL_BORDER, BRUTAL_BUTTON, THEME } from '../theme/neoBrutal';

interface TableRow {
  round: Round;
  cumulativeByPlayer: Record<string, number>;
  effectiveDeltaByPlayer: Record<string, number>;
}

export function GameBoardScreen() {
  const router = useRouter();
  const {
    players,
    rounds,
    activeGameType,
    winCondition,
    highlightMode,
    customGames,
    playerCount,
    rankPoints,
    penaltyRules,
    targetScore,
    preventNegativeScore,
    showRoundDelta: initialShowRoundDelta,
    isFinished,
    reviewingBoard,
    viewingHistory,
    winnerId,
    recordRound,
    recordDirectRound,
    updateRound,
    updateDirectRound,
    deleteRound,
    undoLastRound,
    finishGame,
    closeBoardReview,
    continuePlaying,
    resetGame,
    saveAndExitGame,
    soundEnabled,
    showToast,
  } = useGameStore();

  const { width: winWidth, height: winHeight } = useWindowDimensions();
  const isWideSplit =
    (winWidth > winHeight && winWidth >= 560) || winWidth >= 700;
  const isCompactLandscape = isWideSplit && winHeight < 520;
  const isLargeScreen = isWideSplit && winHeight >= 520;

  const customGameDef = customGames.find((g) => g.id === activeGameType);
  const isFreeMode =
    activeGameType === 'custom' ||
    customGameDef?.inputMode === 'direct_points';
  const boardTitle = customGameDef
    ? `Bàn ${customGameDef.name} (${playerCount} người)`
    : isFreeMode
      ? `Bàn Tự Do (${playerCount} người)`
      : `Bàn Tiến Lên (${playerCount} người)`;

  const [rankSlots, setRankSlots] = useState<(string | null)[]>(() =>
    Array(playerCount).fill(null),
  );
  const [directInputs, setDirectInputs] = useState<Record<string, string>>({});
  const [pendingEvents, setPendingEvents] = useState<RoundEvent[]>([]);
  const [editingRoundId, setEditingRoundId] = useState<string | null>(null);
  const [confirmLeaveToSetup, setConfirmLeaveToSetup] =
    useState<boolean>(false);
  const [confirmFinishGame, setConfirmFinishGame] = useState<boolean>(false);
  const [confirmUndoRound, setConfirmUndoRound] = useState<boolean>(false);
  const [showDelta, setShowDelta] = useState<boolean>(initialShowRoundDelta);

  // Option 2: Inline quick-penalty state using the 4 shared player cards
  const [penaltyMenuOpen, setPenaltyMenuOpen] = useState<boolean>(false);
  const [activeRule, setActiveRule] = useState<PenaltyRule | null>(null);
  const [penaltyPicks, setPenaltyPicks] = useState<string[]>([]);

  const enabledRules = useMemo(
    () => penaltyRules.filter((r) => r.enabled),
    [penaltyRules],
  );

  useEffect(() => {
    setRankSlots(Array(playerCount).fill(null));
  }, [playerCount]);

  const allLoseEvent = useMemo(
    () =>
      pendingEvents.find((ev) => ev.mode === 'toi_trang_all_lose') ?? null,
    [pendingEvents],
  );
  const isAllLoseLocked = allLoseEvent !== null;

  const rottenPlayerIds = useMemo(() => {
    const ids = new Set<string>();
    for (const ev of pendingEvents) {
      if (ev.mode === 'rotten' && ev.fromPlayerId) {
        ids.add(ev.fromPlayerId);
      }
    }
    return ids;
  }, [pendingEvents]);

  const lastSlotPlayerId = rankSlots[playerCount - 1] ?? null;
  const isRottenLocked = (playerId: string) =>
    lastSlotPlayerId === playerId && rottenPlayerIds.has(playerId);
  const isPlayerRankLocked = (playerId: string) =>
    isAllLoseLocked || isRottenLocked(playerId);
  const isOrderComplete =
    rankSlots.length === playerCount &&
    rankSlots.every((id): id is string => id !== null);

  const listRef = useRef<FlatList<TableRow>>(null);
  const directInputRefs = useRef<
    Record<string, React.ComponentRef<typeof TextInput> | null>
  >({});

  const tableRows = useMemo<TableRow[]>(() => {
    const running: Record<string, number> = {};
    players.forEach((p) => {
      running[p.id] = 0;
    });

    return rounds.map((round) => {
      const effectiveDeltaByPlayer: Record<string, number> = {};
      round.entries.forEach((entry) => {
        const prev = running[entry.playerId] ?? 0;
        const rawNext = prev + entry.totalDelta;
        const next = preventNegativeScore && rawNext < 0 ? prev : rawNext;
        running[entry.playerId] = next;
        effectiveDeltaByPlayer[entry.playerId] = next - prev;
      });
      return {
        round,
        cumulativeByPlayer: { ...running },
        effectiveDeltaByPlayer,
      };
    });
  }, [players, rounds, preventNegativeScore]);

  useEffect(() => {
    if (isFinished && !reviewingBoard) {
      router.replace('/summary');
    }
  }, [isFinished, reviewingBoard, router]);

  useEffect(() => {
    if (tableRows.length > 0 && !editingRoundId) {
      setTimeout(() => {
        listRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [tableRows.length, editingRoundId]);

  const cancelPenaltyMode = () => {
    setActiveRule(null);
    setPenaltyPicks([]);
  };

  const handleSelectPenaltyChip = (rule: PenaltyRule) => {
    setPenaltyMenuOpen(false);
    if (activeRule?.id === rule.id) {
      cancelPenaltyMode();
      return;
    }
    setActiveRule(rule);
    setPenaltyPicks([]);
  };

  const handleTapPlayerForPenalty = (playerId: string) => {
    if (!activeRule) return;

    if (
      activeRule.mode === 'toi_trang' ||
      activeRule.mode === 'toi_trang_all_lose'
    ) {
      const newEvent: RoundEvent = {
        id: `ev-${Date.now()}-${Math.random()}`,
        ruleId: activeRule.id,
        label: activeRule.label,
        mode: activeRule.mode,
        points: activeRule.points,
        toPlayerId: playerId,
      };
      if (activeRule.mode === 'toi_trang_all_lose') {
        setPendingEvents((prev) => [
          ...prev.filter((ev) => ev.mode !== 'toi_trang_all_lose'),
          newEvent,
        ]);
        const nonRottenOthers = players
          .filter((p) => p.id !== playerId && !rottenPlayerIds.has(p.id))
          .map((p) => p.id);
        const rottenOthers = players
          .filter((p) => p.id !== playerId && rottenPlayerIds.has(p.id))
          .map((p) => p.id);
        setRankSlots([playerId, ...nonRottenOthers, ...rottenOthers]);
      } else {
        setPendingEvents((prev) => [...prev, newEvent]);
        setRankSlots((prev) => {
          const lockedLastId =
            prev[playerCount - 1] &&
              rottenPlayerIds.has(prev[playerCount - 1]!) &&
              prev[playerCount - 1] !== playerId
              ? prev[playerCount - 1]
              : null;
          const maxUnlockedCount = lockedLastId ? playerCount - 1 : playerCount;
          const others = prev
            .slice(0, maxUnlockedCount)
            .filter((id): id is string => id !== null && id !== playerId);
          const next: (string | null)[] = Array(playerCount).fill(null);
          next[0] = playerId;
          others.slice(0, maxUnlockedCount - 1).forEach((id, i) => {
            next[i + 1] = id;
          });
          if (lockedLastId) {
            next[playerCount - 1] = lockedLastId;
          }
          return next;
        });
      }
      playSound('toi_trang', { enabled: soundEnabled });
      cancelPenaltyMode();
      return;
    }

    if (activeRule.mode === 'solo' || activeRule.mode === 'rotten') {
      const newEvent: RoundEvent = {
        id: `ev-${Date.now()}-${Math.random()}`,
        ruleId: activeRule.id,
        label: activeRule.label,
        mode: activeRule.mode,
        points: activeRule.points,
        fromPlayerId: playerId,
      };
      setPendingEvents((prev) => [...prev, newEvent]);
      if (activeRule.mode === 'rotten') {
        setRankSlots((prev) => {
          if (isAllLoseLocked && allLoseEvent?.toPlayerId) {
            const winnerIdAll = allLoseEvent.toPlayerId;
            if (playerId === winnerIdAll) return prev;
            const others = players
              .filter((p) => p.id !== winnerIdAll && p.id !== playerId)
              .map((p) => p.id);
            return [winnerIdAll, ...others, playerId];
          }
          const keptPrefix = prev
            .slice(0, playerCount - 1)
            .filter((id): id is string => id !== null && id !== playerId);
          const next: (string | null)[] = Array(playerCount).fill(null);
          keptPrefix.forEach((id, idx) => {
            next[idx] = id;
          });
          next[playerCount - 1] = playerId;
          return next;
        });
      }
      playSound('penalty', { enabled: soundEnabled });
      cancelPenaltyMode();
      return;
    }

    // transfer mode (1-1)
    if (penaltyPicks.includes(playerId)) {
      playSound('tap', { enabled: soundEnabled });
      setPenaltyPicks((prev) => prev.filter((id) => id !== playerId));
      return;
    }

    const nextPicks = [...penaltyPicks, playerId];
    if (nextPicks.length === 2) {
      playSound('penalty', { enabled: soundEnabled });
      setPendingEvents((prev) => [
        ...prev,
        {
          id: `ev-${Date.now()}-${Math.random()}`,
          ruleId: activeRule.id,
          label: activeRule.label,
          mode: 'transfer',
          points: activeRule.points,
          fromPlayerId: nextPicks[0],
          toPlayerId: nextPicks[1],
        },
      ]);
      cancelPenaltyMode();
    } else {
      playSound('tap', { enabled: soundEnabled });
      setPenaltyPicks(nextPicks);
    }
  };

  const handleTapPlayer = (playerId: string) => {
    if (activeRule) {
      handleTapPlayerForPenalty(playerId);
      return;
    }

    if (isFinished && !editingRoundId) return;
    if (isPlayerRankLocked(playerId)) return;

    setRankSlots((prev) => {
      const existingIdx = prev.indexOf(playerId);
      const lockedLastId =
        prev[playerCount - 1] && rottenPlayerIds.has(prev[playerCount - 1]!)
          ? prev[playerCount - 1]
          : null;

      if (existingIdx !== -1) {
        const maxUnlockedCount = lockedLastId ? playerCount - 1 : playerCount;
        const unlocked = prev
          .slice(0, maxUnlockedCount)
          .filter((id): id is string => id !== null && id !== playerId);
        const next: (string | null)[] = Array(playerCount).fill(null);
        unlocked.forEach((id, idx) => {
          next[idx] = id;
        });
        if (lockedLastId) {
          next[playerCount - 1] = lockedLastId;
        }
        return next;
      }

      const emptyIdx = prev.indexOf(null);
      if (emptyIdx === -1) return prev;
      const next = [...prev];
      next[emptyIdx] = playerId;
      return next;
    });
  };

  const handleRemovePendingEvent = (ev: RoundEvent) => {
    const nextEvents = pendingEvents.filter((item) => item.id !== ev.id);
    setPendingEvents(nextEvents);

    if (ev.mode === 'toi_trang_all_lose') {
      const stillAllLose = nextEvents.some(
        (item) => item.mode === 'toi_trang_all_lose',
      );
      if (!stillAllLose) {
        const remainingRotten = [...nextEvents]
          .reverse()
          .find((item) => item.mode === 'rotten' && item.fromPlayerId);
        const next: (string | null)[] = Array(playerCount).fill(null);
        if (remainingRotten?.fromPlayerId) {
          next[playerCount - 1] = remainingRotten.fromPlayerId;
        }
        setRankSlots(next);
      }
      return;
    }

    if (ev.mode === 'rotten' && ev.fromPlayerId) {
      const stillRottenForPlayer = nextEvents.some(
        (item) =>
          item.mode === 'rotten' && item.fromPlayerId === ev.fromPlayerId,
      );
      if (!stillRottenForPlayer) {
        setRankSlots((prev) => {
          if (prev[playerCount - 1] !== ev.fromPlayerId) return prev;
          const anotherRotten = [...nextEvents]
            .reverse()
            .find((item) => item.mode === 'rotten' && item.fromPlayerId);
          const nextId = anotherRotten?.fromPlayerId ?? null;
          if (nextId) {
            const kept = prev
              .slice(0, playerCount - 1)
              .filter((id): id is string => id !== null && id !== nextId);
            const rebuilt: (string | null)[] = Array(playerCount).fill(null);
            kept.forEach((id, i) => {
              rebuilt[i] = id;
            });
            rebuilt[playerCount - 1] = nextId;
            return rebuilt;
          }
          const next = [...prev];
          next[playerCount - 1] = null;
          return next;
        });
      }
    }
  };

  const handleStartEditRound = (round: Round) => {
    cancelPenaltyMode();
    if (isFreeMode) {
      const nextInputs: Record<string, string> = {};
      players.forEach((p) => {
        const entry = round.entries.find((e) => e.playerId === p.id);
        const val =
          round.directPointsByPlayer?.[p.id] ?? entry?.rankPoints ?? 0;
        nextInputs[p.id] = String(val);
      });
      setDirectInputs(nextInputs);
      setEditingRoundId(round.id);
      setPendingEvents(round.events ? [...round.events] : []);
      return;
    }
    const orderedIds = [...round.entries]
      .sort((a, b) => a.rank - b.rank)
      .map((e) => e.playerId);
    const paddedSlots: (string | null)[] = Array(playerCount).fill(null);
    orderedIds.slice(0, playerCount).forEach((id, idx) => {
      paddedSlots[idx] = id;
    });
    setEditingRoundId(round.id);
    setRankSlots(paddedSlots);
    setPendingEvents(round.events ? [...round.events] : []);
  };

  const handleCancelEdit = () => {
    setEditingRoundId(null);
    setRankSlots(Array(playerCount).fill(null));
    setDirectInputs({});
    setPendingEvents([]);
    cancelPenaltyMode();
  };

  const handleDeleteEditingRound = () => {
    if (!editingRoundId) return;
    playSound('undo', { enabled: soundEnabled });
    deleteRound(editingRoundId);
    handleCancelEdit();
    showToast('Đã xóa ván đấu!');
  };

  const handleToggleDirectSign = (playerId: string) => {
    setDirectInputs((prev) => {
      const current = prev[playerId] ?? '';
      const isNeg = current.startsWith('-');
      const rawDigits = current.replace(/[^0-9]/g, '');
      const digits = rawDigits === '0' ? '' : rawDigits;
      const next = isNeg ? digits : `-${digits}`;
      return { ...prev, [playerId]: next };
    });
    directInputRefs.current[playerId]?.focus();
  };

  const handleChangeDirectDigits = (playerId: string, val: string) => {
    setDirectInputs((prev) => {
      const wasNeg = (prev[playerId] ?? '').startsWith('-');
      const hasExplicitMinus = val.startsWith('-');
      const cleanDigits = val
        .replace(/[^0-9]/g, '')
        .replace(/^0+(?=\d)/, '');
      const isNeg = hasExplicitMinus || wasNeg;
      return { ...prev, [playerId]: isNeg ? `-${cleanDigits}` : cleanDigits };
    });
  };

  const parseDirectPoints = (): Record<string, number> => {
    const out: Record<string, number> = {};
    players.forEach((p) => {
      const parsed = parseInt(directInputs[p.id] ?? '0', 10);
      out[p.id] = Number.isNaN(parsed) || parsed === 0 ? 0 : parsed;
    });
    return out;
  };

  const handleConfirmRound = () => {
    if (activeRule) return;
    const hasToiTrang = pendingEvents.some(
      (ev) => ev.mode === 'toi_trang' || ev.mode === 'toi_trang_all_lose',
    );
    if (isFreeMode) {
      const pointsByPlayer = parseDirectPoints();
      if (editingRoundId) {
        updateDirectRound(editingRoundId, pointsByPlayer, pendingEvents);
        setEditingRoundId(null);
        showToast('Đã cập nhật ván đấu!');
      } else {
        if (isFinished) return;
        recordDirectRound(pointsByPlayer, pendingEvents);
      }
      playSound(hasToiTrang ? 'toi_trang' : 'confirm', {
        enabled: soundEnabled,
      });
      setDirectInputs({});
      setPendingEvents([]);
      return;
    }
    if (!isOrderComplete) return;
    const completedOrder = rankSlots.filter((id): id is string => id !== null);
    if (editingRoundId) {
      updateRound(editingRoundId, completedOrder, pendingEvents);
      setEditingRoundId(null);
      showToast('Đã cập nhật ván đấu!');
    } else {
      if (isFinished) return;
      recordRound(completedOrder, pendingEvents);
    }
    playSound(hasToiTrang ? 'toi_trang' : 'confirm', {
      enabled: soundEnabled,
    });
    setRankSlots(Array(playerCount).fill(null));
    setPendingEvents([]);
  };

  const handleBackToSetupPress = () => {
    if (viewingHistory || isFinished) {
      closeBoardReview();
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/summary');
      }
      return;
    }
    if (rounds.length > 0 && !isFinished) {
      setConfirmLeaveToSetup(true);
    } else if (router.canGoBack()) {
      router.back();
    } else {
      resetGame();
      router.replace('/');
    }
  };

  const editingRound = rounds.find((r) => r.id === editingRoundId);
  const winner = players.find((p) => p.id === winnerId);

  const getPenaltyInstruction = (): string => {
    if (!activeRule) return '';
    if (
      activeRule.mode === 'toi_trang' ||
      activeRule.mode === 'toi_trang_all_lose'
    ) {
      return `⚡ ${activeRule.label}: Chạm người hưởng Tới trắng`;
    }
    if (activeRule.mode === 'rotten') {
      return `⚡ ${activeRule.label}: Chạm người bị thối`;
    }
    if (activeRule.mode === 'solo') {
      return `⚡ ${activeRule.label}: Chạm người áp dụng`;
    }
    return penaltyPicks.length === 0
      ? `⚡ ${activeRule.label}: Chạm người bị chặt`
      : `👉 Chạm người được hưởng`;
  };

  const getCardSubLabel = (playerId: string): string => {
    if (activeRule) {
      const pickIdx = penaltyPicks.indexOf(playerId);
      if (activeRule.mode === 'transfer') {
        if (pickIdx === 0) return 'Bị chặt';
        return penaltyPicks.length === 0 ? 'Bị chặt?' : 'Hưởng?';
      }
      return 'Chạm chọn';
    }

    if (isAllLoseLocked && allLoseEvent?.toPlayerId) {
      return playerId === allLoseEvent.toPlayerId ? 'Nhất 🔒' : 'Bét 🔒';
    }

    const rankIdx = rankSlots.indexOf(playerId);
    if (rankIdx === -1) return 'Chạm';
    const baseLabel =
      rankIdx + 1 === playerCount ? 'Bét' : RANK_LABELS[rankIdx + 1];
    return isRottenLocked(playerId) ? `${baseLabel} 🔒` : baseLabel;
  };

  const isNonNegativeLastMode =
    preventNegativeScore || (rankPoints[playerCount] ?? 0) >= 0;

  const topActionsNode = (
    <View style={styles.topActions}>
      <TouchableOpacity
        style={styles.modeToggleBtn}
        onPress={() => setShowDelta((v) => !v)}
      >
        <Text style={styles.modeToggleText}>
          {showDelta ? 'Tối giản' : 'Chi tiết'}
        </Text>
      </TouchableOpacity>
      {!isFinished ? (
        <TouchableOpacity
          style={[styles.endTopBtn, rounds.length === 0 && styles.btnDisabled]}
          disabled={rounds.length === 0}
          onPress={() => setConfirmFinishGame(true)}
          accessibilityLabel="Hoàn tất bàn chơi"
        >
          <Ionicons name="trophy" size={20} color={THEME.surface} />
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          style={styles.endTopBtn}
          onPress={closeBoardReview}
          accessibilityLabel="Xem trang tổng kết"
        >
          <Ionicons name="trophy" size={20} color={THEME.surface} />
        </TouchableOpacity>
      )}
    </View>
  );

  const lastRoundNumber =
    rounds[rounds.length - 1]?.roundNumber ?? rounds.length;

  const activeConfirmModal: {
    title: string;
    desc: string;
    cancelText: string;
    confirmText: string;
    confirmVariant: ConfirmVariant;
    primaryActionLabel?: string;
    onPrimaryAction?: () => void;
    onCancel: () => void;
    onConfirm: () => void;
  } | null = confirmFinishGame
    ? {
      title: 'Hoàn tất bàn chơi?',
      desc: `Bạn có chắc muốn kết thúc bàn chơi sau ${rounds.length} ván và tổng kết người thắng?`,
      cancelText: 'Ở lại',
      confirmText: 'Hoàn tất',
      confirmVariant: 'primary',
      onCancel: () => setConfirmFinishGame(false),
      onConfirm: () => {
        setConfirmFinishGame(false);
        finishGame();
      },
    }
    : confirmUndoRound
      ? {
        title: 'Hoàn tác ván gần nhất?',
        desc: `Bạn có chắc muốn hoàn tác và xóa Ván ${lastRoundNumber} khỏi bảng điểm?`,
        cancelText: 'Hủy',
        confirmText: 'Hoàn tác',
        confirmVariant: 'danger',
        onCancel: () => setConfirmUndoRound(false),
        onConfirm: () => {
          setConfirmUndoRound(false);
          playSound('undo', { enabled: soundEnabled });
          const lastRound = rounds[rounds.length - 1];
          if (lastRound && editingRoundId === lastRound.id) {
            handleCancelEdit();
          }
          undoLastRound();
        },
      }
        : confirmLeaveToSetup
          ? {
            title: 'Thoát bàn chơi?',
            desc: 'Bạn có thể lưu lại bàn chơi dở dang để đánh tiếp sau trong mục Chơi tiếp ở Trang chủ.',
            primaryActionLabel: 'Lưu & Thoát',
            onPrimaryAction: async () => {
              setConfirmLeaveToSetup(false);
              await saveAndExitGame();
              showToast('Đã lưu bàn vào Chơi tiếp!');
              if (router.canDismiss()) {
                router.dismissAll();
              } else {
                router.replace('/');
              }
            },
            cancelText: 'Ở lại',
            confirmText: 'Thoát không lưu',
            confirmVariant: 'danger',
            onCancel: () => setConfirmLeaveToSetup(false),
            onConfirm: () => {
              setConfirmLeaveToSetup(false);
              resetGame();
              router.back();
            },
          }
          : null;

  const renderPenaltyChips = () => (
    <View style={styles.quickBarWrap}>
      {enabledRules.map((rule, idx) => {
        const isActive = activeRule?.id === rule.id;
        return (
          <TouchableOpacity
            key={rule.id}
            style={[
              styles.quickChip,
              {
                backgroundColor: isActive
                  ? THEME.amber
                  : THEME.pastels[idx % THEME.pastels.length],
              },
            ]}
            onPress={() => handleSelectPenaltyChip(rule)}
          >
            <Text
              style={[
                styles.quickChipText,
                isActive && styles.quickChipTextActive,
              ]}
            >
              {rule.label} ({rule.points > 0 ? `+${rule.points}` : rule.points})
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  const renderPendingEventsList = () =>
    pendingEvents.length > 0 ? (
      <View style={styles.popoverEventsSection}>
        <Text style={styles.popoverSubLabel}>
          Đã gắn trong ván này (chạm để xóa):
        </Text>
        <View style={styles.eventsWrap}>
          {pendingEvents.map((ev) => {
            const fromName =
              players.find((p) => p.id === ev.fromPlayerId)?.displayName ?? '';
            const toName =
              players.find((p) => p.id === ev.toPlayerId)?.displayName ?? '';
            const absPts = Math.abs(ev.points);
            const text =
              ev.mode === 'toi_trang' || ev.mode === 'toi_trang_all_lose'
                ? `${ev.label}: ${toName} (+${absPts}) • Cả bàn (-${absPts})`
                : ev.mode === 'rotten'
                  ? `${ev.label}: ${fromName} (-${absPts}) • Kế Bét (+${absPts})`
                  : ev.mode === 'transfer'
                    ? `${ev.label}: ${fromName} (-${absPts}) • ${toName} (+${absPts})`
                    : `${ev.label}: ${fromName} (${ev.points > 0 ? `+${ev.points}` : ev.points})`;
            return (
              <TouchableOpacity
                key={ev.id}
                style={styles.eventTag}
                onPress={() => handleRemovePendingEvent(ev)}
              >
                <Text style={styles.eventTagText}>{text} ✕</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    ) : null;

  const renderActivePenaltyBox = () =>
    activeRule ? (
      <View style={styles.penaltyBannerTop}>
        <Text style={styles.penaltyBannerText}>
          {getPenaltyInstruction()}
        </Text>
        <View style={styles.penaltyBannerBtns}>
          <TouchableOpacity
            style={styles.cancelPenaltyBtn}
            onPress={cancelPenaltyMode}
          >
            <Text style={styles.cancelPenaltyText}>Hủy</Text>
          </TouchableOpacity>
        </View>
      </View>
    ) : null;

  return (
    <KeyboardAvoidingView
      style={[
        styles.screen,
        isCompactLandscape && styles.screenCompactLandscape,
        isLargeScreen && styles.screenLarge,
      ]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}
    >
      {/* Top Bar */}
      <View style={[styles.topBar, isWideSplit && styles.topBarLandscape]}>
        {isWideSplit ? (
          <View style={styles.topLandscapeRow}>
            <View style={styles.topLandscapeLeft}>
              <TouchableOpacity
                style={styles.backIconBtn}
                onPress={handleBackToSetupPress}
                accessibilityLabel="Quay lại thiết lập"
              >
                <Ionicons name="chevron-back" size={20} color={THEME.ink} />
              </TouchableOpacity>
              <View style={styles.topBadge}>
                <Text style={styles.topBadgeText}>
                  {targetScore !== null
                    ? `${winCondition === 'lowest_score' ? 'MỤC TIÊU THUA' : 'MỤC TIÊU'}: ${targetScore} ĐIỂM`
                    : 'CHẾ ĐỘ TỰ DO'}
                </Text>
              </View>
              <Text style={styles.titleLandscape} numberOfLines={1}>
                {boardTitle}
              </Text>
            </View>
            {topActionsNode}
          </View>
        ) : (
          <>
            <View style={styles.topHeaderRow}>
              <TouchableOpacity
                style={styles.backIconBtn}
                onPress={handleBackToSetupPress}
                accessibilityLabel="Quay lại thiết lập"
              >
                <Ionicons name="chevron-back" size={20} color={THEME.ink} />
              </TouchableOpacity>
              <View style={styles.topBadge}>
                <Text style={styles.topBadgeText}>
                  {targetScore !== null
                    ? `${winCondition === 'lowest_score' ? 'MỤC TIÊU THUA' : 'MỤC TIÊU'}: ${targetScore} ĐIỂM`
                    : 'CHẾ ĐỘ TỰ DO'}
                </Text>
              </View>
            </View>
            <View style={styles.topTitleRow}>
              <Text style={styles.title} numberOfLines={1}>
                {boardTitle}
              </Text>
              {topActionsNode}
            </View>
          </>
        )}
      </View>

      {/* Main Content: Column in Portrait, 2-Column Split in Landscape/Large */}
      <View
        style={[styles.mainBody, isWideSplit && styles.mainBodyLandscape]}
      >
        {/* Ledger Card Container */}
        <View
          style={[
            styles.ledgerCard,
            isWideSplit && styles.ledgerCardLandscape,
            isLargeScreen && styles.ledgerCardLarge,
          ]}
        >
        <View style={styles.tableHeader}>
          <View style={styles.roundCol}>
            <Text style={styles.headerRoundText}>Ván</Text>
          </View>
          {players.map((p, idx) => {
            const isWinnerCol = isFinished && winnerId === p.id;
            return (
              <View
                key={p.id}
                style={[
                  styles.playerCol,
                  isWinnerCol && styles.winnerCol,
                  styles.headerPlayerPill,
                  { backgroundColor: THEME.pastels[idx % THEME.pastels.length] },
                  isWinnerCol && styles.winnerHeaderPill,
                ]}
              >
                <Text
                  style={[
                    styles.headerName,
                    isWinnerCol && styles.winnerHeaderName,
                  ]}
                >
                  {isWinnerCol ? `🏆 ${p.displayName}` : p.displayName}
                </Text>
              </View>
            );
          })}
        </View>

        <FlatList
          ref={listRef}
          data={tableRows}
          keyExtractor={(item) => item.round.id}
          contentContainerStyle={styles.tableBody}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              {isWideSplit
                ? 'Chưa có ván nào. Chọn thứ tự về ở bảng bên phải để ghi Ván 1!'
                : 'Chưa có ván nào. Chạm thứ tự về bên dưới để ghi Ván 1!'}
            </Text>
          }
          renderItem={({ item, index }) => {
            const isEditingThis = editingRoundId === item.round.id;
            return (
              <TouchableOpacity
                activeOpacity={viewingHistory ? 1 : 0.7}
                disabled={viewingHistory}
                onPress={() => handleStartEditRound(item.round)}
                style={[
                  styles.tableRow,
                  index % 2 === 1 && styles.tableRowAlt,
                  isEditingThis && styles.tableRowEditing,
                ]}
              >
                <View style={styles.roundCol}>
                  <Text style={styles.roundNum}>{item.round.roundNumber}</Text>
                  {!viewingHistory && (
                    <Text style={styles.editHintIcon}>✎</Text>
                  )}
                </View>
                {players.map((p) => {
                  const entry = item.round.entries.find(
                    (e) => e.playerId === p.id,
                  );
                  const delta =
                    item.effectiveDeltaByPlayer[p.id] ?? entry?.totalDelta ?? 0;
                  const deltaStr =
                    delta > 0 ? `+${delta}` : delta < 0 ? `${delta}` : '___';
                  const cum = item.cumulativeByPlayer[p.id] ?? 0;
                  const isFirst =
                    !isFreeMode && highlightMode === 'lowest_green_highest_red'
                      ? entry?.rank === playerCount
                      : entry?.rank === 1;
                  const isLast =
                    !isFreeMode && highlightMode === 'lowest_green_highest_red'
                      ? entry?.rank === 1
                      : entry?.rank === playerCount;
                  const hasBonus = (entry?.bonusPoints ?? 0) !== 0;
                  const rawTotalDelta = entry?.totalDelta ?? 0;
                  const isMinimalLastDeducted =
                    !isFreeMode &&
                    !showDelta &&
                    isLast &&
                    isNonNegativeLastMode &&
                    rawTotalDelta < 0;
                  const isMinimalLastBlank =
                    !isFreeMode &&
                    !showDelta &&
                    isLast &&
                    ((isNonNegativeLastMode && rawTotalDelta === 0) ||
                      (!isNonNegativeLastMode && cum === 0));

                  return (
                    <ScoreCell
                      key={p.id}
                      cum={cum}
                      delta={delta}
                      rawDelta={rawTotalDelta}
                      deltaStr={deltaStr}
                      showDelta={showDelta}
                      hasBonus={hasBonus}
                      isFirst={isFirst}
                      isLast={isLast}
                      isWinner={isFinished && winnerId === p.id}
                      isWinnerFirstRow={index === 0}
                      isWinnerLastRow={index === tableRows.length - 1}
                      isMinimalLastDeducted={isMinimalLastDeducted}
                      isMinimalLastBlank={isMinimalLastBlank}
                    />
                  );
                })}
              </TouchableOpacity>
            );
          }}
          ListFooterComponent={
            isFinished ? (
              <View style={styles.finishBanner}>
                <TouchableOpacity
                  style={styles.continueBtn}
                  onPress={() => {
                    closeBoardReview();
                    if (router.canGoBack()) {
                      router.back();
                    } else {
                      router.replace('/summary');
                    }
                  }}
                >
                  <Text style={styles.continueText}>🏆 Xem trang tổng kết →</Text>
                </TouchableOpacity>
              </View>
            ) : undefined
          }
        />
        {isLargeScreen && tableRows.length > 0 && (
          <View style={styles.tableTotalBar}>
            <View style={styles.roundCol}>
              <Text style={styles.tableTotalLabel}>Tổng</Text>
            </View>
            {players.map((p) => (
              <View
                key={p.id}
                style={[
                  styles.playerCol,
                  isFinished && winnerId === p.id && styles.winnerCol,
                ]}
              >
                <Text
                  style={[
                    styles.tableTotalVal,
                    {
                      color:
                        p.currentScore > 0
                          ? THEME.winText
                          : p.currentScore < 0
                            ? THEME.loseText
                            : THEME.ink,
                    },
                  ]}
                >
                  {p.currentScore}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Entry Dock (Bottom in Portrait, Right Column in Landscape/Large) */}
      {(!isFinished || editingRoundId !== null) && (
        <View
          style={[
            styles.dock,
            isCompactLandscape && styles.dockLandscape,
            isLargeScreen && styles.dockLarge,
            activeRule !== null && styles.dockPenaltyActive,
          ]}
        >
          {/* Floating Popovers ONLY for mobile portrait / compact landscape */}
          {!isLargeScreen && penaltyMenuOpen && !activeRule && (
            <View
              style={[
                styles.floatingPopover,
                isCompactLandscape
                  ? styles.floatingPopoverLandscape
                  : styles.floatingPopoverPortrait,
              ]}
            >
              <View style={styles.popoverHeader}>
                <Text style={styles.popoverTitle}>Chọn phạt / thưởng</Text>
                <TouchableOpacity onPress={() => setPenaltyMenuOpen(false)}>
                  <Text style={styles.popoverClose}>Đóng ✕</Text>
                </TouchableOpacity>
              </View>
              {renderPenaltyChips()}
              {renderPendingEventsList()}
            </View>
          )}

          {!isLargeScreen && activeRule && (
            <View
              style={[
                styles.floatingPopover,
                isCompactLandscape
                  ? styles.floatingPopoverLandscape
                  : styles.floatingPopoverPortrait,
              ]}
            >
              {renderActivePenaltyBox()}
            </View>
          )}

          <View style={isLargeScreen ? styles.dockLargeTop : undefined}>
            {/* Row 1: Hint / Edit status + Mobile Penalty Pills */}
            <View style={styles.dockTopRow}>
              {editingRound ? (
                <View style={styles.editInlineRow}>
                  <Text style={styles.editBannerText} numberOfLines={1}>
                    ✎ Sửa Ván {editingRound.roundNumber}
                  </Text>
                  <TouchableOpacity
                    style={styles.deleteRoundBtn}
                    soundType="none"
                    onPress={handleDeleteEditingRound}
                  >
                    <Text style={styles.deleteRoundText}>Xóa</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.cancelEditBtn}
                    onPress={handleCancelEdit}
                  >
                    <Text style={styles.cancelEditText}>Hủy</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <Text style={styles.dockHintLeft} numberOfLines={1}>
                  {activeRule
                    ? 'Đang chọn phạt...'
                    : isFreeMode
                      ? 'Nhập điểm +/- từng người'
                      : isAllLoseLocked
                        ? 'Tới trắng (thua hết) • Đã khóa'
                        : rottenPlayerIds.size > 0
                          ? 'Chạm thứ tự về (Bét đã khóa)'
                          : 'Chạm thứ tự về'}
                </Text>
              )}

              {!isLargeScreen && enabledRules.length > 0 && (
                <View style={styles.dockPenaltyControls}>
                  {pendingEvents.length > 0 && (
                    <TouchableOpacity
                      style={styles.pendingCountPill}
                      onPress={() => {
                        if (activeRule) cancelPenaltyMode();
                        setPenaltyMenuOpen((v) => !v);
                      }}
                    >
                      <Text style={styles.pendingCountText}>
                        ⚡ {pendingEvents.length} phạt
                      </Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={[
                      styles.addPenaltyBtn,
                      penaltyMenuOpen && styles.addPenaltyBtnActive,
                    ]}
                    onPress={() => {
                      if (activeRule) cancelPenaltyMode();
                      setPenaltyMenuOpen((v) => !v);
                    }}
                  >
                    <Text style={styles.addPenaltyBtnText}>+ Phạt</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>

            {/* Large screen inline active penalty banner */}
            {isLargeScreen && activeRule && (
              <View style={styles.inlinePenaltyBanner}>
                {renderActivePenaltyBox()}
              </View>
            )}

            {/* Player Cards (2x2 grid on large screen for 4 players, single row otherwise) */}
            <View
              style={[
                styles.tapRow,
                isFreeMode && !activeRule && !isLargeScreen && playerCount >= 4 && styles.tapRowCompact,
                isLargeScreen && playerCount === 4 && styles.tapRowGrid,
              ]}
            >
              {players.map((p, idx) => {
                const pastel = THEME.pastels[idx % THEME.pastels.length];
                if (isFreeMode && !activeRule) {
                  const rawInput = directInputs[p.id] ?? '';
                  const isNegative = rawInput.startsWith('-');
                  const displayDigits = rawInput.replace(/[^0-9]/g, '');
                  return (
                    <View
                      key={p.id}
                      style={[
                        styles.tapChip,
                        styles.tapChipFree,
                        isLargeScreen && playerCount === 4 && styles.tapChipGrid,
                        { backgroundColor: pastel },
                      ]}
                    >
                      <Text style={styles.tapName} numberOfLines={1}>
                        {p.displayName}
                      </Text>
                      <View
                        style={[
                          styles.directInputGroup,
                          isNegative && styles.directInputGroupNeg,
                        ]}
                      >
                        <TouchableOpacity
                          style={[
                            styles.directSignBtn,
                            isLargeScreen && styles.directSignBtnLarge,
                            isNegative && styles.directSignBtnNeg,
                          ]}
                          onPress={() => handleToggleDirectSign(p.id)}
                          hitSlop={{ top: 6, bottom: 6, left: 6, right: 2 }}
                          accessibilityRole="button"
                          accessibilityLabel={`Đổi dấu cộng trừ cho ${p.displayName}`}
                          accessibilityState={{ selected: isNegative }}
                        >
                          <Text
                            style={[
                              styles.directSignText,
                              isNegative && styles.directSignTextNeg,
                            ]}
                          >
                            {isNegative ? '−' : '+'}
                          </Text>
                        </TouchableOpacity>
                        <TextInput
                          ref={(el) => {
                            directInputRefs.current[p.id] = el;
                          }}
                          style={[
                            styles.directInputField,
                            isNegative && styles.directInputFieldNeg,
                          ]}
                          selectTextOnFocus
                          keyboardType="number-pad"
                          placeholder="0"
                          placeholderTextColor={
                            isNegative ? 'rgba(153, 27, 27, 0.45)' : THEME.subtle
                          }
                          value={displayDigits}
                          onChangeText={(val) =>
                            handleChangeDirectDigits(p.id, val)
                          }
                        />
                      </View>
                    </View>
                  );
                }

                const isSelectedForRank =
                  !activeRule && rankSlots.includes(p.id);
                const isSelectedForPenalty =
                  activeRule !== null && penaltyPicks.includes(p.id);
                const isCardLocked =
                  !activeRule &&
                  ((isFinished && !editingRoundId) || isPlayerRankLocked(p.id));
                const subLabel = getCardSubLabel(p.id);

                return (
                  <TouchableOpacity
                    key={p.id}
                    disabled={isCardLocked}
                    soundType={activeRule ? 'none' : 'tap'}
                    style={[
                      styles.tapChip,
                      isLargeScreen && playerCount === 4 && styles.tapChipGrid,
                      {
                        backgroundColor: isSelectedForPenalty
                          ? THEME.amber
                          : isSelectedForRank
                            ? pastel
                            : THEME.surface,
                      },
                      activeRule !== null && styles.tapChipPenaltyMode,
                    ]}
                    onPress={() => handleTapPlayer(p.id)}
                  >
                    <Text style={styles.tapName}>
                      {p.displayName}
                    </Text>
                    <Text
                      style={[
                        styles.tapRank,
                        activeRule !== null && { color: THEME.berry },
                      ]}
                      numberOfLines={1}
                    >
                      {subLabel}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Large screen inline Penalty/Reward section (always visible) */}
            {isLargeScreen && enabledRules.length > 0 && (
              <ScrollView
                style={styles.inlinePenaltySection}
                contentContainerStyle={styles.inlinePenaltyContent}
                showsVerticalScrollIndicator={false}
              >
                <Text style={styles.inlinePenaltyTitle}>
                  Phạt / Thưởng nhanh
                </Text>
                {renderPenaltyChips()}
                {renderPendingEventsList()}
              </ScrollView>
            )}
          </View>

          {/* Row 3: Large Chốt ván button + Undo Icon button */}
          <View style={styles.actions}>
            <TouchableOpacity
              style={[
                styles.confirmBtn,
                (activeRule !== null || (!isFreeMode && !isOrderComplete)) &&
                styles.btnDisabled,
              ]}
              soundType="none"
              disabled={activeRule !== null || (!isFreeMode && !isOrderComplete)}
              onPress={handleConfirmRound}
            >
              <Text style={styles.confirmText}>
                {editingRound
                  ? `Lưu Ván ${editingRound.roundNumber} →`
                  : `Chốt ván ${rounds.length + 1} →`}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.undoBtn,
                (activeRule !== null || rounds.length === 0) &&
                styles.btnDisabled,
              ]}
              disabled={activeRule !== null || rounds.length === 0}
              onPress={() => {
                if (rounds.length > 0) setConfirmUndoRound(true);
              }}
              accessibilityLabel="Hoàn tác"
            >
              <Ionicons name="arrow-undo" size={22} color={THEME.ink} />
            </TouchableOpacity>
          </View>
        </View>
      )}
      </View>

      {/* Confirm Modal Overlay (Finish Game / New Game) */}
      <ConfirmModal
        visible={activeConfirmModal !== null}
        title={activeConfirmModal?.title ?? ''}
        description={activeConfirmModal?.desc ?? ''}
        primaryActionLabel={activeConfirmModal?.primaryActionLabel}
        onPrimaryAction={activeConfirmModal?.onPrimaryAction}
        cancelLabel={activeConfirmModal?.cancelText}
        confirmLabel={activeConfirmModal?.confirmText ?? ''}
        confirmVariant={activeConfirmModal?.confirmVariant}
        onCancel={() => activeConfirmModal?.onCancel()}
        onConfirm={() => activeConfirmModal?.onConfirm()}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: THEME.bg,
    paddingTop: 42,
  },
  screenCompactLandscape: {
    paddingTop: 10,
  },
  screenLarge: {
    paddingTop: 16,
  },
  topBar: {
    paddingHorizontal: 12,
    paddingBottom: 10,
    gap: 6,
  },
  topBarLandscape: {
    paddingBottom: 8,
  },
  topLandscapeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  topLandscapeLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  titleLandscape: {
    flex: 1,
    minWidth: 0,
    fontSize: 17,
    fontWeight: '900',
    color: THEME.ink,
  },
  mainBody: {
    flex: 1,
  },
  mainBodyLandscape: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 12,
    paddingBottom: 10,
  },
  topHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  topTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  backIconBtn: {
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.ink,
    borderRadius: 999,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBadge: {
    backgroundColor: THEME.badgeBg,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
    flexShrink: 1,
  },
  topBadgeText: {
    color: THEME.ink,
    fontSize: 10,
    fontWeight: '800',
  },
  title: {
    flex: 1,
    minWidth: 0,
    fontSize: 18,
    fontWeight: '900',
    color: THEME.ink,
  },
  resetBtn: {
    backgroundColor: THEME.cream,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    ...BRUTAL_BUTTON,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    flexShrink: 1,
    gap: 6,
  },
  endTopBtn: {
    backgroundColor: THEME.berry,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    ...BRUTAL_BUTTON,
  },
  modeToggleBtn: {
    backgroundColor: THEME.surface,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    ...BRUTAL_BUTTON,
  },
  modeToggleText: {
    color: THEME.ink,
    fontWeight: '700',
    fontSize: 12,
  },
  resetText: {
    color: THEME.ink,
    fontWeight: '800',
    fontSize: 12,
  },
  ledgerCard: {
    flex: 1,
    marginHorizontal: 12,
    marginBottom: 10,
    backgroundColor: THEME.surface,
    borderRadius: 16,
    overflow: 'hidden',
    ...BRUTAL_BORDER,
  },
  ledgerCardLandscape: {
    flex: 1.25,
    marginHorizontal: 0,
    marginBottom: 0,
  },
  ledgerCardLarge: {
    flex: 1.35,
  },
  tableTotalBar: {
    flexDirection: 'row',
    backgroundColor: THEME.surfaceAlt,
    borderTopWidth: 2,
    borderColor: THEME.ink,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  tableTotalLabel: {
    color: THEME.muted,
    fontSize: 12,
    fontWeight: '800',
  },
  tableTotalVal: {
    fontSize: 16,
    fontWeight: '900',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: THEME.surfaceAlt,
    borderBottomWidth: 2,
    borderColor: THEME.ink,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'stretch',
    gap: 4,
  },
  roundCol: {
    width: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  winnerCol: {
    flex: 1.35,
  },
  winnerHeaderPill: {
    backgroundColor: THEME.cream,
    borderColor: THEME.amber,
    borderWidth: 2.5,
  },
  winnerHeaderName: {
    fontWeight: '900',
    textAlign: 'center',
  },
  headerPlayerPill: {
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: THEME.ink,
  },
  headerRoundText: {
    color: THEME.muted,
    fontSize: 12,
    fontWeight: '800',
  },
  headerName: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },
  tableBody: {
    paddingHorizontal: 6,
    paddingBottom: 16,
  },
  emptyText: {
    color: THEME.muted,
    textAlign: 'center',
    marginTop: 40,
    fontSize: 14,
    fontWeight: '600',
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderColor: '#E4E4E7',
    alignItems: 'center',
  },
  tableRowAlt: {
    backgroundColor: '#FAF8F5',
  },
  tableRowEditing: {
    backgroundColor: THEME.cream,
    borderWidth: 1.5,
    borderColor: THEME.amber,
    borderRadius: 10,
  },
  roundNum: {
    color: THEME.subtle,
    fontSize: 13,
    fontWeight: '700',
  },
  editHintIcon: {
    color: THEME.subtle,
    fontSize: 10,
    opacity: 0.6,
  },
  cell: {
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
  cellTotal: {
    fontSize: 17,
    fontWeight: '900',
  },
  cellDeductedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellDeductedUnderlineBox: {
    borderBottomWidth: 3,
    paddingHorizontal: 2,
    alignItems: 'center',
  },
  cellDelta: {
    fontSize: 11,
    color: THEME.muted,
    fontWeight: '600',
  },
  finishBanner: {
    marginTop: 14,
    marginHorizontal: 6,
    backgroundColor: THEME.surface,
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    ...BRUTAL_BORDER,
  },
  finishPill: {
    backgroundColor: THEME.cream,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginBottom: 6,
  },
  finishPillText: {
    color: THEME.ink,
    fontSize: 11,
    fontWeight: '900',
  },
  finishTitle: {
    color: THEME.ink,
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
  },
  podiumRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
    width: '100%',
  },
  podiumBox: {
    flex: 1,
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...BRUTAL_BUTTON,
  },
  podiumFirst: {
    backgroundColor: THEME.cream,
    minHeight: 102,
  },
  podiumSecond: {
    backgroundColor: THEME.pastels[0],
    minHeight: 84,
  },
  podiumThird: {
    backgroundColor: THEME.pastels[2],
    minHeight: 74,
  },
  podiumCrown: {
    fontSize: 18,
    marginBottom: 2,
  },
  podiumRank: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '900',
  },
  podiumName: {
    color: THEME.ink,
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  podiumScore: {
    color: THEME.muted,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 1,
  },
  podiumFourthPill: {
    marginTop: 8,
    backgroundColor: THEME.surfaceAlt,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  podiumFourthText: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '800',
  },
  finishBadgesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
    width: '100%',
  },
  finishAwardBadge: {
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  finishAwardText: {
    fontSize: 11,
    fontWeight: '800',
  },
  finishActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
  },
  newRoundBannerBtn: {
    backgroundColor: THEME.amber,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    ...BRUTAL_BUTTON,
  },
  newRoundBannerText: {
    color: THEME.ink,
    fontWeight: '800',
    fontSize: 13,
  },
  continueBtn: {
    backgroundColor: THEME.slateBlue,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    ...BRUTAL_BUTTON,
  },
  continueText: {
    color: THEME.surface,
    fontWeight: '800',
    fontSize: 13,
  },
  undoSmallBtn: {
    backgroundColor: THEME.surface,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    ...BRUTAL_BUTTON,
  },
  dock: {
    position: 'relative',
    backgroundColor: THEME.surfaceAlt,
    borderTopWidth: 2,
    borderColor: THEME.ink,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 18,
  },
  dockLandscape: {
    flex: 1,
    minWidth: 270,
    maxWidth: 370,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: THEME.ink,
    paddingBottom: 12,
    justifyContent: 'center',
    gap: 10,
  },
  dockLarge: {
    flex: 1,
    minWidth: 310,
    maxWidth: 390,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: THEME.ink,
    padding: 14,
    justifyContent: 'space-between',
    gap: 10,
  },
  dockLargeTop: {
    flex: 1,
    minHeight: 0,
    gap: 10,
  },
  inlinePenaltyBanner: {
    backgroundColor: THEME.surface,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 12,
    padding: 10,
  },
  inlinePenaltySection: {
    flex: 1,
    minHeight: 0,
    backgroundColor: THEME.surface,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 12,
    padding: 10,
  },
  inlinePenaltyContent: {
    gap: 4,
  },
  inlinePenaltyTitle: {
    color: THEME.muted,
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 4,
  },
  dockPenaltyActive: {
    backgroundColor: '#FEF6E4',
    borderTopColor: THEME.amber,
  },
  floatingPopover: {
    position: 'absolute',
    left: 12,
    right: 12,
    backgroundColor: THEME.surface,
    borderRadius: 16,
    padding: 12,
    zIndex: 20,
    shadowColor: THEME.ink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
    ...BRUTAL_BORDER,
  },
  floatingPopoverPortrait: {
    bottom: '100%',
    marginBottom: 8,
  },
  floatingPopoverLandscape: {
    top: 8,
    left: 8,
    right: 8,
  },
  popoverHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  popoverTitle: {
    color: THEME.ink,
    fontSize: 13,
    fontWeight: '900',
  },
  popoverClose: {
    color: THEME.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  popoverEventsSection: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderColor: '#E4E4E7',
  },
  popoverSubLabel: {
    color: THEME.muted,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 6,
  },
  dockTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  dockHintLeft: {
    flex: 1,
    color: THEME.muted,
    fontSize: 13,
    fontWeight: '700',
  },
  editInlineRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dockPenaltyControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pendingCountPill: {
    backgroundColor: THEME.cream,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pendingCountText: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '800',
  },
  addPenaltyBtn: {
    backgroundColor: THEME.amber,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  addPenaltyBtnActive: {
    backgroundColor: THEME.cream,
  },
  addPenaltyBtnText: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '900',
  },
  editBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: THEME.cream,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 8,
  },
  editBannerText: {
    color: THEME.ink,
    fontSize: 13,
    fontWeight: '800',
  },
  editBannerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  deleteRoundBtn: {
    backgroundColor: THEME.loseBg,
    borderWidth: 1,
    borderColor: THEME.ink,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  deleteRoundText: {
    color: THEME.loseText,
    fontSize: 11,
    fontWeight: '800',
  },
  cancelEditBtn: {
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.ink,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  cancelEditText: {
    color: THEME.ink,
    fontSize: 11,
    fontWeight: '700',
  },
  quickBarWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  quickLabel: {
    color: THEME.muted,
    fontSize: 12,
    fontWeight: '800',
    marginRight: 2,
  },
  quickChip: {
    backgroundColor: THEME.surface,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  quickChipActive: {
    backgroundColor: THEME.amber,
  },
  quickChipText: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '700',
  },
  quickChipTextActive: {
    fontWeight: '900',
  },
  penaltyBanner: {
    backgroundColor: THEME.cream,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 10,
    padding: 8,
    marginBottom: 8,
  },
  penaltyBannerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  penaltyBannerText: {
    flex: 1,
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '800',
  },
  penaltyBannerBtns: {
    flexDirection: 'row',
    gap: 6,
  },
  cancelPenaltyBtn: {
    backgroundColor: THEME.loseBg,
    borderWidth: 1,
    borderColor: THEME.ink,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  cancelPenaltyText: {
    color: THEME.loseText,
    fontSize: 11,
    fontWeight: '800',
  },
  dockHint: {
    color: THEME.muted,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
    textAlign: 'center',
  },
  eventsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  eventTag: {
    backgroundColor: THEME.cream,
    borderColor: THEME.ink,
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  eventTagText: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '700',
  },
  tapRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tapRowCompact: {
    gap: 6,
  },
  tapRowGrid: {
    flexWrap: 'wrap',
    gap: 8,
  },
  tapChip: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    ...BRUTAL_BUTTON,
  },
  tapChipFree: {
    paddingHorizontal: 4,
  },
  tapChipGrid: {
    flexBasis: '48%',
    flexGrow: 1,
    paddingVertical: 12,
  },
  tapChipPenaltyMode: {
    borderColor: THEME.amber,
  },
  tapName: {
    color: THEME.ink,
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
  },
  tapRank: {
    color: THEME.slateBlue,
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
  },
  directInputGroup: {
    width: '100%',
    height: 32,
    marginTop: 5,
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: THEME.surface,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 8,
  },
  directInputGroupNeg: {
    backgroundColor: THEME.loseBg,
    borderColor: THEME.loseText,
  },
  directSignBtn: {
    width: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.surfaceAlt,
    borderRightWidth: 1.5,
    borderRightColor: THEME.ink,
    borderTopLeftRadius: 6.5,
    borderBottomLeftRadius: 6.5,
  },
  directSignBtnLarge: {
    width: 30,
  },
  directSignBtnNeg: {
    backgroundColor: THEME.loseText,
    borderRightColor: THEME.loseText,
  },
  directSignText: {
    color: THEME.ink,
    fontSize: 16,
    fontWeight: '900',
    lineHeight: 18,
    includeFontPadding: false,
  },
  directSignTextNeg: {
    color: THEME.surface,
  },
  directInputField: {
    flex: 1,
    minWidth: 0,
    textAlign: 'center',
    color: THEME.ink,
    fontSize: 15,
    fontWeight: '900',
    paddingHorizontal: 2,
    paddingVertical: 0,
    borderTopRightRadius: 6.5,
    borderBottomRightRadius: 6.5,
  },
  directInputFieldNeg: {
    color: THEME.loseText,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  confirmBtn: {
    flex: 1,
    backgroundColor: THEME.sage,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    ...BRUTAL_BUTTON,
  },
  confirmText: {
    color: THEME.surface,
    fontWeight: '900',
    fontSize: 16,
  },
  undoBtn: {
    width: 56,
    backgroundColor: THEME.surface,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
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
  confirmFinishBtn: {
    flex: 1,
    backgroundColor: THEME.berry,
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: 'center',
    ...BRUTAL_BUTTON,
  },
  confirmFinishText: {
    color: THEME.surface,
    fontWeight: '800',
    fontSize: 13,
  },
});
