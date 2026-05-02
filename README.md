# NestJS Microservices — RabbitMQ + Telegram Bot

## 1. Описание проекта

Production-like микросервисная архитектура на **NestJS**, реализующая асинхронную обработку событий через **RabbitMQ** с уведомлениями в **Telegram**.

Стек: NestJS · TypeScript · RabbitMQ · Redis · Docker · Swagger · class-validator · UUID

---

## 2. Архитектура

```
apps/
  producer/          — HTTP API, публикует события в RabbitMQ
  consumer/          — Слушает очередь, идемпотентная обработка через Redis
  telegram-service/  — Принимает события и отправляет сообщения в Telegram Bot

libs/
  common/            — Общие интерфейсы и константы
  rabbitmq/          — RabbitMQ модуль (connect, publish, consume, ack/nack)
  config/            — NestJS ConfigModule с загрузкой .env
```

---

## 3. Схема работы

```
POST /events
     |
  Producer ──► RabbitMQ (events.exchange)
                    |
                    ▼
               events.queue
                    |
                 Consumer ──► Redis (idempotency check)
                    |
                    ▼
            Telegram Service ──► Telegram Bot API
                    |
              (on max retry)
                    ▼
              events.dlq (Dead Letter Queue)
```

---

## 4. Требования

- Docker >= 24.x
- Docker Compose >= 2.x
- Node.js >= 20.x (для локального запуска)
- npm >= 10.x

---

## 5. ENV переменные

Скопируйте `.env.example` в `.env`:

```bash
cp .env.example .env
```

| Переменная              | Описание                              | Пример значения                        |
|-------------------------|---------------------------------------|----------------------------------------|
| `RABBITMQ_URL`          | URL подключения к RabbitMQ            | `amqp://guest:guest@rabbitmq:5672`     |
| `RABBITMQ_EXCHANGE`     | Название exchange                     | `events.exchange`                      |
| `RABBITMQ_QUEUE`        | Название очереди                      | `events.queue`                         |
| `RABBITMQ_ROUTING_KEY`  | Routing key                           | `events.created`                       |
| `RABBITMQ_DLX`          | Dead Letter Exchange                  | `events.dlx`                           |
| `RABBITMQ_DLQ`          | Dead Letter Queue                     | `events.dlq`                           |
| `REDIS_HOST`            | Хост Redis                            | `redis`                                |
| `REDIS_PORT`            | Порт Redis                            | `6379`                                 |
| `TELEGRAM_BOT_TOKEN`    | Токен Telegram бота                   | `123456789:AAF...`                     |
| `TELEGRAM_CHAT_ID`      | ID чата для уведомлений               | `-1001234567890`                       |
| `PRODUCER_PORT`         | Порт Producer сервиса                 | `3000`                                 |
| `TELEGRAM_SERVICE_PORT` | Порт Telegram сервиса                 | `3002`                                 |
| `TELEGRAM_SERVICE_URL`  | Internal URL Telegram сервиса         | `http://telegram-service:3002`         |

---

## 6. Как создать Telegram бота через BotFather

1. Откройте Telegram и найдите [@BotFather](https://t.me/BotFather)
2. Отправьте команду `/newbot`
3. Введите имя бота (например: `My Event Bot`)
4. Введите username бота (например: `my_event_bot`)
5. BotFather выдаст токен вида `123456789:AAF...`
6. Скопируйте токен в `.env` как `TELEGRAM_BOT_TOKEN`

---

## 7. Как получить TELEGRAM_CHAT_ID

**Для личного чата:**
1. Откройте [@userinfobot](https://t.me/userinfobot) и нажмите `/start`
2. Бот вернёт ваш `id` — это ваш `TELEGRAM_CHAT_ID`

**Для группы или канала:**
1. Добавьте бота в группу/канал как администратора
2. Отправьте любое сообщение в группу
3. Откройте в браузере: `https://api.telegram.org/bot<TOKEN>/getUpdates`
4. Найдите поле `"chat": {"id": -1001234567890}` — это ваш `TELEGRAM_CHAT_ID`

---

## 8. Как запустить проект через Docker

### Шаг 1: Заполните `.env`

```bash
cp .env.example .env
```

Откройте `.env` и заполните обязательные поля:
```env
TELEGRAM_BOT_TOKEN=ваш_токен
TELEGRAM_CHAT_ID=ваш_chat_id
```

### Шаг 2: Запустите все сервисы

```bash
docker-compose up --build
```

Или в фоновом режиме:
```bash
docker-compose up --build -d
```

### Шаг 3: Проверьте статус

```bash
docker-compose ps
```

Все сервисы должны быть в статусе `Up`.

---

## 9. Как проверить работу

### Отправить событие через curl:

```bash
curl -X POST http://localhost:3000/events \
  -H "Content-Type: application/json" \
  -d '{
    "type": "USER_REGISTERED",
    "payload": {
      "name": "Ali",
      "phone": "+998901234567",
      "message": "New user registered"
    }
  }'
```

### Ожидаемый ответ:

```json
{
  "success": true,
  "eventId": "550e8400-e29b-41d4-a716-446655440000",
  "message": "Event published successfully"
}
```

### Что происходит дальше:
1. Producer публикует событие в `events.exchange` → `events.queue`
2. Consumer получает сообщение, проверяет идемпотентность в Redis
3. Consumer вызывает `POST http://telegram-service:3002/telegram/send`
4. Telegram Service форматирует и отправляет сообщение в Telegram Bot API
5. Вы получаете уведомление в Telegram

---

## 10. Пример curl запроса

```bash
curl -X POST http://localhost:3000/events \
  -H "Content-Type: application/json" \
  -d '{
    "type": "ORDER_PLACED",
    "payload": {
      "orderId": "order-123",
      "amount": "99.99",
      "currency": "USD"
    }
  }'
```

---

## 11. Swagger (API документация)

После запуска Producer откройте:

```
http://localhost:3000/api/docs
```

Там доступен интерактивный UI для тестирования `POST /events`.

---

## 12. RabbitMQ Management UI

```
http://localhost:15672
```

- **Login:** `guest`
- **Password:** `guest`

Там можно видеть:
- Очереди: `events.queue`, `events.dlq`
- Exchange: `events.exchange`, `events.dlx`
- Количество сообщений и статус обработки

---

## 13. Как запустить тесты

### Все тесты:

```bash
npm test
```

### С покрытием:

```bash
npm run test:cov
```

### В режиме watch:

```bash
npm run test:watch
```

### Только e2e:

```bash
npm run test:e2e
```

---

## 14. Что реализовано

- **Producer Service** — HTTP API `POST /events`, генерирует UUID и timestamp, публикует в RabbitMQ с retry-логикой (3 попытки, экспоненциальная задержка)
- **Consumer Service** — слушает RabbitMQ, manual ack/nack, идемпотентность через Redis (TTL 24ч), retry mechanism (до 3 раз), при превышении — сообщение уходит в DLQ
- **Telegram Service** — HTTP `POST /telegram/send`, форматирует и отправляет сообщения через Telegram Bot API
- **RabbitMQ топология** — exchange, queue, DLX, DLQ, binding настроены автоматически при старте
- **Redis idempotency** — хранит обработанные `eventId` с TTL 24 часа
- **Swagger** — документация на `http://localhost:3000/api/docs`
- **Docker Compose** — поднимает rabbitmq, redis, producer, consumer, telegram-service
- **class-validator / class-transformer** — валидация входящих DTO
- **ConfigModule** — все конфиги через `.env`, без хардкода
- **Unit тесты** — EventsService, IdempotencyService, TelegramService
- **TypeScript strict mode** — `noImplicitAny`, `strictNullChecks`

---

## 15. Что можно улучшить

- Добавить **e2e тесты** с реальным RabbitMQ в Docker (testcontainers)
- Добавить **OpenTelemetry** трейсинг через сервисы
- Реализовать **Circuit Breaker** для Telegram API
- Добавить **Dead Letter Queue monitoring** с алертами
- Использовать **Helm charts** для деплоя в Kubernetes
- Добавить **rate limiting** на Producer API
- Реализовать **graceful shutdown** с drain очереди
- Добавить **message schema validation** (JSON Schema / Protobuf)
- Использовать **amqp-connection-manager** для автоматического реконнекта
- Добавить **health check endpoints** (`/health`, `/ready`) в каждый сервис

---

## Структура проекта

```
├── apps/
│   ├── producer/
│   │   ├── src/
│   │   │   ├── main.ts
│   │   │   ├── app.module.ts
│   │   │   └── events/
│   │   │       ├── events.controller.ts
│   │   │       ├── events.service.ts
│   │   │       ├── events.module.ts
│   │   │       └── dto/create-event.dto.ts
│   │   └── test/events.service.spec.ts
│   ├── consumer/
│   │   ├── src/
│   │   │   ├── main.ts
│   │   │   ├── app.module.ts
│   │   │   ├── consumer/
│   │   │   │   ├── consumer.service.ts
│   │   │   │   └── consumer.module.ts
│   │   │   └── idempotency/
│   │   │       ├── idempotency.service.ts
│   │   │       └── idempotency.module.ts
│   │   └── test/idempotency.service.spec.ts
│   └── telegram-service/
│       ├── src/
│       │   ├── main.ts
│       │   ├── app.module.ts
│       │   └── telegram/
│       │       ├── telegram.controller.ts
│       │       ├── telegram.service.ts
│       │       ├── telegram.module.ts
│       │       └── dto/send-notification.dto.ts
│       └── test/telegram.service.spec.ts
├── libs/
│   ├── common/src/
│   │   ├── interfaces/event.interface.ts
│   │   ├── constants/rabbitmq.constants.ts
│   │   └── index.ts
│   ├── rabbitmq/src/
│   │   ├── rabbitmq.service.ts
│   │   ├── rabbitmq.module.ts
│   │   └── index.ts
│   └── config/src/
│       ├── app.config.ts
│       ├── config.module.ts
│       └── index.ts
├── Dockerfile
├── docker-compose.yml
├── .env.example
├── .gitignore
├── nest-cli.json
├── tsconfig.json
└── README.md
```
