const axios = require('axios');
const crypto = require('crypto');
const logger = require('../utils/logger');

class MEXCService {
    constructor() {
        this.apiKey = process.env.MEXC_API_KEY;
        this.secretKey = process.env.MEXC_SECRET_KEY;
        this.baseURL = 'https://api.mexc.com';
        this.futuresURL = 'https://contract.mexc.com';
        this.isInitialized = false;
    }

    /**
     * Initialize MEXC service
     */
    async initialize() {
        try {
            if (!this.apiKey || !this.secretKey) {
                logger.warn('MEXC API credentials not configured - futures trading disabled');
                this.isInitialized = false;
                return;
            }

            // Test connection
            await this.getAccountInfo();
            this.isInitialized = true;
            logger.info('MEXC service initialized successfully');
            
        } catch (error) {
            logger.warn('Failed to initialize MEXC service - futures trading disabled:', error.message);
            this.isInitialized = false;
        }
    }

    /**
     * Generate signature for MEXC API
     */
    generateSignature(params, timestamp) {
        const queryString = Object.keys(params)
            .sort()
            .map(key => `${key}=${params[key]}`)
            .join('&');
        
        const stringToSign = `${queryString}&timestamp=${timestamp}`;
        return crypto.createHmac('sha256', this.secretKey).update(stringToSign).digest('hex');
    }

    /**
     * Make authenticated request to MEXC API
     */
    async makeRequest(method, endpoint, params = {}, isFutures = false) {
        try {
            const baseURL = isFutures ? this.futuresURL : this.baseURL;
            const timestamp = Date.now();
            
            // Add API key and timestamp
            const requestParams = {
                ...params,
                api_key: this.apiKey,
                timestamp: timestamp
            };

            // Generate signature
            const signature = this.generateSignature(requestParams, timestamp);
            requestParams.sign = signature;

            const config = {
                method,
                url: `${baseURL}${endpoint}`,
                headers: {
                    'Content-Type': 'application/json',
                    'X-MEXC-APIKEY': this.apiKey
                }
            };

            if (method === 'GET') {
                config.params = requestParams;
            } else {
                config.data = requestParams;
            }

            const response = await axios(config);
            return response.data;

        } catch (error) {
            logger.error('MEXC API request failed:', error.response?.data || error.message);
            throw error;
        }
    }

    /**
     * Get account information
     */
    async getAccountInfo() {
        return await this.makeRequest('GET', '/api/v3/account');
    }

    /**
     * Get futures account information
     */
    async getFuturesAccountInfo() {
        if (!this.isInitialized) {
            return { data: { USDT: { available_balance: '0' } } };
        }
        return await this.makeRequest('GET', '/api/v1/private/account/assets', {}, true);
    }

    /**
     * Get futures positions
     */
    async getFuturesPositions() {
        if (!this.isInitialized) {
            return { data: [] };
        }
        return await this.makeRequest('GET', '/api/v1/private/position/list/history_positions', {}, true);
    }

    /**
     * Get futures symbols
     */
    async getFuturesSymbols() {
        try {
            const response = await axios.get(`${this.futuresURL}/api/v1/contract/symbols`);
            return response.data;
        } catch (error) {
            logger.error('Failed to get futures symbols:', error);
            throw error;
        }
    }

    /**
     * Get futures ticker price
     */
    async getFuturesTicker(symbol) {
        try {
            const response = await axios.get(`${this.futuresURL}/api/v1/contract/ticker?symbol=${symbol}`);
            return response.data;
        } catch (error) {
            logger.error('Failed to get futures ticker:', error);
            throw error;
        }
    }

    /**
     * Place futures order
     */
    async placeFuturesOrder(orderData) {
        const {
            symbol,
            side, // 'BUY' or 'SELL'
            type, // 'LIMIT' or 'MARKET'
            quantity,
            price,
            leverage = 10,
            positionType = 1 // 1: Open, 2: Close
        } = orderData;

        const params = {
            symbol,
            side,
            type,
            quantity: quantity.toString(),
            leverage: leverage.toString(),
            position_type: positionType.toString()
        };

        if (type === 'LIMIT' && price) {
            params.price = price.toString();
        }

        return await this.makeRequest('POST', '/api/v1/private/order/submit', params, true);
    }

    /**
     * Close futures position
     */
    async closeFuturesPosition(symbol, side, quantity) {
        return await this.placeFuturesOrder({
            symbol,
            side: side === 'BUY' ? 'SELL' : 'BUY', // Reverse side to close
            type: 'MARKET',
            quantity,
            positionType: 2 // Close position
        });
    }

    /**
     * Get futures order history
     */
    async getFuturesOrderHistory(symbol = null, limit = 100) {
        const params = { limit };
        if (symbol) {
            params.symbol = symbol;
        }
        return await this.makeRequest('GET', '/api/v1/private/order/list/history_orders', params, true);
    }

    /**
     * Cancel futures order
     */
    async cancelFuturesOrder(orderId) {
        return await this.makeRequest('POST', '/api/v1/private/order/cancel', { order_id: orderId }, true);
    }

    /**
     * Get futures kline data
     */
    async getFuturesKline(symbol, interval, limit = 100) {
        try {
            const response = await axios.get(`${this.futuresURL}/api/v1/contract/kline`, {
                params: {
                    symbol,
                    interval,
                    limit
                }
            });
            return response.data;
        } catch (error) {
            logger.error('Failed to get futures kline:', error);
            throw error;
        }
    }

    /**
     * Calculate position size based on risk management
     */
    calculatePositionSize(accountBalance, riskPercentage, entryPrice, stopLossPrice) {
        const riskAmount = accountBalance * (riskPercentage / 100);
        const priceDifference = Math.abs(entryPrice - stopLossPrice);
        const positionSize = riskAmount / priceDifference;
        return Math.floor(positionSize * 100) / 100; // Round to 2 decimal places
    }

    /**
     * Execute trading signal
     */
    async executeSignal(signal) {
        try {
            if (!this.isInitialized) {
                throw new Error('MEXC service not initialized');
            }

            // Get account balance
            const accountInfo = await this.getFuturesAccountInfo();
            const balance = parseFloat(accountInfo.data?.USDT?.available_balance || 0);

            if (balance < 10) { // Minimum balance check
                throw new Error('Insufficient balance for trading');
            }

            // Calculate position size (2% risk)
            const positionSize = this.calculatePositionSize(
                balance,
                2, // 2% risk
                signal.price,
                signal.stopLoss
            );

            if (positionSize < 0.01) { // Minimum position size
                throw new Error('Position size too small');
            }

            // Place order
            const orderResult = await this.placeFuturesOrder({
                symbol: signal.symbol,
                side: signal.signalType,
                type: 'LIMIT',
                quantity: positionSize,
                price: signal.price,
                leverage: 10
            });

            logger.info(`Futures order placed: ${signal.symbol} ${signal.signalType} ${positionSize} @ ${signal.price}`);
            return orderResult;

        } catch (error) {
            logger.error('Failed to execute signal:', error);
            throw error;
        }
    }

    /**
     * Close all positions
     */
    async closeAllPositions() {
        try {
            const positions = await this.getFuturesPositions();
            const activePositions = positions.data?.filter(pos => parseFloat(pos.position_size) > 0);

            for (const position of activePositions) {
                await this.closeFuturesPosition(
                    position.symbol,
                    position.side,
                    position.position_size
                );
                logger.info(`Closed position: ${position.symbol}`);
            }

            return { closed: activePositions.length };

        } catch (error) {
            logger.error('Failed to close all positions:', error);
            throw error;
        }
    }
}

module.exports = new MEXCService();
