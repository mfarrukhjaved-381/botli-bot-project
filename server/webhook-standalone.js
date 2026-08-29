/**
 * Standalone Webhook Receiver - Always On
 * 
 * This is a lightweight Express server that runs independently
 * to ensure NO webhook signals are ever missed, even when
 * the main app is sleeping or restarting.
 */

const express = require('express');
const { Pool } = require('pg');
const app = express();

// Enable JSON parsing for webhooks
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'active', timestamp: new Date().toISOString() });
});

// Universal webhook receiver - ALWAYS captures signals
app.post('/webhook/:botId?', async (req, res) => {
  const webhookStartTime = Date.now();
  const signalId = `sig-${webhookStartTime}`;
  
  try {
    console.log(`🚨 STANDALONE WEBHOOK: Signal received at ${new Date().toISOString()}`);
    console.log(`📦 Raw data:`, JSON.stringify(req.body, null, 2));
    
    // Extract webhook data with robust parsing
    const webhookData = req.body || {};
    const botId = req.params.botId ? parseInt(req.params.botId) : 1;
    const userId = 1; // Default to admin user
    
    // Parse signal data
    let action = 'buy';
    let pair = 'UNKNOWN';
    let source = 'webhook';
    let message = 'Webhook signal received';
    let strategy = 'unknown';
    let price = 0;
    
    // Extract action (buy/sell)
    if (webhookData.action) {
      action = webhookData.action.toLowerCase() === 'sell' ? 'sell' : 'buy';
    } else if (webhookData.side) {
      action = webhookData.side.toLowerCase() === 'sell' ? 'sell' : 'buy';
    } else if (webhookData.signal) {
      action = webhookData.signal.toLowerCase().includes('sell') ? 'sell' : 'buy';
    }
    
    // Extract trading pair
    if (webhookData.ticker) {
      pair = webhookData.ticker;
    } else if (webhookData.symbol) {
      pair = webhookData.symbol;
    } else if (webhookData.pair) {
      pair = webhookData.pair;
    }
    
    // Extract price
    if (webhookData.price) {
      price = parseFloat(webhookData.price) || 0;
    }
    
    // Extract strategy
    if (webhookData.strategy) {
      strategy = webhookData.strategy;
    }
    
    // Extract message
    if (webhookData.message) {
      message = webhookData.message;
    } else if (webhookData.alert) {
      message = webhookData.alert;
    }
    
    // Format pair consistently
    if (pair && pair !== 'UNKNOWN') {
      // Ensure proper formatting (e.g., GIGA/USDC, BTC/USDT)
      if (!pair.includes('/') && !pair.includes('USD')) {
        pair = `${pair}/USDC`;
      }
    }
    
    // CRITICAL: Save to database immediately
    const insertQuery = `
      INSERT INTO trading_signals (
        id, created_at, bot_id, user_id, source, pair, action, 
        price, status, message, strategy, interval,
        webhook_received, webhook_received_at, api_signal_sent, 
        api_signal_sent_at, exchange_confirmed, exchange_confirmed_at
      ) VALUES ($1, NOW(), $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
    `;
    
    await pool.query(insertQuery, [
      signalId,
      botId,
      userId,
      source,
      pair,
      action,
      price,
      'pending',
      message,
      strategy,
      '1m', // default interval
      true,
      new Date(),
      false,
      null,
      false,
      null
    ]);
    
    console.log(`✅ STANDALONE: Signal ${signalId} saved - ${action.toUpperCase()} ${pair} at ${price}`);
    
    // Always respond with success to prevent retries
    res.status(200).json({
      success: true,
      signalId: signalId,
      message: 'Signal received and saved',
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error(`❌ STANDALONE WEBHOOK ERROR:`, error);
    
    // Even on error, try to save a basic record
    try {
      await pool.query(`
        INSERT INTO trading_signals (
          id, created_at, bot_id, user_id, source, pair, action, 
          price, status, message, webhook_received, webhook_received_at
        ) VALUES ($1, NOW(), $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      `, [
        signalId,
        1,
        1,
        'webhook',
        'ERROR',
        'buy',
        0,
        'error',
        `Webhook error: ${error.message}`,
        true,
        new Date()
      ]);
    } catch (saveError) {
      console.error(`❌ CRITICAL: Could not save error signal:`, saveError);
    }
    
    // Still return success to prevent webhook retries
    res.status(200).json({
      success: false,
      error: 'Processing error but signal logged',
      signalId: signalId
    });
  }
});

// Catch-all webhook handler for any missed routes
app.post('/api/webhook-signals/webhook/:botId?', (req, res) => {
  req.url = req.url.replace('/api/webhook-signals', '');
  app.handle(req, res);
});

const PORT = process.env.WEBHOOK_PORT || 8080;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚨 STANDALONE WEBHOOK RECEIVER ACTIVE on port ${PORT}`);
  console.log(`📡 Ready to capture ALL incoming signals 24/7`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('🛑 Standalone webhook receiver shutting down...');
  pool.end();
  process.exit(0);
});