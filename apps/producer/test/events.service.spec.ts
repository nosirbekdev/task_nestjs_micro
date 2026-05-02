import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { EventsService } from '../src/events/events.service';
import { RabbitmqService } from '@app/rabbitmq';

describe('EventsService', () => {
  let service: EventsService;
  let rabbitmqService: jest.Mocked<RabbitmqService>;

  beforeEach(async () => {
    const mockRabbitmqService: Partial<jest.Mocked<RabbitmqService>> = {
      connect: jest.fn().mockResolvedValue(undefined),
      publishToExchange: jest.fn().mockResolvedValue(undefined),
    };

    const mockConfigService: Partial<jest.Mocked<ConfigService>> = {
      get: jest.fn().mockImplementation((key: string, defaultVal?: unknown) => defaultVal),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EventsService,
        { provide: RabbitmqService, useValue: mockRabbitmqService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<EventsService>(EventsService);
    rabbitmqService = module.get(RabbitmqService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('publishEvent', () => {
    it('should return success result with eventId', async () => {
      const dto = {
        type: 'USER_REGISTERED',
        payload: { name: 'Ali', phone: '+998901234567', message: 'New user registered' },
      };

      const result = await service.publishEvent(dto);

      expect(result.success).toBe(true);
      expect(result.eventId).toBeDefined();
      expect(typeof result.eventId).toBe('string');
      expect(result.message).toBe('Event published successfully');
    });

    it('should call rabbitmqService.publishToExchange once on success', async () => {
      const dto = { type: 'ORDER_PLACED', payload: { orderId: '123' } };

      await service.publishEvent(dto);

      expect(rabbitmqService.publishToExchange).toHaveBeenCalledTimes(1);
    });

    it('should generate a unique eventId for each event', async () => {
      const dto = { type: 'TEST_EVENT', payload: {} };

      const result1 = await service.publishEvent(dto);
      const result2 = await service.publishEvent(dto);

      expect(result1.eventId).not.toBe(result2.eventId);
    });

    it('should retry publishing on failure and eventually throw', async () => {
      rabbitmqService.publishToExchange.mockRejectedValue(new Error('Connection refused'));

      const dto = { type: 'FAIL_EVENT', payload: {} };

      await expect(service.publishEvent(dto)).rejects.toThrow('Connection refused');
      expect(rabbitmqService.publishToExchange).toHaveBeenCalledTimes(3);
    });
  });
});
