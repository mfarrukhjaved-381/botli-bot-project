/**
 * Secure Webhook Signal Routes
 * 
 * This module provides secure webhook endpoints with:
 * - User isolation and access control
 * - Duplicate prevention
 * - Idempotent processing
 * - Proper signal routing
 */

import express from "express";
import { db } from "../db";
import { requireAuth } from "../middleware/unified-auth";
import { secureSignalProcessor, SecureSignalData } from "../services/secure-signal-processor";
import { signalSafetyControls } from "../services/signal-safety-controls";
import { bots, tradingSignals, tradingSignalsQueue } from "@shared/schema";
import { eq, and, desc, sql } from "drizzle-orm";
import { nanoid } from 'nanoid';

const router = express.Router();

/**
 * Secure webhook endpoint for receiving trading signals
 * Validates bot ownership and processes signals securely
 */
router.post("/webhook/:webhookKey", async (req, res) => {
  try {
    const { webhookKey } = req.params;
    const webhookId = `webhook-${nanoid()}`;
    
    // Find the bot by webhook key
    const bot = await db
      .select({
        id: bots.id,
        userId: bots.userId,
        name: bots.name,
        active: bots.active,
        isDeleted: bots.isDeleted
      })
      .from(bots)
      .where(eq(bots.webhookKey, webhookKey))
      .limit(1);

    if (!bot.length) {
      return res.status(404).json({
        success: false,
        error: "Bot not found"
      });
    }

    const botData = bot[0];

    if (botData.isDeleted || !botData.active) {
      return res.status(403).json({
        success: false,
        error: "Bot is inactive or deleted"
      });
    }

    // Extract signal data from webhook payload
    const rawData = req.body;
    
    // Normalize signal data
    const signalData: SecureSignalData = {
      id: `sig-${Date.now()}`,
      botId: botData.id,
      userId: botData.userId,
      source: 'webhook',
      pair: rawData.pair || rawData.symbol || 'UNKNOWN',
      action: rawData.action || 'buy',
      price: parseFloat(rawData.price) || 0,
      quantity: rawData.quantity ? parseFloat(rawData.quantity) : undefined,
      message: rawData.message || `Webhook signal for ${botData.name}`,
      strategy: rawData.strategy || 'unknown',
      interval: rawData.interval || '1h',
      webhookId
    };

    // Validate required fields
    if (!signalData.pair || signalData.price <= 0) {
      return res.status(400).json({
        success: false,
        error: "Invalid signal data: missing pair or invalid price"
      });
    }

    // Queue signal for secure processing
    const result = await secureSignalProcessor.queueSignal(signalData, 3); // High priority

    if (!result.success) {
      return res.status(400).json({
        success: false,
        error: result.error,
        isDuplicate: result.isDuplicate
      });
    }

    res.status(200).json({
      success: true,
      message: "Signal queued for processing",
      signalId: result.signalId,
      webhookId
    });

  } catch (error: any) {
    console.error('Webhook error:', error);
    res.status(500).json({
      success: false,
      error: "Internal server error"
    });
  }
});

/**
 * Get user's signals with proper isolation
 */
router.get("/user-signals", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    const limit = parseInt(req.query.limit as string) || 50;

    const signals = await secureSignalProcessor.getUserSignals(userId, limit);

    res.status(200).json({
      success: true,
      signals,
      count: signals.length
    });

  } catch (error: any) {
    console.error('Error fetching user signals:', error);
    res.status(500).json({
      success: false,
      error: "Failed to fetch signals"
    });
  }
});

/**
 * Get marketplace signals (public signals from published bots)
 */
router.get("/marketplace-signals", async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;

    const signals = await secureSignalProcessor.getMarketplaceSignals(limit);

    res.status(200).json({
      success: true,
      signals,
      count: signals.length
    });

  } catch (error: any) {
    console.error('Error fetching marketplace signals:', error);
    res.status(500).json({
      success: false,
      error: "Failed to fetch marketplace signals"
    });
  }
});

/**
 * Get signal processing queue status (admin only)
 */
router.get("/queue-status", requireAuth, async (req, res) => {
  try {
    const user = (req as any).user;
    
    if (!user.isAdmin) {
      return res.status(403).json({
        success: false,
        error: "Admin access required"
      });
    }

    const queueStats = await db
      .select({
        status: tradingSignalsQueue.status,
        count: sql<number>`count(*)`
      })
      .from(tradingSignalsQueue)
      .groupBy(tradingSignalsQueue.status);

    const recentQueue = await db
      .select()
      .from(tradingSignalsQueue)
      .orderBy(desc(tradingSignalsQueue.receivedAt))
      .limit(20);

    res.status(200).json({
      success: true,
      stats: queueStats,
      recentItems: recentQueue
    });

  } catch (error: any) {
    console.error('Error fetching queue status:', error);
    res.status(500).json({
      success: false,
      error: "Failed to fetch queue status"
    });
  }
});

/**
 * Process pending signals manually (admin only)
 */
router.post("/process-queue", requireAuth, async (req, res) => {
  try {
    const user = (req as any).user;
    
    if (!user.isAdmin) {
      return res.status(403).json({
        success: false,
        error: "Admin access required"
      });
    }

    const batchSize = parseInt(req.body.batchSize) || 10;
    
    await secureSignalProcessor.processPendingSignals(batchSize);

    res.status(200).json({
      success: true,
      message: `Processing up to ${batchSize} pending signals with safety controls`
    });

  } catch (error: any) {
    console.error('Error processing queue:', error);
    res.status(500).json({
      success: false,
      error: "Failed to process queue"
    });
  }
});

/**
 * Get signal safety control statistics (admin only)
 */
router.get("/safety-stats", requireAuth, async (req, res) => {
  try {
    const user = (req as any).user;
    
    if (!user.isAdmin) {
      return res.status(403).json({
        success: false,
        error: "Admin access required"
      });
    }

    const stats = await signalSafetyControls.getProcessingStats();

    res.status(200).json({
      success: true,
      stats,
      safetyControlsEnabled: true,
      latestSignalOnlyEnabled: true
    });

  } catch (error: any) {
    console.error('Error fetching safety stats:', error);
    res.status(500).json({
      success: false,
      error: "Failed to fetch safety statistics"
    });
  }
});

/**
 * Get bot signals with ownership validation
 */
router.get("/bot-signals/:botId", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    const botId = parseInt(req.params.botId);
    const limit = parseInt(req.query.limit as string) || 50;

    // Verify bot ownership or subscription
    const bot = await db
      .select({
        userId: bots.userId,
        isPublished: bots.isPublished
      })
      .from(bots)
      .where(eq(bots.id, botId))
      .limit(1);

    if (!bot.length) {
      return res.status(404).json({
        success: false,
        error: "Bot not found"
      });
    }

    const botData = bot[0];
    
    // Check access rights
    const hasAccess = botData.userId === userId || botData.isPublished;
    
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: "Access denied to this bot's signals"
      });
    }

    // Get signals for this bot
    const signals = await db
      .select()
      .from(tradingSignals)
      .where(
        and(
          eq(tradingSignals.botId, botId),
          // If user doesn't own the bot, only show signals if bot is published
          botData.userId === userId ? undefined : eq(tradingSignals.userId, botData.userId)
        )
      )
      .orderBy(desc(tradingSignals.createdAt))
      .limit(limit);

    res.status(200).json({
      success: true,
      signals,
      count: signals.length,
      botId
    });

  } catch (error: any) {
    console.error('Error fetching bot signals:', error);
    res.status(500).json({
      success: false,
      error: "Failed to fetch bot signals"
    });
  }
});

export default router;