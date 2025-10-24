#!/usr/bin/env node

const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// Database configuration
const dbConfig = {
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'crypto_analyzer',
  password: process.env.DB_PASSWORD || 'password',
  port: process.env.DB_PORT || 5432,
};

async function runMigration() {
  const pool = new Pool(dbConfig);
  
  try {
    console.log('Connecting to database...');
    await pool.query('SELECT NOW()');
    console.log('Database connection successful');

    // Read migration file
    const migrationPath = path.join(__dirname, 'server', 'database', 'add_enhanced_fields.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    
    console.log('Running migration...');
    await pool.query(migrationSQL);
    
    console.log('Migration completed successfully!');
    console.log('New fields added to trading_signals table:');
    console.log('- forecast (JSONB)');
    console.log('- signal_quality (JSONB)');
    console.log('- technical_indicators (JSONB)');
    console.log('- market_structure (JSONB)');
    console.log('- sentiment (JSONB)');
    console.log('- risk_metrics (JSONB)');
    
  } catch (error) {
    console.error('Migration failed:', error.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Run migration if this script is executed directly
if (require.main === module) {
  runMigration().catch(console.error);
}

module.exports = { runMigration };
