import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { GamesService } from './games.service';
import { CreateGameDto } from './dto/create-game.dto';

@Controller('games')
export class GamesController {
  constructor(private readonly gamesService: GamesService) {}

  @Post()
  create(@Body() dto: CreateGameDto) {
    return this.gamesService.create(dto);
  }

  @Get('room/:roomCode')
  findByRoomCode(@Param('roomCode') roomCode: string) {
    return this.gamesService.findByRoomCode(roomCode);
  }

  @Get(':id')
  findById(@Param('id') id: string) {
    return this.gamesService.findById(id);
  }

  @Patch(':id/finish')
  finishGame(@Param('id') id: string) {
    return this.gamesService.finishGame(id);
  }
}
