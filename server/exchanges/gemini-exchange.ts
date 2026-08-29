import { BaseExchange, ExchangeConfig, OrderRequest, OrderResponse, AccountBalance, TickerData, ExchangeCapabilities } from './base-exchange';
import crypto from 'crypto';

/**
 * Gemini Exchange Implementation
 * 
 * Implements BaseExchange for Gemini's REST API v1
 * Features: Spot trading, institutional-grade security, sandbox support
 */
export class GeminiExchange extends BaseExchange {
  private baseUrl = 'https://api.gemini.com/v1';
  private requestCount = 0;
  private lastRequest = 0;

  constructor(config: ExchangeConfig) {
    super(config);
    if (config.sandbox) {
      this.baseUrl = 'https://api.sandbox.gemini.com/v1';
    }
  }

  async connect(): Promise<boolean> {
    try {
      const isConnected = await this.testConnection();
      this.isConnected = isConnected;
      return isConnected;
    } catch (error) {
      console.error('Gemini connection failed:', error);
      this.isConnected = false;
      return false;
    }
  }

  async disconnect(): Promise<void> {
    this.isConnected = false;
  }

  get exchangeName(): string {
    return 'gemini';
  }

  async testConnection(): Promise<boolean> {
    try {
      // Test with account balance (requires authentication)
      const response = await this.makeAuthenticatedRequest('POST', '/balances');
      return Array.isArray(response);
    } catch (error) {
      return false;
    }
  }

  getCapabilities(): ExchangeCapabilities {
    return {
      spot: true,
      futures: false,
      margin: false,
      websockets: true,
      orderTypes: ['market', 'limit', 'stop_limit'],
      timeInForce: ['GTC', 'IOC', 'FOK'],
      maxOrdersPerSecond: 5,
      maxRequestsPerMinute: 1200,
    };
  }

  async placeOrder(request: OrderRequest): Promise<OrderResponse> {
    this.validateOrderRequest(request);
    await this.rateLimitCheck();

    const geminiSymbol = this.denormalizeSymbol(request.symbol);
    
    // Gemini order parameters
    const orderData: any = {
      symbol: geminiSymbol,
      amount: request.quantity.toString(),
      side: request.side,
      type: 'exchange ' + request.type, // Gemini prefixes with 'exchange'
    };

    if (request.type === 'limit' && request.price) {
      orderData.price = request.price.toString();
    }

    if (request.type === 'stop_limit' && request.stopPrice) {
      orderData.stop_price = request.stopPrice.toString();
      if (request.price) {
        orderData.price = request.price.toString();
      }
    }

    if (request.timeInForce && request.timeInForce !== 'GTC') {
      orderData.options = [request.timeInForce.toLowerCase()];
    }

    if (request.clientOrderId) {
      orderData.client_order_id = request.clientOrderId;
    }

    try {
      const response = await this.makeAuthenticatedRequest('POST', '/order/new', orderData);
      
      if (response.message) {
        throw new Error(`Gemini order failed: ${response.message}`);
      }

      return {
        orderId: response.order_id,
        clientOrderId: request.clientOrderId,
        symbol: request.symbol,
        side: request.side,
        type: request.type,
        quantity: request.quantity,
        price: request.price,
        filledQuantity: 0,
        status: 'pending',
        timestamp: new Date(response.timestamp),
        fees: 0, // Will be updated when order is filled
      };
    } catch (error: any) {
      throw new Error(`Failed to place Gemini order: ${error.message}`);
    }
  }

  async cancelOrder(orderId: string): Promise<boolean> {
    try {
      const response = await this.makeAuthenticatedRequest('POST', '/order/cancel', {
        order_id: orderId
      });
      
      return !response.message; // Success if no error message
    } catch (error) {
      return false;
    }
  }

  async getOrder(orderId: string): Promise<OrderResponse | null> {
    try {
      const response = await this.makeAuthenticatedRequest('POST', '/order/status', {
        order_id: orderId
      });
      
      if (response.message) {
        return null;
      }

      return this.formatOrderResponse(response);
    } catch (error) {
      return null;
    }
  }

  async getOpenOrders(symbol?: string): Promise<OrderResponse[]> {
    try {
      const response = await this.makeAuthenticatedRequest('POST', '/orders');
      
      if (response.message) {
        return [];
      }

      let orders = response;
      
      // Filter by symbol if specified
      if (symbol) {
        const geminiSymbol = this.denormalizeSymbol(symbol);
        orders = orders.filter((order: any) => order.symbol === geminiSymbol);
      }

      return orders.map((orderData: any) => this.formatOrderResponse(orderData));
    } catch (error) {
      return [];
    }
  }

  async getAccountBalance(): Promise<AccountBalance[]> {
    try {
      const response = await this.makeAuthenticatedRequest('POST', '/balances');
      
      if (response.message) {
        return [];
      }

      const balances: AccountBalance[] = [];
      
      for (const balance of response) {
        const amount = parseFloat(balance.amount);
        const available = parseFloat(balance.available);
        
        if (amount > 0) {
          balances.push({
            asset: balance.currency.toUpperCase(),
            free: available,
            locked: amount - available,
            total: amount,
          });
        }
      }

      return balances;
    } catch (error: any) {
      throw new Error(`Failed to fetch Gemini balance: ${error.message}`);
    }
  }

  async getTradingFees(symbol?: string): Promise<{ maker: number; taker: number; }> {
    try {
      const response = await this.makeAuthenticatedRequest('POST', '/notionalvolume');
      
      if (response.message) {
        // Return default fees if unable to fetch
        return { maker: 0.0035, taker: 0.0035 };
      }

      // Gemini fees are based on trading volume
      const volume = parseFloat(response.notional_30d_volume || '0');
      
      // Simplified fee structure (actual Gemini fees are more complex)
      if (volume > 1000000) {
        return { maker: 0.001, taker: 0.0035 };
      } else if (volume > 100000) {
        return { maker: 0.0025, taker: 0.0035 };
      } else {
        return { maker: 0.0035, taker: 0.0035 };
      }
    } catch (error) {
      return { maker: 0.0035, taker: 0.0035 };
    }
  }

  async getTicker(symbol: string): Promise<TickerData> {
    try {
      const geminiSymbol = this.denormalizeSymbol(symbol);
      const response = await this.makePublicRequest('GET', `/pubticker/${geminiSymbol}`);
      
      if (response.message) {
        throw new Error(`Gemini ticker error: ${response.message}`);
      }

      return {
        symbol,
        last: parseFloat(response.last || '0'),
        bid: parseFloat(response.bid || '0'),
        ask: parseFloat(response.ask || '0'),
        volume: parseFloat(response.volume?.USD || response.volume?.BTC || '0'),
        timestamp: new Date(),
        lastPrice: parseFloat(response.last || '0'),
        priceChange24h: 0, // Would need additional API call
        priceChangePercent24h: 0,
        volume24h: parseFloat(response.volume?.USD || response.volume?.BTC || '0'),
        high24h: 0, // Would need additional API call
        low24h: 0,
      };
    } catch (error: any) {
      throw new Error(`Failed to fetch Gemini ticker: ${error.message}`);
    }
  }

  async getOrderBook(symbol: string, depth: number = 100): Promise<{
    bids: [number, number][];
    asks: [number, number][];
    timestamp: Date;
  }> {
    try {
      const geminiSymbol = this.denormalizeSymbol(symbol);
      const params = depth > 50 ? '?limit_bids=50&limit_asks=50' : `?limit_bids=${depth}&limit_asks=${depth}`;
      const response = await this.makePublicRequest('GET', `/book/${geminiSymbol}${params}`);
      
      if (response.message) {
        throw new Error(`Gemini orderbook error: ${response.message}`);
      }

      return {
        bids: response.bids.map((bid: any) => [parseFloat(bid.price), parseFloat(bid.amount)]),
        asks: response.asks.map((ask: any) => [parseFloat(ask.price), parseFloat(ask.amount)]),
        timestamp: new Date(),
      };
    } catch (error: any) {
      throw new Error(`Failed to fetch Gemini orderbook: ${error.message}`);
    }
  }

  async getKlines(symbol: string, interval: string, limit: number = 100): Promise<{
    timestamp: Date;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
  }[]> {
    try {
      const geminiSymbol = this.denormalizeSymbol(symbol);
      const geminiInterval = this.mapInterval(interval);
      
      const response = await this.makePublicRequest('GET', `/candles/${geminiSymbol}/${geminiInterval}`);
      
      if (response.message) {
        throw new Error(`Gemini candles error: ${response.message}`);
      }

      return response.slice(-limit).map((candle: any) => ({
        timestamp: new Date(candle[0]),
        open: parseFloat(candle[1]),
        high: parseFloat(candle[2]),
        low: parseFloat(candle[3]),
        close: parseFloat(candle[4]),
        volume: parseFloat(candle[5]),
      }));
    } catch (error: any) {
      throw new Error(`Failed to fetch Gemini klines: ${error.message}`);
    }
  }

  normalizeSymbol(exchangeSymbol: string): string {
    // Convert Gemini symbols (BTCUSD, ETHUSD) to standard format (BTC/USD, ETH/USD)
    const symbolMap: { [key: string]: string } = {
      'BTCUSD': 'BTC/USD',
      'ETHUSD': 'ETH/USD',
      'BTCEUR': 'BTC/EUR',
      'ETHEUR': 'ETH/EUR',
      'BTCGBP': 'BTC/GBP',
      'ETHGBP': 'ETH/GBP',
      'BTCDAI': 'BTC/DAI',
      'ETHDAI': 'ETH/DAI',
      'BTCGUSD': 'BTC/GUSD',
      'ETHGUSD': 'ETH/GUSD',
    };
    
    const normalized = symbolMap[exchangeSymbol.toUpperCase()];
    if (normalized) return normalized;
    
    // Generic conversion for other pairs
    const upper = exchangeSymbol.toUpperCase();
    return upper.replace(/(.{3})(.{3,4})$/, '$1/$2');
  }

  denormalizeSymbol(normalizedSymbol: string): string {
    // Convert standard format (BTC/USD) to Gemini format (BTCUSD)
    const symbolMap: { [key: string]: string } = {
      'BTC/USD': 'BTCUSD',
      'ETH/USD': 'ETHUSD',
      'BTC/EUR': 'BTCEUR',
      'ETH/EUR': 'ETHEUR',
      'BTC/GBP': 'BTCGBP',
      'ETH/GBP': 'ETHGBP',
      'BTC/DAI': 'BTCDAI',
      'ETH/DAI': 'ETHDAI',
      'BTC/GUSD': 'BTCGUSD',
      'ETH/GUSD': 'ETHGUSD',
    };
    
    return symbolMap[normalizedSymbol] || normalizedSymbol.replace('/', '').toUpperCase();
  }

  async getExchangeInfo(): Promise<{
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
  }> {
    try {
      const response = await this.makePublicRequest('GET', '/symbols');
      
      if (response.message) {
        throw new Error(`Gemini symbols error: ${response.message}`);
      }

      const symbols = response.map((symbol: string) => {
        const normalized = this.normalizeSymbol(symbol);
        const [baseAsset, quoteAsset] = normalized.split('/');
        
        return {
          symbol: normalized,
          baseAsset,
          quoteAsset,
          status: 'trading',
          minOrderSize: this.getMinOrderSize(baseAsset),
          maxOrderSize: 1000000,
          stepSize: this.getStepSize(baseAsset),
          tickSize: this.getTickSize(quoteAsset),
        };
      });

      return { symbols };
    } catch (error: any) {
      throw new Error(`Failed to fetch Gemini exchange info: ${error.message}`);
    }
  }

  // Helper methods
  private async makePublicRequest(method: string, endpoint: string): Promise<any> {
    const url = `${this.baseUrl}${endpoint}`;

    const response = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return await response.json();
  }

  private async makeAuthenticatedRequest(method: string, endpoint: string, params: any = {}): Promise<any> {
    const nonce = Date.now().toString();
    const payload = {
      request: endpoint,
      nonce,
      ...params,
    };

    const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64');
    const signature = crypto.createHmac('sha384', this.config.apiSecret).update(encodedPayload).digest('hex');

    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-GEMINI-APIKEY': this.config.apiKey,
        'X-GEMINI-PAYLOAD': encodedPayload,
        'X-GEMINI-SIGNATURE': signature,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return await response.json();
  }



  private mapInterval(interval: string): string {
    const intervalMap: { [key: string]: string } = {
      '1m': '1m',
      '5m': '5m',
      '15m': '15m',
      '30m': '30m',
      '1h': '1hr',
      '6h': '6hr',
      '1d': '1day',
    };
    
    return intervalMap[interval] || '1hr'; // Default to 1 hour
  }

  private getMinOrderSize(baseAsset: string): number {
    const minSizes: { [key: string]: number } = {
      'BTC': 0.00001,
      'ETH': 0.001,
      'LTC': 0.1,
      'BCH': 0.001,
      'ZEC': 0.001,
    };
    
    return minSizes[baseAsset] || 0.00001;
  }

  private getStepSize(baseAsset: string): number {
    const stepSizes: { [key: string]: number } = {
      'BTC': 0.00000001,
      'ETH': 0.000001,
      'LTC': 0.00001,
      'BCH': 0.000001,
      'ZEC': 0.000001,
    };
    
    return stepSizes[baseAsset] || 0.00000001;
  }

  private getTickSize(quoteAsset: string): number {
    const tickSizes: { [key: string]: number } = {
      'USD': 0.01,
      'EUR': 0.01,
      'GBP': 0.01,
      'DAI': 0.01,
      'GUSD': 0.01,
      'BTC': 0.00000001,
      'ETH': 0.000001,
    };
    
    return tickSizes[quoteAsset] || 0.01;
  }

  private formatOrderResponse(orderData: any): OrderResponse {
    return {
      orderId: orderData.order_id,
      clientOrderId: orderData.client_order_id,
      symbol: this.normalizeSymbol(orderData.symbol),
      side: orderData.side,
      type: orderData.type.replace('exchange ', ''), // Remove 'exchange' prefix
      quantity: parseFloat(orderData.original_amount),
      price: parseFloat(orderData.price || '0'),
      filledQuantity: parseFloat(orderData.executed_amount || '0'),
      status: this.mapOrderStatus(orderData.is_live, orderData.is_cancelled, orderData.remaining_amount),
      timestamp: new Date(orderData.timestamp),
      fees: parseFloat(orderData.executed_amount) * parseFloat(orderData.avg_execution_price || '0') * 0.0035, // Estimate
    };
  }

  private mapOrderStatus(isLive: boolean, isCancelled: boolean, remainingAmount: string): 'pending' | 'open' | 'filled' | 'cancelled' | 'rejected' | 'expired' {
    if (isCancelled) return 'cancelled';
    if (isLive) {
      if (parseFloat(remainingAmount) === 0) return 'filled';
      return 'open';
    }
    return 'filled';
  }

  protected generateClientOrderId(): string {
    return `gemini_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

// Register the exchange with the factory
import { ExchangeFactory } from './base-exchange';
ExchangeFactory.register('gemini', GeminiExchange);