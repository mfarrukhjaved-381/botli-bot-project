import { storage } from '../storage';
import { db } from '../db';
import { bots, tradingSignals } from '@shared/schema';
import { eq, and, gte, desc, sql } from 'drizzle-orm';

export interface LivePerformanceMetrics {
  // Core Performance Metrics
  totalTrades: number;
  winRate: number; // Percentage of profitable trades
  profitFactor: number; // Gross profit / Gross loss
  
  // Return Metrics
  totalReturnPercent: number; // Total portfolio return %
  monthlyReturnPercent: number; // Current month return %
  avgTradeReturnPercent: number; // Average return per trade
  
  // Risk Metrics
  maxDrawdownPercent: number; // Maximum drawdown from peak
  sharpeRatio?: number; // Risk-adjusted return
  sortinoRatio?: number; // Downside risk-adjusted return
  
  // Trading Activity
  tradesThisMonth: number;
  avgTradesPerDay: number;
  daysActive: number;
  
  // Financial Data
  totalProfitLoss: number; // In USD
  largestWin: number;
  largestLoss: number;
  avgWin: number;
  avgLoss: number;
  
  // Metadata
  lastTradeDate?: Date;
  trackingStartDate: Date;
  accountSizeAtStart?: number;
  currentAccountSize?: number;
}

/**
 * Live Performance Tracker
 * Calculates real-time performance metrics for marketplace display
 */
export class LivePerformanceTracker {
  private static instance: LivePerformanceTracker;
  
  public static getInstance(): LivePerformanceTracker {
    if (!LivePerformanceTracker.instance) {
      LivePerformanceTracker.instance = new LivePerformanceTracker();
    }
    return LivePerformanceTracker.instance;
  }
  
  /**
   * Update live performance metrics for a bot after trade execution
   */
  async updateBotPerformance(botId: number, tradeData: {
    profitLoss: number;
    tradeValue: number;
    executionTime: Date;
    isWin: boolean;
    portfolioValueBefore?: number;
    portfolioValueAfter?: number;
  }): Promise<void> {
    try {
      // Get current bot data
      const bot = await storage.getBot(botId);
      if (!bot) {
        console.error(`Bot ${botId} not found for performance update`);
        return;
      }
      
      // Calculate new metrics
      const updatedMetrics = await this.calculateUpdatedMetrics(bot, tradeData);
      
      // Update bot metrics in database
      await db.update(bots)
        .set({
          metrics: updatedMetrics,
          profitLoss: (bot.profitLoss || 0) + Math.round(tradeData.profitLoss * 100), // Store in cents
          trades: (bot.trades || 0) + 1
        })
        .where(eq(bots.id, botId));
      
      console.log(`✅ PERFORMANCE: Updated metrics for bot ${botId}`);
      
      // If this is a published bot, log the update for marketplace
      if (bot.isPublished) {
        console.log(`📊 MARKETPLACE: Live metrics updated for published bot "${bot.name}"`);
      }
      
    } catch (error) {
      console.error(`❌ PERFORMANCE: Error updating bot ${botId} metrics:`, error);
    }
  }
  
  /**
   * Calculate updated performance metrics
   */
  private async calculateUpdatedMetrics(bot: any, tradeData: any): Promise<any> {
    const currentMetrics = bot.metrics || {};
    const currentTrades = bot.trades || 0;
    const currentPnL = (bot.profitLoss || 0) / 100; // Convert from cents to dollars
    
    // Get historical trade data for more accurate calculations
    const recentTrades = await this.getRecentTradeData(bot.id, 90); // Last 90 days
    
    // Calculate win rate
    const totalTrades = currentTrades + 1;
    const wins = recentTrades.filter(t => t.profitLoss > 0).length + (tradeData.isWin ? 1 : 0);
    const winRate = (wins / totalTrades) * 100;
    
    // Calculate profit factor
    const grossProfit = recentTrades
      .filter(t => t.profitLoss > 0)
      .reduce((sum, t) => sum + t.profitLoss, 0) + (tradeData.isWin ? tradeData.profitLoss : 0);
    
    const grossLoss = Math.abs(recentTrades
      .filter(t => t.profitLoss < 0)
      .reduce((sum, t) => sum + t.profitLoss, 0)) + (tradeData.isWin ? 0 : Math.abs(tradeData.profitLoss));
    
    const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : (grossProfit > 0 ? 999 : 0);
    
    // Calculate return percentage
    const totalReturnPercent = tradeData.portfolioValueBefore && tradeData.portfolioValueAfter
      ? ((tradeData.portfolioValueAfter - tradeData.portfolioValueBefore) / tradeData.portfolioValueBefore) * 100
      : currentMetrics.totalReturnPercent || 0;
    
    // Calculate drawdown (simplified)
    const maxDrawdown = Math.min(currentMetrics.maxDrawdown || 0, 
      tradeData.profitLoss < 0 ? (tradeData.profitLoss / (tradeData.portfolioValueBefore || 1000)) * 100 : 0);
    
    return {
      ...currentMetrics,
      totalTrades,
      winRate: Math.round(winRate * 100) / 100, // Round to 2 decimal places
      profitFactor: Math.round(profitFactor * 100) / 100,
      totalReturnPercent: Math.round(totalReturnPercent * 100) / 100,
      maxDrawdown: Math.round(maxDrawdown * 100) / 100,
      avgPnL: Math.round(((currentPnL + tradeData.profitLoss) / totalTrades) * 100) / 100,
      lastUpdateDate: new Date().toISOString(),
      
      // Keep existing backtest metrics
      botBnhRatio: currentMetrics.botBnhRatio,
      sortinoRatio: currentMetrics.sortinoRatio,
      sharpeRatio: currentMetrics.sharpeRatio,
      recoveryFactor: currentMetrics.recoveryFactor,
      description: currentMetrics.description
    };
  }
  
  /**
   * Get recent trade data for calculations
   */
  private async getRecentTradeData(botId: number, days: number): Promise<any[]> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    
    try {
      // Get recent trading signals with execution data
      const signals = await db.select({
        id: tradingSignals.id,
        profitLoss: tradingSignals.profitLoss,
        executedAt: tradingSignals.executedAt,
        status: tradingSignals.status
      })
      .from(tradingSignals)
      .where(
        and(
          eq(tradingSignals.botId, botId),
          gte(tradingSignals.createdAt, cutoffDate),
          eq(tradingSignals.status, 'executed')
        )
      )
      .orderBy(desc(tradingSignals.createdAt))
      .limit(100);
      
      return signals.map(s => ({
        profitLoss: (s.profitLoss || 0) / 100, // Convert from cents to dollars
        executedAt: s.executedAt,
        status: s.status
      }));
    } catch (error) {
      console.error(`Error fetching recent trades for bot ${botId}:`, error);
      return [];
    }
  }
  
  /**
   * Get live performance metrics for marketplace display
   */
  async getLiveMetrics(botId: number): Promise<LivePerformanceMetrics | null> {
    try {
      const bot = await storage.getBot(botId);
      if (!bot) return null;
      
      const recentTrades = await this.getRecentTradeData(botId, 30); // Last 30 days
      const metrics = bot.metrics || {};
      
      return {
        totalTrades: bot.trades || 0,
        winRate: metrics.winRate || 0,
        profitFactor: metrics.profitFactor || 0,
        totalReturnPercent: metrics.totalReturnPercent || 0,
        monthlyReturnPercent: this.calculateMonthlyReturn(recentTrades),
        avgTradeReturnPercent: metrics.avgPnL || 0,
        maxDrawdownPercent: Math.abs(metrics.maxDrawdown || 0),
        sharpeRatio: metrics.sharpeRatio,
        sortinoRatio: metrics.sortinoRatio,
        tradesThisMonth: recentTrades.length,
        avgTradesPerDay: recentTrades.length / 30,
        daysActive: this.calculateActiveDays(recentTrades),
        totalProfitLoss: (bot.profitLoss || 0) / 100,
        largestWin: this.getLargestWin(recentTrades),
        largestLoss: this.getLargestLoss(recentTrades),
        avgWin: this.getAvgWin(recentTrades),
        avgLoss: this.getAvgLoss(recentTrades),
        lastTradeDate: recentTrades[0]?.executedAt,
        trackingStartDate: bot.createdAt,
        accountSizeAtStart: undefined, // Would need to be tracked separately
        currentAccountSize: undefined  // Would need current balance API call
      };
    } catch (error) {
      console.error(`Error getting live metrics for bot ${botId}:`, error);
      return null;
    }
  }
  
  private calculateMonthlyReturn(trades: any[]): number {
    const monthlyPnL = trades.reduce((sum, trade) => sum + trade.profitLoss, 0);
    // This is simplified - real monthly return would need account size baseline
    return Math.round(monthlyPnL * 100) / 100;
  }
  
  private calculateActiveDays(trades: any[]): number {
    const uniqueDays = new Set(
      trades.map(t => new Date(t.executedAt).toDateString())
    );
    return uniqueDays.size;
  }
  
  private getLargestWin(trades: any[]): number {
    return Math.max(...trades.filter(t => t.profitLoss > 0).map(t => t.profitLoss), 0);
  }
  
  private getLargestLoss(trades: any[]): number {
    return Math.min(...trades.filter(t => t.profitLoss < 0).map(t => t.profitLoss), 0);
  }
  
  private getAvgWin(trades: any[]): number {
    const wins = trades.filter(t => t.profitLoss > 0);
    return wins.length > 0 ? wins.reduce((sum, t) => sum + t.profitLoss, 0) / wins.length : 0;
  }
  
  private getAvgLoss(trades: any[]): number {
    const losses = trades.filter(t => t.profitLoss < 0);
    return losses.length > 0 ? losses.reduce((sum, t) => sum + t.profitLoss, 0) / losses.length : 0;
  }
}