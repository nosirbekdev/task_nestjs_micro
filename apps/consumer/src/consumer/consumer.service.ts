import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import * as amqplib from 'amqplib';
import { firstValueFrom } from 'rxjs';
import { RabbitmqService } from '@app/rabbitmq';
import {
  EventMessage,
  MAX_RETRY_COUNT,
  RABBITMQ_EXCHANGE,
  RABBITMQ_ROUTING_KEY,
  RETRY_HEADER,
} from '@app/common';
import { IdempotencyService } from '../idempotency/idempotency.service';

@Injectable()
export class ConsumerService implements OnModuleInit {
  private readonly logger = new Logger(ConsumerService.name);

  constructor(
    private readonly rabbitmqService: RabbitmqService,
    private readonly idempotencyService: IdempotencyService,
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.rabbitmqService.connect();
    await this.rabbitmqService.consume(this.handleMessage.bind(this));
    this.logger.log('Consumer initialized and listening for messages');
  }

  private async handleMessage(
    msg: amqplib.ConsumeMessage,
    channel: amqplib.Channel,
  ): Promise<void> {
    let event: EventMessage;

    try {
      event = JSON.parse(msg.content.toString()) as EventMessage;
    } catch {
      this.logger.error('Failed to parse message — sending to DLQ');
      channel.nack(msg, false, false);
      return;
    }

    const retryCount = (msg.properties.headers?.[RETRY_HEADER] as number) ?? 0;

    this.logger.log(
      `Received event — eventId: ${event.eventId}, type: ${event.type}, retry: ${retryCount}`,
    );

    try {
      const alreadyProcessed = await this.idempotencyService.isProcessed(event.eventId);
      if (alreadyProcessed) {
        this.logger.warn(`Duplicate event detected, skipping — eventId: ${event.eventId}`);
        channel.ack(msg);
        return;
      }

      await this.sendToTelegram(event);

      await this.idempotencyService.markProcessed(event.eventId);

      channel.ack(msg);
      this.logger.log(`Event processed successfully — eventId: ${event.eventId}`);
    } catch (error) {
      const errorMessage = (error as Error).message;
      this.logger.error(
        `Failed to process event — eventId: ${event.eventId}, error: ${errorMessage}, retry: ${retryCount}`,
      );

      if (retryCount < MAX_RETRY_COUNT) {
        const exchange = this.configService.get<string>('RABBITMQ_EXCHANGE', RABBITMQ_EXCHANGE);
        const routingKey = this.configService.get<string>('RABBITMQ_ROUTING_KEY', RABBITMQ_ROUTING_KEY);

        await this.rabbitmqService.publishToExchange(exchange, routingKey, event, {
          [RETRY_HEADER]: retryCount + 1,
        });

        channel.ack(msg);
        this.logger.warn(
          `Event re-queued for retry ${retryCount + 1}/${MAX_RETRY_COUNT} — eventId: ${event.eventId}`,
        );
      } else {
        this.logger.error(
          `Max retries exceeded — sending to DLQ — eventId: ${event.eventId}`,
        );
        channel.nack(msg, false, false);
      }
    }
  }

  private async sendToTelegram(event: EventMessage): Promise<void> {
    const telegramServiceUrl = this.configService.get<string>(
      'TELEGRAM_SERVICE_URL',
      'http://localhost:3002',
    );

    await firstValueFrom(
      this.httpService.post(`${telegramServiceUrl}/telegram/send`, event),
    );
  }
}
