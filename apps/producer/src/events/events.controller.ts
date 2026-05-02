import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import {
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { EventsService } from './events.service';
import { CreateEventDto } from './dto/create-event.dto';
import { PublishResult } from '@app/common';

@ApiTags('Events')
@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Publish a new event to RabbitMQ' })
  @ApiBody({ type: CreateEventDto })
  @ApiResponse({
    status: 201,
    description: 'Event published successfully',
    schema: {
      example: {
        success: true,
        eventId: '550e8400-e29b-41d4-a716-446655440000',
        message: 'Event published successfully',
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Invalid request payload' })
  @ApiResponse({ status: 503, description: 'RabbitMQ unavailable' })
  async publishEvent(@Body() dto: CreateEventDto): Promise<PublishResult> {
    return this.eventsService.publishEvent(dto);
  }
}
