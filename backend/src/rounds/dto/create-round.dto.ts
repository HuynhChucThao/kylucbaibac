import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { RoundEventType } from '@prisma/client';

export class RoundEventInputDto {
  @IsEnum(RoundEventType)
  eventType!: RoundEventType;

  @IsOptional()
  @IsString()
  fromPlayerId?: string;

  @IsOptional()
  @IsString()
  toPlayerId?: string;

  @IsInt()
  points!: number;

  @IsOptional()
  @IsString()
  description?: string;
}

export class CreateRoundDto {
  @IsArray()
  @ArrayMinSize(2)
  @IsString({ each: true })
  rankedPlayerIds!: string[]; // [1st, 2nd, 3rd?, 4th?]

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RoundEventInputDto)
  events?: RoundEventInputDto[];
}
