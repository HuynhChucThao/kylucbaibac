import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CoreModule, createEnvValidator } from '@core/api';
import { PrismaModule } from './prisma.module';
import { AuthModule } from './auth/auth.module';
import { GamesModule } from './games/games.module';
import { RoundsModule } from './rounds/rounds.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: createEnvValidator({
        DATABASE_URL: { required: true },
        JWT_SECRET: { required: true, minLength: 16 },
        PORT: { type: 'number', default: 3001 },
        FRONTEND_URL: { default: '' },
      }),
    }),
    CoreModule.forRoot({
      health: { appName: 'TIEN LEN SCORE API', version: '0.1.0' },
    }),
    PrismaModule,
    AuthModule,
    GamesModule,
    RoundsModule,
  ],
})
export class AppModule {}
