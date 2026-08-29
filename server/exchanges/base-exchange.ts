/**
 * Base Exchange Interface and Abstract Implementation
 * 
 * This module provides the foundation for multi-exchange trading support,
 * defining the standard interface that all exchange implementations must follow.
 */

import { TradingPair, ExchangePair, OrderExecution, MarketData, Exchange } from "@shared/schema";

// Standard order types across all exchanges
export type OrderType = 'market' | 'limit' | 'stop' | 'stop_limit';
export type OrderSide = 'buy' | 'sell';
export type TimeInForce = 'GTC' | 'IOC' | 'FOK';

// Normalized order request format
export interface OrderRequest {
  symbol: string;           // Normalized symbol (BTC/USDT)
  side: OrderSide;
  type: OrderType;
  quantity: number;
  price?: number;           // Required for limit orders
  stopPrice?: number;       // Required for stop orders
  timeInForce?: TimeInForce;
  clientOrderId?: string;
  metadata?: {
    botId?: number;
    strategy?: string;
    signalId?: string;
  };
}

// Normalized order response format
export interface OrderResponse {
  orderId: string;
  exchangeOrderId?: string;
  clientOrderId?: string;
  symbol: string;
  side: OrderSide;
  type: OrderType;
  quantity: number;
  price?: number;
  filledQuantity: number;
  averagePrice?: number;
  status: 'pending' | 'open' | 'filled' | 'cancelled' | 'rejected' | 'expired';
  timestamp: Date;
  fees?: number;
  grossAmount?: number;
  netAmount?: number;
}

// Account balance information
export interface AccountBalance {
  asset: string;
  free: number;      // Available balance
  locked: number;    // Locked in orders
  total: number;     // Total balance
}

// Market ticker information
export interface TickerData {
  symbol: string;
  lastPrice: number;
  priceChange24h: number;
  priceChangePercent24h: number;
  volume24h: number;
  high24h: number;
  low24h: number;
  timestamp: Date;
}

// Exchange capabilities
export interface ExchangeCapabilities {
  spot: boolean;
  futures: boolean;
  margin: boolean;
  websockets: boolean;
  orderTypes: OrderType[];
  timeInForce: TimeInForce[];
  maxOrdersPerSecond: number;
  maxRequestsPerMinute: number;
}

// Exchange connection configuration
export interface ExchangeConfig {
  apiKey: string;
  apiSecret: string;
  passphrase?: string;
  sandbox?: boolean;
  timeout?: number;
  rateLimit?: {
    enabled: boolean;
    requestsPerMinute: number;
    ordersPerMinute: number;
  };
}

/**
 * Abstract base class for all exchange implementations
 */
export abstract class BaseExchange {
  protected config: ExchangeConfig;
  protected isConnected: boolean = false;
  protected lastHealthCheck: Date = new Date();

  constructor(config: ExchangeConfig) {
    this.config = config;
  }

  // Abstract methods that must be implemented by each exchange
  abstract connect(): Promise<boolean>;
  abstract disconnect(): Promise<void>;
  abstract testConnection(): Promise<boolean>;
  abstract getCapabilities(): ExchangeCapabilities;

  // Trading operations
  abstract placeOrder(request: OrderRequest): Promise<OrderResponse>;
  abstract cancelOrder(orderId: string): Promise<boolean>;
  abstract getOrder(orderId: string): Promise<OrderResponse | null>;
  abstract getOpenOrders(symbol?: string): Promise<OrderResponse[]>;

  // Account operations
  abstract getAccountBalance(): Promise<AccountBalance[]>;
  abstract getTradingFees(symbol?: string): Promise<{ maker: number; taker: number; }>;

  // Market data operations
  abstract getTicker(symbol: string): Promise<TickerData>;
  abstract getOrderBook(symbol: string, depth?: number): Promise<{
    bids: [number, number][];
    asks: [number, number][];
    timestamp: Date;
  }>;
  abstract getKlines(symbol: string, interval: string, limit?: number): Promise<{
    timestamp: Date;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
  }[]>;

  // Symbol and pair management
  abstract normalizeSymbol(exchangeSymbol: string): string;
  abstract denormalizeSymbol(normalizedSymbol: string): string;
  
  abstract getExchangeInfo(): Promise<{
    symbols: {
      symbol: string;
      baseAsset: string;
      quoteAsset: string;
      status: string;
      minOrderSize: number;
      maxOrderSize: number;
      stepSize: number;
      tickSize: number;
    }[];
  }>;

  // Health and status monitoring
  async healthCheck(): Promise<{
    connected: boolean;
    latency: number;
    lastError?: string;
  }> {
    const start = Date.now();
    try {
      const isHealthy = await this.testConnection();
      const latency = Date.now() - start;
      this.lastHealthCheck = new Date();
      
      return {
        connected: isHealthy,
        latency,
      };
    } catch (error) {
      const latency = Date.now() - start;
      return {
        connected: false,
        latency,
        lastError: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  // Utility methods
  protected generateClientOrderId(prefix: string = 'botli'): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    return `${prefix}_${timestamp}_${random}`;
  }

  protected validateOrderRequest(request: OrderRequest): void {
    if (!request.symbol) {
      throw new Error('Symbol is required');
    }
    if (!request.side) {
      throw new Error('Order side is required');
    }
    if (!request.type) {
      throw new Error('Order type is required');
    }
    if (!request.quantity || request.quantity <= 0) {
      throw new Error('Quantity must be positive');
    }
    if (request.type === 'limit' && (!request.price || request.price <= 0)) {
      throw new Error('Price is required for limit orders');
    }
    if ((request.type === 'stop' || request.type === 'stop_limit') && 
        (!request.stopPrice || request.stopPrice <= 0)) {
      throw new Error('Stop price is required for stop orders');
    }
  }

  // Rate limiting helper
  protected async rateLimitCheck(): Promise<void> {
    if (this.config.rateLimit?.enabled) {
      // Implementation would check rate limits and delay if necessary
      // This is a simplified version
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }

  // Error standardization
  protected standardizeError(error: any): Error {
    if (error instanceof Error) {
      return error;
    }
    
    // Common exchange error patterns
    const errorMessage = typeof error === 'string' ? error : 
                        error?.message || error?.msg || 'Unknown exchange error';
    
    // Map common exchange errors to standard errors
    if (errorMessage.includes('insufficient')) {
      return new Error('INSUFFICIENT_BALANCE');
    }
    if (errorMessage.includes('invalid symbol') || errorMessage.includes('not found')) {
      return new Error('INVALID_SYMBOL');
    }
    if (errorMessage.includes('rate limit') || errorMessage.includes('too many requests')) {
      return new Error('RATE_LIMIT_EXCEEDED');
    }
    if (errorMessage.includes('authentication') || errorMessage.includes('api key')) {
      return new Error('AUTHENTICATION_FAILED');
    }
    if (errorMessage.includes('order not found')) {
      return new Error('ORDER_NOT_FOUND');
    }
    
    return new Error(errorMessage);
  }

  // Getters
  abstract get exchangeName(): string;

  get isReady(): boolean {
    return this.isConnected;
  }

  get lastHealth(): Date {
    return this.lastHealthCheck;
  }
}

/**
 * Exchange factory for creating exchange instances
 */
export class ExchangeFactory {
  private static exchanges = new Map<string, typeof BaseExchange>();

  static register(name: string, exchangeClass: typeof BaseExchange): void {
    this.exchanges.set(name.toLowerCase(), exchangeClass);
  }

  static create(exchangeName: string, config: ExchangeConfig): BaseExchange {
    const ExchangeClass = this.exchanges.get(exchangeName.toLowerCase());
    if (!ExchangeClass) {
      throw new Error(`Exchange ${exchangeName} is not supported`);
    }
    return new ExchangeClass(config);
  }

  static getSupportedExchanges(): string[] {
    return [...this.exchanges.keys()];
  }
}