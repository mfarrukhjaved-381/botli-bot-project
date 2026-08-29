import { BaseExchange, ExchangeConfig, OrderRequest, OrderResponse, AccountBalance, TickerData, ExchangeCapabilities } from './base-exchange';
import crypto from 'crypto';

/**
 * Bitstamp Exchange Implementation
 * 
 * Implements BaseExchange for Bitstamp's REST API v2
 * Features: Spot trading only, requires Customer ID
 */
export class BitstampExchange extends BaseExchange {
  private baseUrl = 'https://www.bitstamp.net/api/v2';
  private requestCount = 0;
  private lastRequest = 0;

  constructor(config: ExchangeConfig) {
    super(config);
    // Bitstamp doesn't have a separate sandbox URL
  }

  async connect(): Promise<boolean> {
    try {
      const isConnected = await this.testConnection();
      this.isConnected = isConnected;
      return isConnected;
    } catch (error) {
      console.error('Bitstamp connection failed:', error);
      this.isConnected = false;
      return false;
    }
  }

  async disconnect(): Promise<void> {
    this.isConnected = false;
  }

  get exchangeName(): string {
    return 'bitstamp';
  }

  async testConnection(): Promise<boolean> {
    try {
      // Test with account balance (requires authentication)
      const response = await this.makeAuthenticatedRequest('POST', '/balance/');
      return !response.error;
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
      orderTypes: ['market', 'limit'],
      timeInForce: ['GTC', 'IOC'],
      maxOrdersPerSecond: 3,
      maxRequestsPerMinute: 8000,
    };
  }

  async placeOrder(request: OrderRequest): Promise<OrderResponse> {
    this.validateOrderRequest(request);
    await this.rateLimitCheck();

    const bitstampSymbol = this.denormalizeSymbol(request.symbol);
    
    // Bitstamp order endpoint
    let endpoint = '';
    const orderData: any = {
      amount: request.quantity.toString(),
    };

    if (request.type === 'market') {
      endpoint = `/${request.side}/${bitstampSymbol}/`;
    } else if (request.type === 'limit') {
      endpoint = `/${request.side}/${bitstampSymbol}/`;
      orderData.price = request.price?.toString();
    }

    if (request.clientOrderId) {
      orderData.client_order_id = request.clientOrderId;
    }

    try {
      const response = await this.makeAuthenticatedRequest('POST', endpoint, orderData);
      
      if (response.status === 'error') {
        throw new Error(`Bitstamp order failed: ${response.reason}`);
      }

      return {
        orderId: response.id.toString(),
        clientOrderId: request.clientOrderId,
        symbol: request.symbol,
        side: request.side,
        type: request.type,
        quantity: request.quantity,
        price: request.price,
        filledQuantity: 0,
        status: 'pending',
        timestamp: new Date(response.datetime),
        fees: 0, // Will be updated when order is filled
      };
    } catch (error: any) {
      throw new Error(`Failed to place Bitstamp order: ${error.message}`);
    }
  }

  async cancelOrder(orderId: string): Promise<boolean> {
    try {
      const response = await this.makeAuthenticatedRequest('POST', '/cancel_order/', {
        id: orderId
      });
      
      return !response.error;
    } catch (error) {
      return false;
    }
  }

  async getOrder(orderId: string): Promise<OrderResponse | null> {
    try {
      const response = await this.makeAuthenticatedRequest('POST', '/order_status/', {
        id: orderId
      });
      
      if (response.error) {
        return null;
      }

      return this.formatOrderResponse(response);
    } catch (error) {
      return null;
    }
  }

  async getOpenOrders(symbol?: string): Promise<OrderResponse[]> {
    try {
      const endpoint = symbol ? `/open_orders/${this.denormalizeSymbol(symbol)}/` : '/open_orders/all/';
      const response = await this.makeAuthenticatedRequest('POST', endpoint);
      
      if (response.error) {
        return [];
      }

      const orders: OrderResponse[] = [];
      for (const orderData of response) {
        orders.push(this.formatOrderResponse(orderData));
      }

      return orders;
    } catch (error) {
      return [];
    }
  }

  async getAccountBalance(): Promise<AccountBalance[]> {
    try {
      const response = await this.makeAuthenticatedRequest('POST', '/balance/');
      
      if (response.error) {
        return [];
      }

      const balances: AccountBalance[] = [];
      
      // Bitstamp returns balance data with asset names as keys
      for (const [key, value] of Object.entries(response)) {
        if (key.endsWith('_balance')) {
          const asset = key.replace('_balance', '').toUpperCase();
          const free = parseFloat(value as string) || 0;
          const reserved = parseFloat(response[`${asset.toLowerCase()}_reserved`] as string) || 0;
          
          if (free > 0 || reserved > 0) {
            balances.push({
              asset,
              free,
              locked: reserved,
              total: free + reserved,
            });
          }
        }
      }

      return balances;
    } catch (error: any) {
      throw new Error(`Failed to fetch Bitstamp balance: ${error.message}`);
    }
  }

  async getTradingFees(symbol?: string): Promise<{ maker: number; taker: number; }> {
    try {
      const response = await this.makeAuthenticatedRequest('POST', '/fees/trading/');
      
      if (response.error) {
        // Return default fees if unable to fetch
        return { maker: 0.005, taker: 0.005 };
      }

      // Bitstamp returns fees as percentages
      return {
        maker: parseFloat(response.maker_fee) / 100,
        taker: parseFloat(response.taker_fee) / 100,
      };
    } catch (error) {
      return { maker: 0.005, taker: 0.005 };
    }
  }

  async getTicker(symbol: string): Promise<TickerData> {
    try {
      const bitstampSymbol = this.denormalizeSymbol(symbol);
      const response = await this.makePublicRequest('GET', `/ticker/${bitstampSymbol}/`);
      
      if (response.error) {
        throw new Error(`Bitstamp ticker error: ${response.error}`);
      }

      return {
        symbol,
        lastPrice: parseFloat(response.last),
        priceChange24h: parseFloat(response.last) - parseFloat(response.open),
        priceChangePercent24h: ((parseFloat(response.last) - parseFloat(response.open)) / parseFloat(response.open)) * 100,
        volume24h: parseFloat(response.volume),
        high24h: parseFloat(response.high),
        low24h: parseFloat(response.low),
        timestamp: new Date(parseInt(response.timestamp) * 1000),
      };
    } catch (error: any) {
      throw new Error(`Failed to fetch Bitstamp ticker: ${error.message}`);
    }
  }

  async getOrderBook(symbol: string, depth: number = 100): Promise<{
    bids: [number, number][];
    asks: [number, number][];
    timestamp: Date;
  }> {
    try {
      const bitstampSymbol = this.denormalizeSymbol(symbol);
      const response = await this.makePublicRequest('GET', `/order_book/${bitstampSymbol}/`);
      
      if (response.error) {
        throw new Error(`Bitstamp orderbook error: ${response.error}`);
      }

      return {
        bids: response.bids.slice(0, depth).map((bid: any) => [parseFloat(bid[0]), parseFloat(bid[1])]),
        asks: response.asks.slice(0, depth).map((ask: any) => [parseFloat(ask[0]), parseFloat(ask[1])]),
        timestamp: new Date(parseInt(response.timestamp) * 1000),
      };
    } catch (error: any) {
      throw new Error(`Failed to fetch Bitstamp orderbook: ${error.message}`);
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
      const bitstampSymbol = this.denormalizeSymbol(symbol);
      const step = this.mapInterval(interval);
      
      const response = await this.makePublicRequest('GET', `/ohlc/${bitstampSymbol}/`, {
        step,
        limit,
      });
      
      if (response.error) {
        throw new Error(`Bitstamp OHLC error: ${response.error}`);
      }

      return response.data.ohlc.map((candle: any) => ({
        timestamp: new Date(parseInt(candle.timestamp) * 1000),
        open: parseFloat(candle.open),
        high: parseFloat(candle.high),
        low: parseFloat(candle.low),
        close: parseFloat(candle.close),
        volume: parseFloat(candle.volume),
      }));
    } catch (error: any) {
      throw new Error(`Failed to fetch Bitstamp klines: ${error.message}`);
    }
  }

  normalizeSymbol(exchangeSymbol: string): string {
    // Convert Bitstamp symbols (btcusd, ethusd) to standard format (BTC/USD, ETH/USD)
    const symbolMap: { [key: string]: string } = {
      'btcusd': 'BTC/USD',
      'ethusd': 'ETH/USD',
      'btceur': 'BTC/EUR',
      'etheur': 'ETH/EUR',
      'btcusdc': 'BTC/USDC',
      'ethusdc': 'ETH/USDC',
    };
    
    const normalized = symbolMap[exchangeSymbol.toLowerCase()];
    if (normalized) return normalized;
    
    // Generic conversion for other pairs
    const upper = exchangeSymbol.toUpperCase();
    return upper.replace(/(.{3})(.{3,4})$/, '$1/$2');
  }

  denormalizeSymbol(normalizedSymbol: string): string {
    // Convert standard format (BTC/USD) to Bitstamp format (btcusd)
    const symbolMap: { [key: string]: string } = {
      'BTC/USD': 'btcusd',
      'ETH/USD': 'ethusd',
      'BTC/EUR': 'btceur',
      'ETH/EUR': 'etheur',
      'BTC/USDC': 'btcusdc',
      'ETH/USDC': 'ethusdc',
    };
    
    return symbolMap[normalizedSymbol] || normalizedSymbol.replace('/', '').toLowerCase();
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
      const response = await this.makePublicRequest('GET', '/trading-pairs-info/');
      
      if (response.error) {
        throw new Error(`Bitstamp trading pairs error: ${response.error}`);
      }

      const symbols = response.map((pair: any) => ({
        symbol: this.normalizeSymbol(pair.url_symbol),
        baseAsset: pair.base_decimals ? pair.name.split('/')[0] : 'BTC',
        quoteAsset: pair.counter_decimals ? pair.name.split('/')[1] : 'USD',
        status: 'trading',
        minOrderSize: parseFloat(pair.minimum_order || '0.00001'),
        maxOrderSize: 1000000,
        stepSize: Math.pow(10, -parseInt(pair.base_decimals || '8')),
        tickSize: Math.pow(10, -parseInt(pair.counter_decimals || '2')),
      }));

      return { symbols };
    } catch (error: any) {
      throw new Error(`Failed to fetch Bitstamp exchange info: ${error.message}`);
    }
  }

  // Helper methods
  private async makePublicRequest(method: string, endpoint: string, params: any = {}): Promise<any> {
    const url = `${this.baseUrl}${endpoint}`;
    const queryString = new URLSearchParams(params).toString();
    const fullUrl = queryString ? `${url}?${queryString}` : url;

    const response = await fetch(fullUrl, {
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
    if (!this.config.passphrase) {
      throw new Error('Bitstamp requires Customer ID (passphrase)');
    }

    const nonce = Date.now().toString();
    const data = {
      key: this.config.apiKey,
      signature: this.generateSignature(nonce),
      nonce,
      ...params,
    };

    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      method,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(data).toString(),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return await response.json();
  }

  private generateSignature(nonce: string): string {
    const message = nonce + this.config.passphrase + this.config.apiKey; // Customer ID + API Key
    return crypto.createHmac('sha256', this.config.apiSecret).update(message).digest('hex').toUpperCase();
  }



  private mapInterval(interval: string): number {
    const intervalMap: { [key: string]: number } = {
      '1m': 60,
      '3m': 180,
      '5m': 300,
      '15m': 900,
      '30m': 1800,
      '1h': 3600,
      '2h': 7200,
      '4h': 14400,
      '6h': 21600,
      '12h': 43200,
      '1d': 86400,
      '3d': 259200,
    };
    
    return intervalMap[interval] || 3600; // Default to 1 hour
  }

  private formatOrderResponse(orderData: any): OrderResponse {
    return {
      orderId: orderData.id.toString(),
      clientOrderId: orderData.client_order_id,
      symbol: this.normalizeSymbol(orderData.currency_pair || ''),
      side: orderData.type === '0' ? 'buy' : 'sell',
      type: 'limit', // Bitstamp API doesn't distinguish clearly
      quantity: parseFloat(orderData.amount || orderData.amount_remaining || '0'),
      price: parseFloat(orderData.price || '0'),
      filledQuantity: parseFloat(orderData.amount || '0') - parseFloat(orderData.amount_remaining || '0'),
      status: this.mapOrderStatus(orderData.status),
      timestamp: new Date(orderData.datetime),
      fees: parseFloat(orderData.fee || '0'),
    };
  }

  private mapOrderStatus(bitstampStatus: string): 'pending' | 'open' | 'filled' | 'cancelled' | 'rejected' | 'expired' {
    const statusMap: { [key: string]: 'pending' | 'open' | 'filled' | 'cancelled' | 'rejected' | 'expired' } = {
      'Open': 'open',
      'In Queue': 'pending',
      'Finished': 'filled',
      'Canceled': 'cancelled',
    };
    
    return statusMap[bitstampStatus] || 'rejected';
  }

  protected generateClientOrderId(): string {
    return `bitstamp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

// Register the exchange with the factory
import { ExchangeFactory } from './base-exchange';
ExchangeFactory.register('bitstamp', BitstampExchange);