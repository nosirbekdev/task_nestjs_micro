import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { RabbitmqModule } from '@app/rabbitmq';
import { IdempotencyModule } from '../idempotency/idempotency.module';
import { ConsumerService } from './consumer.service';

@Module({
  imports: [RabbitmqModule, IdempotencyModule, HttpModule],
  providers: [ConsumerService],
})
export class ConsumerModule {}
