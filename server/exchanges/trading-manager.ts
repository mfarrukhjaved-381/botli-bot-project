/**
 * Multi-Exchange Trading Manager
 * 
 * This module provides a unified interface for trading across multiple exchanges,
 * handling pair normalization, order routing, and execution tracking.
 * Integrates seamlessly with existing TradingView webhook signals.
 */

import { db } from "../db";
import { 
  exchanges, 
  tradingPairs, 
  exchangePairs, 
  orderExecutions, 
  exchangeConnections,
  bots,
  tradingSignals,
  Exchange,
  TradingPair,
  ExchangePair,
  OrderExecution,
  ExchangeConnection
} from "@shared/schema";
import { eq, and, sql } from "drizzle-orm";
import { BaseExchange, OrderRequest, OrderResponse, ExchangeFactory } from "./base-exchange";

// Import exchange implementations
import "./coinbase-advanced";

export interface TradingSignal {
  id: string;
  botId: number;
  userId: number;
  source: string;
  pair: string;
  action: 'buy' | 'sell';
  price?: number;
  quantity?: number;
  strategy?: string;
  metadata?: {
    signalId?: string;
    confidence?: number;
    timeframe?: string;
  };
}

export interface ExecutionResult {
  success: boolean;
  orderId?: string;
  exchangeOrderId?: string;
  executedQuantity?: number;
  executedPrice?: number;
  fees?: number;
  error?: string;
  exchange?: string;
}

export class MultiExchangeTradingManager {
  private exchanges = new Map<string, BaseExchange>();
  private pairMappings = new Map<string, Map<string, ExchangePair>>();

  constructor() {
    this.initializeExchanges();
  }

  /**
   * Initialize supported exchanges and load pair mappings
   */
  private async initializeExchanges(): Promise<void> {
    try {
      // Load exchange configurations from database
      const exchangeConfigs = await db.select().from(exchanges).where(eq(exchanges.active, true));
      
      for (const exchangeConfig of exchangeConfigs) {
        await this.loadExchange(exchangeConfig);
      }

      // Load pair mappings
      await this.loadPairMappings();
      
      console.log(`Initialized ${this.exchanges.size} exchanges`);
    } catch (error) {
      console.error('Failed to initialize exchanges:', error);
    }
  }

  /**
   * Load and connect to a specific exchange
   */
  private async loadExchange(exchangeConfig: Exchange): Promise<void> {
    try {
      // Get user connection details (for now, using a default admin connection)
      const connections = await db.select()
        .from(exchangeConnections)
        .where(and(
          eq(exchangeConnections.exchangeId, exchangeConfig.id),
          eq(exchangeConnections.status, 'active')
        ));

      for (const connection of connections) {
        const config = {
          apiKey: connection.apiKey,
          apiSecret: connection.apiSecret,
          passphrase: connection.passphrase || undefined,
          sandbox: connection.sandbox,
        };

        const exchange = ExchangeFactory.create(exchangeConfig, config);
        const isConnected = await exchange.connect();
        
        if (isConnected) {
          const exchangeKey = `${exchangeConfig.name}_${connection.userId}`;
          this.exchanges.set(exchangeKey, exchange);
          console.log(`Connected to ${exchangeConfig.displayName} for user ${connection.userId}`);
        }
      }
    } catch (error) {
      console.error(`Failed to load exchange ${exchangeConfig.name}:`, error);
    }
  }

  /**
   * Load trading pair mappings for symbol normalization
   */
  private async loadPairMappings(): Promise<void> {
    try {
      const pairs = await db.select({
        exchangeName: exchanges.name,
        normalizedSymbol: tradingPairs.symbol,
        exchangeSymbol: exchangePairs.exchangeSymbol,
        exchangePair: exchangePairs
      })
      .from(exchangePairs)
      .innerJoin(exchanges, eq(exchangePairs.exchangeId, exchanges.id))
      .innerJoin(tradingPairs, eq(exchangePairs.tradingPairId, tradingPairs.id))
      .where(eq(exchangePairs.tradingEnabled, true));

      for (const pair of pairs) {
        if (!this.pairMappings.has(pair.exchangeName)) {
          this.pairMappings.set(pair.exchangeName, new Map());
        }
        this.pairMappings.get(pair.exchangeName)!.set(pair.normalizedSymbol, pair.exchangePair);
      }

      console.log(`Loaded ${pairs.length} trading pair mappings`);
    } catch (error) {
      console.error('Failed to load pair mappings:', error);
    }
  }

  /**
   * Execute a trading signal from TradingView webhook
   */
  async executeSignal(signal: TradingSignal): Promise<ExecutionResult> {
    try {
      // Get bot configuration to determine exchange preference
      const bot = await db.select().from(bots).where(eq(bots.id, signal.botId)).limit(1);
      if (!bot.length) {
        return { success: false, error: 'Bot not found' };
      }

      const botConfig = bot[0];
      const preferredExchange = botConfig.config.exchange || 'coinbase';
      
      // Get user's exchange connection
      const exchangeKey = `${preferredExchange}_${signal.userId}`;
      const exchange = this.exchanges.get(exchangeKey);
      
      if (!exchange) {
        return { 
          success: false, 
          error: `No active connection to ${preferredExchange} for user ${signal.userId}` 
        };
      }

      // Normalize the trading pair
      const normalizedPair = this.normalizePair(signal.pair);
      const exchangePair = this.pairMappings.get(preferredExchange)?.get(normalizedPair);
      
      if (!exchangePair) {
        return { 
          success: false, 
          error: `Trading pair ${normalizedPair} not available on ${preferredExchange}` 
        };
      }

      // Calculate order quantity based on bot configuration
      const quantity = await this.calculateOrderQuantity(botConfig, signal, exchangePair);
      if (!quantity) {
        return { success: false, error: 'Unable to calculate order quantity' };
      }

      // Create order request
      const orderRequest: OrderRequest = {
        symbol: normalizedPair,
        side: signal.action,
        type: this.determineOrderType(botConfig, signal),
        quantity,
        price: signal.price,
        clientOrderId: `${signal.id}_${Date.now()}`,
        metadata: {
          botId: signal.botId,
          strategy: signal.strategy,
          signalId: signal.id,
        }
      };

      // Execute the order
      const orderResponse = await exchange.placeOrder(orderRequest);
      
      // Store execution record
      await this.storeExecution(signal, orderRequest, orderResponse, exchangePair, preferredExchange);
      
      // Update trading signal status
      await db.update(tradingSignals)
        .set({
          status: 'executed',
          executedAt: new Date(),
          exchangeOrderId: orderResponse.exchangeOrderId,
          exchangeName: preferredExchange,
          apiSignalSent: true,
          apiSignalSentAt: new Date(),
          exchangeConfirmed: orderResponse.status === 'filled',
          exchangeConfirmedAt: orderResponse.status === 'filled' ? new Date() : undefined,
        })
        .where(eq(tradingSignals.id, signal.id));

      return {
        success: true,
        orderId: orderResponse.orderId,
        exchangeOrderId: orderResponse.exchangeOrderId,
        executedQuantity: orderResponse.filledQuantity,
        executedPrice: orderResponse.averagePrice,
        fees: orderResponse.fees,
        exchange: preferredExchange,
      };

    } catch (error) {
      console.error('Signal execution failed:', error);
      
      // Update signal with error
      await db.update(tradingSignals)
        .set({
          status: 'failed',
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
        })
        .where(eq(tradingSignals.id, signal.id));

      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  /**
   * Normalize trading pair format (BTC/USD, BTCUSD, BTC-USD -> BTC/USD)
   */
  private normalizePair(pair: string): string {
    // Remove common separators and add standard separator
    const cleanPair = pair.replace(/[-_]/g, '').toUpperCase();
    
    // Common pair patterns
    const patterns = [
      /^(BTC|ETH|LTC|BCH|XRP|ADA|DOT|LINK|UNI|AAVE|SOL|MATIC|AVAX|ATOM|ALGO|XLM|VET|FIL|THETA|TRX|EOS|IOTA|NEO|DASH|ZEC|XMR|ETC|BSV|QTUM|OMG|ZRX|BAT|REP|MANA|GNT|KNC|LOOM|CVC|DNT|STORJ|USDC|TUSD|PAX|BUSD|HUSD|USDT|DAI|FDUSD|WBTC|WETH|STETH|RETH|FRAX|LUSD|SUSD|USDD|USDP|GUSD|CUSD|USDN|UST|FRAXBP|MIM)(USD|USDT|USDC|EUR|GBP|JPY|BTC|ETH)$/,
    ];

    for (const pattern of patterns) {
      const match = cleanPair.match(pattern);
      if (match) {
        return `${match[1]}/${match[2]}`;
      }
    }

    // If no pattern matches, try to split common pairs
    if (cleanPair.endsWith('USDT')) {
      return `${cleanPair.slice(0, -4)}/USDT`;
    }
    if (cleanPair.endsWith('USDC')) {
      return `${cleanPair.slice(0, -4)}/USDC`;
    }
    if (cleanPair.endsWith('USD')) {
      return `${cleanPair.slice(0, -3)}/USD`;
    }
    if (cleanPair.endsWith('BTC')) {
      return `${cleanPair.slice(0, -3)}/BTC`;
    }
    if (cleanPair.endsWith('ETH')) {
      return `${cleanPair.slice(0, -3)}/ETH`;
    }

    // Default: assume it's already normalized or add common quote
    return pair.includes('/') ? pair.toUpperCase() : `${cleanPair}/USDT`;
  }

  /**
   * Calculate order quantity based on bot configuration and signal
   */
  private async calculateOrderQuantity(
    bot: any, 
    signal: TradingSignal, 
    exchangePair: ExchangePair
  ): Promise<number | null> {
    try {
      const config = bot.config;
      
      // If quantity is provided in signal, use it
      if (signal.quantity && signal.quantity > 0) {
        return Math.max(signal.quantity, exchangePair.exchangeMinOrderSize || 0);
      }

      // Calculate based on bot configuration
      if (config.investmentAmount && signal.price) {
        const baseQuantity = config.investmentAmount / signal.price;
        return Math.max(baseQuantity, exchangePair.exchangeMinOrderSize || 0);
      }

      // Use position sizing if configured
      if (config.positionSizeType && config.positionSizeValue) {
        // This would require account balance data - simplified for now
        const estimatedBalance = 1000; // Would fetch actual balance
        
        if (config.positionSizeType === 'percent') {
          const positionValue = estimatedBalance * (config.positionSizeValue / 100);
          if (signal.price) {
            return Math.max(positionValue / signal.price, exchangePair.exchangeMinOrderSize || 0);
          }
        } else if (config.positionSizeType === 'dollar') {
          if (signal.price) {
            return Math.max(config.positionSizeValue / signal.price, exchangePair.exchangeMinOrderSize || 0);
          }
        }
      }

      // Default minimum order size
      return exchangePair.exchangeMinOrderSize || 0.001;
      
    } catch (error) {
      console.error('Error calculating order quantity:', error);
      return null;
    }
  }

  /**
   * Determine order type based on bot strategy
   */
  private determineOrderType(bot: any, signal: TradingSignal): 'market' | 'limit' {
    const config = bot.config;
    
    // Strategy-based order type determination
    if (config.strategyType === 'breakout' || signal.strategy === 'breakout') {
      return 'market'; // Fast execution for breakouts
    }
    
    if (config.strategyType === 'grid' || signal.strategy === 'grid') {
      return 'limit'; // Precise pricing for grid trading
    }
    
    // Default to market orders for TradingView signals unless price is specified
    return signal.price ? 'limit' : 'market';
  }

  /**
   * Store order execution record
   */
  private async storeExecution(
    signal: TradingSignal,
    orderRequest: OrderRequest,
    orderResponse: OrderResponse,
    exchangePair: ExchangePair,
    exchangeName: string
  ): Promise<void> {
    try {
      const executionRecord = {
        orderId: orderResponse.orderId,
        exchangeOrderId: orderResponse.exchangeOrderId,
        clientOrderId: orderRequest.clientOrderId,
        exchangeId: exchangePair.exchangeId,
        tradingPairId: exchangePair.tradingPairId,
        botId: signal.botId,
        userId: signal.userId,
        side: orderRequest.side,
        type: orderRequest.type,
        quantity: orderRequest.quantity,
        price: orderRequest.price,
        filledQuantity: orderResponse.filledQuantity,
        averagePrice: orderResponse.averagePrice,
        status: orderResponse.status,
        submittedAt: new Date(),
        acknowledgedAt: orderResponse.timestamp,
        fees: orderResponse.fees,
        grossAmount: orderResponse.grossAmount,
        netAmount: orderResponse.netAmount,
        metadata: {
          signalId: signal.id,
          strategy: signal.strategy,
          confidence: signal.metadata?.confidence,
          exchangeMetadata: orderResponse,
        },
      };

      await db.insert(orderExecutions).values(executionRecord);
      
    } catch (error) {
      console.error('Failed to store execution record:', error);
    }
  }

  /**
   * Get available exchanges for a user
   */
  async getAvailableExchanges(userId: number): Promise<{
    exchange: string;
    displayName: string;
    connected: boolean;
    pairs: string[];
  }[]> {
    try {
      const userConnections = await db.select({
        exchangeName: exchanges.name,
        displayName: exchanges.displayName,
        status: exchangeConnections.status,
      })
      .from(exchangeConnections)
      .innerJoin(exchanges, eq(exchangeConnections.exchangeId, exchanges.id))
      .where(eq(exchangeConnections.userId, userId));

      const results = [];
      for (const connection of userConnections) {
        const exchangeKey = `${connection.exchangeName}_${userId}`;
        const isConnected = this.exchanges.has(exchangeKey);
        const pairs = this.pairMappings.get(connection.exchangeName) || new Map();
        
        results.push({
          exchange: connection.exchangeName,
          displayName: connection.displayName,
          connected: isConnected,
          pairs: [...pairs.keys()],
        });
      }

      return results;
    } catch (error) {
      console.error('Error getting available exchanges:', error);
      return [];
    }
  }

  /**
   * Get order status and execution details
   */
  async getOrderStatus(orderId: string): Promise<OrderExecution | null> {
    try {
      const execution = await db.select()
        .from(orderExecutions)
        .where(eq(orderExecutions.orderId, orderId))
        .limit(1);

      return execution[0] || null;
    } catch (error) {
      console.error('Error getting order status:', error);
      return null;
    }
  }

  /**
   * Process TradingView webhook signal
   * This integrates with your existing webhook processing
   */
  async processTradingViewSignal(webhookData: any, botId: number, userId: number): Promise<ExecutionResult> {
    try {
      // Convert webhook data to standardized signal format
      const signal: TradingSignal = {
        id: `tv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        botId,
        userId,
        source: 'tradingview',
        pair: webhookData.ticker || webhookData.pair || webhookData.symbol || 'BTC/USD',
        action: webhookData.strategy?.order?.action?.toLowerCase() || 'buy',
        price: webhookData.close || webhookData.price,
        strategy: webhookData.strategy?.strategy || 'trend',
        metadata: {
          signalId: webhookData.passphrase,
          confidence: webhookData.strategy?.confidence,
          timeframe: webhookData.interval,
        }
      };

      // Execute the signal
      return await this.executeSignal(signal);
      
    } catch (error) {
      console.error('Error processing TradingView signal:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }
}

// Export singleton instance
export const tradingManager = new MultiExchangeTradingManager();