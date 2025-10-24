# Crypto Smart Money Analyzer

Система технического анализа для генерации торговых сигналов на рынке альткоинов с использованием концепций Smart Money и уровней Фибоначчи.

## 🚀 Возможности

- **Анализ Smart Money**: Объемный анализ, аккумуляция/дистрибуция, анализ покупок/продаж
- **Уровни Фибоначчи**: Автоматический расчет ключевых уровней (0.236, 0.382, 0.5, 0.618, 0.786)
- **Генерация сигналов**: BUY/SELL сигналы с различной силой (Weak/Medium/Strong)
- **Мультитаймфрейм анализ**: Поддержка 1h, 4h, 1d таймфреймов
- **Конфлюэнс систем**: Объединение нескольких методик анализа
- **Автоматические анализы**: Планировщик с cron-задачами для регулярного анализа
- **Веб-интерфейс**: Современный React интерфейс с Material-UI
- **REST API**: Полнофункциональный API для интеграции

## 🏗️ Архитектура

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Data Module   │───▶️│ Analysis Engine  │───▶️│  Signal Generator│
└─────────────────┘    └──────────────────┘    └─────────────────┘
                              │                         │
                      ┌───────┴────────┐        ┌───────┴────────┐
                      │ Visualization  │        │ Risk Management │
                      └────────────────┘        └────────────────┘
```

## 🛠️ Технологический стек

### Backend
- **Node.js** - JavaScript runtime
- **Express.js** - Web framework
- **PostgreSQL** - База данных
- **CCXT** - Библиотека для работы с биржами
- **Winston** - Логирование
- **Joi** - Валидация данных

### Frontend
- **React 18** - UI библиотека
- **TypeScript** - Типизация
- **Material-UI** - Компоненты UI
- **Recharts** - Графики и визуализация
- **Axios** - HTTP клиент

## 📋 Требования

- Node.js 16+
- PostgreSQL 12+
- npm или yarn

## 🚀 Установка

### 1. Клонирование репозитория

```bash
git clone <repository-url>
cd crypto-smart-money-analyzer
```

### 2. Установка зависимостей

```bash
# Backend
npm install

# Frontend
cd client
npm install
cd ..
```

### 3. Настройка базы данных

```bash
# Создание базы данных
createdb crypto_analyzer

# Запуск миграций
npm run migrate
```

### 4. Настройка переменных окружения

Скопируйте `env.example` в `.env` и настройте:

```bash
cp env.example .env
```

Отредактируйте `.env`:

```env
# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=crypto_analyzer
DB_USER=postgres
DB_PASSWORD=your_password

# Binance API Configuration
BINANCE_API_KEY=your_binance_api_key
BINANCE_SECRET_KEY=your_binance_secret_key
BINANCE_TESTNET=true

# Server Configuration
PORT=5000
NODE_ENV=development
```

### 5. Настройка автоматических анализов

Система поддерживает автоматические анализы по расписанию:

```bash
# Запуск планировщика
npm run scheduler

# Разовый анализ всех символов
npm run analysis

# Установка как systemd сервис (автозапуск)
sudo ./install-scheduler.sh
```

**Расписание анализов:**
- Каждые 15 минут - Быстрый анализ
- Каждый час - Полный анализ
- Каждые 4 часа - Глубокий анализ
- Ежедневно в 6:00 UTC - Рыночный анализ

Подробнее см. [AUTOMATION.md](AUTOMATION.md)

### 6. Запуск приложения

```bash
# Разработка (запуск backend и frontend одновременно)
npm run dev

# Или запуск по отдельности
npm run server  # Backend на порту 5000
npm run client  # Frontend на порту 3000
```

## 📊 API Endpoints

### Health
- `GET /api/health` - Статус системы
- `GET /api/health/ready` - Готовность к работе
- `GET /api/health/live` - Проверка жизнеспособности

### Analysis
- `POST /api/analysis/fibonacci` - Анализ Фибоначчи
- `POST /api/analysis/smart-money` - Анализ Smart Money
- `POST /api/analysis/complete` - Полный анализ
- `GET /api/analysis/fibonacci/:symbol` - Исторические уровни Фибоначчи
- `GET /api/analysis/smart-money/:symbol` - Исторический анализ Smart Money

### Signals
- `GET /api/signals` - Получение сигналов с фильтрами
- `GET /api/signals/active` - Активные сигналы
- `POST /api/signals/generate` - Генерация сигналов
- `PUT /api/signals/:id/deactivate` - Деактивация сигнала
- `GET /api/signals/stats` - Статистика сигналов

### Symbols
- `GET /api/symbols` - Список торговых пар
- `POST /api/symbols` - Добавление новой пары
- `PUT /api/symbols/:symbol` - Обновление статуса пары
- `POST /api/symbols/sync` - Синхронизация с Binance
- `GET /api/symbols/:symbol/price` - Текущая цена

## 🔧 Конфигурация

### Параметры анализа

```env
# Максимальное количество символов для анализа
MAX_SYMBOLS=50

# Интервал обновления данных (минуты)
UPDATE_INTERVAL_MINUTES=5

# Количество исторических свечей
HISTORICAL_CANDLES=500

# Порог объема для Smart Money
VOLUME_THRESHOLD=1.5

# Соотношение покупок/продаж
BUY_SELL_RATIO=1.2
```

### Управление рисками

```env
# Максимальный размер позиции
MAX_POSITION_SIZE=0.1

# Процент стоп-лосса
STOP_LOSS_PERCENTAGE=0.02

# Множитель тейк-профита
TAKE_PROFIT_MULTIPLIER=2.0
```

## 📈 Использование

### 1. Веб-интерфейс

Откройте http://localhost:3000 в браузере:

- **Dashboard** - Общая статистика и мониторинг
- **Analysis** - Запуск технического анализа
- **Signals** - Просмотр и управление сигналами
- **Symbols** - Управление торговыми парами
- **Settings** - Настройка параметров

### 2. API

```javascript
// Пример запроса анализа
const response = await fetch('/api/analysis/complete', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    symbols: ['BTCUSDT', 'ETHUSDT'],
    timeframes: ['4h', '1d'],
    lookbackPeriod: 100
  })
});

const data = await response.json();
```

## 🔍 Мониторинг

### Логи

Логи сохраняются в директории `logs/`:
- `combined.log` - Все логи
- `error.log` - Только ошибки

### Метрики

- Время анализа одной пары: < 5 секунд
- Потребление памяти: < 512 MB
- Поддержка одновременного анализа: 20+ пар
- Частота обновления: 5-15 минут

## 🧪 Тестирование

```bash
# Запуск тестов
npm test

# Запуск тестов с покрытием
npm run test:coverage
```

## 📝 Примеры сигналов

### BUY сигнал
```json
{
  "symbol": "BTCUSDT",
  "timeframe": "4h",
  "signalType": "BUY",
  "signalStrength": "STRONG",
  "price": 45000.00,
  "fibonacciLevel": 44800.00,
  "fibonacciRatio": 0.618,
  "confluenceScore": 0.85,
  "takeProfit": 46500.00,
  "stopLoss": 43500.00,
  "riskRewardRatio": 2.0
}
```

### SELL сигнал
```json
{
  "symbol": "ETHUSDT",
  "timeframe": "1d",
  "signalType": "SELL",
  "signalStrength": "MEDIUM",
  "price": 3200.00,
  "fibonacciLevel": 3250.00,
  "fibonacciRatio": 0.382,
  "confluenceScore": 0.72,
  "takeProfit": 3000.00,
  "stopLoss": 3400.00,
  "riskRewardRatio": 1.5
}
```

## ⚠️ Предупреждения

- Скрипт не гарантирует прибыль
- Возможны ложные сигналы
- Высокая волатильность альткоинов
- Обязательно используйте стоп-лоссы
- Тестируйте на демо-счете перед реальным использованием

## 🤝 Вклад в проект

1. Форкните репозиторий
2. Создайте ветку для новой функции
3. Внесите изменения
4. Добавьте тесты
5. Создайте Pull Request

## 📄 Лицензия

MIT License

## 📞 Поддержка

Для вопросов и поддержки создайте Issue в репозитории.

---

**Внимание**: Данное программное обеспечение предназначено только для образовательных целей. Торговля криптовалютами связана с высокими рисками. Авторы не несут ответственности за возможные убытки.
# dfvdv
