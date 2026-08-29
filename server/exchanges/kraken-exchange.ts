import { BaseExchange, ExchangeConfig, OrderRequest, OrderResponse, AccountBalance, TickerData, ExchangeCapabilities } from './base-exchange';
import crypto from 'crypto';

/**
 * Kraken Exchange Implementation
 * 
 * Implements BaseExchange for Kraken's REST API v0
 * Features: Spot trading, margin trading, futures support
 */
export class KrakenExchange extends BaseExchange {
  private baseUrl = 'https://api.kraken.com/0';
  private requestCount = 0;
  private lastRequest = 0;

  constructor(config: ExchangeConfig) {
    super(config);
    // Kraken doesn't have a separate sandbox URL
  }

  async connect(): Promise<boolean> {
    try {
      const isConnected = await this.testConnection();
      this.isConnected = isConnected;
      return isConnected;
    } catch (error) {
      console.error('Kraken connection failed:', error);
      this.isConnected = false;
      return false;
    }
  }

  async disconnect(): Promise<void> {
    this.isConnected = false;
  }

  get exchangeName(): string {
    return 'kraken';
  }

  async testConnection(): Promise<boolean> {
    try {
      // Test with account balance (requires authentication)
      const response = await this.makeAuthenticatedRequest('POST', '/private/Balance');
      return response.error?.length === 0;
    } catch (error) {
      return false;
    }
  }

  getCapabilities(): ExchangeCapabilities {
    return {
      spot: true,
      futures: true,
      margin: true,
      websockets: true,
      orderTypes: ['market', 'limit', 'stop', 'stop_limit'],
      timeInForce: ['GTC', 'IOC', 'FOK'],
      maxOrdersPerSecond: 1,
      maxRequestsPerMinute: 900,
    };
  }

  async placeOrder(request: OrderRequest): Promise<OrderResponse> {
    this.validateOrderRequest(request);
    await this.rateLimitCheck();

    const krakenSymbol = this.denormalizeSymbol(request.symbol);
    
    // Kraken order parameters
    const orderData: any = {
      pair: krakenSymbol,
      type: request.side, // buy or sell
      ordertype: this.mapOrderType(request.type),
      volume: request.quantity.toString(),
    };

    if (request.type === 'limit' && request.price) {
      orderData.price = request.price.toString();
    }

    if (request.type === 'stop' && request.stopPrice) {
      orderData.price = request.stopPrice.toString();
    }

    if (request.timeInForce) {
      orderData.timeinforce = this.mapTimeInForce(request.timeInForce);
    }

    try {
      const response = await this.makeAuthenticatedRequest('POST', '/private/AddOrder', orderData);
      
      if (response.error && response.error.length > 0) {
        throw new Error(`Kraken order failed: ${response.error.join(', ')}`);
      }

      return {
        orderId: response.result.txid[0],
        clientOrderId: request.clientOrderId,
        symbol: request.symbol,
        side: request.side,
        type: request.type,
        quantity: request.quantity,
        price: request.price,
        filledQuantity: 0,
        status: 'pending',
        timestamp: new Date(),
        fees: 0, // Will be updated when order is filled
      };
    } catch (error: any) {
      throw new Error(`Failed to place Kraken order: ${error.message}`);
    }
  }

  async cancelOrder(orderId: string): Promise<boolean> {
    try {
      const response = await this.makeAuthenticatedRequest('POST', '/private/CancelOrder', {
        txid: orderId
      });
      
      return response.error?.length === 0;
    } catch (error) {
      return false;
    }
  }

  async getOrder(orderId: string): Promise<OrderResponse | null> {
    try {
      const response = await this.makeAuthenticatedRequest('POST', '/private/QueryOrders', {
        txid: orderId
      });
      
      if (response.error?.length > 0 || !response.result[orderId]) {
        return null;
      }

      const order = response.result[orderId];
      return this.formatOrderResponse(orderId, order);
    } catch (error) {
      return null;
    }
  }

  async getOpenOrders(symbol?: string): Promise<OrderResponse[]> {
    try {
      const params: any = {};
      if (symbol) {
        params.pair = this.denormalizeSymbol(symbol);
      }

      const response = await this.makeAuthenticatedRequest('POST', '/private/OpenOrders', params);
      
      if (response.error?.length > 0) {
        return [];
      }

      const orders: OrderResponse[] = [];
      for (const [orderId, orderData] of Object.entries(response.result.open)) {
        orders.push(this.formatOrderResponse(orderId, orderData as any));
      }

      return orders;
    } catch (error) {
      return [];
    }
  }

  async getAccountBalance(): Promise<AccountBalance[]> {
    try {
      const response = await this.makeAuthenticatedRequest('POST', '/private/Balance');
      
      if (response.error?.length > 0) {
        return [];
      }

      const balances: AccountBalance[] = [];
      for (const [asset, balance] of Object.entries(response.result)) {
        const amount = parseFloat(balance as string);
        if (amount > 0) {
          balances.push({
            asset: this.normalizeAsset(asset),
            free: amount,
            locked: 0, // Kraken doesn't separate locked balance in this endpoint
            total: amount,
          });
        }
      }

      return balances;
    } catch (error: any) {
      throw new Error(`Failed to fetch Kraken balance: ${error.message}`);
    }
  }

  async getTradingFees(symbol?: string): Promise<{ maker: number; taker: number; }> {
    try {
      const params: any = {};
      if (symbol) {
        params.pair = this.denormalizeSymbol(symbol);
      }

      const response = await this.makeAuthenticatedRequest('POST', '/private/TradeVolume', params);
      
      if (response.error?.length > 0) {
        // Return default fees if unable to fetch
        return { maker: 0.0016, taker: 0.0026 };
      }

      const fees = response.result.fees;
      return {
        maker: parseFloat(fees.maker || '0.0016'),
        taker: parseFloat(fees.taker || '0.0026'),
      };
    } catch (error) {
      return { maker: 0.0016, taker: 0.0026 };
    }
  }

  async getTicker(symbol: string): Promise<TickerData> {
    try {
      const krakenSymbol = this.denormalizeSymbol(symbol);
      const response = await this.makePublicRequest('GET', '/public/Ticker', { pair: krakenSymbol });
      
      if (response.error?.length > 0) {
        throw new Error(`Kraken ticker error: ${response.error.join(', ')}`);
      }

      // Get the first result key (Kraken returns dynamic keys)
      const resultKeys = Object.keys(response.result || {});
      if (resultKeys.length === 0) {
        throw new Error('No ticker data received from Kraken');
      }
      
      const tickerData = response.result[resultKeys[0]];
      if (!tickerData) {
        throw new Error('Invalid ticker data format from Kraken');
      }
      
      return {
        symbol,
        last: parseFloat(tickerData.c?.[0] || '0'),
        bid: parseFloat(tickerData.b?.[0] || '0'),
        ask: parseFloat(tickerData.a?.[0] || '0'),
        volume: parseFloat(tickerData.v?.[1] || '0'),
        timestamp: new Date(),
        lastPrice: parseFloat(tickerData.c?.[0] || '0'),
        priceChange24h: parseFloat(tickerData.c?.[0] || '0') - parseFloat(tickerData.o || '0'),
        priceChangePercent24h: ((parseFloat(tickerData.c?.[0] || '0') - parseFloat(tickerData.o || '0')) / parseFloat(tickerData.o || '1')) * 100,
        volume24h: parseFloat(tickerData.v?.[1] || '0'),
        high24h: parseFloat(tickerData.h?.[1] || '0'),
        low24h: parseFloat(tickerData.l?.[1] || '0'),
      };
    } catch (error: any) {
      throw new Error(`Failed to fetch Kraken ticker: ${error.message}`);
    }
  }

  async getOrderBook(symbol: string, depth: number = 100): Promise<{
    bids: [number, number][];
    asks: [number, number][];
    timestamp: Date;
  }> {
    try {
      const krakenSymbol = this.denormalizeSymbol(symbol);
      const response = await this.makePublicRequest('GET', '/public/Depth', { 
        pair: krakenSymbol,
        count: depth 
      });
      
      if (response.error?.length > 0) {
        throw new Error(`Kraken orderbook error: ${response.error.join(', ')}`);
      }

      const orderbook = response.result[krakenSymbol];
      return {
        bids: orderbook.bids.map((bid: any) => [parseFloat(bid[0]), parseFloat(bid[1])]),
        asks: orderbook.asks.map((ask: any) => [parseFloat(ask[0]), parseFloat(ask[1])]),
        timestamp: new Date(),
      };
    } catch (error: any) {
      throw new Error(`Failed to fetch Kraken orderbook: ${error.message}`);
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
      const krakenSymbol = this.denormalizeSymbol(symbol);
      const krakenInterval = this.mapInterval(interval);
      
      const response = await this.makePublicRequest('GET', '/public/OHLC', {
        pair: krakenSymbol,
        interval: krakenInterval,
      });
      
      if (response.error?.length > 0) {
        throw new Error(`Kraken OHLC error: ${response.error.join(', ')}`);
      }

      const ohlcData = response.result[krakenSymbol];
      return ohlcData.slice(-limit).map((candle: any) => ({
        timestamp: new Date(candle[0] * 1000),
        open: parseFloat(candle[1]),
        high: parseFloat(candle[2]),
        low: parseFloat(candle[3]),
        close: parseFloat(candle[4]),
        volume: parseFloat(candle[6]),
      }));
    } catch (error: any) {
      throw new Error(`Failed to fetch Kraken klines: ${error.message}`);
    }
  }

  normalizeSymbol(exchangeSymbol: string): string {
    // Convert Kraken symbols (XBTUSD, ETHUSD) to standard format (BTC/USD, ETH/USD)
    const symbolMap: { [key: string]: string } = {
      'XBTUSD': 'BTC/USD',
      'ETHUSD': 'ETH/USD',
      'XBTUSDT': 'BTC/USDT',
      'ETHUSDT': 'ETH/USDT',
    };
    
    return symbolMap[exchangeSymbol] || exchangeSymbol.replace(/(.+)(.{3})$/, '$1/$2');
  }

  denormalizeSymbol(normalizedSymbol: string): string {
    // Convert standard format (BTC/USD) to Kraken format (XBTUSD)
    const symbolMap: { [key: string]: string } = {
      'BTC/USD': 'XBTUSD',
      'ETH/USD': 'ETHUSD',
      'BTC/USDT': 'XBTUSDT',
      'ETH/USDT': 'ETHUSDT',
    };
    
    return symbolMap[normalizedSymbol] || normalizedSymbol.replace('/', '');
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
      const response = await this.makePublicRequest('GET', '/public/AssetPairs');
      
      if (response.error?.length > 0) {
        throw new Error(`Kraken asset pairs error: ${response.error.join(', ')}`);
      }

      const symbols = Object.entries(response.result).map(([pair, info]: [string, any]) => ({
        symbol: this.normalizeSymbol(pair),
        baseAsset: info.base,
        quoteAsset: info.quote,
        status: 'trading',
        minOrderSize: parseFloat(info.ordermin || '0'),
        maxOrderSize: 1000000,
        stepSize: parseFloat(info.lot_decimals || '8'),
        tickSize: parseFloat(info.pair_decimals || '2'),
      }));

      return { symbols };
    } catch (error: any) {
      throw new Error(`Failed to fetch Kraken exchange info: ${error.message}`);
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
    const nonce = Date.now() * 1000;
    const data = { nonce, ...params };
    const postData = new URLSearchParams(data).toString();
    
    // Create signature
    const path = endpoint;
    const hash = crypto.createHash('sha256').update(nonce + postData).digest();
    const hmac = crypto.createHmac('sha512', Buffer.from(this.config.apiSecret, 'base64'));
    hmac.update(path);
    hmac.update(hash);
    const signature = hmac.digest('base64');

    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      method,
      headers: {
        'API-Key': this.config.apiKey,
        'API-Sign': signature,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: postData,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return await response.json();
  }



  private mapOrderType(type: string): string {
    const typeMap: { [key: string]: string } = {
      'market': 'market',
      'limit': 'limit',
      'stop': 'stop-loss',
      'stop_limit': 'stop-loss-limit',
    };
    
    return typeMap[type] || 'limit';
  }

  private mapTimeInForce(tif: string): string {
    const tifMap: { [key: string]: string } = {
      'GTC': 'GTC',
      'IOC': 'IOC',
      'FOK': 'FOK',
    };
    
    return tifMap[tif] || 'GTC';
  }

  private mapInterval(interval: string): number {
    const intervalMap: { [key: string]: number } = {
      '1m': 1,
      '5m': 5,
      '15m': 15,
      '30m': 30,
      '1h': 60,
      '4h': 240,
      '1d': 1440,
      '1w': 10080,
    };
    
    return intervalMap[interval] || 60; // Default to 1 hour
  }

  private normalizeAsset(krakenAsset: string): string {
    const assetMap: { [key: string]: string } = {
      'XXBT': 'BTC',
      'XETH': 'ETH',
      'ZUSD': 'USD',
      'ZEUR': 'EUR',
    };
    
    return assetMap[krakenAsset] || krakenAsset;
  }

  private formatOrderResponse(orderId: string, orderData: any): OrderResponse {
    return {
      orderId,
      clientOrderId: orderData.userref?.toString(),
      symbol: this.normalizeSymbol(orderData.descr.pair),
      side: orderData.descr.type,
      type: orderData.descr.ordertype,
      quantity: parseFloat(orderData.vol),
      price: parseFloat(orderData.descr.price || '0'),
      filledQuantity: parseFloat(orderData.vol) - parseFloat(orderData.vol_remaining || orderData.vol),
      status: this.mapOrderStatus(orderData.status),
      timestamp: new Date(orderData.opentm * 1000),
      fees: parseFloat(orderData.fee || '0'),
    };
  }

  private mapOrderStatus(krakenStatus: string): 'pending' | 'open' | 'filled' | 'cancelled' | 'rejected' | 'expired' {
    const statusMap: { [key: string]: 'pending' | 'open' | 'filled' | 'cancelled' | 'rejected' | 'expired' } = {
      'pending': 'pending',
      'open': 'open',
      'closed': 'filled',
      'canceled': 'cancelled',
      'expired': 'expired',
    };
    
    return statusMap[krakenStatus] || 'rejected';
  }

  protected generateClientOrderId(): string {
    return `kraken_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

// Register the exchange with the factory
import { ExchangeFactory } from './base-exchange';
ExchangeFactory.register('kraken', KrakenExchange);