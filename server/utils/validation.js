const Joi = require('joi');

// Validation schemas
const schemas = {
    // Symbol validation
    symbol: Joi.string()
        .pattern(/^[A-Z]{3,10}USDT$/)
        .required()
        .messages({
            'string.pattern.base': 'Symbol must be in format like BTCUSDT, ETHUSDT'
        }),

    // Timeframe validation
    timeframe: Joi.string()
        .valid('1h', '4h', '1d')
        .required()
        .messages({
            'any.only': 'Timeframe must be one of: 1h, 4h, 1d'
        }),

    // Price validation
    price: Joi.number()
        .positive()
        .precision(8)
        .required()
        .messages({
            'number.positive': 'Price must be positive',
            'number.precision': 'Price must have maximum 8 decimal places'
        }),

    // Volume validation
    volume: Joi.number()
        .min(0)
        .precision(8)
        .required()
        .messages({
            'number.min': 'Volume must be non-negative'
        }),

    // Signal type validation
    signalType: Joi.string()
        .valid('BUY', 'SELL')
        .required()
        .messages({
            'any.only': 'Signal type must be BUY or SELL'
        }),

    // Signal strength validation
    signalStrength: Joi.string()
        .valid('WEAK', 'MEDIUM', 'STRONG')
        .required()
        .messages({
            'any.only': 'Signal strength must be WEAK, MEDIUM, or STRONG'
        }),

    // Pagination validation
    pagination: Joi.object({
        page: Joi.number().integer().min(1).default(1),
        limit: Joi.number().integer().min(1).max(100).default(20),
        sortBy: Joi.string().default('created_at'),
        sortOrder: Joi.string().valid('ASC', 'DESC').default('DESC')
    }),

    // Date range validation
    dateRange: Joi.object({
        startDate: Joi.date().iso().optional(),
        endDate: Joi.date().iso().min(Joi.ref('startDate')).optional()
    }),

    // Analysis parameters validation
    analysisParams: Joi.object({
        symbols: Joi.array().items(Joi.string().pattern(/^[A-Z]{3,10}USDT$/)).min(1).max(50).required(),
        timeframes: Joi.array().items(Joi.string().valid('1h', '4h', '1d')).min(1).max(3).required(),
        lookbackPeriod: Joi.number().integer().min(50).max(1000).default(100),
        volumeThreshold: Joi.number().min(1).max(5).default(1.5),
        buySellRatio: Joi.number().min(1).max(3).default(1.2)
    })
};

// Validation middleware factory
const validate = (schema, property = 'body') => {
    return (req, res, next) => {
        const { error, value } = schema.validate(req[property], {
            abortEarly: false,
            stripUnknown: true
        });

        if (error) {
            const errorDetails = error.details.map(detail => ({
                field: detail.path.join('.'),
                message: detail.message,
                value: detail.context?.value
            }));

            return res.status(400).json({
                error: 'Validation Error',
                details: errorDetails
            });
        }

        req[property] = value;
        next();
    };
};

// Custom validators
const validators = {
    // Validate symbol exists in database
    symbolExists: async (symbol, db) => {
        try {
            const result = await db.query(
                'SELECT id FROM symbols WHERE symbol = $1 AND is_active = true',
                [symbol]
            );
            return result.rows.length > 0;
        } catch (error) {
            return false;
        }
    },

    // Validate timeframe is supported
    isTimeframeSupported: (timeframe) => {
        return ['1h', '4h', '1d'].includes(timeframe);
    },

    // Validate price range
    isPriceInRange: (price, min = 0.00000001, max = 1000000) => {
        return price >= min && price <= max;
    },

    // Validate volume is significant
    isVolumeSignificant: (volume, threshold = 0.00000001) => {
        return volume >= threshold;
    },

    // Validate Fibonacci level
    isValidFibonacciLevel: (level) => {
        const validLevels = [0.236, 0.382, 0.5, 0.618, 0.786];
        return validLevels.includes(level);
    },

    // Validate risk parameters
    validateRiskParams: (stopLoss, takeProfit, currentPrice) => {
        const stopLossPercent = Math.abs(stopLoss - currentPrice) / currentPrice;
        const takeProfitPercent = Math.abs(takeProfit - currentPrice) / currentPrice;
        const riskRewardRatio = takeProfitPercent / stopLossPercent;

        return {
            isValid: stopLossPercent <= 0.1 && riskRewardRatio >= 1.5,
            stopLossPercent,
            takeProfitPercent,
            riskRewardRatio
        };
    }
};

// Sanitization functions
const sanitizers = {
    // Sanitize symbol
    symbol: (symbol) => {
        return symbol.toUpperCase().replace(/[^A-Z0-9]/g, '');
    },

    // Sanitize price
    price: (price, precision = 8) => {
        return parseFloat(price).toFixed(precision);
    },

    // Sanitize volume
    volume: (volume, precision = 8) => {
        return parseFloat(volume).toFixed(precision);
    },

    // Sanitize string input
    string: (str, maxLength = 255) => {
        return str.toString().substring(0, maxLength).trim();
    }
};

module.exports = {
    schemas,
    validate,
    validators,
    sanitizers
};
