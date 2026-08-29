import express from 'express';
import { requireAuth } from '../middleware/unified-auth';
import { tradingExecutionService } from '../services/trading-execution';
import { storage } from '../storage';
import { log } from '../vite';

const router = express.Router();

// Get account balances from Coinbase
router.get('/balances', requireAuth, async (req: any, res) => {
  try {
    const balances = await tradingExecutionService.getAccountBalances();
    res.json({ balances });
  } catch (error) {
    log(`Error fetching balances: ${error.message}`);
    res.status(500).json({ error: 'Failed to fetch account balances' });
  }
});

// Test Coinbase API connection
router.get('/test-connection', requireAuth, async (req: any, res) => {
  try {
    const isValid = await tradingExecutionService.validateCredentials();
    res.json({ 
      connected: isValid,
      message: isValid ? 'Coinbase API connection successful' : 'Coinbase API connection failed'
    });
  } catch (error) {
    log(`Error testing connection: ${error.message}`);
    res.status(500).json({ 
      connected: false,
      error: error.message 
    });
  }
});

// Execute a manual trading signal (for testing)
router.post('/execute-signal', requireAuth, async (req: any, res) => {
  try {
    const { botId, pair, action, price } = req.body;
    
    if (!botId || !pair || !action) {
      return res.status(400).json({ error: 'Missing required fields: botId, pair, action' });
    }

    // Get the bot
    const bot = await storage.getBot(botId);
    if (!bot) {
      return res.status(404).json({ error: 'Bot not found' });
    }

    // Verify user owns the bot
    if (bot.userId !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Create test signal
    const signal = {
      id: `manual-${Date.now()}`,
      botId,
      pair,
      action,
      price: price || 0,
      strategy: 'manual',
      timestamp: new Date().toISOString()
    };

    // Execute the signal
    const result = await tradingExecutionService.executeSignal(signal, bot);
    
    if (result.success) {
      res.json({
        success: true,
        orderId: result.orderId,
        executedQuantity: result.executedQuantity,
        executedPrice: result.executedPrice
      });
    } else {
      res.status(400).json({
        success: false,
        error: result.error
      });
    }
  } catch (error) {
    log(`Error executing manual signal: ${error.message}`);
    res.status(500).json({ error: 'Failed to execute trading signal' });
  }
});

// Update bot position sizing configuration
router.patch('/bots/:id/position-sizing', requireAuth, async (req: any, res) => {
  try {
    const botId = parseInt(req.params.id);
    const { positionSizeType, positionSizeValue, maxPositionPercent } = req.body;

    // Get the bot
    const bot = await storage.getBot(botId);
    if (!bot) {
      return res.status(404).json({ error: 'Bot not found' });
    }

    // Verify user owns the bot
    if (bot.userId !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Validate position sizing values
    if (positionSizeType && !['percent', 'dollar'].includes(positionSizeType)) {
      return res.status(400).json({ error: 'Invalid position size type' });
    }

    if (maxPositionPercent && maxPositionPercent > 95) {
      return res.status(400).json({ error: 'Maximum position percentage cannot exceed 95%' });
    }

    // Update bot configuration
    const updatedConfig = {
      ...bot.config,
      positionSizeType,
      positionSizeValue,
      maxPositionPercent: Math.min(maxPositionPercent || 95, 95)
    };

    await storage.updateBot(botId, { config: updatedConfig });

    res.json({ 
      success: true, 
      message: 'Position sizing configuration updated',
      config: updatedConfig
    });
  } catch (error) {
    log(`Error updating position sizing: ${error.message}`);
    res.status(500).json({ error: 'Failed to update position sizing configuration' });
  }
});

export default router;