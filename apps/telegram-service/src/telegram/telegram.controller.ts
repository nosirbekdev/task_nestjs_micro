import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { TelegramService } from './telegram.service';
import { SendNotificationDto } from './dto/send-notification.dto';

@Controller('telegram')
export class TelegramController {
  constructor(private readonly telegramService: TelegramService) {}

  @Post('send')
  @HttpCode(HttpStatus.OK)
  async send(@Body() dto: SendNotificationDto): Promise<{ success: boolean }> {
    await this.telegramService.sendNotification(dto);
    return { success: true };
  }
}
