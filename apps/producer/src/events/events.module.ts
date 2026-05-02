import { Module } from '@nestjs/common';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';
import { RabbitmqModule } from '@app/rabbitmq';

@Module({
  imports: [RabbitmqModule],
  controllers: [EventsController],
  providers: [EventsService],
})
export class EventsModule {}
