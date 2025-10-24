const { Pool } = require('pg');
const logger = require('../utils/logger');

class DatabaseConnection {
    constructor() {
        this.pool = null;
        this.isConnected = false;
    }

    async connect() {
        try {
            this.pool = new Pool({
                host: process.env.DB_HOST || 'localhost',
                port: process.env.DB_PORT || 5432,
                database: process.env.DB_NAME || 'crypto_analyzer',
                user: process.env.DB_USER || 'postgres',
                password: process.env.DB_PASSWORD,
                max: 20,
                idleTimeoutMillis: 30000,
                connectionTimeoutMillis: 2000,
            });

            // Test connection
            const client = await this.pool.connect();
            await client.query('SELECT NOW()');
            client.release();
            
            this.isConnected = true;
            logger.info('Database connected successfully');
            
            // Handle pool errors
            this.pool.on('error', (err) => {
                logger.error('Unexpected error on idle client', err);
                this.isConnected = false;
            });

        } catch (error) {
            logger.error('Database connection failed:', error);
            throw error;
        }
    }

    async query(text, params = []) {
        if (!this.isConnected) {
            throw new Error('Database not connected');
        }

        const start = Date.now();
        try {
            const result = await this.pool.query(text, params);
            const duration = Date.now() - start;
            logger.debug('Executed query', { text, duration, rows: result.rowCount });
            return result;
        } catch (error) {
            logger.error('Database query error:', { text, error: error.message });
            throw error;
        }
    }

    async transaction(callback) {
        const client = await this.pool.connect();
        try {
            await client.query('BEGIN');
            const result = await callback(client);
            await client.query('COMMIT');
            return result;
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    async close() {
        if (this.pool) {
            await this.pool.end();
            this.isConnected = false;
            logger.info('Database connection closed');
        }
    }

    getConnectionStatus() {
        return {
            connected: this.isConnected,
            totalCount: this.pool ? this.pool.totalCount : 0,
            idleCount: this.pool ? this.pool.idleCount : 0,
            waitingCount: this.pool ? this.pool.waitingCount : 0
        };
    }
}

module.exports = new DatabaseConnection();
