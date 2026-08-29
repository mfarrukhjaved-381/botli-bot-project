import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { db } from '../db';
import { tradingSignals, webhookEvents, bots, botSubscriptions } from '@shared/schema';
import { eq, and } from 'drizzle-orm';
import { nanoid } from 'nanoid';

export interface AsyncWebhookRequest {
  signalId: string;
  botId: number;
  userId: number;
  webhookData: any;
  parsedSignal: any;
  timestamp: number;
  source: string;
}

export interface BotCopyExecutionTask {
  signalId: string;
  originalBotId: number;
  targetBotId: number;
  targetUserId: number;
  signalData: any;
  priority: 'high' | 'normal';
}

export class AsyncWebhookProcessor {
  private sqsClient: SQSClient;
  private queueUrl: string;

  constructor() {
    this.sqsClient = new SQSClient({ region: process.env.AWS_REGION || 'us-west-2' });
    this.queueUrl = process.env.SQS_WEBHOOK_QUEUE_URL || '';
  }

  /**
   * Process webhook immediately, return 200 OK, queue for background processing
   */
  async processWebhookFast(webhookData: any, source: string = 'tradingview'): Promise<{
    success: boolean;
    signalId: string;
    processingTime: number;
    queuedBots: number;
  }> {
    const startTime = performance.now();
    const signalId = `sig-${Date.now()}-${nanoid(8)}`;

    try {
      // 1. Parse basic signal data quickly
      const parsedSignal = this.parseSignalQuick(webhookData);

      // 2. Find original bot ID (hardcoded for speed)
      const originalBotId = this.extractBotId(webhookData) || 1;

      // 3. Get all copied bots for this signal (async, don't wait)
      const copiedBots = await this.getCopiedBots(originalBotId);

      // 4. Queue all bot executions to SQS (parallel processing)
      const queueTasks = copiedBots.map(bot => ({
        signalId,
        originalBotId,
        targetBotId: bot.botId,
        targetUserId: bot.userId,
        signalData: {
          ...parsedSignal,
          botId: bot.botId,
          userId: bot.userId
        },
        priority: 'high' as const
      }));

      // Send to SQS for parallel Lambda processing
      await this.queueExecutionTasks(queueTasks);

      // 5. Log webhook event (don't wait for completion)
      this.logWebhookEvent(signalId, webhookData, source, copiedBots.length).catch(console.error);

      const processingTime = performance.now() - startTime;

      return {
        success: true,
        signalId,
        processingTime: Math.round(processingTime),
        queuedBots: copiedBots.length
      };

    } catch (error) {
      console.error('Async webhook processing error:', error);
      return {
        success: false,
        signalId,
        processingTime: Math.round(performance.now() - startTime),
        queuedBots: 0
      };
    }
  }

  /**
   * Quick signal parsing (minimal processing for speed)
   */
  private parseSignalQuick(webhookData: any): any {
    const rawText = typeof webhookData === 'string' ? webhookData : JSON.stringify(webhookData);
    
    // Fast pattern matching
    const isSell = /(?:sell|exit|short|close|\{\{)/i.test(rawText);
    const action = isSell ? 'sell' : 'buy';
    
    // Extract pair quickly
    const pairMatch = rawText.match(/([A-Z]{2,5})[\/\-_]?([A-Z]{2,5})/);
    const pair = pairMatch ? `${pairMatch[1]}/${pairMatch[2]}` : 'BTC/USD';

    return {
      action,
      pair,
      price: 0, // Will be calculated in background
      source: 'tradingview',
      message: `${action.toUpperCase()} signal for ${pair}`,
      timestamp: Date.now()
    };
  }

  /**
   * Get all users who copied this bot (fast query)
   */
  private async getCopiedBots(originalBotId: number): Promise<Array<{botId: number, userId: number}>> {
    try {
      // Query for active subscriptions to this bot
      const subscriptions = await db
        .select({
          botId: bots.id,
          userId: botSubscriptions.userId
        })
        .from(botSubscriptions)
        .innerJoin(bots, eq(bots.id, botSubscriptions.botId))
        .where(
          and(
            eq(botSubscriptions.botId, originalBotId),
            eq(botSubscriptions.active, true)
          )
        );

      // Include original bot owner
      const originalBot = await db
        .select({ botId: bots.id, userId: bots.userId })
        .from(bots)
        .where(eq(bots.id, originalBotId))
        .limit(1);

      const allBots = [...subscriptions];
      if (originalBot.length > 0) {
        allBots.push({ botId: originalBot[0].botId, userId: originalBot[0].userId });
      }

      return allBots;
    } catch (error) {
      console.error('Error getting copied bots:', error);
      return [{ botId: originalBotId, userId: 1 }]; // Fallback to original
    }
  }

  /**
   * Queue multiple bot execution tasks to SQS for parallel Lambda processing
   */
  private async queueExecutionTasks(tasks: BotCopyExecutionTask[]): Promise<void> {
    if (!this.queueUrl || tasks.length === 0) return;

    try {
      // Send up to 10 messages at once (SQS batch limit)
      const batchSize = 10;
      for (let i = 0; i < tasks.length; i += batchSize) {
        const batch = tasks.slice(i, i + batchSize);
        
        const promises = batch.map(task => {
          const command = new SendMessageCommand({
            QueueUrl: this.queueUrl,
            MessageBody: JSON.stringify(task),
            MessageGroupId: task.priority === 'high' ? 'high-priority' : 'normal',
            MessageDeduplicationId: `${task.signalId}-${task.targetBotId}`,
            MessageAttributes: {
              'TaskType': { StringValue: 'bot-execution', DataType: 'String' },
              'Priority': { StringValue: task.priority, DataType: 'String' },
              'SignalId': { StringValue: task.signalId, DataType: 'String' }
            }
          });
          
          return this.sqsClient.send(command);
        });

        await Promise.all(promises);
      }

      console.log(`📤 Queued ${tasks.length} bot execution tasks to SQS`);
    } catch (error) {
      console.error('Error queueing tasks to SQS:', error);
    }
  }

  /**
   * Extract bot ID from webhook data
   */
  private extractBotId(webhookData: any): number | null {
    // Check common locations for bot ID
    if (webhookData.botId) return parseInt(webhookData.botId);
    if (webhookData.bot_id) return parseInt(webhookData.bot_id);
    if (webhookData.strategy?.bot_id) return parseInt(webhookData.strategy.bot_id);
    
    return null; // Will default to bot 1
  }

  /**
   * Log webhook event asynchronously
   */
  private async logWebhookEvent(signalId: string, webhookData: any, source: string, queuedBots: number): Promise<void> {
    try {
      await db.insert(webhookEvents).values({
        webhookId: `wh-${Date.now()}-${nanoid(6)}`,
        source,
        endpoint: '/api/async-webhook',
        method: 'POST',
        body: webhookData,
        status: 'queued',
        signalId,
        processingTimeMs: 0, // Will be updated by Lambda
        responseCode: 200,
        validated: true
      });

      console.log(`✅ Webhook logged: ${signalId} (${queuedBots} bots queued)`);
    } catch (error) {
      console.error('Error logging webhook event:', error);
    }
  }
}

// Export singleton instance
export const asyncWebhookProcessor = new AsyncWebhookProcessor();