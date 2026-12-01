import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';

export class CreateGameDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsInt()
  @IsIn([2, 3, 4])
  playerCount!: 2 | 3 | 4;

  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(4)
  @IsString({ each: true })
  playerNames!: string[];

  @IsObject()
  rankPoints!: Record<string, number>;

  @IsOptional()
  @IsObject()
  events?: Record<string, number>;
}
