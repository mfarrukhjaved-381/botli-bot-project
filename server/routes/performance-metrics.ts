/**
 * Performance Metrics API Routes
 * Provides live performance data for marketplace display
 */

import { Router } from 'express';
import { LivePerformanceTracker } from '../services/live-performance-tracker';
import { storage } from '../storage';
import { requireAuth } from '../middleware/unified-auth';

const router = Router();
const performanceTracker = LivePerformanceTracker.getInstance();

/**
 * Get live performance metrics for a specific bot
 */
router.get('/bot/:botId', requireAuth, async (req, res) => {
  try {
    const botId = parseInt(req.params.botId);
    
    // Check if user owns the bot or if it's a published bot
    const bot = await storage.getBot(botId);
    if (!bot) {
      return res.status(404).json({ message: 'Bot not found' });
    }
    
    // Allow access if user owns bot or if bot is published (for marketplace viewing)
    if (bot.userId !== req.user!.id && !bot.isPublished) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    const metrics = await performanceTracker.getLiveMetrics(botId);
    if (!metrics) {
      return res.status(404).json({ message: 'Performance metrics not available' });
    }
    
    res.json(metrics);
  } catch (error) {
    console.error('Error fetching bot performance metrics:', error);
    res.status(500).json({ message: 'Failed to fetch performance metrics' });
  }
});

/**
 * Get live performance metrics for all published bots (marketplace overview)
 */
router.get('/marketplace', async (req, res) => {
  try {
    const publishedBots = await storage.getPublishedBots();
    
    const metricsPromises = publishedBots.map(async (bot) => {
      const metrics = await performanceTracker.getLiveMetrics(bot.id);
      return {
        botId: bot.id,
        botName: bot.name,
        strategy: bot.strategy,
        subscriptionPrice: bot.subscriptionPrice,
        metrics
      };
    });
    
    const allMetrics = await Promise.all(metricsPromises);
    
    // Filter out bots without metrics and sort by performance
    const validMetrics = allMetrics
      .filter(item => item.metrics !== null)
      .sort((a, b) => (b.metrics?.totalReturnPercent || 0) - (a.metrics?.totalReturnPercent || 0));
    
    res.json(validMetrics);
  } catch (error) {
    console.error('Error fetching marketplace performance metrics:', error);
    res.status(500).json({ message: 'Failed to fetch marketplace metrics' });
  }
});

/**
 * Get performance summary for user's bots
 */
router.get('/user/summary', requireAuth, async (req, res) => {
  try {
    const userBots = await storage.getBots(req.user!.id);
    
    const summaryPromises = userBots.map(async (bot) => {
      const metrics = await performanceTracker.getLiveMetrics(bot.id);
      return {
        botId: bot.id,
        botName: bot.name,
        active: bot.active,
        trades: bot.trades || 0,
        profitLoss: (bot.profitLoss || 0) / 100, // Convert from cents
        metrics
      };
    });
    
    const botSummaries = await Promise.all(summaryPromises);
    
    // Calculate overall portfolio metrics
    const totalPnL = botSummaries.reduce((sum, bot) => sum + bot.profitLoss, 0);
    const totalTrades = botSummaries.reduce((sum, bot) => sum + bot.trades, 0);
    const activeBots = botSummaries.filter(bot => bot.active).length;
    const winningBots = botSummaries.filter(bot => bot.profitLoss > 0).length;
    
    res.json({
      portfolio: {
        totalPnL,
        totalTrades,
        totalBots: userBots.length,
        activeBots,
        winRate: userBots.length > 0 ? (winningBots / userBots.length) * 100 : 0
      },
      bots: botSummaries
    });
  } catch (error) {
    console.error('Error fetching user performance summary:', error);
    res.status(500).json({ message: 'Failed to fetch performance summary' });
  }
});

export default router;