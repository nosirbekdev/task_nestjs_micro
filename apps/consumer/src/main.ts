import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const logger = new Logger('Consumer');
  const app = await NestFactory.create(AppModule);
  await app.init();
  logger.log('Consumer service started — waiting for messages');
}

bootstrap();
