/**
 * Ultra-Fast Webhook Handler
 * 
 * Optimized for sub-100ms response times
 */

import { Router } from 'express';
import { db } from '../db';
import { tradingSignals } from '@shared/schema';
import { performance } from 'perf_hooks';

const router = Router();

// Pre-compiled patterns for maximum speed
const PATTERNS = {
  SELL: /(?:sell|exit|short|close|template)/i,
  BUY: /(?:buy|entry|long|open)/i,
  PAIR: /([A-Z]{3,4})[\/\-]?([A-Z]{3,4})/i
};

// Fast pair lookup cache
const PAIRS = new Map([
  ['BTCUSDT', 'BTC/USDT'], ['ETHUSDT', 'ETH/USDT'], 
  ['BTCUSD', 'BTC/USD'], ['ETHUSD', 'ETH/USD']
]);

/**
 * Ultra-fast webhook endpoint - optimized for minimum latency
 * POST /api/fast-webhook/:webhookKey
 */
router.post('/:webhookKey', async (req, res) => {
  const startTime = performance.now();
  
  try {
    // Fast webhook key validation
    const { webhookKey } = req.params;
    const validWebhookKey = process.env.WEBHOOK_SECRET_KEY;
    if (!validWebhookKey || webhookKey !== validWebhookKey) {
      return res.status(404).json({ error: 'Invalid webhook key' });
    }

    // Quick body processing - no complex parsing
    const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || '');
    
    // Ultra-fast signal detection (no heavy string operations)
    const isTemplate = rawBody.includes('{{');
    const isSell = isTemplate || PATTERNS.SELL.test(rawBody);
    const action = isSell ? 'sell' : 'buy';
    
    // Fast pair detection
    let pair = 'BTC/USDC';
    const pairMatch = rawBody.match(PATTERNS.PAIR);
    if (pairMatch) {
      pair = `${pairMatch[1]}/${pairMatch[2]}`;
    }

    // Generate signal ID once
    const signalId = `sig-${Date.now()}`;
    
    // Minimal database write - single insert with minimal data
    const signal = {
      id: signalId,
      botId: 1,
      userId: 1,
      source: 'tradingview',
      pair,
      action,
      price: 0,
      status: 'pending',
      strategy: 'trend',
      interval: '1h',
      message: `TradingView ${action} signal for ${pair}`,
      createdAt: new Date(),
      signalHash: `hash-${Date.now()}`
    };

    // Single async database insert (non-blocking)
    db.insert(tradingSignals).values(signal).then().catch(console.error);
    
    // Immediate response - don't wait for database
    const responseTime = performance.now() - startTime;
    
    console.log(`⚡ Fast webhook processed in ${responseTime.toFixed(1)}ms - ${action.toUpperCase()} ${pair}`);
    
    return res.status(200).json({
      success: true,
      botId: 1,
      signalId,
      processingTime: Math.round(responseTime)
    });

  } catch (error) {
    const errorTime = performance.now() - startTime;
    console.error(`Webhook error in ${errorTime.toFixed(1)}ms:`, error);
    return res.status(500).json({ error: 'Processing failed' });
  }
});

export default router;