import { db } from '../db';
import { tradingSignals, exchangeConnections, bots } from '@shared/schema';
import { eq, and } from 'drizzle-orm';
import { ExchangeService } from './exchange';
import pLimit from 'p-limit';

export interface ParallelExecutionTask {
  signalId: string;
  botId: number;
  userId: number;
  signalData: any;
}

export interface ExecutionResult {
  botId: number;
  userId: number;
  success: boolean;
  orderId?: string;
  executedPrice?: number;
  executedQuantity?: number;
  error?: string;
  executionTime: number;
  exchange?: string;
}

export class ParallelExecutionEngine {
  private exchangeService: ExchangeService;
  private concurrencyLimit: number;
  private limiter: any;

  constructor(concurrencyLimit: number = 50) {
    this.exchangeService = ExchangeService.getInstance();
    this.concurrencyLimit = concurrencyLimit;
    this.limiter = pLimit(concurrencyLimit);
  }

  /**
   * Execute signal across multiple bots in parallel
   */
  async executeSignalParallel(tasks: ParallelExecutionTask[]): Promise<ExecutionResult[]> {
    console.log(`🚀 Starting parallel execution for ${tasks.length} bots (concurrency: ${this.concurrencyLimit})`);
    
    const startTime = performance.now();
    
    // Execute all tasks in parallel with concurrency limit
    const results = await Promise.allSettled(
      tasks.map(task => 
        this.limiter(() => this.executeSingleBotSignal(task))
      )
    );

    const executionResults: ExecutionResult[] = results.map((result, index) => {
      const task = tasks[index];
      
      if (result.status === 'fulfilled') {
        return result.value;
      } else {
        return {
          botId: task.botId,
          userId: task.userId,
          success: false,
          error: result.reason?.message || 'Execution failed',
          executionTime: 0
        };
      }
    });

    const totalTime = performance.now() - startTime;
    const successCount = executionResults.filter(r => r.success).length;
    
    console.log(`✅ Parallel execution completed: ${successCount}/${tasks.length} successful in ${totalTime.toFixed(1)}ms`);
    
    return executionResults;
  }

  /**
   * Execute signal for a single bot
   */
  private async executeSingleBotSignal(task: ParallelExecutionTask): Promise<ExecutionResult> {
    const startTime = performance.now();
    
    try {
      // Get bot configuration
      const bot = await this.getBotConfig(task.botId);
      if (!bot) {
        throw new Error(`Bot ${task.botId} not found`);
      }

      // Get user's exchange credentials
      const credentials = await this.getUserExchangeCredentials(task.userId);
      if (!credentials) {
        throw new Error(`No exchange credentials for user ${task.userId}`);
      }

      // Initialize exchange connection
      const exchange = await this.exchangeService.initializeExchange({
        userId: task.userId,
        exchange: credentials.exchangeId as any,
        apiKey: credentials.apiKey,
        apiSecret: credentials.apiSecret,
        passphrase: credentials.passphrase
      });

      // Execute the trade
      const orderResult = await this.executeTradeOnExchange(
        exchange,
        task.signalData,
        credentials.exchangeId
      );

      // Store signal in database
      await this.storeSignalResult(task, orderResult, true);

      return {
        botId: task.botId,
        userId: task.userId,
        success: true,
        orderId: orderResult.orderId,
        executedPrice: orderResult.price,
        executedQuantity: orderResult.quantity,
        executionTime: performance.now() - startTime,
        exchange: credentials.exchangeId
      };

    } catch (error) {
      console.error(`❌ Bot ${task.botId} execution failed:`, error);
      
      // Store failed signal
      await this.storeSignalResult(task, null, false, error.message);
      
      return {
        botId: task.botId,
        userId: task.userId,
        success: false,
        error: error.message,
        executionTime: performance.now() - startTime
      };
    }
  }

  /**
   * Get bot configuration
   */
  private async getBotConfig(botId: number): Promise<any> {
    const bot = await db
      .select()
      .from(bots)
      .where(eq(bots.id, botId))
      .limit(1);
    
    return bot.length > 0 ? bot[0] : null;
  }

  /**
   * Get user's exchange credentials
   */
  private async getUserExchangeCredentials(userId: number): Promise<any> {
    const connections = await db
      .select()
      .from(exchangeConnections)
      .where(
        and(
          eq(exchangeConnections.userId, userId),
          eq(exchangeConnections.active, true)
        )
      )
      .limit(1);
    
    return connections.length > 0 ? connections[0] : null;
  }

  /**
   * Execute trade on specific exchange
   */
  private async executeTradeOnExchange(exchange: any, signalData: any, exchangeId: string): Promise<any> {
    // Use the exchange's trading methods
    if (signalData.action === 'buy') {
      return await exchange.createMarketBuyOrder(
        signalData.pair,
        signalData.quantity || 0.001, // Default small quantity
        undefined,
        undefined,
        { type: 'market' }
      );
    } else {
      return await exchange.createMarketSellOrder(
        signalData.pair,
        signalData.quantity || 0.001,
        undefined,
        undefined,
        { type: 'market' }
      );
    }
  }

  /**
   * Store signal result in database
   */
  private async storeSignalResult(
    task: ParallelExecutionTask, 
    orderResult: any, 
    success: boolean, 
    errorMessage?: string
  ): Promise<void> {
    try {
      await db.insert(tradingSignals).values({
        id: `${task.signalId}-${task.botId}`,
        botId: task.botId,
        userId: task.userId,
        source: 'tradingview',
        pair: task.signalData.pair,
        action: task.signalData.action,
        price: orderResult?.price || task.signalData.price || 0,
        quantity: orderResult?.quantity || task.signalData.quantity || 0,
        status: success ? 'executed' : 'failed',
        orderId: orderResult?.orderId,
        executedAt: success ? new Date() : null,
        errorMessage: errorMessage,
        message: task.signalData.message,
        strategy: 'copied-bot',
        interval: '1h',
        createdAt: new Date(),
        signalHash: `hash-${task.signalId}-${task.botId}`
      });
    } catch (error) {
      console.error('Error storing signal result:', error);
    }
  }
}

// Export singleton instance
export const parallelExecutionEngine = new ParallelExecutionEngine(50);