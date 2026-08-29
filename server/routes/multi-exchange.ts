/**
 * Multi-Exchange Trading Routes
 * 
 * Provides API endpoints for managing exchange connections and multi-exchange trading
 */

import express from 'express';
import { requireAuth } from '../middleware/unified-auth';
// Rate limiting now handled by consolidated middleware
import { db } from '../db';
import { exchangeConnections, bots } from '@shared/schema';
import { eq, and } from 'drizzle-orm';
import { executionEngine } from '../exchanges/execution-engine';
import { 
  processWebhookSignal, 
  getUserExchanges, 
  testExchangeConnection,
  initializeUserExchanges 
} from '../exchanges/webhook-integration';
import { 
  getAllNormalizedPairs, 
  getSupportedPairs, 
  isPairSupported,
  normalizeTradingViewPair 
} from '../exchanges/pair-normalization';
import { logAuditEvent, AuditCategory, AuditSeverity } from '../services/audit';
import { z } from 'zod';
import { validateSymbol, validateExchange, validatePrice } from '../utils/trading-symbol-validator';
import { rateLimit } from '../middleware/rate-limiter';

const router = express.Router();

// Validation schemas
const exchangeConnectionSchema = z.object({
  exchangeId: z.string().min(1),
  apiKey: z.string().min(1),
  apiSecret: z.string().min(1),
  passphrase: z.string().optional(),
  sandbox: z.boolean().default(false)
});

const testSignalSchema = z.object({
  pair: z.string().min(1),
  action: z.enum(['buy', 'sell']),
  quantity: z.number().positive().optional(),
  price: z.number().positive().optional(),
  botId: z.number().positive().optional()
});

/**
 * GET /api/multi-exchange/test-bitcoin-prices
 * Test real-time Bitcoin prices from all exchanges
 */
router.get('/test-bitcoin-prices', rateLimit(5, 60000), async (req, res) => {
  try {
    const { ExchangeService } = await import('../services/exchange');
    const exchangeService = ExchangeService.getInstance();
    
    const results: any = {};
    const errors: any = {};
    
    // Bitcoin symbol formats for each exchange
    const exchangeSymbols = {
      coinbase: 'BTC-USD',
      kraken: 'XBTUSD', 
      bitstamp: 'btcusd',
      gemini: 'BTCUSD'
    };
    
    // Test each exchange with direct public API calls (no authentication needed for market data)
    for (const [exchangeName, symbol] of Object.entries(exchangeSymbols)) {
      try {
        let ticker;
        
        if (exchangeName === 'coinbase') {
          // Direct Coinbase public API call
          const response = await fetch(`https://api.exchange.coinbase.com/products/${symbol}/ticker`);
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const data = await response.json();
          
          // Validate response data
          const price = parseFloat(data.price || '0');
          if (!validatePrice(price)) throw new Error('Invalid price data');
          
          ticker = {
            last: price,
            bid: parseFloat(data.bid || '0'),
            ask: parseFloat(data.ask || '0'),
            volume: parseFloat(data.volume || '0'),
            timestamp: new Date()
          };
        } else if (exchangeName === 'kraken') {
          // Direct Kraken public API call
          const response = await fetch(`https://api.kraken.com/0/public/Ticker?pair=${symbol}`);
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const data = await response.json();
          
          if (data.error?.length > 0) throw new Error(data.error[0]);
          
          const keys = Object.keys(data.result || {});
          const tickerData = keys.length > 0 ? data.result[keys[0]] : null;
          const price = parseFloat(tickerData?.c?.[0] || '0');
          if (!validatePrice(price)) throw new Error('Invalid price data');
          
          ticker = {
            last: price,
            bid: parseFloat(tickerData?.b?.[0] || '0'),
            ask: parseFloat(tickerData?.a?.[0] || '0'),
            volume: parseFloat(tickerData?.v?.[1] || '0'),
            timestamp: new Date()
          };
        } else if (exchangeName === 'bitstamp') {
          // Direct Bitstamp public API call
          const response = await fetch(`https://www.bitstamp.net/api/v2/ticker/${symbol}/`);
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const data = await response.json();
          
          if (data.error) throw new Error(data.error);
          
          const price = parseFloat(data.last || '0');
          if (!validatePrice(price)) throw new Error('Invalid price data');
          
          ticker = {
            last: price,
            bid: parseFloat(data.bid || '0'),
            ask: parseFloat(data.ask || '0'),
            volume: parseFloat(data.volume || '0'),
            timestamp: new Date(data.timestamp * 1000)
          };
        } else if (exchangeName === 'gemini') {
          // Direct Gemini public API call
          const response = await fetch(`https://api.gemini.com/v1/pubticker/${symbol}`);
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const data = await response.json();
          
          if (data.message || data.error) throw new Error(data.message || data.error);
          
          const price = parseFloat(data.last || '0');
          if (!validatePrice(price)) throw new Error('Invalid price data');
          
          ticker = {
            last: price,
            bid: parseFloat(data.bid || '0'),
            ask: parseFloat(data.ask || '0'),
            volume: parseFloat(data.volume?.USD || data.volume?.BTC || '0'),
            timestamp: new Date()
          };
        }
        
        if (ticker) {
          results[exchangeName] = {
            exchange: exchangeName,
            symbol: symbol,
            price: ticker.last,
            bid: ticker.bid,
            ask: ticker.ask,
            volume: ticker.volume,
            timestamp: ticker.timestamp
          };
        }
      } catch (error) {
        errors[exchangeName] = error instanceof Error ? error.message : 'Unknown error';
      }
    }
    
    res.json({ 
      success: true, 
      message: 'Bitcoin price test completed',
      prices: results,
      errors: Object.keys(errors).length > 0 ? errors : undefined,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ 
      success: false,
      error: 'Test failed',
      message: error instanceof Error ? error.message : 'Unknown error' 
    });
  }
});

/**
 * GET /api/multi-exchange/exchanges
 * Get list of supported exchanges
 */
router.get('/exchanges', (req, res) => {
  const supportedExchanges = [
    {
      id: 'coinbase',
      name: 'Coinbase Advanced',
      description: 'Professional trading platform by Coinbase',
      features: ['spot', 'limit_orders', 'market_orders'],
      status: 'active'
    },
    {
      id: 'kraken',
      name: 'Kraken',
      description: 'Secure and regulated exchange',
      features: ['spot', 'margin', 'futures'],
      status: 'active'
    },
    {
      id: 'bitstamp',
      name: 'Bitstamp',
      description: 'Established cryptocurrency exchange',
      features: ['spot', 'limit_orders', 'market_orders'],
      status: 'active'
    },
    {
      id: 'gemini',
      name: 'Gemini',
      description: 'Regulated and secure digital asset platform',
      features: ['spot', 'limit_orders', 'stop_limit_orders'],
      status: 'active'
    }
  ];

  res.json({
    success: true,
    exchanges: supportedExchanges
  });
});

/**
 * GET /api/multi-exchange/connections
 * Get user's exchange connections
 */
router.get('/connections', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    const connections = await getUserExchanges(userId);

    // Remove sensitive data before sending
    const sanitizedConnections = connections.map(conn => ({
      id: conn.id,
      exchangeId: conn.exchangeId,
      active: conn.active,
      createdAt: conn.createdAt,
      lastTested: null, // Would be populated from test results
      status: 'connected' // Would be determined by health check
    }));

    res.json({
      success: true,
      connections: sanitizedConnections
    });
  } catch (error) {
    console.error('Error fetching exchange connections:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch exchange connections'
    });
  }
});

/**
 * POST /api/multi-exchange/connections
 * Add new exchange connection
 */
router.post('/connections', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    const validatedData = exchangeConnectionSchema.parse(req.body);

    // Check if connection already exists
    const existingConnection = await db.select()
      .from(exchangeConnections)
      .where(and(
        eq(exchangeConnections.userId, userId),
        eq(exchangeConnections.exchangeId, validatedData.exchangeId)
      ))
      .limit(1);

    if (existingConnection.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Exchange connection already exists'
      });
    }

    // Insert new connection (credentials would be encrypted in production)
    const [newConnection] = await db.insert(exchangeConnections).values({
      userId,
      exchangeId: validatedData.exchangeId,
      apiKey: validatedData.apiKey,
      apiSecret: validatedData.apiSecret,
      passphrase: validatedData.passphrase || null,
      active: true,
      createdAt: new Date()
    }).returning();

    // Test the connection
    const isValid = await testExchangeConnection(userId, validatedData.exchangeId);

    // Log the connection addition
    logAuditEvent(
      AuditCategory.TRADING,
      AuditSeverity.INFO,
      'EXCHANGE_CONNECTION_ADDED',
      'SUCCESS',
      {
        req,
        details: {
          exchangeId: validatedData.exchangeId,
          userId,
          connectionValid: isValid
        }
      }
    );

    res.json({
      success: true,
      connection: {
        id: newConnection.id,
        exchangeId: newConnection.exchangeId,
        active: newConnection.active,
        createdAt: newConnection.createdAt,
        testResult: isValid
      }
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Invalid request data',
        details: error.errors
      });
    }

    console.error('Error adding exchange connection:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to add exchange connection'
    });
  }
});

/**
 * DELETE /api/multi-exchange/connections/:id
 * Remove exchange connection
 */
router.delete('/connections/:id', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    const connectionId = parseInt(req.params.id);

    const result = await db.delete(exchangeConnections)
      .where(and(
        eq(exchangeConnections.id, connectionId),
        eq(exchangeConnections.userId, userId)
      ));

    logAuditEvent(
      AuditCategory.TRADING,
      AuditSeverity.INFO,
      'EXCHANGE_CONNECTION_REMOVED',
      'SUCCESS',
      {
        req,
        details: { connectionId, userId }
      }
    );

    res.json({
      success: true,
      message: 'Exchange connection removed'
    });
  } catch (error) {
    console.error('Error removing exchange connection:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to remove exchange connection'
    });
  }
});

/**
 * GET /api/multi-exchange/pairs
 * Get supported trading pairs
 */
router.get('/pairs', (req, res) => {
  const exchangeId = req.query.exchange as string;
  
  if (exchangeId) {
    const pairs = getSupportedPairs(exchangeId);
    res.json({
      success: true,
      exchange: exchangeId,
      pairs
    });
  } else {
    const allPairs = getAllNormalizedPairs();
    res.json({
      success: true,
      pairs: allPairs
    });
  }
});

/**
 * POST /api/multi-exchange/test-signal
 * Test signal processing without execution
 */
router.post('/test-signal', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    const validatedData = testSignalSchema.parse(req.body);

    // Normalize the pair
    let normalizedPair: string;
    try {
      normalizedPair = normalizeTradingViewPair(validatedData.pair);
    } catch (error) {
      return res.status(400).json({
        success: false,
        error: `Invalid trading pair format: ${validatedData.pair}`
      });
    }

    // Get user's exchanges
    const userExchanges = await getUserExchanges(userId);
    
    // Check pair support across exchanges
    const supportStatus = userExchanges.map(conn => ({
      exchangeId: conn.exchangeId,
      supported: isPairSupported(normalizedPair, conn.exchangeId)
    }));

    res.json({
      success: true,
      signal: {
        originalPair: validatedData.pair,
        normalizedPair,
        action: validatedData.action,
        supportedExchanges: supportStatus.filter(s => s.supported).length,
        totalExchanges: userExchanges.length
      },
      exchangeSupport: supportStatus,
      message: 'Signal validation successful - ready for execution'
    });

  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Invalid signal data',
        details: error.errors
      });
    }

    console.error('Error testing signal:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to test signal'
    });
  }
});

/**
 * POST /api/multi-exchange/process-signal
 * Process TradingView webhook signal with multi-exchange execution
 */
router.post('/process-signal', async (req, res) => {
  try {
    const signalData = req.body;
    const requestInfo = {
      ip: req.ip || req.connection.remoteAddress || 'unknown',
      userAgent: req.get('User-Agent')
    };

    const result = await processWebhookSignal(signalData, requestInfo);

    if (result.success) {
      res.json({
        success: true,
        signalId: result.id,
        normalizedPair: result.normalizedPair,
        executionResults: result.executionResults,
        message: 'Signal processed successfully'
      });
    } else {
      res.status(400).json({
        success: false,
        signalId: result.id,
        errors: result.errors,
        message: 'Signal processing failed'
      });
    }

  } catch (error) {
    console.error('Error processing webhook signal:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error processing signal'
    });
  }
});

/**
 * GET /api/multi-exchange/status/:signalId
 * Get execution status for a signal
 */
router.get('/status/:signalId', requireAuth, async (req, res) => {
  try {
    const signalId = req.params.signalId;
    const status = await executionEngine.getExecutionStatus(signalId);

    if (status) {
      res.json({
        success: true,
        status
      });
    } else {
      res.status(404).json({
        success: false,
        error: 'Signal not found'
      });
    }
  } catch (error) {
    console.error('Error fetching signal status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch signal status'
    });
  }
});

/**
 * POST /api/multi-exchange/initialize
 * Initialize user's exchange connections in execution engine
 */
router.post('/initialize', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    await initializeUserExchanges(userId);

    res.json({
      success: true,
      message: 'Exchange connections initialized'
    });
  } catch (error) {
    console.error('Error initializing exchanges:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to initialize exchanges'
    });
  }
});

export default router;