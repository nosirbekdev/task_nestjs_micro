import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class IdempotencyService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(IdempotencyService.name);
  private readonly eventTtlSeconds = 86400;
  private redisClient!: Redis;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit(): void {
    const host = this.configService.get<string>('REDIS_HOST', 'localhost');
    const port = this.configService.get<number>('REDIS_PORT', 6379);

    this.redisClient = new Redis({ host, port });

    this.redisClient.on('connect', () => this.logger.log('Redis connected'));
    this.redisClient.on('error', (err: Error) =>
      this.logger.error(`Redis error: ${err.message}`),
    );
  }

  async isProcessed(eventId: string): Promise<boolean> {
    const result = await this.redisClient.get(`event:${eventId}`);
    return result !== null;
  }

  async markProcessed(eventId: string): Promise<void> {
    await this.redisClient.setex(`event:${eventId}`, this.eventTtlSeconds, '1');
    this.logger.debug(`Marked eventId as processed: ${eventId}`);
  }

  async onModuleDestroy(): Promise<void> {
    await this.redisClient.quit();
    this.logger.log('Redis connection closed');
  }
}
