import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { CreateRoundDto } from './dto/create-round.dto';

@Injectable()
export class RoundsService {
  constructor(private readonly prisma: PrismaService) {}

  async addRound(gameId: string, dto: CreateRoundDto) {
    const game = await this.prisma.gameSession.findUnique({
      where: { id: gameId },
      include: {
        players: true,
        rounds: { orderBy: { roundNumber: 'desc' }, take: 1 },
      },
    });

    if (!game) throw new NotFoundException('Game session not found');
    if (dto.rankedPlayerIds.length !== game.playerCount) {
      throw new BadRequestException(
        `Expected ${game.playerCount} ranked players, got ${dto.rankedPlayerIds.length}`,
      );
    }

    const ruleConfig = game.ruleConfig as {
      rankPoints?: Record<string, number>;
    };
    const rankPointsMap = ruleConfig?.rankPoints ?? {};

    const bonusMap = new Map<string, number>();
    for (const ev of dto.events ?? []) {
      if (ev.toPlayerId) {
        bonusMap.set(
          ev.toPlayerId,
          (bonusMap.get(ev.toPlayerId) ?? 0) + ev.points,
        );
      }
      if (ev.fromPlayerId) {
        bonusMap.set(
          ev.fromPlayerId,
          (bonusMap.get(ev.fromPlayerId) ?? 0) - ev.points,
        );
      }
    }

    const nextRoundNumber = (game.rounds[0]?.roundNumber ?? 0) + 1;

    return this.prisma.$transaction(async (tx) => {
      const round = await tx.round.create({
        data: {
          sessionId: gameId,
          roundNumber: nextRoundNumber,
          note: dto.note,
          entries: {
            create: dto.rankedPlayerIds.map((playerId, idx) => {
              const rank = idx + 1;
              const rankPoints = rankPointsMap[String(rank)] ?? 0;
              const bonusPoints = bonusMap.get(playerId) ?? 0;
              return {
                playerId,
                rank,
                rankPoints,
                bonusPoints,
                totalDelta: rankPoints + bonusPoints,
              };
            }),
          },
          events: {
            create: (dto.events ?? []).map((ev) => ({
              eventType: ev.eventType,
              fromPlayerId: ev.fromPlayerId,
              toPlayerId: ev.toPlayerId,
              points: ev.points,
              description: ev.description,
            })),
          },
        },
        include: { entries: true, events: true },
      });

      for (const entry of round.entries) {
        await tx.sessionPlayer.update({
          where: { id: entry.playerId },
          data: { currentScore: { increment: entry.totalDelta } },
        });
      }

      return round;
    });
  }

  async undoLastRound(gameId: string) {
    const lastRound = await this.prisma.round.findFirst({
      where: { sessionId: gameId },
      orderBy: { roundNumber: 'desc' },
      include: { entries: true },
    });

    if (!lastRound) {
      throw new NotFoundException('No rounds to undo');
    }

    return this.prisma.$transaction(async (tx) => {
      for (const entry of lastRound.entries) {
        await tx.sessionPlayer.update({
          where: { id: entry.playerId },
          data: { currentScore: { decrement: entry.totalDelta } },
        });
      }

      await tx.round.delete({ where: { id: lastRound.id } });
      return { undoneRoundNumber: lastRound.roundNumber };
    });
  }
}
