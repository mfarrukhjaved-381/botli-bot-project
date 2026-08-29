import { db } from "../db";
import { 
  portfolioSnapshots, 
  portfolioPerformance, 
  botPerformanceHistory,
  exchangeCredentials,
  bots,
  tradingSignals
} from "@shared/schema";
import { eq, and, desc, gte, sql } from "drizzle-orm";

interface ExchangeWrapper {
  fetchBalance(): Promise<any>;
  fetchTicker(symbol: string): Promise<any>;
  fetchTickers(symbols?: string[]): Promise<any>;
}

interface PortfolioData {
  totalValueUsd: number;
  dailyChangeUsd: number;
  dailyChangePercent: number;
  assets: {
    [symbol: string]: {
      amount: number;
      valueUsd: number;
      price: number;
    };
  };
}

interface PerformanceMetrics {
  portfolioValue: number;
  dailyChange: number;
  dailyChangePercent: number;
  botPerformance: number;
  avgBotBnhRatio: number;
  totalNetProfit: number;
}

export class PortfolioService {
  
  async getPortfolioData(userId: number): Promise<PortfolioData> {
    try {
      // Get user's exchange credentials
      const userCredentials = await db.select()
        .from(exchangeCredentials)
        .where(and(
          eq(exchangeCredentials.userId, userId),
          eq(exchangeCredentials.active, true)
        ));

      if (userCredentials.length === 0) {
        return {
          totalValueUsd: 0,
          dailyChangeUsd: 0,
          dailyChangePercent: 0,
          assets: {}
        };
      }

      let totalValueUsd = 0;
      let combinedAssets: { [symbol: string]: { amount: number; valueUsd: number; price: number } } = {};

      // Fetch balances from all connected exchanges
      for (const credentials of userCredentials) {
        try {
          const exchangeData = await this.fetchExchangePortfolio(credentials);
          totalValueUsd += exchangeData.totalValueUsd;
          
          // Combine assets from multiple exchanges
          for (const [symbol, data] of Object.entries(exchangeData.assets)) {
            if (combinedAssets[symbol]) {
              combinedAssets[symbol].amount += data.amount;
              combinedAssets[symbol].valueUsd += data.valueUsd;
              // Use average price
              combinedAssets[symbol].price = combinedAssets[symbol].valueUsd / combinedAssets[symbol].amount;
            } else {
              combinedAssets[symbol] = { ...data };
            }
          }
        } catch (error) {
          console.error(`Failed to fetch portfolio from ${credentials.exchange}:`, error);
          // Continue with other exchanges if one fails
        }
      }

      // Calculate daily change
      const yesterdayData = await this.getYesterdayPortfolioValue(userId);
      const dailyChangeUsd = totalValueUsd - yesterdayData;
      const dailyChangePercent = yesterdayData > 0 ? (dailyChangeUsd / yesterdayData) * 100 : 0;

      // Store snapshot
      await this.storePortfolioSnapshot(userId, totalValueUsd, combinedAssets);

      return {
        totalValueUsd,
        dailyChangeUsd,
        dailyChangePercent,
        assets: combinedAssets
      };

    } catch (error) {
      console.error('Error fetching portfolio data:', error);
      throw new Error('Failed to fetch portfolio data from exchanges');
    }
  }

  private async fetchExchangePortfolio(credentials: any): Promise<PortfolioData> {
    // This will use the existing exchange service to get authentic data
    const { ExchangeService } = await import('./exchange');
    const exchangeService = ExchangeService.getInstance();
    
    try {
      // Initialize exchange connection
      const exchange = await exchangeService.initializeExchange(credentials);
      
      // Fetch balance
      const balance = await exchange.fetchBalance();
      
      // Fetch current prices for assets
      const tickers = await exchange.fetchTickers();
      
      let totalValueUsd = 0;
      const assets: { [symbol: string]: { amount: number; valueUsd: number; price: number } } = {};
      
      // Calculate USD value for each asset
      for (const [symbol, data] of Object.entries(balance.total)) {
        const amount = data as number;
        if (amount > 0) {
          let priceUsd = 0;
          
          // Get USD price
          if (symbol === 'USD' || symbol === 'USDT' || symbol === 'USDC') {
            priceUsd = 1;
          } else {
            // Try to find USD pair
            const usdPair = `${symbol}/USD`;
            const usdtPair = `${symbol}/USDT`;
            const usdcPair = `${symbol}/USDC`;
            
            if (tickers[usdPair]) {
              priceUsd = tickers[usdPair].last;
            } else if (tickers[usdtPair]) {
              priceUsd = tickers[usdtPair].last;
            } else if (tickers[usdcPair]) {
              priceUsd = tickers[usdcPair].last;
            }
          }
          
          const valueUsd = amount * priceUsd;
          totalValueUsd += valueUsd;
          
          assets[symbol] = {
            amount,
            valueUsd,
            price: priceUsd
          };
        }
      }
      
      return {
        totalValueUsd,
        dailyChangeUsd: 0, // Will be calculated later
        dailyChangePercent: 0, // Will be calculated later
        assets
      };
      
    } catch (error) {
      console.error(`Exchange API error for ${credentials.exchange}:`, error);
      throw error;
    }
  }

  private async getYesterdayPortfolioValue(userId: number): Promise<number> {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(0, 0, 0, 0);

    const [result] = await db.select({
      totalValueUsd: portfolioSnapshots.totalValueUsd
    })
    .from(portfolioSnapshots)
    .where(and(
      eq(portfolioSnapshots.userId, userId),
      gte(portfolioSnapshots.timestamp, yesterday)
    ))
    .orderBy(desc(portfolioSnapshots.timestamp))
    .limit(1);

    return result?.totalValueUsd || 0;
  }

  private async storePortfolioSnapshot(userId: number, totalValueUsd: number, assets: any): Promise<void> {
    await db.insert(portfolioSnapshots).values({
      userId,
      exchange: 'combined', // Since we combine all exchanges
      totalValueUsd,
      assets
    });
  }

  async getPerformanceMetrics(userId: number): Promise<PerformanceMetrics> {
    const portfolioData = await this.getPortfolioData(userId);
    
    // Get bot performance data
    const botPnL = await this.calculateBotPerformance(userId);
    
    // Calculate average bot/BnH ratio
    const avgBotBnhRatio = await this.calculateAvgBotBnhRatio(userId);

    // Calculate total net profit from all trading signals
    const totalNetProfit = await this.calculateTotalNetProfit(userId);

    return {
      portfolioValue: portfolioData.totalValueUsd,
      dailyChange: portfolioData.dailyChangeUsd,
      dailyChangePercent: portfolioData.dailyChangePercent,
      botPerformance: botPnL,
      avgBotBnhRatio,
      totalNetProfit
    };
  }

  private async calculateBotPerformance(userId: number): Promise<number> {
    // Get all user's active bots
    const userBots = await db.select()
      .from(bots)
      .where(and(
        eq(bots.userId, userId),
        eq(bots.active, true)
      ));

    let totalPnL = 0;

    for (const bot of userBots) {
      // Sum up profit/loss from trading signals
      const [botPnL] = await db.select({
        totalPnL: sql<number>`COALESCE(SUM(${tradingSignals.profitLoss}), 0)`
      })
      .from(tradingSignals)
      .where(eq(tradingSignals.botId, bot.id));

      totalPnL += botPnL.totalPnL || 0;
    }

    return totalPnL;
  }

  private async calculateAvgBotBnhRatio(userId: number): Promise<number> {
    // Get all user's bots with metrics
    const userBots = await db.select({
      botBnhRatio: sql<number>`(${bots.metrics}->>'botBnhRatio')::numeric`
    })
    .from(bots)
    .where(and(
      eq(bots.userId, userId),
      eq(bots.active, true),
      sql`${bots.metrics}->>'botBnhRatio' IS NOT NULL`
    ));

    if (userBots.length === 0) return 0;

    const totalRatio = userBots.reduce((sum, bot) => sum + (bot.botBnhRatio || 0), 0);
    return totalRatio / userBots.length;
  }

  private async calculateTotalNetProfit(userId: number): Promise<number> {
    // Calculate total net profit from all executed trading signals
    const [result] = await db.select({
      totalProfit: sql<number>`COALESCE(SUM(${tradingSignals.profitLoss}), 0)`
    })
    .from(tradingSignals)
    .where(and(
      eq(tradingSignals.userId, userId),
      eq(tradingSignals.status, 'executed')
    ));

    return result?.totalProfit || 0;
  }

  async updateDailyPerformance(): Promise<void> {
    // This method should be called daily to update performance metrics
    const users = await db.select({ id: sql<number>`DISTINCT ${exchangeCredentials.userId}` })
      .from(exchangeCredentials)
      .where(eq(exchangeCredentials.active, true));

    for (const user of users) {
      try {
        const metrics = await this.getPerformanceMetrics(user.id);
        
        await db.insert(portfolioPerformance).values({
          userId: user.id,
          date: new Date(),
          totalValueUsd: metrics.portfolioValue,
          dailyChangeUsd: metrics.dailyChange,
          dailyChangePercent: metrics.dailyChangePercent,
          botPerformanceUsd: metrics.botPerformance
        });
      } catch (error) {
        console.error(`Failed to update performance for user ${user.id}:`, error);
      }
    }
  }
}