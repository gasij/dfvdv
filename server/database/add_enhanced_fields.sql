-- Migration to add enhanced fields to trading_signals table
-- Run this migration to add new fields for enhanced futures trading

-- Add new columns to trading_signals table
ALTER TABLE trading_signals 
ADD COLUMN IF NOT EXISTS forecast JSONB,
ADD COLUMN IF NOT EXISTS signal_quality JSONB,
ADD COLUMN IF NOT EXISTS technical_indicators JSONB,
ADD COLUMN IF NOT EXISTS market_structure JSONB,
ADD COLUMN IF NOT EXISTS sentiment JSONB,
ADD COLUMN IF NOT EXISTS risk_metrics JSONB;

-- Add comments for documentation
COMMENT ON COLUMN trading_signals.forecast IS 'Contains direction, confidence, reasoning, target_price, stop_price, timeframe_horizon, risk_level';
COMMENT ON COLUMN trading_signals.signal_quality IS 'Contains score, factors, grade for signal quality assessment';
COMMENT ON COLUMN trading_signals.technical_indicators IS 'Contains RSI, MACD, Bollinger, Stochastic values';
COMMENT ON COLUMN trading_signals.market_structure IS 'Contains phase, trend_structure, key_levels';
COMMENT ON COLUMN trading_signals.sentiment IS 'Contains score, label, trend_strength';
COMMENT ON COLUMN trading_signals.risk_metrics IS 'Contains volatility, ATR, volume_ratio';

-- Create indexes for JSONB fields for better query performance
CREATE INDEX IF NOT EXISTS idx_trading_signals_forecast ON trading_signals USING GIN (forecast);
CREATE INDEX IF NOT EXISTS idx_trading_signals_signal_quality ON trading_signals USING GIN (signal_quality);
CREATE INDEX IF NOT EXISTS idx_trading_signals_technical_indicators ON trading_signals USING GIN (technical_indicators);
CREATE INDEX IF NOT EXISTS idx_trading_signals_market_structure ON trading_signals USING GIN (market_structure);
CREATE INDEX IF NOT EXISTS idx_trading_signals_sentiment ON trading_signals USING GIN (sentiment);
CREATE INDEX IF NOT EXISTS idx_trading_signals_risk_metrics ON trading_signals USING GIN (risk_metrics);

-- Update existing records with default values for new fields
UPDATE trading_signals 
SET 
    forecast = '{}',
    signal_quality = '{}',
    technical_indicators = '{}',
    market_structure = '{}',
    sentiment = '{}',
    risk_metrics = '{}'
WHERE 
    forecast IS NULL 
    OR signal_quality IS NULL 
    OR technical_indicators IS NULL 
    OR market_structure IS NULL 
    OR sentiment IS NULL 
    OR risk_metrics IS NULL;
