import {
	EventMessage,
	RABBITMQ_DLQ,
	RABBITMQ_DLX,
	RABBITMQ_EXCHANGE,
	RABBITMQ_QUEUE,
	RABBITMQ_ROUTING_KEY,
} from '@app/common';
import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as amqplib from 'amqplib';

@Injectable()
export class RabbitmqService implements OnModuleDestroy {
	private readonly logger = new Logger(RabbitmqService.name);
	private connection: amqplib.ChannelModel | null = null;
	private channel: amqplib.Channel | null = null;
	private readonly maxConnectRetries = 10;
	private readonly connectRetryDelay = 3000;

	constructor(private readonly configService: ConfigService) {}

	async connect(): Promise<void> {
		const url = this.configService.get<string>('RABBITMQ_URL', 'amqp://guest:guest@localhost:5672');
		for (let attempt = 1; attempt <= this.maxConnectRetries; attempt++) {
			try {
				this.connection = (await amqplib.connect(url)) as amqplib.ChannelModel;
				this.channel = await this.connection.createChannel();
				this.logger.log('Connected to RabbitMQ');
				await this.setupTopology();
				return;
			} catch (error) {
				this.logger.warn(
					`RabbitMQ connection attempt ${attempt}/${this.maxConnectRetries} failed: ${(error as Error).message}`,
				);
				if (attempt === this.maxConnectRetries) {
					this.logger.error('Failed to connect to RabbitMQ after maximum retries');
					throw error;
				}
				await this.delay(this.connectRetryDelay);
			}
		}
	}

	private async setupTopology(): Promise<void> {
		if (!this.channel) throw new Error('Channel is not initialized');

		const exchange = this.configService.get<string>('RABBITMQ_EXCHANGE', RABBITMQ_EXCHANGE);
		const queue = this.configService.get<string>('RABBITMQ_QUEUE', RABBITMQ_QUEUE);
		const routingKey = this.configService.get<string>('RABBITMQ_ROUTING_KEY', RABBITMQ_ROUTING_KEY);
		const dlx = this.configService.get<string>('RABBITMQ_DLX', RABBITMQ_DLX);
		const dlq = this.configService.get<string>('RABBITMQ_DLQ', RABBITMQ_DLQ);

		await this.channel.assertExchange(exchange, 'direct', { durable: true });
		await this.channel.assertExchange(dlx, 'fanout', { durable: true });

		await this.channel.assertQueue(queue, {
			durable: true,
			arguments: {
				'x-dead-letter-exchange': dlx,
			},
		});

		await this.channel.assertQueue(dlq, { durable: true });

		await this.channel.bindQueue(queue, exchange, routingKey);
		await this.channel.bindQueue(dlq, dlx, '');

		this.logger.log(
			`RabbitMQ topology ready — exchange: ${exchange}, queue: ${queue}, dlq: ${dlq}`,
		);
	}

	async publish(message: EventMessage): Promise<void> {
		const exchange = this.configService.get<string>('RABBITMQ_EXCHANGE', RABBITMQ_EXCHANGE);
		const routingKey = this.configService.get<string>('RABBITMQ_ROUTING_KEY', RABBITMQ_ROUTING_KEY);
		await this.publishToExchange(exchange, routingKey, message, {});
	}

	async publishToExchange(
		exchange: string,
		routingKey: string,
		message: EventMessage,
		headers: Record<string, unknown>,
	): Promise<void> {
		if (!this.channel) throw new Error('RabbitMQ channel is not initialized');

		const content = Buffer.from(JSON.stringify(message));
		const published = this.channel.publish(exchange, routingKey, content, {
			persistent: true,
			contentType: 'application/json',
			headers,
		});

		if (!published) {
			throw new Error('Message was not published — channel buffer full');
		}
	}

	async consume(
		handler: (msg: amqplib.ConsumeMessage, channel: amqplib.Channel) => Promise<void>,
	): Promise<void> {
		if (!this.channel) throw new Error('RabbitMQ channel is not initialized');

		const queue = this.configService.get<string>('RABBITMQ_QUEUE', RABBITMQ_QUEUE);
		await this.channel.prefetch(1);

		await this.channel.consume(
			queue,
			async msg => {
				if (!msg) return;
				try {
					await handler(msg, this.channel as amqplib.Channel);
				} catch (error) {
					this.logger.error(`Unhandled consumer error: ${(error as Error).message}`);
				}
			},
			{ noAck: false },
		);

		this.logger.log(`Consumer started on queue: ${queue}`);
	}

	getChannel(): amqplib.Channel {
		if (!this.channel) throw new Error('RabbitMQ channel is not initialized');
		return this.channel;
	}

	async onModuleDestroy(): Promise<void> {
		try {
			await this.channel?.close();
			if (this.connection) await this.connection.close();
			this.logger.log('RabbitMQ connection closed');
		} catch (error) {
			this.logger.error(`Error closing RabbitMQ connection: ${(error as Error).message}`);
		}
	}

	private delay(ms: number): Promise<void> {
		return new Promise(resolve => setTimeout(resolve, ms));
	}
}
