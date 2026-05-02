const mockRedisMethods = {
	on: jest.fn(),
	get: jest.fn(),
	setex: jest.fn(),
	quit: jest.fn().mockResolvedValue(undefined),
};

jest.mock('ioredis', () => ({
	__esModule: true,
	default: jest.fn().mockImplementation(() => mockRedisMethods),
}));

import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { IdempotencyService } from '../src/idempotency/idempotency.service';

describe('IdempotencyService', () => {
	let service: IdempotencyService;

	beforeEach(async () => {
		jest.clearAllMocks();

		const mockConfigService: Partial<jest.Mocked<ConfigService>> = {
			get: jest.fn().mockImplementation((key: string, def: unknown) => def),
		};

		const module: TestingModule = await Test.createTestingModule({
			providers: [IdempotencyService, { provide: ConfigService, useValue: mockConfigService }],
		}).compile();

		service = module.get<IdempotencyService>(IdempotencyService);
		await service.onModuleInit();
	});

	afterEach(async () => {
		await service.onModuleDestroy();
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('isProcessed', () => {
		it('should return false when eventId is not in Redis', async () => {
			mockRedisMethods.get.mockResolvedValue(null);
			const result = await service.isProcessed('test-event-id');
			expect(result).toBe(false);
		});

		it('should return true when eventId exists in Redis', async () => {
			mockRedisMethods.get.mockResolvedValue('1');
			const result = await service.isProcessed('test-event-id');
			expect(result).toBe(true);
		});

		it('should call redis.get with correct key', async () => {
			mockRedisMethods.get.mockResolvedValue(null);
			await service.isProcessed('abc-123');
			expect(mockRedisMethods.get).toHaveBeenCalledWith('event:abc-123');
		});
	});

	describe('markProcessed', () => {
		it('should call redis.setex with correct key and TTL', async () => {
			mockRedisMethods.setex.mockResolvedValue('OK');
			await service.markProcessed('abc-123');
			expect(mockRedisMethods.setex).toHaveBeenCalledWith('event:abc-123', 86400, '1');
		});
	});
});
