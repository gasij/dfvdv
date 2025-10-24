-- Crypto Smart Money Analyzer Database Schema
-- PostgreSQL Database Schema

-- Create database (run this manually)
-- CREATE DATABASE crypto_analyzer;

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Symbols table - stores trading pairs
CREATE TABLE IF NOT EXISTS symbols (
    id SERIAL PRIMARY KEY,
    symbol VARCHAR(20) UNIQUE NOT NULL,
    base_asset VARCHAR(10) NOT NULL,
    quote_asset VARCHAR(10) NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- OHLCV data table
CREATE TABLE IF NOT EXISTS ohlcv_data (
    id SERIAL PRIMARY KEY,
    symbol_id INTEGER REFERENCES symbols(id) ON DELETE CASCADE,
    timeframe VARCHAR(5) NOT NULL, -- '1h', '4h', '1d'
    timestamp TIMESTAMP NOT NULL,
    open DECIMAL(20, 8) NOT NULL,
    high DECIMAL(20, 8) NOT NULL,
    low DECIMAL(20, 8) NOT NULL,
    close DECIMAL(20, 8) NOT NULL,
    volume DECIMAL(20, 8) NOT NULL,
    taker_buy_volume DECIMAL(20, 8),
    taker_buy_quote_volume DECIMAL(20, 8),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(symbol_id, timeframe, timestamp)
);

-- Fibonacci levels table
CREATE TABLE IF NOT EXISTS fibonacci_levels (
    id SERIAL PRIMARY KEY,
    symbol_id INTEGER REFERENCES symbols(id) ON DELETE CASCADE,
    timeframe VARCHAR(5) NOT NULL,
    period_start TIMESTAMP NOT NULL,
    period_end TIMESTAMP NOT NULL,
    high_price DECIMAL(20, 8) NOT NULL,
    low_price DECIMAL(20, 8) NOT NULL,
    level_236 DECIMAL(20, 8) NOT NULL,
    level_382 DECIMAL(20, 8) NOT NULL,
    level_500 DECIMAL(20, 8) NOT NULL,
    level_618 DECIMAL(20, 8) NOT NULL,
    level_786 DECIMAL(20, 8) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Smart Money analysis table
CREATE TABLE IF NOT EXISTS smart_money_analysis (
    id SERIAL PRIMARY KEY,
    symbol_id INTEGER REFERENCES symbols(id) ON DELETE CASCADE,
    timeframe VARCHAR(5) NOT NULL,
    timestamp TIMESTAMP NOT NULL,
    volume_ratio DECIMAL(10, 4) NOT NULL, -- ratio to moving average
    taker_buy_ratio DECIMAL(10, 4) NOT NULL, -- buy/sell ratio
    smart_money_price DECIMAL(20, 8) NOT NULL,
    current_price DECIMAL(20, 8) NOT NULL,
    price_above_smart_money BOOLEAN NOT NULL,
    accumulation_score DECIMAL(10, 4) NOT NULL, -- -1 to 1
    distribution_score DECIMAL(10, 4) NOT NULL, -- -1 to 1
    volume_profile JSONB, -- volume distribution data
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Trading signals table
CREATE TABLE IF NOT EXISTS trading_signals (
    id SERIAL PRIMARY KEY,
    symbol_id INTEGER REFERENCES symbols(id) ON DELETE CASCADE,
    timeframe VARCHAR(5) NOT NULL,
    signal_type VARCHAR(4) NOT NULL, -- 'BUY' or 'SELL'
    signal_strength VARCHAR(6) NOT NULL, -- 'WEAK', 'MEDIUM', 'STRONG'
    price DECIMAL(20, 8) NOT NULL,
    fibonacci_level DECIMAL(20, 8),
    fibonacci_ratio DECIMAL(10, 4), -- 0.236, 0.382, etc.
    smart_money_confirmation BOOLEAN NOT NULL,
    volume_confirmation BOOLEAN NOT NULL,
    confluence_score DECIMAL(10, 4) NOT NULL, -- 0 to 1
    take_profit DECIMAL(20, 8),
    stop_loss DECIMAL(20, 8),
    risk_reward_ratio DECIMAL(10, 4),
    timestamp TIMESTAMP NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Enhanced fields for futures trading
    forecast JSONB, -- Contains direction, confidence, reasoning, target_price, etc.
    signal_quality JSONB, -- Contains score, factors, grade
    technical_indicators JSONB, -- Contains RSI, MACD, Bollinger, Stochastic values
    market_structure JSONB, -- Contains phase, trend_structure, key_levels
    sentiment JSONB, -- Contains score, label, trend_strength
    risk_metrics JSONB -- Contains volatility, ATR, volume_ratio
);

-- Analysis sessions table (for tracking analysis runs)
CREATE TABLE IF NOT EXISTS analysis_sessions (
    id SERIAL PRIMARY KEY,
    session_id UUID DEFAULT uuid_generate_v4(),
    symbols_analyzed INTEGER NOT NULL,
    analysis_duration_ms INTEGER NOT NULL,
    signals_generated INTEGER NOT NULL,
    errors_count INTEGER DEFAULT 0,
    started_at TIMESTAMP NOT NULL,
    completed_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Market data cache table
CREATE TABLE IF NOT EXISTS market_cache (
    id SERIAL PRIMARY KEY,
    cache_key VARCHAR(100) UNIQUE NOT NULL,
    cache_data JSONB NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_ohlcv_symbol_timeframe_timestamp 
ON ohlcv_data(symbol_id, timeframe, timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_ohlcv_timestamp 
ON ohlcv_data(timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_fibonacci_symbol_timeframe 
ON fibonacci_levels(symbol_id, timeframe);

CREATE INDEX IF NOT EXISTS idx_smart_money_symbol_timeframe_timestamp 
ON smart_money_analysis(symbol_id, timeframe, timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_signals_symbol_timeframe_timestamp 
ON trading_signals(symbol_id, timeframe, timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_signals_active 
ON trading_signals(is_active, timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_market_cache_expires 
ON market_cache(expires_at);

-- Create triggers for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_symbols_updated_at 
    BEFORE UPDATE ON symbols 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Futures trades table
CREATE TABLE IF NOT EXISTS futures_trades (
    id SERIAL PRIMARY KEY,
    signal_id INTEGER REFERENCES trading_signals(id),
    symbol VARCHAR(20) NOT NULL,
    mexc_symbol VARCHAR(20) NOT NULL,
    side VARCHAR(10) NOT NULL CHECK (side IN ('BUY', 'SELL')),
    quantity DECIMAL(20, 8) NOT NULL,
    entry_price DECIMAL(20, 8) NOT NULL,
    exit_price DECIMAL(20, 8),
    stop_loss DECIMAL(20, 8) NOT NULL,
    take_profit DECIMAL(20, 8) NOT NULL,
    leverage INTEGER DEFAULT 10,
    order_id VARCHAR(100),
    mexc_order_id VARCHAR(100),
    status VARCHAR(20) DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED', 'CANCELLED')),
    profit_loss DECIMAL(20, 8),
    profit_loss_percent DECIMAL(10, 4),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for futures_trades
CREATE INDEX IF NOT EXISTS idx_futures_trades_signal_id ON futures_trades(signal_id);
CREATE INDEX IF NOT EXISTS idx_futures_trades_symbol ON futures_trades(symbol);
CREATE INDEX IF NOT EXISTS idx_futures_trades_status ON futures_trades(status);
CREATE INDEX IF NOT EXISTS idx_futures_trades_created_at ON futures_trades(created_at);

-- Insert default symbols
INSERT INTO symbols (symbol, base_asset, quote_asset) VALUES
('BTCUSDT', 'BTC', 'USDT'),
('ETHUSDT', 'ETH', 'USDT'),
('BNBUSDT', 'BNB', 'USDT'),
('ADAUSDT', 'ADA', 'USDT'),
('SOLUSDT', 'SOL', 'USDT'),
('XRPUSDT', 'XRP', 'USDT'),
('DOTUSDT', 'DOT', 'USDT'),
('DOGEUSDT', 'DOGE', 'USDT'),
('AVAXUSDT', 'AVAX', 'USDT'),
('MATICUSDT', 'MATIC', 'USDT')
ON CONFLICT (symbol) DO NOTHING;
