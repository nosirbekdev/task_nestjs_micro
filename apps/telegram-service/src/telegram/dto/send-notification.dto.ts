import { IsNotEmpty, IsObject, IsString } from 'class-validator';

export class SendNotificationDto {
  @IsString()
  @IsNotEmpty()
  eventId!: string;

  @IsString()
  @IsNotEmpty()
  type!: string;

  @IsString()
  @IsNotEmpty()
  timestamp!: string;

  @IsObject()
  @IsNotEmpty()
  payload!: Record<string, unknown>;
}
