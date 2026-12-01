import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { GameStatus } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import { CreateGameDto } from './dto/create-game.dto';

@Injectable()
export class GamesService {
  constructor(private readonly prisma: PrismaService) {}

  private generateRoomCode(): string {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
  }

  async create(dto: CreateGameDto, hostUserId?: string) {
    if (dto.playerNames.length !== dto.playerCount) {
      throw new BadRequestException(
        `playerNames length (${dto.playerNames.length}) must match playerCount (${dto.playerCount})`,
      );
    }

    const roomCode = this.generateRoomCode();

    return this.prisma.gameSession.create({
      data: {
        roomCode,
        title: dto.title ?? `Bàn Tiến Lên ${dto.playerCount} người`,
        playerCount: dto.playerCount,
        ruleConfig: {
          rankPoints: dto.rankPoints,
          events: dto.events ?? {},
        },
        hostUserId,
        players: {
          create: dto.playerNames.map((name, index) => ({
            displayName: name.trim(),
            seatOrder: index,
          })),
        },
      },
      include: {
        players: { orderBy: { seatOrder: 'asc' } },
        rounds: true,
      },
    });
  }

  async findById(id: string) {
    const game = await this.prisma.gameSession.findUnique({
      where: { id },
      include: {
        players: { orderBy: { seatOrder: 'asc' } },
        rounds: {
          orderBy: { roundNumber: 'desc' },
          include: { entries: true, events: true },
        },
      },
    });
    if (!game) throw new NotFoundException('Game session not found');
    return game;
  }

  async findByRoomCode(roomCode: string) {
    const game = await this.prisma.gameSession.findUnique({
      where: { roomCode: roomCode.toUpperCase() },
      include: {
        players: { orderBy: { seatOrder: 'asc' } },
        rounds: {
          orderBy: { roundNumber: 'desc' },
          include: { entries: true, events: true },
        },
      },
    });
    if (!game) throw new NotFoundException('Room not found');
    return game;
  }

  async finishGame(id: string) {
    await this.findById(id);
    return this.prisma.gameSession.update({
      where: { id },
      data: { status: GameStatus.FINISHED },
      include: { players: { orderBy: { currentScore: 'desc' } } },
    });
  }
}
