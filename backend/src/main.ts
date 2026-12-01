import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { configureApp } from '@core/api';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  configureApp(app, {
    globalPrefix: 'api',
    corsOrigins: config.get<string>('FRONTEND_URL'),
  });

  await app.listen(config.get<number>('PORT', 3001));
}
bootstrap();
