const express = require('express');
const app = express();

console.log('Testing backtest routes...');

try {
  const backtestRoutes = require('./server/routes/backtest');
  console.log('✅ Backtest routes loaded successfully');
  
  app.use('/api/backtest', backtestRoutes);
  console.log('✅ Backtest routes mounted successfully');
  
  // Test the routes
  const routes = backtestRoutes.stack || backtestRoutes._router?.stack || [];
  console.log('Available routes:', routes.map(r => r.route?.path || r.path || 'unknown'));
  
} catch (error) {
  console.error('❌ Error loading backtest routes:', error.message);
  console.error(error.stack);
}

console.log('Debug complete');
