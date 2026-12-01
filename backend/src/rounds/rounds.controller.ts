import { Body, Controller, Delete, Param, Post } from '@nestjs/common';
import { RoundsService } from './rounds.service';
import { CreateRoundDto } from './dto/create-round.dto';

@Controller('games/:gameId/rounds')
export class RoundsController {
  constructor(private readonly roundsService: RoundsService) {}

  @Post()
  addRound(@Param('gameId') gameId: string, @Body() dto: CreateRoundDto) {
    return this.roundsService.addRound(gameId, dto);
  }

  @Delete('last')
  undoLastRound(@Param('gameId') gameId: string) {
    return this.roundsService.undoLastRound(gameId);
  }
}
