import express from 'express';
import { asyncWebhookProcessor } from '../services/async-webhook-processor';

const router = express.Router();

/**
 * Ultra-fast async webhook endpoint for TradingView
 * Responds in <50ms, processes in background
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

    // Process webhook asynchronously
    const result = await asyncWebhookProcessor.processWebhookFast(req.body, 'tradingview');
    
    const totalTime = performance.now() - startTime;
    
    console.log(`⚡ Async webhook: ${totalTime.toFixed(1)}ms - Queued ${result.queuedBots} bots`);
    
    // Immediate response to TradingView
    return res.status(200).json({
      success: result.success,
      signalId: result.signalId,
      processingTime: Math.round(totalTime),
      queuedBots: result.queuedBots,
      message: `Signal queued for ${result.queuedBots} bots`
    });

  } catch (error) {
    const errorTime = performance.now() - startTime;
    console.error(`Async webhook error in ${errorTime.toFixed(1)}ms:`, error);
    
    return res.status(200).json({ 
      success: false,
      error: 'Processing queued',
      processingTime: Math.round(errorTime)
    });
  }
});

/**
 * Health check endpoint
 */
router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

export default router;