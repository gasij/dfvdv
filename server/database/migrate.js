const fs = require('fs');
const path = require('path');
const db = require('./connection');
const logger = require('../utils/logger');

class DatabaseMigrator {
    constructor() {
        this.migrationsPath = path.join(__dirname, 'migrations');
        this.schemaPath = path.join(__dirname, 'schema.sql');
    }

    async runMigrations() {
        try {
            logger.info('Starting database migrations...');
            
            // Connect to database
            await db.connect();
            
            // Read and execute schema
            const schema = fs.readFileSync(this.schemaPath, 'utf8');
            await db.query(schema);
            
            logger.info('Database schema created successfully');
            
            // Run additional migrations if any
            await this.runAdditionalMigrations();
            
            logger.info('All migrations completed successfully');
            
        } catch (error) {
            logger.error('Migration failed:', error);
            throw error;
        }
    }

    async runAdditionalMigrations() {
        // Check if migrations table exists
        const migrationTableExists = await this.checkMigrationTable();
        
        if (!migrationTableExists) {
            await this.createMigrationTable();
        }

        // Get list of migration files
        const migrationFiles = this.getMigrationFiles();
        const executedMigrations = await this.getExecutedMigrations();
        
        for (const file of migrationFiles) {
            if (!executedMigrations.includes(file)) {
                await this.executeMigration(file);
            }
        }
    }

    async checkMigrationTable() {
        try {
            const result = await db.query(`
                SELECT EXISTS (
                    SELECT FROM information_schema.tables 
                    WHERE table_schema = 'public' 
                    AND table_name = 'migrations'
                );
            `);
            return result.rows[0].exists;
        } catch (error) {
            return false;
        }
    }

    async createMigrationTable() {
        await db.query(`
            CREATE TABLE IF NOT EXISTS migrations (
                id SERIAL PRIMARY KEY,
                filename VARCHAR(255) UNIQUE NOT NULL,
                executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);
    }

    getMigrationFiles() {
        if (!fs.existsSync(this.migrationsPath)) {
            return [];
        }
        
        return fs.readdirSync(this.migrationsPath)
            .filter(file => file.endsWith('.sql'))
            .sort();
    }

    async getExecutedMigrations() {
        try {
            const result = await db.query('SELECT filename FROM migrations ORDER BY executed_at');
            return result.rows.map(row => row.filename);
        } catch (error) {
            return [];
        }
    }

    async executeMigration(filename) {
        try {
            const filePath = path.join(this.migrationsPath, filename);
            const migrationSQL = fs.readFileSync(filePath, 'utf8');
            
            await db.query(migrationSQL);
            await db.query('INSERT INTO migrations (filename) VALUES ($1)', [filename]);
            
            logger.info(`Migration executed: ${filename}`);
        } catch (error) {
            logger.error(`Migration failed: ${filename}`, error);
            throw error;
        }
    }

    async rollback() {
        try {
            logger.info('Rolling back migrations...');
            
            // Get last executed migration
            const result = await db.query(`
                SELECT filename FROM migrations 
                ORDER BY executed_at DESC 
                LIMIT 1
            `);
            
            if (result.rows.length > 0) {
                const lastMigration = result.rows[0].filename;
                await db.query('DELETE FROM migrations WHERE filename = $1', [lastMigration]);
                logger.info(`Rolled back migration: ${lastMigration}`);
            }
            
        } catch (error) {
            logger.error('Rollback failed:', error);
            throw error;
        }
    }
}

// Run migrations if called directly
if (require.main === module) {
    const migrator = new DatabaseMigrator();
    migrator.runMigrations()
        .then(() => {
            logger.info('Migration process completed');
            process.exit(0);
        })
        .catch((error) => {
            logger.error('Migration process failed:', error);
            process.exit(1);
        });
}

module.exports = DatabaseMigrator;
