# MEXC Futures Trading Setup

## 🔧 Настройка MEXC API

### 1. Создание аккаунта MEXC
1. Зарегистрируйтесь на [MEXC](https://www.mexc.com/)
2. Пройдите верификацию KYC
3. Включите торговлю фьючерсами

### 2. Создание API ключей
1. Перейдите в раздел "API Management"
2. Создайте новый API ключ
3. Включите разрешения:
   - ✅ Spot Trading
   - ✅ Futures Trading
   - ✅ Read Info
4. Сохраните API Key и Secret Key

### 3. Настройка переменных окружения
Создайте файл `.env` в корне проекта:

```bash
# MEXC API Configuration
MEXC_API_KEY=your_mexc_api_key_here
MEXC_SECRET_KEY=your_mexc_secret_key_here

# Futures Trading Configuration
ENABLE_FUTURES_TRADING=true
MAX_FUTURES_POSITIONS=5
FUTURES_RISK_PERCENTAGE=2.0
FUTURES_LEVERAGE=10
FUTURES_STOP_LOSS=2.0
FUTURES_TAKE_PROFIT=4.0
```

## 📊 Функции фьючерсной торговли

### Автоматическая торговля
- Система автоматически открывает позиции на основе сигналов
- Управление рисками: 2% риск на сделку
- Автоматические стоп-лосс и тейк-профит
- Максимум 5 открытых позиций одновременно

### API Endpoints

#### Получить статус торговли
```bash
GET /api/futures/status
```

#### Получить открытые позиции
```bash
GET /api/futures/positions
```

#### Получить историю сделок
```bash
GET /api/futures/trades?status=open&limit=50
```

#### Обработать сигналы
```bash
POST /api/futures/process-signals
```

#### Закрыть все позиции
```bash
POST /api/futures/close-all
```

#### Закрыть конкретную позицию
```bash
POST /api/futures/close-position
Body: {"symbol": "BTCUSDT"}
```

#### Получить доступные символы
```bash
GET /api/futures/symbols
```

#### Получить тикер
```bash
GET /api/futures/ticker/BTC_USDT
```

#### Получить информацию об аккаунте
```bash
GET /api/futures/account
```

#### Разместить ордер
```bash
POST /api/futures/place-order
Body: {
  "symbol": "BTC_USDT",
  "side": "BUY",
  "type": "LIMIT",
  "quantity": 0.01,
  "price": 50000,
  "leverage": 10
}
```

#### Отменить ордер
```bash
POST /api/futures/cancel-order
Body: {"orderId": "123456789"}
```

## ⚠️ Важные предупреждения

### Безопасность
- **НИКОГДА** не делитесь API ключами
- Используйте IP-ограничения в настройках MEXC
- Начните с тестового режима

### Риски
- Фьючерсная торговля очень рискованна
- Возможны значительные потери
- Используйте только те средства, которые можете позволить себе потерять

### Рекомендации
- Начните с малых сумм
- Тестируйте на демо-счете
- Мониторьте позиции регулярно
- Установите лимиты потерь

## 🚀 Запуск системы

1. Настройте переменные окружения
2. Запустите миграцию базы данных:
   ```bash
   npm run migrate
   ```

3. Запустите сервер:
   ```bash
   npm run server
   ```

4. Система автоматически начнет:
   - Анализировать рынок
   - Генерировать сигналы
   - Открывать позиции на MEXC

## 📈 Мониторинг

### Логи
- Все торговые операции логируются
- Проверяйте логи на наличие ошибок
- Мониторьте производительность

### Дашборд
- Откройте http://localhost:3000
- Перейдите в раздел "Futures"
- Просматривайте статистику торговли

## 🔧 Настройка параметров

### Управление рисками
```bash
# Максимальное количество позиций
MAX_FUTURES_POSITIONS=5

# Процент риска на сделку
FUTURES_RISK_PERCENTAGE=2.0

# Плечо
FUTURES_LEVERAGE=10

# Стоп-лосс в процентах
FUTURES_STOP_LOSS=2.0

# Тейк-профит в процентах
FUTURES_TAKE_PROFIT=4.0
```

### Включение/отключение торговли
```bash
# Включить торговлю
ENABLE_FUTURES_TRADING=true

# Отключить торговлю (только анализ)
ENABLE_FUTURES_TRADING=false
```

## 📞 Поддержка

При возникновении проблем:
1. Проверьте логи сервера
2. Убедитесь в правильности API ключей
3. Проверьте баланс на MEXC
4. Убедитесь в доступности API MEXC
