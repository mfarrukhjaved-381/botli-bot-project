/**
 * AWS SQS Webhook Message Processor for BINGBOT
 * Processes webhook messages from SQS queue with guaranteed delivery
 */

import { awsSQSService } from './aws-sqs';
import { storage } from '../storage';
import { nanoid } from 'nanoid';

export class AWSWebhookProcessor {
  private isProcessing = false;
  private processInterval: NodeJS.Timeout | null = null;
  private processingStats = {
    messagesProcessed: 0,
    messagesFailedPermanently: 0,
    averageProcessingTime: 0,
    lastProcessedAt: null as Date | null
  };

  /**
   * Start the SQS message processor
   */
  start(): void {
    if (this.isProcessing) {
      console.log('SQS webhook processor is already running');
      return;
    }

    this.isProcessing = true;
    console.log('Starting AWS SQS webhook processor...');

    // Process messages every 100ms for ultra-fast delivery
    this.processInterval = setInterval(async () => {
      try {
        await this.processQueuedMessages();
      } catch (error) {
        console.error('Error in SQS message processing cycle:', error);
      }
    }, 100);
  }

  /**
   * Stop the SQS message processor
   */
  stop(): void {
    if (this.processInterval) {
      clearInterval(this.processInterval);
      this.processInterval = null;
    }
    this.isProcessing = false;
    console.log('AWS SQS webhook processor stopped');
  }

  /**
   * Process messages from the SQS queue
   */
  private async processQueuedMessages(): Promise<void> {
    try {
      
      const messages = await awsSQSService.receiveWebhookMessages(10);
      
      if (messages.length === 0) {
        return; // No messages to process
      }

      console.log(`Processing ${messages.length} webhook messages from SQS`);

      for (const message of messages) {
        const startTime = Date.now();
        
        try {
          // Handle both string and object message bodies
          let webhookData;
          if (typeof message.body === 'string') {
            webhookData = JSON.parse(message.body);
          } else {
            webhookData = message.body;
          }
          await this.processWebhookMessage(webhookData);
          
          // Successfully processed, delete from queue
          await awsSQSService.deleteWebhookMessage(message.receiptHandle);
          
          // Update stats
          this.processingStats.messagesProcessed++;
          this.processingStats.lastProcessedAt = new Date();
          
          const processingTime = Date.now() - startTime;
          this.processingStats.averageProcessingTime = 
            (this.processingStats.averageProcessingTime + processingTime) / 2;
          
          console.log(`Successfully processed SQS message ${webhookData.messageId} in ${processingTime}ms`);
          
        } catch (error) {
          console.error('Failed to process SQS message:', error);
          
          // Check if message has exceeded retry limit
          const receiveCount = parseInt(message.attributes?.ApproximateReceiveCount || '1');
          if (receiveCount >= 3) {
            // Send to DLQ after 3 retries
            try {
              await awsSQSService.sendToDLQ(JSON.parse(message.body), `Processing failed after ${receiveCount} attempts: ${error.message}`);
              await awsSQSService.deleteWebhookMessage(message.receiptHandle);
              this.processingStats.messagesFailedPermanently++;
              console.log(`Message sent to DLQ after ${receiveCount} failed attempts`);
            } catch (dlqError) {
              console.error('Failed to send message to DLQ:', dlqError);
            }
          }
          // If not at retry limit, message will be retried automatically by SQS
        }
      }
    } catch (error) {
      console.error('Error receiving messages from SQS:', error);
    }
  }

  /**
   * Process an individual webhook message
   */
  private async processWebhookMessage(webhookData: any): Promise<void> {
    let bot;
    let botId;

    // Skip test webhook keys that don't exist in production
    if (webhookData.webhookKey && (
      webhookData.webhookKey.includes('test-') || 
      webhookData.webhookKey.includes('test_') ||
      webhookData.webhookKey === 'test-webhook-key' ||
      webhookData.webhookKey === 'test-key-2' ||
      webhookData.webhookKey === 'test-key-3' ||
      webhookData.webhookKey.startsWith('test') ||
      webhookData.webhookKey.includes('mock') ||
      webhookData.webhookKey.includes('demo')
    )) {
      console.log(`Skipping test webhook key: ${webhookData.webhookKey}`);
      return;
    }

    // Handle both old format (botId) and new Lambda format (webhookKey)
    if (webhookData.webhookKey) {
      // New Lambda format - lookup bot by webhook key
      bot = await storage.getBotByWebhookKey(webhookData.webhookKey);
      if (!bot) {
        console.warn(`Bot with webhook key ${webhookData.webhookKey} not found - skipping message`);
        return;
      }
      botId = bot.id;
    } else if (webhookData.botId) {
      // Old format - lookup bot by ID
      botId = webhookData.botId;
      bot = await storage.getBot(botId);
      if (!bot) {
        console.warn(`Bot ${botId} not found - skipping message`);
        return;
      }
    } else {
      console.warn('Webhook message missing both botId and webhookKey - skipping');
      return;
    }

    const {
      messageId,
      signalData,
      timestamp,
      source,
      webhookReceivedTime,
      webhookData: nestedWebhookData
    } = webhookData;

    // Extract signal data from nested webhookData if present (Lambda format)
    const actualSignalData = nestedWebhookData || signalData || {};

    // Enhanced webhook data parsing for accuracy
    const parseWebhookData = (data: any) => {
      // Handle TradingView format
      if (data.symbol || data.ticker) {
        const symbol = data.symbol || data.ticker;
        return {
          pair: symbol,
          formattedPair: symbol.includes('/') ? symbol : `${symbol.slice(0, -4)}/${symbol.slice(-4)}`,
          action: data.action || data.side || 'buy',
          price: data.price || data.close || 0,
          strategy: data.strategy || 'tradingview',
          interval: data.interval || data.timeframe || '1h'
        };
      }
      
      // Handle generic format
      return {
        pair: data.pair || bot.config?.pair || 'BTCUSDT',
        formattedPair: data.formattedPair || data.pair || bot.config?.pair || 'BTC/USDT',
        action: data.action || 'buy',
        price: data.price || 0,
        strategy: data.strategy || 'sqs_webhook',
        interval: data.interval || '1h'
      };
    };

    const parsedData = parseWebhookData(actualSignalData);
    
    // Create trading signal with accurate parsed data
    const signalId = `sqs-${Date.now()}-${nanoid(8)}`;
    const currentTime = new Date();
    
    const tradingSignal = {
      id: signalId,
      botId: botId,
      userId: bot.userId,
      source: source || 'sqs_webhook',
      pair: parsedData.pair,
      formattedPair: parsedData.formattedPair,
      action: parsedData.action,
      price: parsedData.price,
      strategy: parsedData.strategy,
      interval: parsedData.interval,
      status: 'pending',
      message: actualSignalData.message || `${parsedData.action.toUpperCase()} signal for ${parsedData.pair} via SQS`,
      botName: bot.name,
      createdAt: currentTime,
      webhookReceived: true,
      webhookReceivedAt: new Date(webhookReceivedTime || Date.now()).toISOString(),
      webhookProcessingTime: Date.now() - (webhookReceivedTime || Date.now())
    };

    // Store in database
    await storage.createTradingSignal(tradingSignal);
    
    console.log(`Created trading signal ${signalId} from SQS message ${messageId}`);
  }

  /**
   * Get processing statistics
   */
  getStats() {
    return {
      ...this.processingStats,
      isProcessing: this.isProcessing,
      hasInterval: this.processInterval !== null
    };
  }

  /**
   * Get the current status of the processor
   */
  getStatus() {
    return {
      running: this.isProcessing,
      stats: this.getStats(),
      queueInfo: {
        processingInterval: this.processInterval ? '5 seconds' : 'stopped',
        lastCheck: this.processingStats.lastProcessedAt
      }
    };
  }
}

// Export singleton instance
export const awsWebhookProcessor = new AWSWebhookProcessor();