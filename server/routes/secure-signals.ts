/**
 * Secure Signal Routes with Row-Level Security Integration
 * 
 * This module provides secure endpoints for signal processing with proper
 * user isolation, duplicate prevention, and marketplace access control.
 */

import express from 'express';
import { requireAuth } from '../middleware/unified-auth';
import { setRLSContext } from '../middleware/rls-context';
import { secureSignalProcessor } from '../services/secure-signal-processor';
import { auditLog } from '../middleware/audit-logger';

const router = express.Router();

// Apply RLS context to all routes
router.use(setRLSContext);

/**
 * GET /api/secure-signals/user/:userId
 * Get user's signals with proper RLS filtering
 */
router.get('/user/:userId', requireAuth, async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    const limit = parseInt(req.query.limit as string) || 50;
    
    // RLS policies automatically filter by user context
    const signals = await secureSignalProcessor.getUserSignals(userId, limit);
    
    auditLog('SIGNAL_ACCESS', 'SUCCESS', {
      userId: req.user?.id,
      targetUserId: userId,
      signalCount: signals.length
    });
    
    res.json(signals);
  } catch (error) {
    console.error('Error fetching user signals:', error);
    auditLog('SIGNAL_ACCESS', 'FAILURE', { 
      userId: req.user?.id, 
      error: error.message 
    });
    res.status(500).json({ error: 'Failed to fetch signals' });
  }
});

/**
 * GET /api/secure-signals/marketplace
 * Get marketplace signals (published bots only)
 */
router.get('/marketplace', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    
    // Public marketplace signals - no authentication required
    const signals = await secureSignalProcessor.getMarketplaceSignals(limit);
    
    res.json(signals);
  } catch (error) {
    console.error('Error fetching marketplace signals:', error);
    res.status(500).json({ error: 'Failed to fetch marketplace signals' });
  }
});

/**
 * GET /api/secure-signals/bot/:botId
 * Get signals for a specific bot (with access control)
 */
router.get('/bot/:botId', requireAuth, async (req, res) => {
  try {
    const botId = parseInt(req.params.botId);
    const limit = parseInt(req.query.limit as string) || 50;
    
    // RLS policies handle access control automatically
    const signals = await secureSignalProcessor.getBotSignals(botId, limit);
    
    auditLog('BOT_SIGNAL_ACCESS', 'SUCCESS', {
      userId: req.user?.id,
      botId: botId,
      signalCount: signals.length
    });
    
    res.json(signals);
  } catch (error) {
    console.error('Error fetching bot signals:', error);
    auditLog('BOT_SIGNAL_ACCESS', 'FAILURE', { 
      userId: req.user?.id, 
      botId: req.params.botId,
      error: error.message 
    });
    res.status(500).json({ error: 'Failed to fetch bot signals' });
  }
});

/**
 * POST /api/secure-signals/process-queue
 * Process pending signals from the queue (admin/system only)
 */
router.post('/process-queue', requireAuth, async (req, res) => {
  try {
    // Only allow admins to manually trigger queue processing
    if (!req.user?.isAdmin) {
      return res.status(403).json({ error: 'Admin access required' });
    }
    
    const batchSize = parseInt(req.body.batchSize) || 10;
    await secureSignalProcessor.processPendingSignals(batchSize);
    
    auditLog('QUEUE_PROCESSING', 'SUCCESS', {
      userId: req.user.id,
      batchSize: batchSize
    });
    
    res.json({ message: 'Queue processing initiated', batchSize });
  } catch (error) {
    console.error('Error processing signal queue:', error);
    auditLog('QUEUE_PROCESSING', 'FAILURE', { 
      userId: req.user?.id, 
      error: error.message 
    });
    res.status(500).json({ error: 'Failed to process signal queue' });
  }
});

/**
 * GET /api/secure-signals/stats
 * Get signal processing statistics
 */
router.get('/stats', requireAuth, async (req, res) => {
  try {
    const stats = await secureSignalProcessor.getProcessingStats();
    
    res.json(stats);
  } catch (error) {
    console.error('Error fetching signal stats:', error);
    res.status(500).json({ error: 'Failed to fetch signal statistics' });
  }
});

export { router as secureSignalRoutes };