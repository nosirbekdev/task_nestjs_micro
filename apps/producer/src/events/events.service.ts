import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v4 as uuidv4 } from 'uuid';
import { RabbitmqService } from '@app/rabbitmq';
import { EventMessage, PublishResult, RABBITMQ_EXCHANGE, RABBITMQ_ROUTING_KEY } from '@app/common';
import { CreateEventDto } from './dto/create-event.dto';

@Injectable()
export class EventsService implements OnModuleInit {
  private readonly logger = new Logger(EventsService.name);
  private readonly maxPublishRetries = 3;
  private readonly retryBaseDelay = 1000;

  constructor(
    private readonly rabbitmqService: RabbitmqService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.rabbitmqService.connect();
  }

  async publishEvent(dto: CreateEventDto): Promise<PublishResult> {
    const eventId = uuidv4();
    const timestamp = new Date().toISOString();

    const event: EventMessage = {
      eventId,
      type: dto.type,
      timestamp,
      payload: dto.payload,
    };

    await this.publishWithRetry(event);

    return {
      success: true,
      eventId,
      message: 'Event published successfully',
    };
  }

  private async publishWithRetry(event: EventMessage): Promise<void> {
    const exchange = this.configService.get<string>('RABBITMQ_EXCHANGE', RABBITMQ_EXCHANGE);
    const routingKey = this.configService.get<string>('RABBITMQ_ROUTING_KEY', RABBITMQ_ROUTING_KEY);

    for (let attempt = 1; attempt <= this.maxPublishRetries; attempt++) {
      try {
        await this.rabbitmqService.publishToExchange(exchange, routingKey, event, {});
        this.logger.log(`Event published successfully — eventId: ${event.eventId}, type: ${event.type}`);
        return;
      } catch (error) {
        const message = (error as Error).message;
        this.logger.warn(`Publish attempt ${attempt}/${this.maxPublishRetries} failed: ${message}`);

        if (attempt === this.maxPublishRetries) {
          this.logger.error(`Failed to publish event after ${this.maxPublishRetries} attempts — eventId: ${event.eventId}`);
          throw error;
        }

        const delay = this.retryBaseDelay * Math.pow(2, attempt - 1);
        await this.sleep(delay);
      }
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
