import { Module } from '@nestjs/common';
import { ConfigModule } from '@app/config';
import { EventsModule } from './events/events.module';

@Module({
  imports: [ConfigModule, EventsModule],
})
export class AppModule {}
