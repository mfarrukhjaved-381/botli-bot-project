/**
 * Coinbase Advanced Trading API Implementation
 * 
 * This module implements the BaseExchange interface for Coinbase Advanced Trading API (v3),
 * providing normalized trading operations that integrate with your existing TradingView setup.
 */

import { createHmac, createSign } from 'crypto';
import fetch from 'node-fetch';
import { 
  BaseExchange, 
  OrderRequest, 
  OrderResponse, 
  AccountBalance, 
  TickerData, 
  ExchangeCapabilities,
  ExchangeConfig,
  OrderType,
  OrderSide 
} from './base-exchange';
import { Exchange } from '@shared/schema';

export class CoinbaseAdvancedExchange extends BaseExchange {
  private baseUrl = 'https://api.coinbase.com/api/v3/brokerage';
  private requestCount = 0;
  private lastRequest = 0;

  constructor(config: ExchangeConfig) {
    super(config);
    if (config.sandbox) {
      this.baseUrl = 'https://api.coinbase.com/api/v3/brokerage'; // Coinbase uses same URL for sandbox
    }
  }

  async connect(): Promise<boolean> {
    try {
      const isConnected = await this.testConnection();
      this.isConnected = isConnected;
      return isConnected;
    } catch (error) {
      console.error('Coinbase connection failed:', error);
      this.isConnected = false;
      return false;
    }
  }

  async disconnect(): Promise<void> {
    this.isConnected = false;
  }

  get exchangeName(): string {
    return 'coinbase';
  }

  async testConnection(): Promise<boolean> {
    try {
      // Test with a simple authenticated request
      const response = await this.makeAuthenticatedRequest('GET', '/accounts');
      return response.ok;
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
      orderTypes: ['market', 'limit', 'stop', 'stop_limit'],
      timeInForce: ['GTC', 'IOC', 'FOK'],
      maxOrdersPerSecond: 10,
      maxRequestsPerMinute: 10000,
    };
  }

  async placeOrder(request: OrderRequest): Promise<OrderResponse> {
    this.validateOrderRequest(request);
    await this.rateLimitCheck();

    const coinbaseSymbol = this.denormalizeSymbol(request.symbol);
    const clientOrderId = request.clientOrderId || this.generateClientOrderId();

    // Convert to Coinbase order format
    const orderPayload: any = {
      client_order_id: clientOrderId,
      product_id: coinbaseSymbol,
      side: request.side.toUpperCase(),
      order_configuration: {}
    };

    // Configure order type
    if (request.type === 'market') {
      if (request.side === 'buy') {
        orderPayload.order_configuration.market_market_ioc = {
          quote_size: (request.quantity * (request.price || 0)).toString()
        };
      } else {
        orderPayload.order_configuration.market_market_ioc = {
          base_size: request.quantity.toString()
        };
      }
    } else if (request.type === 'limit') {
      orderPayload.order_configuration.limit_limit_gtc = {
        base_size: request.quantity.toString(),
        limit_price: request.price!.toString(),
        post_only: false
      };
    } else if (request.type === 'stop' || request.type === 'stop_limit') {
      orderPayload.order_configuration.stop_limit_stop_limit_gtc = {
        base_size: request.quantity.toString(),
        limit_price: request.price!.toString(),
        stop_price: request.stopPrice!.toString(),
        stop_direction: request.side === 'buy' ? 'STOP_DIRECTION_STOP_UP' : 'STOP_DIRECTION_STOP_DOWN'
      };
    }

    try {
      const response = await this.makeAuthenticatedRequest('POST', '/orders', orderPayload);
      
      if (!response.ok) {
        const errorData = await response.json();
        throw this.standardizeError(errorData);
      }

      const orderData = await response.json();
      
      return {
        orderId: orderData.order_id,
        exchangeOrderId: orderData.order_id,
        clientOrderId: clientOrderId,
        symbol: request.symbol,
        side: request.side,
        type: request.type,
        quantity: request.quantity,
        price: request.price,
        filledQuantity: 0,
        status: 'pending',
        timestamp: new Date(),
      };

    } catch (error) {
      throw this.standardizeError(error);
    }
  }

  async cancelOrder(orderId: string): Promise<boolean> {
    try {
      const response = await this.makeAuthenticatedRequest('POST', `/orders/batch_cancel`, {
        order_ids: [orderId]
      });

      if (!response.ok) {
        return false;
      }

      const result = await response.json();
      return result.results?.[0]?.success || false;
    } catch (error) {
      return false;
    }
  }

  async getOrder(orderId: string): Promise<OrderResponse | null> {
    try {
      const response = await this.makeAuthenticatedRequest('GET', `/orders/historical/${orderId}`);
      
      if (!response.ok) {
        return null;
      }

      const orderData = await response.json();
      const order = orderData.order;
      
      return {
        orderId: order.order_id,
        exchangeOrderId: order.order_id,
        clientOrderId: order.client_order_id,
        symbol: this.normalizeSymbol(order.product_id),
        side: order.side.toLowerCase() as OrderSide,
        type: this.mapOrderType(order.order_type),
        quantity: parseFloat(order.order_configuration.base_size || order.order_configuration.quote_size || '0'),
        price: parseFloat(order.order_configuration.limit_price || '0'),
        filledQuantity: parseFloat(order.filled_size || '0'),
        averagePrice: parseFloat(order.average_filled_price || '0'),
        status: this.mapOrderStatus(order.status),
        timestamp: new Date(order.created_time),
        fees: parseFloat(order.total_fees || '0'),
        grossAmount: parseFloat(order.filled_value || '0'),
        netAmount: parseFloat(order.filled_value || '0') - parseFloat(order.total_fees || '0'),
      };

    } catch (error) {
      return null;
    }
  }

  async getOpenOrders(symbol?: string): Promise<OrderResponse[]> {
    try {
      let endpoint = '/orders/historical/batch';
      const params = new URLSearchParams({
        order_status: 'OPEN',
        limit: '100'
      });
      
      if (symbol) {
        params.append('product_id', this.denormalizeSymbol(symbol));
      }

      const response = await this.makeAuthenticatedRequest('GET', `${endpoint}?${params}`);
      
      if (!response.ok) {
        return [];
      }

      const data = await response.json();
      const orders = data.orders || [];

      return orders.map((order: any) => ({
        orderId: order.order_id,
        exchangeOrderId: order.order_id,
        clientOrderId: order.client_order_id,
        symbol: this.normalizeSymbol(order.product_id),
        side: order.side.toLowerCase() as OrderSide,
        type: this.mapOrderType(order.order_type),
        quantity: parseFloat(order.order_configuration.base_size || order.order_configuration.quote_size || '0'),
        price: parseFloat(order.order_configuration.limit_price || '0'),
        filledQuantity: parseFloat(order.filled_size || '0'),
        averagePrice: parseFloat(order.average_filled_price || '0'),
        status: this.mapOrderStatus(order.status),
        timestamp: new Date(order.created_time),
        fees: parseFloat(order.total_fees || '0'),
      }));

    } catch (error) {
      return [];
    }
  }

  async getAccountBalance(): Promise<AccountBalance[]> {
    try {
      console.log('[COINBASE-DEBUG] Starting balance fetch...');
      console.log('[COINBASE-DEBUG] Config check:', {
        hasApiKey: !!this.config.apiKey,
        hasApiSecret: !!this.config.apiSecret,
        keyLength: this.config.apiSecret?.length || 0
      });
      const response = await this.makeAuthenticatedRequest('GET', '/accounts');
      
      console.log(`[COINBASE-DEBUG] Balance response status: ${response.status}`);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[COINBASE-DEBUG] Balance error response: ${errorText}`);
        throw new Error(`Coinbase API error: ${response.status} ${response.statusText} - ${errorText}`);
      }

      const data = await response.json();
      const accounts = data.accounts || [];

      return accounts.map((account: any) => ({
        asset: account.currency,
        free: parseFloat(account.available_balance.value || '0'),
        locked: parseFloat(account.hold.value || '0'),
        total: parseFloat(account.available_balance.value || '0') + parseFloat(account.hold.value || '0'),
      }));

    } catch (error) {
      return [];
    }
  }

  async getTradingFees(symbol?: string): Promise<{ maker: number; taker: number; }> {
    // Coinbase Advanced has tiered fees, using standard rates as default
    return { maker: 0.006, taker: 0.008 }; // 0.6% maker, 0.8% taker (standard tier)
  }

  async getTicker(symbol: string): Promise<TickerData> {
    try {
      const coinbaseSymbol = this.denormalizeSymbol(symbol);
      // Use public endpoint that doesn't require authentication
      const response = await fetch(`https://api.exchange.coinbase.com/products/${coinbaseSymbol}/ticker`);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch ticker for ${symbol}`);
      }

      const data = await response.json() as any;
      
      return {
        symbol,
        last: parseFloat(data.price || '0'),
        bid: parseFloat(data.bid || '0'),
        ask: parseFloat(data.ask || '0'),
        volume: parseFloat(data.volume || '0'),
        timestamp: new Date(),
        lastPrice: parseFloat(data.price || '0'),
        priceChange24h: 0, // Not available in this endpoint
        priceChangePercent24h: 0,
        volume24h: parseFloat(data.volume || '0'),
        high24h: 0, // Not available in this endpoint
        low24h: 0,
      };

    } catch (error) {
      throw this.standardizeError(error);
    }
  }

  async getOrderBook(symbol: string, depth: number = 100): Promise<{
    bids: [number, number][];
    asks: [number, number][];
    timestamp: Date;
  }> {
    try {
      const coinbaseSymbol = this.denormalizeSymbol(symbol);
      const response = await fetch(`${this.baseUrl}/products/${coinbaseSymbol}/book?limit=${depth}`);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch order book for ${symbol}`);
      }

      const data = await response.json() as any;
      
      return {
        bids: data.bids?.map((bid: any) => [parseFloat(bid.price), parseFloat(bid.size)]) || [],
        asks: data.asks?.map((ask: any) => [parseFloat(ask.price), parseFloat(ask.size)]) || [],
        timestamp: new Date(),
      };

    } catch (error) {
      throw this.standardizeError(error);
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
      const coinbaseSymbol = this.denormalizeSymbol(symbol);
      const granularity = this.mapInterval(interval);
      const end = Math.floor(Date.now() / 1000);
      const start = end - (granularity * limit);
      
      const response = await fetch(
        `${this.baseUrl}/products/${coinbaseSymbol}/candles?start=${start}&end=${end}&granularity=${granularity}`
      );
      
      if (!response.ok) {
        throw new Error(`Failed to fetch candles for ${symbol}`);
      }

      const data = await response.json() as any;
      const candles = data.candles || [];
      
      return candles.map((candle: any) => ({
        timestamp: new Date(parseInt(candle.start) * 1000),
        open: parseFloat(candle.open),
        high: parseFloat(candle.high),
        low: parseFloat(candle.low),
        close: parseFloat(candle.close),
        volume: parseFloat(candle.volume),
      }));

    } catch (error) {
      throw this.standardizeError(error);
    }
  }

  normalizeSymbol(exchangeSymbol: string): string {
    // Convert BTC-USD to BTC/USD
    return exchangeSymbol.replace('-', '/');
  }

  denormalizeSymbol(normalizedSymbol: string): string {
    // Convert BTC/USD to BTC-USD
    return normalizedSymbol.replace('/', '-');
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
      const response = await fetch(`${this.baseUrl}/products`);
      
      if (!response.ok) {
        throw new Error('Failed to fetch exchange info');
      }

      const data = await response.json() as any;
      const products = data.products || [];
      
      return {
        symbols: products.map((product: any) => ({
          symbol: this.normalizeSymbol(product.product_id),
          baseAsset: product.base_currency_id,
          quoteAsset: product.quote_currency_id,
          status: product.status === 'online' ? 'active' : 'inactive',
          minOrderSize: parseFloat(product.base_min_size || '0'),
          maxOrderSize: parseFloat(product.base_max_size || '1000000'),
          stepSize: parseFloat(product.base_increment || '0.00000001'),
          tickSize: parseFloat(product.quote_increment || '0.01'),
        }))
      };

    } catch (error) {
      throw this.standardizeError(error);
    }
  }

  // Private helper methods
  private async makeAuthenticatedRequest(method: string, endpoint: string, body?: any): Promise<Response> {
    try {
      console.log('[COINBASE-DEBUG] About to generate JWT for authenticated request...');
      // Generate JWT token for Coinbase Advanced Trading API
      const jwtToken = this.generateJWT(method, endpoint);
      console.log('[COINBASE-DEBUG] JWT generated successfully, length:', jwtToken.length);
      
      const headers: Record<string, string> = {
        'Authorization': `Bearer ${jwtToken}`,
        'Content-Type': 'application/json',
      };

      const options: any = {
        method,
        headers,
      };

      if (body) {
        options.body = JSON.stringify(body);
      }

      console.log(`[COINBASE-DEBUG] Making ${method} request to ${this.baseUrl}${endpoint}`);
      return fetch(`${this.baseUrl}${endpoint}`, options) as Promise<Response>;
    } catch (error) {
      console.error('[COINBASE-DEBUG] Failed to make authenticated request:', error);
      throw error;
    }
  }

  /**
   * Generate JWT token for Coinbase Advanced Trading API authentication
   */
  private generateJWT(method: string, endpoint: string): string {
    console.log('[COINBASE-DEBUG] Starting JWT generation...');
    console.log(`[COINBASE-DEBUG] Method: ${method}, Endpoint: ${endpoint}`);
    
    try {
      const uri = `${method.toUpperCase()} api.coinbase.com/api/v3/brokerage${endpoint}`;
      
      const payload = {
        iss: "cdp", // Issuer: Coinbase Developer Platform
        nbf: Math.floor(Date.now() / 1000), // Not Before
        exp: Math.floor(Date.now() / 1000) + 120, // Expires in 2 minutes
        sub: this.config.apiKey, // Subject: API Key
        uri: uri // URI being accessed
      };
      
      console.log(`[COINBASE-DEBUG] JWT Payload:`, JSON.stringify(payload, null, 2));
      console.log(`[COINBASE-DEBUG] Using API Key: ${this.config.apiKey}`);
      console.log(`[COINBASE-DEBUG] Private key length: ${this.config.apiSecret.length}`);
      console.log(`[COINBASE-DEBUG] URI: ${uri}`);
      
      // Create JWT manually using crypto module since jsonwebtoken doesn't support ES256 properly
      const header = {
        typ: 'JWT',
        alg: 'ES256',
        kid: this.config.apiKey,
        nonce: Math.random().toString(36).substring(2, 15)
      };
      
      // Create the JWT header and payload
      const encodedHeader = Buffer.from(JSON.stringify(header)).toString('base64url');
      const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
      
      // Create the signature using ES256 (ECDSA with SHA-256)
      const data = `${encodedHeader}.${encodedPayload}`;
      console.log(`[COINBASE-DEBUG] Data to sign: ${data.substring(0, 50)}...`);
      
      const sign = createSign('sha256');
      sign.update(data);
      console.log(`[COINBASE-DEBUG] About to sign with private key (length: ${this.config.apiSecret.length})`);
      const signature = sign.sign(this.config.apiSecret, 'base64url');
      console.log(`[COINBASE-DEBUG] Signature created, length: ${signature.length}`);
      
      // Combine into final JWT token
      const token = `${data}.${signature}`;
      
      console.log(`[COINBASE-DEBUG] Generated JWT token length: ${token.length}`);
      return token;
    } catch (error) {
      console.error('[COINBASE-DEBUG] JWT generation failed:', error);
      console.error('[COINBASE-DEBUG] Error stack:', error.stack);
      console.error('[COINBASE-DEBUG] Private key format check:', {
        hasKey: !!this.config.apiSecret,
        keyLength: this.config.apiSecret?.length || 0,
        startsWithBegin: this.config.apiSecret?.startsWith('-----BEGIN'),
        endsWithEnd: this.config.apiSecret?.endsWith('-----')
      });
      throw new Error(`Failed to generate JWT: ${error.message}`);
    }
  }

  private mapOrderType(coinbaseType: string): OrderType {
    switch (coinbaseType?.toLowerCase()) {
      case 'market': return 'market';
      case 'limit': return 'limit';
      case 'stop': return 'stop';
      case 'stop_limit': return 'stop_limit';
      default: return 'limit';
    }
  }

  private mapOrderStatus(coinbaseStatus: string): OrderResponse['status'] {
    switch (coinbaseStatus?.toLowerCase()) {
      case 'pending': return 'pending';
      case 'open': return 'open';
      case 'filled': return 'filled';
      case 'cancelled': return 'cancelled';
      case 'expired': return 'expired';
      case 'rejected': return 'rejected';
      default: return 'pending';
    }
  }

  private mapInterval(interval: string): number {
    // Map TradingView intervals to Coinbase granularity (seconds)
    const intervalMap: Record<string, number> = {
      '1m': 60,
      '5m': 300,
      '15m': 900,
      '1h': 3600,
      '4h': 14400,
      '1d': 86400,
    };
    
    return intervalMap[interval] || 3600; // Default to 1 hour
  }
}

// Register the exchange with the factory
import { ExchangeFactory } from './base-exchange';
ExchangeFactory.register('coinbase', CoinbaseAdvancedExchange);