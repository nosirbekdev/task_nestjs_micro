import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { SendNotificationDto } from './dto/send-notification.dto';

@Injectable()
export class TelegramService {
  private readonly logger = new Logger(TelegramService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
  ) {}

  async sendNotification(dto: SendNotificationDto): Promise<void> {
    const token = this.configService.get<string>('TELEGRAM_BOT_TOKEN');
    const chatId = this.configService.get<string>('TELEGRAM_CHAT_ID');

    if (!token || !chatId) {
      this.logger.warn('TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID not configured — skipping notification');
      return;
    }

    const text = this.formatMessage(dto);
    const url = `https://api.telegram.org/bot${token}/sendMessage`;

    try {
      await firstValueFrom(
        this.httpService.post(url, {
          chat_id: chatId,
          text,
        }),
      );
      this.logger.log(`Telegram notification sent — eventId: ${dto.eventId}`);
    } catch (error) {
      const message = (error as Error).message;
      this.logger.error(`Failed to send Telegram notification — eventId: ${dto.eventId}, error: ${message}`);
      throw error;
    }
  }

  private formatMessage(dto: SendNotificationDto): string {
    const payloadLines = Object.entries(dto.payload)
      .map(([key, value]) => `${this.capitalize(key)}: ${String(value)}`)
      .join('\n');

    return [
      'New event received',
      '',
      `Event ID: ${dto.eventId}`,
      `Type: ${dto.type}`,
      `Time: ${dto.timestamp}`,
      '',
      'Payload:',
      payloadLines,
    ].join('\n');
  }

  private capitalize(str: string): string {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }
}
