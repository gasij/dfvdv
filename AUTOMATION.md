# Автоматические Анализы

Система автоматических анализов настроена и готова к работе!

## 🚀 Что работает

### ✅ Автоматические анализы по расписанию:
- **Каждые 15 минут** - Быстрый анализ для активной торговли
- **Каждый час** - Полный анализ всех активных символов
- **Каждые 4 часа** - Глубокий анализ с расширенным периодом
- **Ежедневно в 6:00 UTC** - Полный рыночный анализ

### ✅ Анализируемые криптовалюты:
- BTCUSDT (Bitcoin)
- ETHUSDT (Ethereum)
- BNBUSDT (Binance Coin)
- ADAUSDT (Cardano)
- SOLUSDT (Solana)
- XRPUSDT (Ripple)
- DOTUSDT (Polkadot)
- DOGEUSDT (Dogecoin)
- AVAXUSDT (Avalanche)
- MATICUSDT (Polygon)

### ✅ Анализируемые таймфреймы:
- 1 час (1h)
- 4 часа (4h)
- 1 день (1d)

## 📊 Результаты анализа

Система автоматически:
- Вычисляет уровни Фибоначчи
- Анализирует Smart Money активность
- Определяет объемные профили
- Генерирует торговые сигналы
- Сохраняет все данные в PostgreSQL

## 🛠 Управление системой

### Запуск планировщика вручную:
```bash
cd /home/jdidksme/Desktop/work/ms/inclibe
npm run scheduler
```

### Запуск разового анализа:
```bash
cd /home/jdidksme/Desktop/work/ms/inclibe
npm run analysis
```

### Установка как systemd сервис (автозапуск):
```bash
sudo ./install-scheduler.sh
```

### Управление сервисом:
```bash
# Проверить статус
sudo systemctl status crypto-analyzer-scheduler

# Запустить
sudo systemctl start crypto-analyzer-scheduler

# Остановить
sudo systemctl stop crypto-analyzer-scheduler

# Перезапустить
sudo systemctl restart crypto-analyzer-scheduler

# Просмотр логов
sudo journalctl -u crypto-analyzer-scheduler -f

# Отключить автозапуск
sudo systemctl disable crypto-analyzer-scheduler
```

## 📈 Мониторинг

### Проверка статуса системы:
```bash
curl http://localhost:5000/api/health
```

### Просмотр последних сигналов:
```bash
curl http://localhost:5000/api/signals
```

### Статистика символов:
```bash
curl http://localhost:5000/api/symbols/stats
```

## 🔧 Настройка

### Изменение расписания:
Отредактируйте файл `server/scripts/scheduler.js` и измените cron выражения:

```javascript
// Каждые 15 минут
this.scheduleTask('quick-analysis', '*/15 * * * *', ...)

// Каждый час
this.scheduleTask('hourly-analysis', '0 * * * *', ...)

// Каждые 4 часа
this.scheduleTask('deep-analysis', '0 */4 * * * *', ...)

// Ежедневно в 6:00 UTC
this.scheduleTask('daily-analysis', '0 6 * * *', ...)
```

### Добавление новых символов:
```bash
curl -X POST http://localhost:5000/api/symbols \
  -H "Content-Type: application/json" \
  -d '{"symbol":"NEWUSDT","baseAsset":"NEW","quoteAsset":"USDT"}'
```

### Изменение параметров анализа:
Отредактируйте файл `server/scripts/autoAnalysis.js`:

```javascript
this.timeframes = ['1h', '4h', '1d'];  // Таймфреймы
this.lookbackPeriod = 100;             // Период анализа
```

## 📝 Логи

Логи системы записываются в:
- Консоль (при ручном запуске)
- systemd journal (при запуске как сервис)
- Файлы логов (если настроены)

### Просмотр логов:
```bash
# systemd логи
sudo journalctl -u crypto-analyzer-scheduler -f

# Логи приложения
tail -f logs/app.log
```

## 🎯 Результаты

Система успешно проанализировала все криптовалюты и сгенерировала торговые сигналы:

- **BTCUSDT**: 1 сигнал, ближайший уровень Фибоначчи 0.382
- **AVAXUSDT**: 1 сигнал, ближайший уровень Фибоначчи 0.5
- **DOTUSDT**: 1 сигнал, ближайший уровень Фибоначчи 0.382
- **XRPUSDT**: 1 сигнал, ближайший уровень Фибоначчи 0.236

Все анализы выполняются автоматически по расписанию!
