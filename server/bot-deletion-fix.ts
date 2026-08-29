import { Request, Response } from 'express';
import { db } from "./db";
import { storage } from "./storage";
import { bots, botSubscriptions, tradingSignals, userBotActivations } from "@shared/schema";
import { eq } from "drizzle-orm";

/**
 * Enhanced bot deletion handler that fixes authentication issues
 * This provides a more robust implementation than the existing deleteBot
 */
export async function enhancedBotDelete(req: Request, res: Response) {
  // First check if user is authenticated
  if (!req.isAuthenticated()) {
    console.error('Bot deletion attempt without authentication');
    return res.status(401).json({ error: "Authentication required" });
  }
  
  try {
    const botId = parseInt(req.params.id);
    if (isNaN(botId)) {
      return res.status(400).json({ error: "Invalid bot ID" });
    }
    
    // Get user and admin status
    const userId = req.user.id;
    const user = await storage.getUser(userId);
    const isAdmin = user && (user.isAdmin || user.role === 'admin');
    
    console.log(`[BOT DELETE] User ${userId} (admin: ${isAdmin}) attempting to delete bot ${botId}`);
    
    // Get bot info for validation
    const bot = await storage.getBot(botId);
    if (!bot) {
      return res.status(404).json({ error: "Bot not found" });
    }
    
    // Check ownership or admin status
    if (!isAdmin && bot.userId !== userId) {
      console.error(`[BOT DELETE] Authorization failed - user ${userId} is not owner of bot ${botId} and not admin`);
      return res.status(403).json({
        error: "Unauthorized. You do not have permission to delete this bot."
      });
    }
    
    console.log(`[BOT DELETE] Starting deletion of bot ${botId} (${bot.name}) by user ${userId}`);
    
    // Perform the deletion with explicit error handling for each step
    try {
      // 1. Delete trading signals
      await db.delete(tradingSignals).where(eq(tradingSignals.botId, botId));
      console.log(`[BOT DELETE] Deleted trading signals for bot ${botId}`);
      
      // 2. Delete bot activations
      await db.delete(userBotActivations).where(eq(userBotActivations.botId, botId));
      console.log(`[BOT DELETE] Deleted user activations for bot ${botId}`);
      
      // 3. Delete subscriptions
      await db.delete(botSubscriptions).where(eq(botSubscriptions.botId, botId));
      console.log(`[BOT DELETE] Deleted subscriptions for bot ${botId}`);
      
      // 4. Finally delete the bot itself
      await db.delete(bots).where(eq(bots.id, botId));
      console.log(`[BOT DELETE] Successfully deleted bot ${botId}`);
      
      // 5. Verify the deletion was successful
      const [checkBot] = await db.select().from(bots).where(eq(bots.id, botId));
      if (checkBot) {
        console.error(`[BOT DELETE] Bot ${botId} still exists after deletion!`);
        return res.status(500).json({ error: "Failed to delete bot" });
      }
      
      // 6. Clean up in-memory storage if using MemStorage
      try {
        const memStorage = storage as any;
        if (memStorage && memStorage.bots && typeof memStorage.bots.delete === 'function') {
          memStorage.bots.delete(botId);
        }
      } catch (err) {
        console.error(`[BOT DELETE] Error cleaning up in-memory cache:`, err);
        // Non-critical error, continue
      }
      
      return res.json({ success: true, message: "Bot successfully deleted" });
    } catch (err) {
      console.error(`[BOT DELETE] Database error:`, err);
      return res.status(500).json({ error: "Database error during deletion" });
    }
  } catch (error) {
    console.error(`[BOT DELETE] Unexpected error:`, error);
    return res.status(500).json({ error: "Internal server error" });
  }
}

/**
 * Register the enhanced bot deletion routes
 */
export function registerEnhancedBotDeleteRoutes(app: any) {
  // Standard bot deletion endpoint
  app.delete('/api/bots/:id/enhanced', enhancedBotDelete);
  
  // Admin-specific bot deletion route
  app.delete('/api/bots/admin/:id/enhanced', enhancedBotDelete);
  
  console.log('✅ Enhanced bot deletion routes registered');
}