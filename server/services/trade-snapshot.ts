import { storage } from '../storage';
import { ExchangeService } from './exchange';
import { log } from '../vite';
import { TradingSignal, Bot } from '@shared/schema';

export interface TradeSnapshotData {
  // Trade Details
  botId: number;
  userId: number;
  signalId: string;
  exchange: string;
  tradingPair: string;
  action: string;
  orderId?: string;
  
  // Execution Data
  executedPrice?: number;
  executedQuantity?: number;
  executionTime?: number;
  
  // Financial Data
  tradeValue?: number;
  fees?: {
    trading?: number;
    funding?: number;
    total?: number;
    currency?: string;
  };
  
  // Profit/Loss Analysis
  realizedPnl?: number;
  unrealizedPnl?: number;
  
  // Complete Balance Snapshots
  preTradeBalance?: {
    total: Record<string, number>;
    free: Record<string, number>;
    used: Record<string, number>;
  };
  
  postTradeBalance?: {
    total: Record<string, number>;
    free: Record<string, number>;
    used: Record<string, number>;
  };
  
  // Portfolio Impact
  portfolioValueBefore?: number;
  portfolioValueAfter?: number;
  portfolioAllocationPercent?: number;
  
  // Exchange Response Data
  exchangeResponse?: any;
  
  // Processing metadata
  processingTime?: number;
  hasErrors?: boolean;
  errorDetails?: string;
}

/**
 * Trade Snapshot Service
 * Captures comprehensive exchange data for each trade execution
 */
export class TradeSnapshotService {
  private static instance: TradeSnapshotService;
  private exchangeService: ExchangeService;
  
  private constructor() {
    this.exchangeService = ExchangeService.getInstance();
  }
  
  public static getInstance(): TradeSnapshotService {
    if (!TradeSnapshotService.instance) {
      TradeSnapshotService.instance = new TradeSnapshotService();
    }
    return TradeSnapshotService.instance;
  }
  
  /**
   * Capture complete trade snapshot with all exchange data
   */
  public async captureTradeSnapshot(
    signal: TradingSignal,
    bot: Bot,
    exchangeResult: any,
    preTradeBalance: any = null,
    executionTimeMs: number = 0
  ): Promise<void> {
    const startTime = Date.now();
    
    try {
      log(`📸 SNAPSHOT: Capturing complete trade data for signal ${signal.id}`, 'trade-snapshot');
      
      // Get post-trade balance
      let postTradeBalance = null;
      try {
        // Extract credentials from bot config for balance check
        const credentials = this.extractCredentialsFromBot(bot);
        if (credentials) {
          postTradeBalance = await this.getBalanceSnapshot(credentials);
        }
      } catch (balanceError) {
        log(`⚠️ SNAPSHOT: Could not capture post-trade balance: ${balanceError}`, 'trade-snapshot');
      }
      
      // Calculate financial metrics
      const financialMetrics = this.calculateFinancialMetrics(
        exchangeResult,
        preTradeBalance,
        postTradeBalance,
        signal
      );
      
      // Create comprehensive snapshot
      const snapshotData: TradeSnapshotData = {
        botId: signal.botId,
        userId: bot.userId,
        signalId: signal.id,
        exchange: bot.config.exchange || 'unknown',
        tradingPair: signal.pair,
        action: signal.action,
        orderId: exchangeResult?.id,
        
        // Execution data
        executedPrice: exchangeResult?.price || exchangeResult?.average,
        executedQuantity: exchangeResult?.amount,
        executionTime: executionTimeMs,
        
        // Financial data
        tradeValue: financialMetrics.tradeValue,
        fees: financialMetrics.fees,
        realizedPnl: financialMetrics.realizedPnl,
        unrealizedPnl: financialMetrics.unrealizedPnl,
        
        // Balance snapshots
        preTradeBalance,
        postTradeBalance,
        
        // Portfolio metrics
        portfolioValueBefore: financialMetrics.portfolioValueBefore,
        portfolioValueAfter: financialMetrics.portfolioValueAfter,
        portfolioAllocationPercent: bot.config.maxPositionPercent,
        
        // Complete exchange response
        exchangeResponse: exchangeResult,
        
        // Processing metadata
        processingTime: Date.now() - startTime,
        hasErrors: false
      };
      
      // Store snapshot in database
      await this.storeTradeSnapshot(snapshotData);
      
      log(`✅ SNAPSHOT: Trade snapshot captured successfully for ${signal.id}`, 'trade-snapshot');
      
    } catch (error: any) {
      log(`❌ SNAPSHOT: Failed to capture trade snapshot: ${error.message}`, 'trade-snapshot');
      
      // Store error snapshot
      const errorSnapshot: TradeSnapshotData = {
        botId: signal.botId,
        userId: bot.userId,
        signalId: signal.id,
        exchange: bot.config.exchange || 'unknown',
        tradingPair: signal.pair,
        action: signal.action,
        hasErrors: true,
        errorDetails: error.message,
        processingTime: Date.now() - startTime
      };
      
      await this.storeTradeSnapshot(errorSnapshot);
    }
  }
  
  /**
   * Get balance snapshot from exchange
   */
  private async getBalanceSnapshot(credentials: any): Promise<any> {
    try {
      return await this.exchangeService.getBalance(credentials);
    } catch (error) {
      log(`Balance snapshot failed: ${error}`, 'trade-snapshot');
      return null;
    }
  }
  
  /**
   * Calculate comprehensive financial metrics
   */
  private calculateFinancialMetrics(
    exchangeResult: any,
    preBalance: any,
    postBalance: any,
    signal: TradingSignal
  ): any {
    const metrics: any = {};
    
    try {
      // Calculate trade value
      if (exchangeResult?.amount && exchangeResult?.price) {
        metrics.tradeValue = exchangeResult.amount * exchangeResult.price;
      }
      
      // Extract fees from exchange response
      if (exchangeResult?.fee) {
        metrics.fees = {
          trading: exchangeResult.fee.cost,
          currency: exchangeResult.fee.currency,
          total: exchangeResult.fee.cost
        };
      }
      
      // Calculate portfolio values (simplified)
      if (preBalance && postBalance) {
        metrics.portfolioValueBefore = this.calculatePortfolioValue(preBalance);
        metrics.portfolioValueAfter = this.calculatePortfolioValue(postBalance);
        
        // Calculate realized P&L (difference in portfolio values)
        if (metrics.portfolioValueBefore && metrics.portfolioValueAfter) {
          metrics.realizedPnl = metrics.portfolioValueAfter - metrics.portfolioValueBefore;
        }
      }
      
    } catch (error) {
      log(`Financial metrics calculation failed: ${error}`, 'trade-snapshot');
    }
    
    return metrics;
  }
  
  /**
   * Calculate total portfolio value from balance snapshot
   */
  private calculatePortfolioValue(balance: any): number {
    let totalValue = 0;
    
    try {
      if (balance?.total) {
        // Sum USD/USDT/USDC values (simplified approach)
        const usdAssets = ['USD', 'USDT', 'USDC', 'DAI'];
        for (const asset of usdAssets) {
          if (balance.total[asset]) {
            totalValue += balance.total[asset];
          }
        }
      }
    } catch (error) {
      log(`Portfolio value calculation failed: ${error}`, 'trade-snapshot');
    }
    
    return totalValue;
  }
  
  /**
   * Extract credentials from bot configuration
   */
  private extractCredentialsFromBot(bot: Bot): any {
    try {
      return {
        exchange: bot.config.exchange,
        apiKey: bot.config.apiKey,
        apiSecret: bot.config.apiSecret,
        passphrase: bot.config.passphrase,
        userId: bot.userId
      };
    } catch (error) {
      log(`Failed to extract credentials from bot: ${error}`, 'trade-snapshot');
      return null;
    }
  }
  
  /**
   * Store trade snapshot in database
   */
  private async storeTradeSnapshot(data: TradeSnapshotData): Promise<void> {
    try {
      // Use storage interface to store snapshot
      // Note: This would require adding trade snapshot methods to storage interface
      log(`💾 SNAPSHOT: Storing snapshot data for signal ${data.signalId}`, 'trade-snapshot');
      
      // For now, log the comprehensive data
      log(`📊 TRADE SNAPSHOT DATA:`, 'trade-snapshot');
      log(`   Signal: ${data.signalId}`, 'trade-snapshot');
      log(`   Exchange: ${data.exchange}`, 'trade-snapshot');
      log(`   Pair: ${data.tradingPair}`, 'trade-snapshot');
      log(`   Action: ${data.action}`, 'trade-snapshot');
      log(`   Order ID: ${data.orderId}`, 'trade-snapshot');
      log(`   Trade Value: $${data.tradeValue?.toFixed(2)}`, 'trade-snapshot');
      log(`   Fees: $${data.fees?.total?.toFixed(4)}`, 'trade-snapshot');
      log(`   Realized P&L: $${data.realizedPnl?.toFixed(2)}`, 'trade-snapshot');
      log(`   Portfolio Before: $${data.portfolioValueBefore?.toFixed(2)}`, 'trade-snapshot');
      log(`   Portfolio After: $${data.portfolioValueAfter?.toFixed(2)}`, 'trade-snapshot');
      
    } catch (error) {
      log(`Failed to store trade snapshot: ${error}`, 'trade-snapshot');
      throw error;
    }
  }
}

export const tradeSnapshotService = TradeSnapshotService.getInstance();