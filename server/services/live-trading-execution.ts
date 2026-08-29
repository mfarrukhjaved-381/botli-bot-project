import { ExchangeService } from './exchange';
import { storage } from '../storage';
import { log } from '../vite';
import { TradingSignal, Bot, User } from '@shared/schema';
import { tradeSnapshotService } from './trade-snapshot';

export interface TradeExecutionResult {
  success: boolean;
  orderId?: string;
  executedPrice?: number;
  executedQuantity?: number;
  executionTime?: number;
  error?: string;
  exchange?: string;
  balanceSnapshot?: any;
}

export interface ExchangeCredentials {
  userId: number;
  exchange: string;
  apiKey: string;
  apiSecret: string;
  passphrase?: string;
  sandbox?: boolean;
}

/**
 * Live Trading Execution Service
 * Handles real-time execution of trading signals on exchanges
 */
export class LiveTradingExecution {
  private static instance: LiveTradingExecution;
  private exchangeService: ExchangeService;
  
  private constructor() {
    this.exchangeService = ExchangeService.getInstance();
  }
  
  public static getInstance(): LiveTradingExecution {
    if (!LiveTradingExecution.instance) {
      LiveTradingExecution.instance = new LiveTradingExecution();
    }
    return LiveTradingExecution.instance;
  }
  
  /**
   * Execute a trading signal on the appropriate exchange
   */
  public async executeTradingSignal(signal: TradingSignal): Promise<TradeExecutionResult> {
    const startTime = Date.now();
    
    try {
      log(`🚀 LIVE TRADING: Executing signal ${signal.id} for ${signal.pair}`, 'live-trading');
      
      // Get bot configuration
      const bot = await storage.getBot(signal.botId);
      if (!bot) {
        throw new Error(`Bot ${signal.botId} not found`);
      }
      
      // Get user information
      const user = await storage.getUser(bot.userId);
      if (!user) {
        throw new Error(`User ${bot.userId} not found`);
      }
      
      // Get exchange credentials from bot config
      const credentials = await this.extractCredentialsFromBot(bot);
      if (!credentials) {
        if (bot.isPublished) {
          // This is expected behavior - marketplace bots receive webhooks but don't trade
          log(`📋 WEBHOOK LOGGED: Marketplace bot ${bot.name} received signal - no trading executed`, 'live-trading');
          return {
            success: true,
            orderId: `marketplace-${signal.id}`,
            executedPrice: 0,
            executedQuantity: 0,
            executionTime: Date.now() - startTime,
            exchange: 'marketplace',
            balanceSnapshot: null
          };
        } else {
          throw new Error(`No exchange credentials configured for copied bot ${bot.name}`);
        }
      }
      
      // Determine trading pair and normalize it
      const tradingPair = this.normalizeTradingPair(signal.pair, credentials.exchange);
      
      // Calculate order size
      const orderSize = this.calculateOrderSize(signal, bot, credentials.exchange);
      
      // Execute the trade based on signal action
      let result: any;
      
      switch (signal.action?.toLowerCase()) {
        case 'buy':
        case 'long':
          result = await this.executeBuyOrder(credentials, tradingPair, orderSize, signal);
          break;
          
        case 'sell':
        case 'short':
          result = await this.executeSellOrder(credentials, tradingPair, orderSize, signal);
          break;
          
        case 'close':
        case 'exit':
          result = await this.executeClosePosition(credentials, tradingPair, signal);
          break;
          
        default:
          throw new Error(`Unknown trading action: ${signal.action}`);
      }
      
      const executionTime = Date.now() - startTime;
      
      // Capture comprehensive trade snapshot with all exchange data
      try {
        await tradeSnapshotService.captureTradeSnapshot(
          signal,
          bot,
          result, // Complete exchange response with fees, prices, etc.
          null, // Pre-trade balance (can be added later)
          executionTime
        );
      } catch (snapshotError) {
        log(`⚠️ Trade snapshot failed: ${snapshotError}`, 'live-trading');
      }

      const tradeResult: TradeExecutionResult = {
        success: true,
        orderId: result.id,
        executedPrice: result.price || result.average,
        executedQuantity: result.amount,
        executionTime,
        exchange: credentials.exchange
      };
      
      log(`✅ LIVE TRADING: Signal ${signal.id} executed successfully in ${executionTime}ms`, 'live-trading');
      log(`   Order ID: ${result.id}`, 'live-trading');
      log(`   Price: ${result.price || result.average}`, 'live-trading');
      log(`   Quantity: ${result.amount}`, 'live-trading');
      
      return tradeResult;
      
    } catch (error: any) {
      const executionTime = Date.now() - startTime;
      
      log(`❌ LIVE TRADING: Failed to execute signal ${signal.id}: ${error.message}`, 'live-trading');
      
      return {
        success: false,
        error: error.message,
        executionTime
      };
    }
  }
  
  /**
   * Execute a buy order
   */
  private async executeBuyOrder(
    credentials: ExchangeCredentials, 
    pair: string, 
    amount: number, 
    signal: TradingSignal
  ): Promise<any> {
    if (signal.price && signal.price > 0) {
      // Use limit order if price is specified
      log(`📊 LIVE TRADING: Placing limit buy order for ${amount} ${pair} at ${signal.price}`, 'live-trading');
      return await this.exchangeService.createLimitBuyOrder(credentials, pair, amount, signal.price);
    } else {
      // Use market order for immediate execution
      log(`⚡ LIVE TRADING: Placing market buy order for ${amount} ${pair}`, 'live-trading');
      return await this.exchangeService.createMarketBuyOrder(credentials, pair, amount);
    }
  }
  
  /**
   * Execute a sell order
   */
  private async executeSellOrder(
    credentials: ExchangeCredentials, 
    pair: string, 
    amount: number, 
    signal: TradingSignal
  ): Promise<any> {
    if (signal.price && signal.price > 0) {
      // Use limit order if price is specified
      log(`📊 LIVE TRADING: Placing limit sell order for ${amount} ${pair} at ${signal.price}`, 'live-trading');
      return await this.exchangeService.createLimitSellOrder(credentials, pair, amount, signal.price);
    } else {
      // Use market order for immediate execution
      log(`⚡ LIVE TRADING: Placing market sell order for ${amount} ${pair}`, 'live-trading');
      return await this.exchangeService.createMarketSellOrder(credentials, pair, amount);
    }
  }
  
  /**
   * Execute position close order
   */
  private async executeClosePosition(
    credentials: ExchangeCredentials, 
    pair: string, 
    signal: TradingSignal
  ): Promise<any> {
    // Get current position size
    const balance = await this.exchangeService.getBalance(credentials);
    const baseCurrency = pair.split('/')[0];
    const availableAmount = balance.free[baseCurrency] || 0;
    
    if (availableAmount <= 0) {
      throw new Error(`No position to close for ${baseCurrency}`);
    }
    
    log(`🔄 LIVE TRADING: Closing position for ${availableAmount} ${pair}`, 'live-trading');
    return await this.exchangeService.createMarketSellOrder(credentials, pair, availableAmount);
  }
  
  /**
   * Extract exchange credentials from bot configuration
   * Marketplace bots receive webhooks but don't execute trades - only copied bots trade
   */
  private async extractCredentialsFromBot(bot: Bot): Promise<ExchangeCredentials | null> {
    // Marketplace bots (is_published = true) can receive webhooks but should not execute trades
    if (bot.isPublished) {
      log(`📋 MARKETPLACE BOT: Bot ${bot.name} (ID: ${bot.id}) received webhook signal - logging only, no trading`, 'live-trading');
      return null;
    }
    
    // For copied bots, check if they have API credentials in their config
    if (!bot.config?.apiKey || !bot.config?.apiSecret) {
      // Try to get credentials from exchange_credentials table
      const exchangeCredentials = await storage.getExchangeCredentials(bot.userId);
      if (exchangeCredentials.length > 0) {
        const creds = exchangeCredentials[0]; // Use first active credential
        return {
          userId: bot.userId,
          exchange: creds.exchange,
          apiKey: creds.apiKey,
          apiSecret: creds.apiSecret,
          passphrase: creds.passphrase,
          sandbox: false
        };
      }
      return null;
    }
    
    return {
      userId: bot.userId,
      exchange: bot.config.exchange || 'coinbase',
      apiKey: bot.config.apiKey,
      apiSecret: bot.config.apiSecret,
      passphrase: bot.config.passphrase,
      sandbox: bot.config.sandbox || false
    };
  }
  
  /**
   * Normalize trading pair format for different exchanges
   */
  private normalizeTradingPair(pair: string, exchange: string): string {
    // Remove common suffixes and normalize
    let normalizedPair = pair.toUpperCase();
    
    // Handle different pair formats
    if (normalizedPair.includes('USDT')) {
      normalizedPair = normalizedPair.replace('USDT', '/USDT');
    } else if (normalizedPair.includes('USDC')) {
      normalizedPair = normalizedPair.replace('USDC', '/USDC');
    } else if (normalizedPair.includes('USD')) {
      normalizedPair = normalizedPair.replace('USD', '/USD');
    } else if (normalizedPair.includes('BTC')) {
      normalizedPair = normalizedPair.replace('BTC', '/BTC');
    }
    
    // Ensure proper format
    if (!normalizedPair.includes('/')) {
      // Default to USDT pair if no quote currency specified
      normalizedPair = `${normalizedPair}/USDT`;
    }
    
    // Exchange-specific normalization
    switch (exchange.toLowerCase()) {
      case 'coinbase':
        return normalizedPair.replace('/USDT', '/USD');
      case 'kraken':
        return normalizedPair.replace('USDT', 'USD');
      default:
        return normalizedPair;
    }
  }
  
  /**
   * Calculate order size based on signal and bot configuration
   */
  private calculateOrderSize(signal: TradingSignal, bot: Bot, exchange: string): number {
    // If signal specifies quantity, use it
    if (signal.quantity && signal.quantity > 0) {
      return signal.quantity;
    }
    
    // Use bot configuration
    if (bot.config?.defaultOrderSize) {
      return bot.config.defaultOrderSize;
    }
    
    // Use percentage of available balance
    const defaultPercentage = bot.config?.riskPercentage || 5; // 5% default
    // This would need to be calculated based on available balance
    // For now, return a safe default amount
    
    return 0.001; // Small default amount for safety
  }
  
  /**
   * Get supported exchanges
   */
  public getSupportedExchanges(): string[] {
    return ['binance', 'coinbase', 'kraken', 'kucoin', 'bybit'];
  }
  
  /**
   * Validate exchange credentials
   */
  public async validateCredentials(credentials: ExchangeCredentials): Promise<boolean> {
    try {
      await this.exchangeService.getBalance(credentials);
      return true;
    } catch (error) {
      log(`❌ LIVE TRADING: Invalid credentials for ${credentials.exchange}: ${error}`, 'live-trading');
      return false;
    }
  }
}

export const liveTradingExecution = LiveTradingExecution.getInstance();