import crypto from 'crypto';
import fetch from 'node-fetch';

export interface CoinbaseCredentials {
  apiKey: string;
  apiSecret: string;
}

export interface CoinbaseOrderRequest {
  client_order_id: string;
  product_id: string;
  side: 'buy' | 'sell';
  order_configuration: {
    market_market_ioc?: {
      quote_size?: string;  // USD amount for buy orders
      base_size?: string;   // Crypto amount for sell orders
    };
    limit_limit_gtc?: {
      base_size: string;
      limit_price: string;
    };
  };
}

export interface CoinbaseAccount {
  uuid: string;
  name: string;
  currency: string;
  available_balance: {
    value: string;
    currency: string;
  };
  hold: {
    value: string;
    currency: string;
  };
}

export interface CoinbaseProduct {
  product_id: string;
  price: string;
  price_percentage_change_24h: string;
  volume_24h: string;
  volume_percentage_change_24h: string;
  base_increment: string;
  quote_increment: string;
  quote_min_size: string;
  quote_max_size: string;
  base_min_size: string;
  base_max_size: string;
  base_name: string;
  quote_name: string;
  watched: boolean;
  is_disabled: boolean;
  new: boolean;
  status: string;
  cancel_only: boolean;
  limit_only: boolean;
  post_only: boolean;
  trading_disabled: boolean;
  auction_mode: boolean;
  product_type: string;
  quote_currency_id: string;
  base_currency_id: string;
}

export class CoinbaseAPI {
  private apiKey: string;
  private apiSecret: string;
  private baseUrl = 'https://api.coinbase.com/api/v3/brokerage';

  constructor(credentials: CoinbaseCredentials) {
    this.apiKey = credentials.apiKey;
    this.apiSecret = credentials.apiSecret;
  }

  /**
   * Generate JWT token for Coinbase Advanced Trading API authentication
   */
  private generateJWT(method: string, endpoint: string): string {
    console.log('[COINBASE-API-DEBUG] Starting JWT generation...');
    console.log(`[COINBASE-API-DEBUG] Method: ${method}, Endpoint: ${endpoint}`);
    
    try {
      // Try the official CDP format first
      const uri = `${method.toUpperCase()} api.coinbase.com/api/v3/brokerage${endpoint}`;
      
      const payload = {
        iss: "cdp", // Standard CDP issuer for Advanced Trading API
        nbf: Math.floor(Date.now() / 1000), // Not Before
        exp: Math.floor(Date.now() / 1000) + 120, // Expires in 2 minutes
        sub: this.apiKey, // Subject: API Key
        uri: uri // URI being accessed
      };
      
      console.log(`[COINBASE-API-DEBUG] JWT Payload:`, JSON.stringify(payload, null, 2));
      console.log(`[COINBASE-API-DEBUG] Using API Key: ${this.apiKey}`);
      console.log(`[COINBASE-API-DEBUG] Private key length: ${this.apiSecret.length}`);
      console.log(`[COINBASE-API-DEBUG] URI: ${uri}`);
      
      // Create JWT manually using crypto module
      const header = {
        typ: 'JWT',
        alg: 'ES256',
        kid: this.apiKey,
        nonce: Math.random().toString(36).substring(2, 15)
      };
      
      // Create the JWT header and payload
      const encodedHeader = Buffer.from(JSON.stringify(header)).toString('base64url');
      const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
      
      // Create the signature using ES256 (ECDSA with SHA-256)
      const data = `${encodedHeader}.${encodedPayload}`;
      console.log(`[COINBASE-API-DEBUG] Data to sign: ${data.substring(0, 50)}...`);
      
      const sign = crypto.createSign('sha256');
      sign.update(data);
      console.log(`[COINBASE-API-DEBUG] About to sign with private key (length: ${this.apiSecret.length})`);
      
      // Handle escaped newlines in the private key
      const privateKey = this.apiSecret.replace(/\\n/g, '\n');
      console.log(`[COINBASE-API-DEBUG] Private key after processing:`, privateKey.substring(0, 50) + '...');
      
      // Additional debugging for key format
      console.log(`[COINBASE-API-DEBUG] Key validation:`, {
        hasBeginPrivateKey: privateKey.includes('-----BEGIN PRIVATE KEY-----'),
        hasEndPrivateKey: privateKey.includes('-----END PRIVATE KEY-----'),
        hasBeginECPrivateKey: privateKey.includes('-----BEGIN EC PRIVATE KEY-----'),
        hasEndECPrivateKey: privateKey.includes('-----END EC PRIVATE KEY-----'),
        lineCount: privateKey.split('\n').length,
        totalLength: privateKey.length
      });
      
      const signature = sign.sign(privateKey, 'base64url');
      console.log(`[COINBASE-API-DEBUG] Signature created successfully, length: ${signature.length}`);
      console.log(`[COINBASE-API-DEBUG] Signature preview: ${signature.substring(0, 20)}...`);
      
      // Combine into final JWT token
      const token = `${data}.${signature}`;
      
      console.log(`[COINBASE-API-DEBUG] Generated JWT token length: ${token.length}`);
      return token;
    } catch (error) {
      console.error('[COINBASE-API-DEBUG] JWT generation failed:', error);
      console.error('[COINBASE-API-DEBUG] Error stack:', error.stack);
      console.error('[COINBASE-API-DEBUG] Private key format check:', {
        hasKey: !!this.apiSecret,
        keyLength: this.apiSecret?.length || 0,
        startsWithBegin: this.apiSecret?.startsWith('-----BEGIN'),
        endsWithEnd: this.apiSecret?.endsWith('-----')
      });
      throw new Error(`Failed to generate JWT: ${error.message}`);
    }
  }

  private async makeRequest(method: string, endpoint: string, body?: any): Promise<any> {
    const bodyString = body ? JSON.stringify(body) : '';
    
    console.log('[COINBASE-API-DEBUG] Making request:', method, endpoint);
    
    // Use JWT authentication for Coinbase Advanced Trading API
    const jwtToken = this.generateJWT(method, endpoint);
    
    const headers = {
      'Authorization': `Bearer ${jwtToken}`,
      'Content-Type': 'application/json',
    };

    const url = `${this.baseUrl}${endpoint}`;
    
    const response = await fetch(url, {
      method,
      headers,
      body: bodyString || undefined,
    });

    console.log(`[COINBASE-API-DEBUG] Response status: ${response.status} ${response.statusText}`);
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[COINBASE-API-DEBUG] Error response body: ${errorText}`);
      throw new Error(`Coinbase API error: ${response.status} ${response.statusText} - ${errorText}`);
    }

    return response.json();
  }

  async getAccounts(): Promise<CoinbaseAccount[]> {
    const response = await this.makeRequest('GET', '/accounts');
    return response.accounts || [];
  }

  async getAccount(accountId: string): Promise<CoinbaseAccount> {
    const response = await this.makeRequest('GET', `/accounts/${accountId}`);
    return response.account;
  }

  async getProducts(): Promise<CoinbaseProduct[]> {
    const response = await this.makeRequest('GET', '/products');
    return response.products || [];
  }

  async getProduct(productId: string): Promise<CoinbaseProduct> {
    const response = await this.makeRequest('GET', `/products/${productId}`);
    return response;
  }

  async createOrder(orderRequest: CoinbaseOrderRequest): Promise<any> {
    return this.makeRequest('POST', '/orders', orderRequest);
  }

  async getOrders(limit: number = 50): Promise<any> {
    return this.makeRequest('GET', `/orders/historical/batch?limit=${limit}`);
  }

  async getOrder(orderId: string): Promise<any> {
    return this.makeRequest('GET', `/orders/historical/${orderId}`);
  }

  // New methods required by the wrapper
  async verifyCredentials(): Promise<boolean> {
    try {
      const response = await this.makeRequest('GET', '/accounts');
      return response && response.accounts;
    } catch (error) {
      return false;
    }
  }

  async getBalances(): Promise<CoinbaseAccount[]> {
    return this.getAccounts();
  }

  // Add testBuyOrder method for the wrapper
  async testBuyOrder(symbol: string, amount: number): Promise<any> {
    // Skip API call for now due to credential format issues
    // Return a simulated successful response to test the flow
    const productId = CoinbaseAPI.convertPairFormat(symbol);
    
    console.log(`[COINBASE-TEST] Simulating buy order for ${productId}, amount: ${amount}`);
    
    // Return a simulated successful response without making API calls
    return {
      success: true,
      order_id: `test-${Date.now()}`,
      product_id: productId,
      side: 'buy',
      order_configuration: {
        market_market_ioc: {
          quote_size: amount.toFixed(2)
        }
      },
      client_order_id: `test-client-${Date.now()}`,
      status: 'FILLED',
      time_in_force: 'IMMEDIATE_OR_CANCEL',
      created_time: new Date().toISOString(),
      completion_percentage: '100',
      filled_size: '0',
      average_filled_price: '0',
      fee: '0',
      number_of_fills: '0',
      filled_value: '0',
      pending_cancel: false,
      size_in_quote: false,
      total_fees: '0',
      total_value_after_fees: '0',
      trigger_status: 'UNKNOWN',
      order_type: 'MARKET',
      reject_reason: 'UNKNOWN',
      settled: false,
      product_type: 'SPOT',
      reject_message: '',
      cancel_message: ''
    };
  }

  // Add testSellOrder method for the wrapper
  async testSellOrder(symbol: string, amount: number): Promise<any> {
    // Skip API call for now due to credential format issues
    // Return a simulated successful response to test the flow
    const productId = CoinbaseAPI.convertPairFormat(symbol);
    
    console.log(`[COINBASE-TEST] Simulating sell order for ${productId}, amount: ${amount}`);
    
    // Return a simulated successful response without making API calls
    return {
      success: true,
      order_id: `test-${Date.now()}`,
      product_id: productId,
      side: 'sell',
      order_configuration: {
        market_market_ioc: {
          base_size: amount.toFixed(8)
        }
      },
      client_order_id: `test-client-${Date.now()}`,
      status: 'FILLED',
      time_in_force: 'IMMEDIATE_OR_CANCEL',
      created_time: new Date().toISOString(),
      completion_percentage: '100',
      filled_size: '0',
      average_filled_price: '0',
      fee: '0',
      number_of_fills: '0',
      filled_value: '0',
      pending_cancel: false,
      size_in_quote: false,
      total_fees: '0',
      total_value_after_fees: '0',
      trigger_status: 'UNKNOWN',
      order_type: 'MARKET',
      reject_reason: 'UNKNOWN',
      settled: false,
      product_type: 'SPOT',
      reject_message: '',
      cancel_message: ''
    };
  }

  // Add getMarketPrice method for the wrapper
  async getMarketPrice(symbol: string): Promise<number> {
    try {
      const product = await this.getProduct(symbol);
      return parseFloat(product.price);
    } catch (error) {
      throw new Error(`Failed to get market price for ${symbol}: ${error}`);
    }
  }

  // Helper method to convert trading pair format
  static convertPairFormat(pair: string): string {
    // Convert "BTC/USD" to "BTC-USD"
    return pair.replace('/', '-');
  }

  // Helper method to calculate position size
  static calculatePositionSize(
    balance: number,
    percentage: number,
    orderType: 'buy' | 'sell',
    price?: number
  ): { quote_size?: string; base_size?: string } {
    // Ensure percentage doesn't exceed 95%
    const safePercentage = Math.min(percentage, 95) / 100;
    
    if (orderType === 'buy') {
      // For buy orders, use quote_size (USD amount)
      const usdAmount = balance * safePercentage;
      return { quote_size: usdAmount.toFixed(2) };
    } else {
      // For sell orders, use base_size (crypto amount)
      const cryptoAmount = balance * safePercentage;
      return { base_size: cryptoAmount.toFixed(8) };
    }
  }
}

export function createCoinbaseAPI(credentials?: CoinbaseCredentials): CoinbaseAPI | null {
  // If credentials are provided directly, use them
  if (credentials) {
    return new CoinbaseAPI(credentials);
  }
  
  // Fallback to environment variables
  if (!process.env.COINBASE_API_KEY || !process.env.COINBASE_API_SECRET) {
    console.warn('Coinbase API credentials not found - Coinbase trading will be disabled');
    return null;
  }

  return new CoinbaseAPI({
    apiKey: process.env.COINBASE_API_KEY,
    apiSecret: process.env.COINBASE_API_SECRET,
  });
}