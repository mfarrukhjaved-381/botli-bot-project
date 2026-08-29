import { ExchangeCredentials } from '@shared/schema';
import { ExchangeFactory, ExchangeConfig } from '../exchanges/base-exchange';

// Import exchange classes to ensure they're registered
import '../exchanges/coinbase-advanced';
import '../exchanges/kraken-exchange';
import '../exchanges/bitstamp-exchange';
import '../exchanges/gemini-exchange';

// Define log function directly since vite import may not be available
const log = (message: string, category?: string) => {
  console.log(`[${category?.toUpperCase() || 'EXCHANGE'}] ${message}`);
};

// Create a type for supported exchanges (CFTC-compliant only)
export type SupportedExchange = 'coinbase' | 'kraken' | 'bitstamp' | 'gemini';

// Interface for balance information
export interface BalanceInfo {
  total: Record<string, number | undefined>;
  free: Record<string, number | undefined>;
  used: Record<string, number | undefined>;
}

// Interface for market information
export interface MarketInfo {
  symbol: string;
  base: string;
  quote: string;
  active: boolean;
  precision: {
    price: number;
    amount: number;
  };
  limits: {
    amount: {
      min: number;
      max: number;
    };
    price: {
      min: number;
      max: number;
    };
    cost: {
      min: number;
      max: number;
    };
  };
}

/**
 * ExchangeService handles all interactions with cryptocurrency exchanges
 * via custom exchange implementations.
 */
export class ExchangeService {
  private static instance: ExchangeService;
  private exchanges: Map<string, any> = new Map();
  private marketsCache: Map<string, { data: any, timestamp: number }> = new Map();
  private tickerCache: Map<string, { data: any, timestamp: number }> = new Map();
  
  // Cache expiration times
  private MARKETS_CACHE_TTL = 5 * 60 * 1000; // 5 minutes
  private TICKER_CACHE_TTL = 10 * 1000; // 10 seconds

  private constructor() {
    // Setup periodic cache cleanup to prevent memory leaks
    setInterval(() => this.cleanupCache(), 15 * 60 * 1000); // Run every 15 minutes
  }

  public static getInstance(): ExchangeService {
    if (!ExchangeService.instance) {
      ExchangeService.instance = new ExchangeService();
    }
    return ExchangeService.instance;
  }
  
  /**
   * Cleanup expired cache entries to prevent memory leaks
   */
  private cleanupCache(): void {
    const now = Date.now();
    
    // Clean markets cache using Array.from to avoid iterator issues
    [...this.marketsCache.entries()].forEach(([key, cache]) => {
      if (now - cache.timestamp > this.MARKETS_CACHE_TTL) {
        this.marketsCache.delete(key);
      }
    });
    
    // Clean ticker cache using Array.from to avoid iterator issues
    [...this.tickerCache.entries()].forEach(([key, cache]) => {
      if (now - cache.timestamp > this.TICKER_CACHE_TTL) {
        this.tickerCache.delete(key);
      }
    });
    
    log(`Cache cleanup complete. Markets cache: ${this.marketsCache.size}, Ticker cache: ${this.tickerCache.size}`, 'exchange');
  }

  /**
   * Initialize an exchange connection with credentials
   * @param credentials The exchange credentials
   * @returns The exchange instance
   */
  public async initializeExchange(credentials: ExchangeCredentials): Promise<any> {
    try {
      const exchangeId = credentials.exchange.toLowerCase() as SupportedExchange;
      const uniqueKey = `${credentials.userId}-${exchangeId}`;

      // Check if exchange is already initialized
      if (this.exchanges.has(uniqueKey)) {
        const exchange = this.exchanges.get(uniqueKey)!;
        // Fast authentication check without full market reload
        try {
          // Just check connectivity without expensive operations
          const isConnected = await exchange.testConnection();
          if (isConnected) {
            return exchange;
          }
          throw new Error('Connection test failed');
        } catch (e) {
          // Connection might be stale or expired, remove and recreate
          this.exchanges.delete(uniqueKey);
          log(`Removed stale exchange connection for ${exchangeId}`, 'exchange');
        }
      }

      // Validate exchange is supported
      if (!['coinbase', 'kraken', 'bitstamp', 'gemini'].includes(exchangeId)) {
        throw new Error(`Exchange ${exchangeId} is not supported`);
      }

      // Create our custom exchange implementation using the factory
      const exchangeConfig: ExchangeConfig = {
        apiKey: credentials.apiKey,
        apiSecret: credentials.apiSecret,
        passphrase: credentials.passphrase || undefined,
        sandbox: credentials.sandbox || false,
      };
      
      const customExchange = ExchangeFactory.create(exchangeId, exchangeConfig);
      await customExchange.connect();
      
      // Use our custom exchange implementation
      this.exchanges.set(uniqueKey, customExchange);
      log(`Successfully connected to ${exchangeId} using custom exchange class for user ${credentials.userId}`, 'exchange');
      
      // Use cached markets if available instead of loading every time
      const cacheKey = `markets-${exchangeId}`;
      if (!this.marketsCache.has(cacheKey)) {
        // Load markets in the background to avoid blocking
        this.loadMarketsInBackground(customExchange, cacheKey);
      }
      
      log(`Successfully connected to ${exchangeId} for user ${credentials.userId}`, 'exchange');
      return customExchange;
    } catch (error: any) {
      log(`Failed to initialize exchange: ${error.message}`, 'exchange');
      throw new Error(`Failed to connect to exchange: ${error.message}`);
    }
  }
  
  /**
   * Load markets in the background to avoid blocking the main thread
   */
  private async loadMarketsInBackground(exchange: any, cacheKey: string): Promise<void> {
    try {
      const markets = await exchange.getExchangeInfo();
      this.marketsCache.set(cacheKey, {
        data: markets,
        timestamp: Date.now()
      });
      log(`Markets loaded and cached for ${exchange.exchangeName}`, 'exchange');
    } catch (error) {
      log(`Background market loading failed: ${error}`, 'exchange');
      // Don't throw - this is a background operation
    }
  }

  /**
   * Get account balance information from an exchange
   * @param credentials The exchange credentials
   * @returns Balance information
   */
  public async getBalance(credentials: ExchangeCredentials): Promise<BalanceInfo> {
    try {
      const exchange = await this.initializeExchange(credentials);
      const balance = await exchange.fetchBalance();
      
      // Convert ccxt balance to our BalanceInfo type
      const convertBalanceToRecord = (balanceObj: any): Record<string, number | undefined> => {
        if (!balanceObj) return {};
        
        const result: Record<string, number | undefined> = {};
        
        // Copy properties that are numbers from the balance object
        for (const key in balanceObj) {
          if (typeof balanceObj[key] === 'number') {
            result[key] = balanceObj[key];
          }
        }
        
        return result;
      };
      
      return {
        total: convertBalanceToRecord(balance.total),
        free: convertBalanceToRecord(balance.free),
        used: convertBalanceToRecord(balance.used),
      };
    } catch (error: any) {
      log(`Failed to fetch balance: ${error.message}`, 'exchange');
      throw new Error(`Failed to fetch balance: ${error.message}`);
    }
  }

  /**
   * Get comprehensive account information for dashboard display
   * @param credentials The exchange credentials
   * @param tradingPair The trading pair for specific asset balance (e.g., 'ETH/USDC' to get ETH balance)
   * @returns Account information including balance, open orders, and portfolio allocation
   */
  public async getAccountInfo(credentials: ExchangeCredentials, tradingPair?: string): Promise<any> {
    try {
      const exchange = await this.initializeExchange(credentials);
      
      // Get balance information
      const balance = await exchange.fetchBalance();
      
      // Get open orders
      let openOrders = 0;
      try {
        const orders = await exchange.fetchOpenOrders();
        openOrders = orders ? orders.length : 0;
      } catch (error) {
        log(`Could not fetch open orders: ${error}`, 'exchange');
        // Continue without open orders data
      }
      
      // Calculate portfolio allocation and available balance
      let availableBalance = 0;
      let totalBalance = 0;
      const portfolioAllocation: Record<string, number> = {};
      
      if (balance && balance.total) {
        // Get USD and USDC balances separately
        const usdBalance = balance.total['USD'] || 0;
        const usdcBalance = balance.total['USDC'] || 0;
        availableBalance = balance.free['USD'] || 0;
        const availableUsdcBalance = balance.free['USDC'] || 0;
        
        // Calculate total portfolio value in USD (treating USDC as equivalent to USD)
        let totalValue = usdBalance + usdcBalance;
        
        // Add other asset values (simplified - in real implementation would need current prices)
        for (const [asset, amount] of Object.entries(balance.total)) {
          if (asset !== 'USD' && asset !== 'USDC' && asset !== 'USDT' && typeof amount === 'number' && amount > 0) {
            // For now, just track the asset without conversion to USD
            // In a full implementation, we'd fetch current prices and convert
            const percentage = (amount / (totalValue + amount)) * 100;
            if (percentage > 0.1) { // Only show assets > 0.1%
              portfolioAllocation[asset] = percentage;
            }
          }
        }
        
        // Calculate USD and USDC percentages
        if (usdBalance > 0) {
          portfolioAllocation['USD'] = (usdBalance / (totalValue || 1)) * 100;
        }
        if (usdcBalance > 0) {
          portfolioAllocation['USDC'] = (usdcBalance / (totalValue || 1)) * 100;
        }
        
        totalBalance = usdBalance; // Keep USD as primary balance
      }

      // Get trading pair specific balance (e.g., ETH for ETH/USDC)
      let tradingPairBalance = null;
      if (tradingPair && balance) {
        const baseAsset = tradingPair.split('/')[0]; // Extract base asset (ETH from ETH/USDC)
        if (baseAsset && balance.total?.[baseAsset] !== undefined) {
          tradingPairBalance = {
            asset: baseAsset,
            available: balance.free?.[baseAsset] || 0,
            total: balance.total?.[baseAsset] || 0,
            currency: baseAsset
          };
        }
      }

      // Get trading fees
      let tradingFees = { maker: 0, taker: 0 };
      try {
        const feeStructure = await exchange.fetchTradingFees();
        if (feeStructure && feeStructure.trading) {
          tradingFees = {
            maker: feeStructure.trading.maker || 0,
            taker: feeStructure.trading.taker || 0
          };
        }
      } catch (error) {
        log(`Could not fetch trading fees: ${error}`, 'exchange');
        // Default Coinbase Advanced fees if fetch fails
        if (credentials.exchange === 'coinbase') {
          tradingFees = { maker: 0.005, taker: 0.005 }; // 0.5%
        }
      }
      
      return {
        balance: {
          available: availableBalance,
          total: totalBalance,
          currency: 'USD'
        },
        usdcBalance: {
          available: balance?.free?.['USDC'] || 0,
          total: balance?.total?.['USDC'] || 0,
          currency: 'USDC'
        },
        tradingPairBalance,
        tradingFees,
        openOrders,
        portfolioAllocation,
        lastUpdate: new Date().toISOString()
      };
      
    } catch (error: any) {
      log(`Failed to fetch account info: ${error.message}`, 'exchange');
      throw new Error(`Failed to fetch account information: ${error.message}`);
    }
  }

  /**
   * Get available markets from an exchange
   * @param credentials The exchange credentials
   * @returns List of markets
   */
  public async getMarkets(credentials: ExchangeCredentials): Promise<MarketInfo[]> {
    try {
      const exchange = await this.initializeExchange(credentials);
      const exchangeId = credentials.exchange.toLowerCase();
      const cacheKey = `markets-${exchangeId}`;
      
      // Check if we have cached markets
      const cachedMarkets = this.marketsCache.get(cacheKey);
      if (cachedMarkets && (Date.now() - cachedMarkets.timestamp) < this.MARKETS_CACHE_TTL) {
        log(`Using cached markets for ${exchangeId}`, 'exchange');
        const markets = cachedMarkets.data;
        
        if (!markets) {
          throw new Error('No cached markets available');
        }
        
        return this.formatMarkets(markets);
      }
      
      // If no cache or expired, get fresh data
      const markets = exchange.markets;
      
      if (!markets) {
        throw new Error('No markets available');
      }
      
      // Cache the markets
      this.marketsCache.set(cacheKey, {
        data: markets,
        timestamp: Date.now()
      });
      
      return this.formatMarkets(markets);
    } catch (error: any) {
      log(`Failed to fetch markets: ${error.message}`, 'exchange');
      throw new Error(`Failed to fetch markets: ${error.message}`);
    }
  }
  
  /**
   * Format markets data into a consistent format
   * @param markets The raw markets data from CCXT
   * @returns Formatted markets data
   */
  private formatMarkets(markets: any): MarketInfo[] {
    return Object.values(markets).map((market: any) => {
      // Type assertion to help TypeScript
      return {
        symbol: market.symbol || '',
        base: market.base || '',
        quote: market.quote || '',
        active: market.active || false,
        precision: {
          price: (market.precision && typeof market.precision.price === 'number') ? market.precision.price : 8,
          amount: (market.precision && typeof market.precision.amount === 'number') ? market.precision.amount : 8,
        },
        limits: {
          amount: {
            min: (market.limits && market.limits.amount && typeof market.limits.amount.min === 'number') ? market.limits.amount.min : 0,
            max: (market.limits && market.limits.amount && typeof market.limits.amount.max === 'number') ? market.limits.amount.max : Number.POSITIVE_INFINITY,
          },
          price: {
            min: (market.limits && market.limits.price && typeof market.limits.price.min === 'number') ? market.limits.price.min : 0,
            max: (market.limits && market.limits.price && typeof market.limits.price.max === 'number') ? market.limits.price.max : Number.POSITIVE_INFINITY,
          },
          cost: {
            min: (market.limits && market.limits.cost && typeof market.limits.cost.min === 'number') ? market.limits.cost.min : 0,
            max: (market.limits && market.limits.cost && typeof market.limits.cost.max === 'number') ? market.limits.cost.max : Number.POSITIVE_INFINITY,
          },
        },
      };
    });
  }

  /**
   * Get ticker information for a specific symbol
   * @param credentials The exchange credentials
   * @param symbol The trading pair symbol (e.g., 'BTC/USDT')
   * @returns Ticker information
   */
  public async getTicker(credentials: ExchangeCredentials, symbol: string): Promise<any> {
    try {
      const exchange = await this.initializeExchange(credentials);
      const cacheKey = `ticker-${credentials.exchange.toLowerCase()}-${symbol}`;
      
      // Check if we have a recent cached ticker
      const cachedTicker = this.tickerCache.get(cacheKey);
      if (cachedTicker && (Date.now() - cachedTicker.timestamp) < this.TICKER_CACHE_TTL) {
        return cachedTicker.data;
      }
      
      // Get fresh ticker data
      const ticker = await exchange.fetchTicker(symbol);
      
      // Cache the ticker data
      this.tickerCache.set(cacheKey, {
        data: ticker,
        timestamp: Date.now()
      });
      
      return ticker;
    } catch (error: any) {
      log(`Failed to fetch ticker for ${symbol}: ${error.message}`, 'exchange');
      throw new Error(`Failed to fetch ticker: ${error.message}`);
    }
  }

  /**
   * Create a market buy order with bot-specific messaging
   * @param credentials The exchange credentials
   * @param symbol The trading pair symbol
   * @param amount The amount to buy
   * @param botId The ID of the bot placing the order
   * @param botName The name of the bot placing the order
   * @param portfolioAllocation The portfolio allocation percentage (e.g., 40)
   * @returns Order information
   */
  public async createMarketBuyOrder(
    credentials: ExchangeCredentials, 
    symbol: string, 
    amount: number, 
    botId?: number, 
    botName?: string,
    portfolioAllocation?: number
  ): Promise<any> {
    try {
      const exchange = await this.initializeExchange(credentials);
      
      // Create bot-specific order parameters for Coinbase
      const orderParams: any = {
        symbol,
        amount,
        type: 'market',
        side: 'buy'
      };
      
      // Add bot-specific client order ID for tracking with portfolio allocation
      if (botId && botName) {
        const allocationText = portfolioAllocation ? ` ${portfolioAllocation}%` : '';
        orderParams.client_order_id = `bot-${botId}-${botName.replace(/[^a-zA-Z0-9]/g, '')}-${portfolioAllocation || 'default'}-${Date.now()}`;
        log(`📝 BOT-SPECIFIC ORDER: ${botName} (ID: ${botId}) placing BUY order for ${symbol} - Amount: ${amount}${allocationText}`, 'exchange');
      }
      
      return await exchange.createMarketBuyOrder(symbol, amount, undefined, undefined, orderParams);
    } catch (error: any) {
      log(`Failed to create market buy order: ${error.message}`, 'exchange');
      throw new Error(`Failed to create market buy order: ${error.message}`);
    }
  }

  /**
   * Create a market sell order with bot-specific messaging
   * @param credentials The exchange credentials
   * @param symbol The trading pair symbol
   * @param amount The amount to sell
   * @param botId The ID of the bot placing the order
   * @param botName The name of the bot placing the order
   * @param portfolioAllocation The portfolio allocation percentage (e.g., 40)
   * @returns Order information
   */
  public async createMarketSellOrder(
    credentials: ExchangeCredentials, 
    symbol: string, 
    amount: number, 
    botId?: number, 
    botName?: string,
    portfolioAllocation?: number
  ): Promise<any> {
    try {
      const exchange = await this.initializeExchange(credentials);
      
      // Create bot-specific order parameters for Coinbase
      const orderParams: any = {
        symbol,
        amount,
        type: 'market',
        side: 'sell'
      };
      
      // Add bot-specific client order ID for tracking with portfolio allocation
      if (botId && botName) {
        const allocationText = portfolioAllocation ? ` ${portfolioAllocation}%` : '';
        orderParams.client_order_id = `bot-${botId}-${botName.replace(/[^a-zA-Z0-9]/g, '')}-${portfolioAllocation || 'default'}-${Date.now()}`;
        log(`📝 BOT-SPECIFIC ORDER: ${botName} (ID: ${botId}) placing SELL order for ${symbol} - Amount: ${amount}${allocationText}`, 'exchange');
      }
      
      return await exchange.createMarketSellOrder(symbol, amount, undefined, undefined, orderParams);
    } catch (error: any) {
      log(`Failed to create market sell order: ${error.message}`, 'exchange');
      throw new Error(`Failed to create market sell order: ${error.message}`);
    }
  }

  /**
   * Create a limit buy order
   * @param credentials The exchange credentials
   * @param symbol The trading pair symbol
   * @param amount The amount to buy
   * @param price The price to buy at
   * @returns Order information
   */
  public async createLimitBuyOrder(
    credentials: ExchangeCredentials, 
    symbol: string, 
    amount: number, 
    price: number
  ): Promise<any> {
    try {
      const exchange = await this.initializeExchange(credentials);
      return await exchange.createLimitBuyOrder(symbol, amount, price);
    } catch (error: any) {
      log(`Failed to create limit buy order: ${error.message}`, 'exchange');
      throw new Error(`Failed to create limit buy order: ${error.message}`);
    }
  }

  /**
   * Create a limit sell order
   * @param credentials The exchange credentials
   * @param symbol The trading pair symbol
   * @param amount The amount to sell
   * @param price The price to sell at
   * @returns Order information
   */
  public async createLimitSellOrder(
    credentials: ExchangeCredentials, 
    symbol: string, 
    amount: number, 
    price: number
  ): Promise<any> {
    try {
      const exchange = await this.initializeExchange(credentials);
      return await exchange.createLimitSellOrder(symbol, amount, price);
    } catch (error: any) {
      log(`Failed to create limit sell order: ${error.message}`, 'exchange');
      throw new Error(`Failed to create limit sell order: ${error.message}`);
    }
  }

  /**
   * Get open orders
   * @param credentials The exchange credentials
   * @param symbol The trading pair symbol (optional)
   * @returns List of open orders
   */
  public async getOpenOrders(credentials: ExchangeCredentials, symbol?: string): Promise<any[]> {
    try {
      const exchange = await this.initializeExchange(credentials);
      return await exchange.fetchOpenOrders(symbol);
    } catch (error: any) {
      log(`Failed to fetch open orders: ${error.message}`, 'exchange');
      throw new Error(`Failed to fetch open orders: ${error.message}`);
    }
  }

  /**
   * Cancel an order
   * @param credentials The exchange credentials
   * @param orderId The order ID to cancel
   * @param symbol The trading pair symbol
   * @returns Cancellation result
   */
  public async cancelOrder(credentials: ExchangeCredentials, orderId: string, symbol: string): Promise<any> {
    try {
      const exchange = await this.initializeExchange(credentials);
      return await exchange.cancelOrder(orderId, symbol);
    } catch (error: any) {
      log(`Failed to cancel order: ${error.message}`, 'exchange');
      throw new Error(`Failed to cancel order: ${error.message}`);
    }
  }

  /**
   * Get order history
   * @param credentials The exchange credentials
   * @param symbol The trading pair symbol (optional)
   * @returns List of historical orders
   */
  public async getOrderHistory(credentials: ExchangeCredentials, symbol?: string): Promise<any[]> {
    try {
      const exchange = await this.initializeExchange(credentials);
      return await exchange.fetchClosedOrders(symbol);
    } catch (error: any) {
      log(`Failed to fetch order history: ${error.message}`, 'exchange');
      throw new Error(`Failed to fetch order history: ${error.message}`);
    }
  }

  /**
   * Verify API credentials by attempting to fetch balance
   * @param credentials The exchange credentials to verify
   * @returns True if credentials are valid, false otherwise
   */
  public async verifyCredentials(credentials: ExchangeCredentials): Promise<boolean> {
    try {
      const exchange = await this.initializeExchange(credentials);
      await exchange.fetchBalance();
      return true;
    } catch (error) {
      return false;
    }
  }
}

// Export a singleton instance
export const exchangeService = ExchangeService.getInstance();