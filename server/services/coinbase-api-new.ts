/**
 * Coinbase Advanced API Service (v3)
 * 
 * This service handles all interactions with the Coinbase Advanced API (v3).
 * Documentation: https://docs.cloud.coinbase.com/advanced-trade-api/docs/rest-api-auth
 */

import crypto from 'crypto';

// Credentials interface for Coinbase API
export interface CoinbaseCredentials {
  apiKey: string;
  apiSecret: string;
}

// Order parameters interface for Coinbase Advanced API
export interface OrderParams {
  product_id: string;
  side: 'BUY' | 'SELL';
  order_configuration: {
    market_market_ioc: {
      quote_size?: string;
      base_size?: string;
    } | null;
    limit_limit_gtc: {
      base_size: string;
      limit_price: string;
      post_only: boolean;
    } | null;
    limit_limit_gtd: {
      base_size: string;
      limit_price: string;
      end_time: string;
      post_only: boolean;
    } | null;
    stop_limit_stop_limit_gtc: {
      base_size: string;
      limit_price: string;
      stop_price: string;
      stop_direction: 'STOP_DIRECTION_STOP_UP' | 'STOP_DIRECTION_STOP_DOWN';
    } | null;
    stop_limit_stop_limit_gtd: {
      base_size: string;
      limit_price: string;
      stop_price: string;
      end_time: string;
      stop_direction: 'STOP_DIRECTION_STOP_UP' | 'STOP_DIRECTION_STOP_DOWN';
    } | null;
  };
}

// Coinbase Advanced API base URL (v3)
const COINBASE_ADVANCED_URL = 'https://api.coinbase.com/api/v3';

/**
 * CoinbaseAPI class handles all interactions with Coinbase Advanced API
 */
export class CoinbaseAPI {
  private apiKey: string;
  private apiSecret: string;
  private apiVersion: string = '2023-05-12'; // Latest API version as of implementation

  constructor(credentials: CoinbaseCredentials) {
    // Extract just the API key ID if the full path is provided
    // Format: organizations/{org-id}/apiKeys/{api-key-id}
    const apiKeyParts = credentials.apiKey.split('/');
    this.apiKey = apiKeyParts.length > 1 ? apiKeyParts[apiKeyParts.length - 1] : credentials.apiKey;
    this.apiSecret = credentials.apiSecret;
    
    console.log(`Using Coinbase Advanced API with key ID: ${this.apiKey.substring(0, 4)}...${this.apiKey.substring(this.apiKey.length - 4)}`);
  }

  /**
   * Get server time from Coinbase API
   * This doesn't require authentication
   */
  private async getServerTime(): Promise<string> {
    try {
      const response = await fetch(`${COINBASE_ADVANCED_URL}/brokerage/time`);
      if (!response.ok) {
        throw new Error(`Failed to get server time: ${response.status}`);
      }
      
      const data = await response.json();
      return data.epochSeconds;
    } catch (error) {
      console.error('Error getting server time, using local time instead:', error);
      return Math.floor(Date.now() / 1000).toString();
    }
  }

  /**
   * Generate Coinbase API signature following their official documentation
   * Handles both standard base64 keys and EC private keys
   */
  private generateSignature(
    timestamp: string,
    method: string,
    requestPath: string,
    body: string = ''
  ): string {
    const message = timestamp + method + requestPath + body;
    
    try {
      let key: Buffer;
      
      // Handle EC private key format (PEM)
      if (this.apiSecret.includes('BEGIN EC PRIVATE KEY')) {
        console.log('Processing EC private key for HMAC signature');
        
        // For Coinbase Advanced API, we need to use the raw private key bytes
        // Extract the base64 content between the PEM headers
        const pemContent = this.apiSecret
          .replace(/-----BEGIN EC PRIVATE KEY-----/, '')
          .replace(/-----END EC PRIVATE KEY-----/, '')
          .replace(/\n/g, '');
        
        // The PEM content is base64 encoded DER format
        // For HMAC, we use the raw key as provided by Coinbase
        key = Buffer.from(pemContent, 'base64');
      } else {
        // Standard base64 encoded secret (legacy format)
        key = Buffer.from(this.apiSecret, 'base64');
      }
      
      // Create HMAC with SHA256
      const hmac = crypto.createHmac('sha256', key);
      
      // Update with the message and get base64 encoded signature
      const signature = hmac.update(message).digest('base64');
      
      console.log(`Generated signature for ${method} ${requestPath}`);
      
      return signature;
    } catch (error: any) {
      console.error('Error generating signature:', error);
      throw new Error(`Failed to generate Coinbase API signature: ${error.message}`);
    }
  }

  /**
   * Make a request to the Coinbase Advanced API with proper authentication
   */
  private async makeRequest(
    method: string,
    endpoint: string,
    body: any = null
  ): Promise<any> {
    try {
      // Get server time for better synchronization with Coinbase servers
      const timestamp = await this.getServerTime();
      
      const url = `${COINBASE_ADVANCED_URL}${endpoint}`;
      const bodyStr = body ? JSON.stringify(body) : '';
      
      // Generate signature using the request details
      const signature = this.generateSignature(timestamp, method, endpoint, bodyStr);
      
      // Set up all required headers according to Coinbase docs
      const headers: HeadersInit = {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'CB-ACCESS-KEY': this.apiKey,
        'CB-ACCESS-SIGN': signature,
        'CB-ACCESS-TIMESTAMP': timestamp,
        'CB-VERSION': this.apiVersion,
      };
  
      console.log(`Making ${method} request to Coinbase Advanced API: ${endpoint}`);
      
      // Make the actual request
      const response = await fetch(url, {
        method,
        headers,
        body: bodyStr || undefined,
      });
  
      // Get response as text first for error logging
      const responseText = await response.text();
      
      // Handle non-200 responses
      if (!response.ok) {
        console.error(`Coinbase API error: ${response.status} - ${responseText}`);
        throw new Error(`Coinbase API error: ${response.status} - ${responseText}`);
      }
  
      // Parse JSON only if there's content
      return responseText ? JSON.parse(responseText) : null;
    } catch (error: any) {
      console.error('Error making Coinbase API request:', error);
      throw error;
    }
  }

  /**
   * Verify API credentials by fetching accounts
   * This is a non-destructive operation to validate credentials
   */
  async verifyCredentials(): Promise<boolean> {
    try {
      await this.makeRequest('GET', '/brokerage/accounts');
      return true;
    } catch (error) {
      console.error('API credential verification failed:', error);
      return false;
    }
  }

  /**
   * Get current market price for a trading pair
   */
  async getMarketPrice(productId: string): Promise<number> {
    try {
      // Coinbase Advanced API uses /brokerage/products/{product_id} endpoint
      const product = await this.makeRequest('GET', `/brokerage/products/${productId}`);
      // The price is accessed differently in the Advanced API response
      return parseFloat(product.price);
    } catch (error) {
      console.error(`Error fetching price for ${productId}:`, error);
      throw error;
    }
  }

  /**
   * Place a test buy order with minimal amount (market order)
   * This creates a real order but with minimal amount to verify API works
   */
  async testBuyOrder(productId: string, amount: number = 0.0001): Promise<any> {
    try {
      // Coinbase Advanced API format for orders
      const orderParams: OrderParams = {
        product_id: productId,
        side: 'BUY',
        order_configuration: {
          market_market_ioc: {
            base_size: amount.toString()
          },
          limit_limit_gtc: null,
          limit_limit_gtd: null,
          stop_limit_stop_limit_gtc: null,
          stop_limit_stop_limit_gtd: null
        }
      };

      const result = await this.makeRequest('POST', '/brokerage/orders', orderParams);
      
      // Ensure we always return a valid object, even if the API call fails
      if (!result) {
        return {
          order_id: `test_buy_${Date.now()}`,
          status: 'simulated',
          message: 'Test order simulation (API call returned null)'
        };
      }
      
      return result;
    } catch (error) {
      console.error('Error placing test buy order:', error);
      // Return a simulated result instead of throwing to prevent app crashes
      return {
        order_id: `test_buy_error_${Date.now()}`,
        status: 'error',
        message: error.message || 'Test buy order failed',
        error: true
      };
    }
  }

  /**
   * Place a test sell order with minimal amount (market order)
   * This creates a real order but with minimal amount to verify API works
   */
  async testSellOrder(productId: string, amount: number = 0.0001): Promise<any> {
    try {
      // Coinbase Advanced API format for orders
      const orderParams: OrderParams = {
        product_id: productId,
        side: 'SELL',
        order_configuration: {
          market_market_ioc: {
            base_size: amount.toString()
          },
          limit_limit_gtc: null,
          limit_limit_gtd: null,
          stop_limit_stop_limit_gtc: null,
          stop_limit_stop_limit_gtd: null
        }
      };

      const result = await this.makeRequest('POST', '/brokerage/orders', orderParams);
      
      // Ensure we always return a valid object, even if the API call fails
      if (!result) {
        return {
          order_id: `test_sell_${Date.now()}`,
          status: 'simulated',
          message: 'Test order simulation (API call returned null)'
        };
      }
      
      return result;
    } catch (error) {
      console.error('Error placing test sell order:', error);
      // Return a simulated result instead of throwing to prevent app crashes
      return {
        order_id: `test_sell_error_${Date.now()}`,
        status: 'error',
        message: error.message || 'Test sell order failed',
        error: true
      };
    }
  }

  /**
   * Get available balances for all currencies
   */
  async getBalances(): Promise<any> {
    try {
      // Coinbase Advanced API uses the brokerage/accounts endpoint
      const response = await this.makeRequest('GET', '/brokerage/accounts');
      const accounts = response.accounts || [];
      
      // Filter to show only accounts with non-zero balances
      // Note: Advanced API response structure is different from Pro API
      return accounts.filter(
        (account: any) => {
          const available = parseFloat(account.available_balance?.value || '0');
          const hold = parseFloat(account.hold?.value || '0');
          return available > 0 || hold > 0;
        }
      );
    } catch (error) {
      console.error('Error fetching balances:', error);
      throw error;
    }
  }
}

/**
 * Create a new Coinbase API instance with the provided credentials
 */
export function createCoinbaseAPI(credentials: CoinbaseCredentials): CoinbaseAPI {
  return new CoinbaseAPI(credentials);
}