/**
 * Secure Signal Processing Service
 * 
 * This service implements secure signal processing with:
 * - User isolation (signals can only be accessed by their owner)
 * - Duplicate prevention (signal hash checking)
 * - Idempotent processing (signals processed only once)
 * - Proper queue management with persistence
 * - Access control for marketplace vs private signals
 */

import { db } from '../db';
import { tradingSignals, tradingSignalsQueue, bots, botSubscriptions } from '@shared/schema';
import { eq, and, desc, sql } from 'drizzle-orm';
import { nanoid } from 'nanoid';
import crypto from 'crypto';
import { signalSafetyControls } from './signal-safety-controls';

export interface SecureSignalData {
  id: string;
  botId: number;
  userId: number;
  source: string;
  pair: string;
  action: 'buy' | 'sell';
  price: number;
  quantity?: number;
  message?: string;
  strategy?: string;
  interval?: string;
  webhookId?: string;
}

export interface SignalProcessingResult {
  success: boolean;
  signalId?: string;
  isDuplicate?: boolean;
  error?: string;
  processedBy?: string;
}

export class SecureSignalProcessor {
  private processorId: string;

  constructor() {
    this.processorId = `processor-${nanoid(8)}`;
  }

  /**
   * Generate a hash for duplicate detection
   * Hash includes: botId + userId + pair + action + price + timestamp (rounded to minute)
   */
  private generateSignalHash(signalData: SecureSignalData): string {
    const timestamp = Math.floor(Date.now() / 60000); // Round to minute for deduplication window
    const hashInput = `${signalData.botId}-${signalData.userId}-${signalData.pair}-${signalData.action}-${signalData.price}-${timestamp}`;
    return crypto.createHash('sha256').update(hashInput).digest('hex');
  }

  /**
   * Validate that the user owns the bot for this signal
   */
  private async validateBotOwnership(botId: number, userId: number): Promise<boolean> {
    try {
      const bot = await db
        .select({ userId: bots.userId, isPublished: bots.isPublished })
        .from(bots)
        .where(eq(bots.id, botId))
        .limit(1);

      if (!bot.length) {
        return false;
      }

      const botData = bot[0];
      
      // User owns the bot
      if (botData.userId === userId) {
        return true;
      }

      // Bot is published and user has subscription
      if (botData.isPublished) {
        const subscription = await db
          .select()
          .from(botSubscriptions)
          .where(
            and(
              eq(botSubscriptions.botId, botId),
              eq(botSubscriptions.userId, userId),
              eq(botSubscriptions.active, true)
            )
          )
          .limit(1);

        return subscription.length > 0;
      }

      return false;
    } catch (error) {
      console.error('Error validating bot ownership:', error);
      return false;
    }
  }

  /**
   * Check for duplicate signals using hash
   */
  private async checkDuplicate(signalHash: string, userId: number): Promise<boolean> {
    try {
      const existing = await db
        .select({ id: tradingSignals.id })
        .from(tradingSignals)
        .where(
          and(
            eq(tradingSignals.signalHash, signalHash),
            eq(tradingSignals.userId, userId)
          )
        )
        .limit(1);

      return existing.length > 0;
    } catch (error) {
      console.error('Error checking for duplicates:', error);
      return false;
    }
  }

  /**
   * Add signal to persistent queue for processing
   */
  async queueSignal(signalData: SecureSignalData, priority: number = 5): Promise<SignalProcessingResult> {
    try {
      // Validate bot ownership
      const isAuthorized = await this.validateBotOwnership(signalData.botId, signalData.userId);
      if (!isAuthorized) {
        return {
          success: false,
          error: `User ${signalData.userId} is not authorized to access bot ${signalData.botId}`
        };
      }

      // Generate hash for duplicate detection
      const signalHash = this.generateSignalHash(signalData);

      // Check for duplicates
      const isDuplicate = await this.checkDuplicate(signalHash, signalData.userId);
      if (isDuplicate) {
        return {
          success: false,
          isDuplicate: true,
          error: 'Duplicate signal detected'
        };
      }

      // Add to persistent queue
      const queueItem = await db
        .insert(tradingSignalsQueue)
        .values({
          signalData: {
            botId: signalData.botId,
            userId: signalData.userId,
            source: signalData.source,
            pair: signalData.pair,
            action: signalData.action as 'buy' | 'sell',
            price: signalData.price,
            quantity: signalData.quantity,
            message: signalData.message,
            strategy: signalData.strategy,
            interval: signalData.interval
          },
          priority,
          webhookId: signalData.webhookId,
          checksum: signalHash
        })
        .returning();

      return {
        success: true,
        signalId: queueItem[0].id.toString(),
        processedBy: this.processorId
      };

    } catch (error: any) {
      return {
        success: false,
        error: `Failed to queue signal: ${error.message}`
      };
    }
  }

  /**
   * Process a signal from queue with idempotent execution
   */
  async processQueuedSignal(queueId: number): Promise<SignalProcessingResult> {
    try {
      // Lock the queue item for processing
      const lockedItem = await db
        .update(tradingSignalsQueue)
        .set({
          status: 'processing',
          lockedBy: this.processorId,
          lockedAt: new Date()
        })
        .where(
          and(
            eq(tradingSignalsQueue.id, queueId),
            eq(tradingSignalsQueue.status, 'pending')
          )
        )
        .returning();

      if (!lockedItem.length) {
        return {
          success: false,
          error: 'Signal already processed or locked by another processor'
        };
      }

      const queueItem = lockedItem[0];
      const signalData = queueItem.signalData;

      // Create the trading signal with proper user isolation
      const signalId = `sig-${Date.now()}`;
      const signalHash = queueItem.checksum || this.generateSignalHash({
        id: signalId,
        botId: signalData.botId,
        userId: signalData.userId,
        source: signalData.source,
        pair: signalData.pair,
        action: signalData.action.toLowerCase() as "buy" | "sell",
        price: signalData.price,
        quantity: signalData.quantity,
        message: signalData.message,
        strategy: signalData.strategy,
        interval: signalData.interval
      });

      // Check for duplicates one more time (double-check)
      const isDuplicate = await this.checkDuplicate(signalHash, signalData.userId);
      if (isDuplicate) {
        // Mark as processed (duplicate)
        await db
          .update(tradingSignalsQueue)
          .set({
            status: 'processed',
            processedAt: new Date(),
            errorMessage: 'Duplicate signal'
          })
          .where(eq(tradingSignalsQueue.id, queueId));

        return {
          success: false,
          isDuplicate: true,
          error: 'Duplicate signal detected during processing'
        };
      }

      // Create timestamp values that won't cause database errors
      const now = new Date();
      const webhookTimestamp = new Date(now.getTime());
      const processingTimestamp = new Date(now.getTime());

      // Create the trading signal with proper timestamp handling
      await db.insert(tradingSignals).values({
        id: signalId,
        botId: signalData.botId,
        userId: signalData.userId,
        signalHash,
        processedBy: this.processorId,
        source: signalData.source,
        pair: signalData.pair,
        action: signalData.action as 'buy' | 'sell',
        price: signalData.price,
        quantity: signalData.quantity || 0,
        message: signalData.message || '',
        strategy: signalData.strategy || '',
        interval: signalData.interval || '',
        status: 'pending',
        webhookReceived: true,
        webhookReceivedAt: webhookTimestamp,
        signalProcessed: true,
        signalProcessedAt: processingTimestamp,
        createdAt: now
      });

      // Mark queue item as processed with proper timestamp
      const queueProcessedAt = new Date(now.getTime());
      await db
        .update(tradingSignalsQueue)
        .set({
          status: 'processed',
          processedAt: queueProcessedAt,
          resultSignalId: signalId
        })
        .where(eq(tradingSignalsQueue.id, queueId));

      return {
        success: true,
        signalId,
        processedBy: this.processorId
      };

    } catch (error: any) {
      console.error('Error processing signal from queue:', error);
      // Mark as error with proper timestamp
      const errorTimestamp = new Date();
      await db
        .update(tradingSignalsQueue)
        .set({
          status: 'error',
          processedAt: errorTimestamp,
          errorMessage: error.message
        })
        .where(eq(tradingSignalsQueue.id, queueId));

      return {
        success: false,
        error: `Failed to process signal: ${error.message}`
      };
    }
  }

  /**
   * Get user's signals with proper isolation
   */
  async getUserSignals(userId: number, limit: number = 50): Promise<any[]> {
    try {
      const signals = await db
        .select()
        .from(tradingSignals)
        .where(eq(tradingSignals.userId, userId))
        .orderBy(desc(tradingSignals.createdAt))
        .limit(limit);

      return signals;
    } catch (error) {
      console.error('Error fetching user signals:', error);
      return [];
    }
  }

  /**
   * Get marketplace signals (from published bots only)
   */
  async getMarketplaceSignals(limit: number = 50): Promise<any[]> {
    try {
      const signals = await db
        .select({
          id: tradingSignals.id,
          createdAt: tradingSignals.createdAt,
          pair: tradingSignals.pair,
          action: tradingSignals.action,
          price: tradingSignals.price,
          status: tradingSignals.status,
          botName: tradingSignals.botName,
          strategy: tradingSignals.strategy,
          interval: tradingSignals.interval
        })
        .from(tradingSignals)
        .innerJoin(bots, eq(tradingSignals.botId, bots.id))
        .where(eq(bots.isPublished, true))
        .orderBy(desc(tradingSignals.createdAt))
        .limit(limit);

      return signals;
    } catch (error) {
      console.error('Error fetching marketplace signals:', error);
      return [];
    }
  }

  /**
   * Process pending queue items
   */
  async processPendingSignals(batchSize: number = 10): Promise<void> {
    try {
      // Get pending signals
      const pendingItems = await db
        .select()
        .from(tradingSignalsQueue)
        .where(eq(tradingSignalsQueue.status, 'pending'))
        .orderBy(tradingSignalsQueue.priority, tradingSignalsQueue.sequenceId)
        .limit(batchSize);

      if (pendingItems.length === 0) {
        return;
      }

      console.log(`🔄 Processing ${pendingItems.length} pending signals with safety controls`);

      // Apply latest signal only safety control
      const safetyResult = await signalSafetyControls.processWithLatestOnlyControl(pendingItems);
      
      console.log(`📊 Safety Control Results:`, safetyResult.summary);
      
      if (safetyResult.superseded.length > 0) {
        console.log(`⚠️  Superseded ${safetyResult.superseded.length} older signals to prevent conflicts`);
      }

      // Process only the latest signals
      for (const item of safetyResult.toProcess) {
        await this.processQueuedSignal(item.id);
      }
    } catch (error) {
      console.error('Error processing pending signals:', error);
    }
  }
}

// Export singleton instance
export const secureSignalProcessor = new SecureSignalProcessor();