export const appConfig = () => ({
  rabbitmq: {
    url: process.env['RABBITMQ_URL'] ?? 'amqp://guest:guest@localhost:5672',
    exchange: process.env['RABBITMQ_EXCHANGE'] ?? 'events.exchange',
    queue: process.env['RABBITMQ_QUEUE'] ?? 'events.queue',
    routingKey: process.env['RABBITMQ_ROUTING_KEY'] ?? 'events.created',
    dlx: process.env['RABBITMQ_DLX'] ?? 'events.dlx',
    dlq: process.env['RABBITMQ_DLQ'] ?? 'events.dlq',
  },
  redis: {
    host: process.env['REDIS_HOST'] ?? 'localhost',
    port: parseInt(process.env['REDIS_PORT'] ?? '6379', 10),
  },
  telegram: {
    botToken: process.env['TELEGRAM_BOT_TOKEN'] ?? '',
    chatId: process.env['TELEGRAM_CHAT_ID'] ?? '',
    serviceUrl: process.env['TELEGRAM_SERVICE_URL'] ?? 'http://localhost:3002',
  },
  producer: {
    port: parseInt(process.env['PRODUCER_PORT'] ?? '3000', 10),
  },
  telegramService: {
    port: parseInt(process.env['TELEGRAM_SERVICE_PORT'] ?? '3002', 10),
  },
});
