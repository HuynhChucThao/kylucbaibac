import {
  HighlightMode,
  Player,
  RankPointsConfig,
  Round,
  RoundEntry,
  RoundEvent,
  WinCondition,
} from '../types/game';

/** Finds the winning player ID based on the active win condition. */
export function findWinnerId(
  players: Player[],
  winCondition: WinCondition = 'highest_score',
): string | null {
  if (players.length === 0) return null;
  return players.reduce((best, cur) =>
    winCondition === 'lowest_score'
      ? cur.currentScore < best.currentScore
        ? cur
        : best
      : cur.currentScore > best.currentScore
        ? cur
        : best,
  ).id;
}

/** Computes net bonus/penalty delta per player from round events. */
export function computeBonusMap(
  players: Player[],
  events: RoundEvent[],
  preLastPlayerId?: string,
): Map<string, number> {
  const bonusMap = new Map<string, number>();

  for (const ev of events) {
    if (ev.mode === 'toi_trang' || ev.mode === 'toi_trang_all_lose') {
      const winnerId = ev.toPlayerId ?? ev.fromPlayerId;
      const pts = Math.abs(ev.points);
      if (winnerId) {
        for (const p of players) {
          const delta = p.id === winnerId ? pts : -pts;
          bonusMap.set(p.id, (bonusMap.get(p.id) ?? 0) + delta);
        }
      }
    } else if (ev.mode === 'rotten') {
      const pts = Math.abs(ev.points);
      if (ev.fromPlayerId) {
        bonusMap.set(
          ev.fromPlayerId,
          (bonusMap.get(ev.fromPlayerId) ?? 0) - pts,
        );
      }
      if (preLastPlayerId) {
        bonusMap.set(
          preLastPlayerId,
          (bonusMap.get(preLastPlayerId) ?? 0) + pts,
        );
      }
    } else if (ev.mode === 'transfer') {
      if (ev.toPlayerId) {
        bonusMap.set(
          ev.toPlayerId,
          (bonusMap.get(ev.toPlayerId) ?? 0) + Math.abs(ev.points),
        );
      }
      if (ev.fromPlayerId) {
        bonusMap.set(
          ev.fromPlayerId,
          (bonusMap.get(ev.fromPlayerId) ?? 0) - Math.abs(ev.points),
        );
      }
    } else if (ev.fromPlayerId) {
      bonusMap.set(
        ev.fromPlayerId,
        (bonusMap.get(ev.fromPlayerId) ?? 0) + ev.points,
      );
    }
  }

  return bonusMap;
}

/** Builds ranked round entries (Tien Len / rank-based mode). */
export function buildRoundEntries(
  rankedPlayerIds: string[],
  players: Player[],
  rankPoints: RankPointsConfig,
  events: RoundEvent[],
): RoundEntry[] {
  const preLastPlayerId =
    rankedPlayerIds.length >= 2
      ? rankedPlayerIds[rankedPlayerIds.length - 2]
      : rankedPlayerIds[0];
  const bonusMap = computeBonusMap(players, events, preLastPlayerId);

  const hasAllLoseToiTrang = events.some(
    (ev) => ev.mode === 'toi_trang_all_lose',
  );
  const allLoseWinnerId = events.find(
    (ev) => ev.mode === 'toi_trang_all_lose',
  )?.toPlayerId;

  return rankedPlayerIds.map((playerId, idx) => {
    const rank =
      hasAllLoseToiTrang && allLoseWinnerId
        ? playerId === allLoseWinnerId
          ? 1
          : players.length
        : idx + 1;
    const rPts = rankPoints[rank] ?? 0;
    const bPts = bonusMap.get(playerId) ?? 0;
    return {
      playerId,
      rank,
      rankPoints: rPts,
      bonusPoints: bPts,
      totalDelta: rPts + bPts,
    };
  });
}

/** Builds direct-point round entries (Free / Custom direct-points mode). */
export function buildDirectRoundEntries(
  players: Player[],
  pointsByPlayer: Record<string, number>,
  events: RoundEvent[],
  highlightMode: HighlightMode = 'highest_green_lowest_red',
): RoundEntry[] {
  const bonusMap = computeBonusMap(players, events);
  const raw = players.map((p) => {
    const rPts = pointsByPlayer[p.id] ?? 0;
    const bPts = bonusMap.get(p.id) ?? 0;
    return {
      playerId: p.id,
      rankPoints: rPts,
      bonusPoints: bPts,
      totalDelta: rPts + bPts,
    };
  });

  const totals = raw.map((e) => e.totalDelta);
  const maxTotal = totals.length > 0 ? Math.max(...totals) : 0;
  const minTotal = totals.length > 0 ? Math.min(...totals) : 0;
  const hasSpread = maxTotal > minTotal;
  const greenScore =
    highlightMode === 'lowest_green_highest_red' ? minTotal : maxTotal;
  const redScore =
    highlightMode === 'lowest_green_highest_red' ? maxTotal : minTotal;

  return raw.map((e) => ({
    ...e,
    rank: !hasSpread
      ? 0
      : e.totalDelta === greenScore
        ? 1
        : e.totalDelta === redScore
          ? players.length
          : 2,
  }));
}

/** Recomputes cumulative player scores and win state across all rounds. */
export function recalculateBoardState(
  players: Player[],
  rounds: Round[],
  targetScore: number | null,
  preventNegativeScore: boolean,
  winCondition: WinCondition = 'highest_score',
) {
  const scoreMap = new Map<string, number>();
  for (const r of rounds) {
    for (const e of r.entries) {
      const curr = scoreMap.get(e.playerId) ?? 0;
      const next = curr + e.totalDelta;
      scoreMap.set(
        e.playerId,
        preventNegativeScore && next < 0 ? curr : next,
      );
    }
  }

  const updatedPlayers = players.map((p) => ({
    ...p,
    currentScore: scoreMap.get(p.id) ?? 0,
  }));

  const topScore =
    updatedPlayers.length > 0
      ? Math.max(...updatedPlayers.map((p) => p.currentScore))
      : 0;
  const reachedTarget =
    rounds.length > 0 && targetScore !== null && topScore >= targetScore;

  return {
    players: updatedPlayers,
    rounds,
    isFinished: reachedTarget,
    winnerId: reachedTarget ? findWinnerId(updatedPlayers, winCondition) : null,
  };
}
