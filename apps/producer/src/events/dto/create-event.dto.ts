import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsObject, IsString } from 'class-validator';

export class CreateEventDto {
  @ApiProperty({
    description: 'Event type identifier',
    example: 'USER_REGISTERED',
  })
  @IsString()
  @IsNotEmpty()
  type!: string;

  @ApiProperty({
    description: 'Event payload data',
    example: {
      name: 'Ali',
      phone: '+998901234567',
      message: 'New user registered',
    },
  })
  @IsObject()
  @IsNotEmpty()
  payload!: Record<string, unknown>;
}
