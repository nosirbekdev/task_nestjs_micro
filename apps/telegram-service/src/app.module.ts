import { Module } from '@nestjs/common';
import { ConfigModule } from '@app/config';
import { TelegramModule } from './telegram/telegram.module';

@Module({
  imports: [ConfigModule, TelegramModule],
})
export class AppModule {}
