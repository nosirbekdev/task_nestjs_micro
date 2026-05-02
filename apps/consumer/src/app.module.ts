import { Module } from '@nestjs/common';
import { ConfigModule } from '@app/config';
import { ConsumerModule } from './consumer/consumer.module';

@Module({
  imports: [ConfigModule, ConsumerModule],
})
export class AppModule {}
