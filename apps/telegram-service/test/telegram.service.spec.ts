import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { of, throwError } from 'rxjs';
import { SendNotificationDto } from '../src/telegram/dto/send-notification.dto';
import { TelegramService } from '../src/telegram/telegram.service';

describe('TelegramService', () => {
	let service: TelegramService;
	let httpService: jest.Mocked<HttpService>;
	let configService: jest.Mocked<ConfigService>;

	const mockDto: SendNotificationDto = {
		eventId: 'test-uuid-123',
		type: 'USER_REGISTERED',
		timestamp: '2024-01-01T12:00:00.000Z',
		payload: {
			name: 'Ali',
			phone: '+998901234567',
			message: 'New user registered',
		},
	};

	beforeEach(async () => {
		const mockHttpService: Partial<jest.Mocked<HttpService>> = {
			post: jest.fn(),
		};

		const mockConfigService: Partial<jest.Mocked<ConfigService>> = {
			get: jest.fn(),
		};

		const module: TestingModule = await Test.createTestingModule({
			providers: [
				TelegramService,
				{ provide: HttpService, useValue: mockHttpService },
				{ provide: ConfigService, useValue: mockConfigService },
			],
		}).compile();

		service = module.get<TelegramService>(TelegramService);
		httpService = module.get(HttpService);
		configService = module.get(ConfigService);
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('sendNotification', () => {
		it('should skip sending if token is not configured', async () => {
			configService.get.mockReturnValue(undefined);

			await service.sendNotification(mockDto);

			expect(httpService.post).not.toHaveBeenCalled();
		});

		it('should send telegram message when token and chatId are configured', async () => {
			configService.get.mockReturnValueOnce('test-bot-token').mockReturnValueOnce('test-chat-id');

			httpService.post.mockReturnValue(of({ data: { ok: true } }) as never);

			await service.sendNotification(mockDto);

			expect(httpService.post).toHaveBeenCalledTimes(1);
			expect(httpService.post).toHaveBeenCalledWith(
				expect.stringContaining('api.telegram.org'),
				expect.objectContaining({ chat_id: 'test-chat-id' }),
			);
		});

		it('should throw error when Telegram API fails', async () => {
			configService.get.mockReturnValueOnce('test-bot-token').mockReturnValueOnce('test-chat-id');

			httpService.post.mockReturnValue(throwError(() => new Error('Telegram API error')));

			await expect(service.sendNotification(mockDto)).rejects.toThrow('Telegram API error');
		});
	});

	describe('message formatting', () => {
		it('should include event metadata in formatted message', async () => {
			configService.get.mockReturnValueOnce('test-token').mockReturnValueOnce('test-chat');

			let capturedText = '';
			httpService.post.mockImplementation((url: string, body: unknown) => {
				capturedText = (body as { text: string }).text;
				return of({ data: {} }) as never;
			});

			await service.sendNotification(mockDto);

			expect(capturedText).toContain('test-uuid-123');
			expect(capturedText).toContain('USER_REGISTERED');
			expect(capturedText).toContain('New event received');
			expect(capturedText).toContain('Ali');
		});
	});
});
