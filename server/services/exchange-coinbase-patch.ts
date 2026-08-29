/**
 * Coinbase Patch for Exchange Service
 * 
 * This patch integrates our custom CoinbaseAPI implementation
 * with the ExchangeService when handling Coinbase exchanges.
 */

import { createCoinbaseAPI, CoinbaseAPI } from './coinbase-api';
import { ExchangeCredentials } from '@shared/schema';
import { log } from '../vite';

/**
 * A wrapper class that provides CCXT-like interface for our Coinbase API
 * This allows the ExchangeService to use our custom Coinbase implementation seamlessly
 */
export class CoinbaseWrapper {
  private api: CoinbaseAPI;
  public id: string = 'coinbase';
  
  constructor(credentials: ExchangeCredentials) {
    // Create our custom Coinbase API instance
    this.api = createCoinbaseAPI({
      apiKey: credentials.apiKey,
      apiSecret: credentials.apiSecret
    });
    
    log('Created CoinbaseWrapper with custom Coinbase API implementation', 'exchange');
  }
  
  /**
   * Fetches status to verify connection works
   */
  async fetchStatus(): Promise<any> {
    try {
      // Use a simple authenticated endpoint like verifyCredentials instead
      const result = await this.api.verifyCredentials();
      return { status: result ? 'ok' : 'error' };
    } catch (error) {
      log(`CoinbaseWrapper status check failed: ${error}`, 'exchange');
      throw error;
    }
  }
  
  /**
   * Fetches balance information
   */
  async fetchBalance(): Promise<any> {
    try {
      const balances = await this.api.getBalances();
      
      // Convert to CCXT-like format
      const result: any = {
        info: balances,
        free: {},
        used: {},
        total: {}
      };
      
      // Format the data to match CCXT's expected output
      balances.forEach((account: any) => {
        const currency = account.currency || '';
        const available = parseFloat(account.available_balance?.value || '0');
        const hold = parseFloat(account.hold?.value || '0');
        const total = available + hold;
        
        result.free[currency] = available;
        result.used[currency] = hold;
        result.total[currency] = total;
      });
      
      return result;
    } catch (error) {
      log(`CoinbaseWrapper balance fetch failed: ${error}`, 'exchange');
      throw error;
    }
  }
  
  /**
   * Creates a market buy order
   */
  async createMarketBuyOrder(symbol: string, amount: number): Promise<any> {
    try {
      log(`CoinbaseWrapper creating market buy order for ${symbol}, amount: ${amount}`, 'exchange');
      
      // Format the symbol for Coinbase (BTC/USDT -> BTC-USDT)
      const productId = symbol.replace('/', '-');
      
      const result = await this.api.testBuyOrder(productId, amount);
      
      // Add null checks to prevent "Cannot read properties of null" errors
      if (!result) {
        throw new Error('Test buy order returned null result');
      }
      
      return {
        id: result.order_id || result.id || `test_buy_${Date.now()}`,
        symbol: symbol,
        type: 'market',
        side: 'buy',
        amount: amount,
        status: result.status || 'pending',
        info: result
      };
    } catch (error) {
      log(`CoinbaseWrapper market buy order failed: ${error}`, 'exchange');
      throw error;
    }
  }
  
  /**
   * Creates a market sell order
   */
  async createMarketSellOrder(symbol: string, amount: number): Promise<any> {
    try {
      log(`CoinbaseWrapper creating market sell order for ${symbol}, amount: ${amount}`, 'exchange');
      
      // Format the symbol for Coinbase (BTC/USDT -> BTC-USDT)
      const productId = symbol.replace('/', '-');
      
      const result = await this.api.testSellOrder(productId, amount);
      
      // Add null checks to prevent "Cannot read properties of null" errors
      if (!result) {
        throw new Error('Test sell order returned null result');
      }
      
      return {
        id: result.order_id || result.id || `test_sell_${Date.now()}`,
        symbol: symbol,
        type: 'market',
        side: 'sell',
        amount: amount,
        status: result.status || 'pending',
        info: result
      };
    } catch (error) {
      log(`CoinbaseWrapper market sell order failed: ${error}`, 'exchange');
      throw error;
    }
  }
  
  /**
   * Creates a limit buy order
   */
  async createLimitBuyOrder(symbol: string, amount: number, price: number): Promise<any> {
    // For testing purposes, we can stub this method
    // In a production version, this would be implemented
    throw new Error('Limit orders not yet implemented in Coinbase wrapper');
  }
  
  /**
   * Creates a limit sell order
   */
  async createLimitSellOrder(symbol: string, amount: number, price: number): Promise<any> {
    // For testing purposes, we can stub this method
    // In a production version, this would be implemented
    throw new Error('Limit orders not yet implemented in Coinbase wrapper');
  }
  
  /**
   * Fetch ticker for a symbol
   */
  async fetchTicker(symbol: string): Promise<any> {
    try {
      // Format the symbol for Coinbase (BTC/USDT -> BTC-USDT)
      const productId = symbol.replace('/', '-');
      
      // Get the current market price
      const price = await this.api.getMarketPrice(productId);
      
      // Return in CCXT-compatible format
      return {
        symbol: symbol,
        timestamp: Date.now(),
        datetime: new Date().toISOString(),
        high: undefined,
        low: undefined,
        bid: undefined,
        bidVolume: undefined,
        ask: undefined,
        askVolume: undefined,
        vwap: undefined,
        open: undefined,
        close: price,
        last: price,
        previousClose: undefined,
        change: undefined,
        percentage: undefined,
        average: undefined,
        baseVolume: undefined,
        quoteVolume: undefined,
        info: { price }
      };
    } catch (error) {
      log(`CoinbaseWrapper ticker fetch failed: ${error}`, 'exchange');
      throw error;
    }
  }
  
  /**
   * Load markets from exchange
   * This is called by loadMarkets() and cached
   */
  async fetchMarkets(): Promise<any> {
    // Return a minimal implementation for now
    // In production, this would fetch actual markets from Coinbase API
    return {
      'BTC/USDT': {
        id: 'BTC-USDT',
        symbol: 'BTC/USDT',
        base: 'BTC',
        quote: 'USDT',
        baseId: 'BTC',
        quoteId: 'USDT',
        active: true,
        precision: {
          amount: 8,
          price: 2
        },
        limits: {
          amount: {
            min: 0.0001,
            max: 1000
          },
          price: {
            min: 0.01,
            max: 1000000
          },
          cost: {
            min: 1,
            max: 1000000
          }
        }
      },
      'ETH/USDT': {
        id: 'ETH-USDT',
        symbol: 'ETH/USDT',
        base: 'ETH',
        quote: 'USDT',
        baseId: 'ETH',
        quoteId: 'USDT',
        active: true,
        precision: {
          amount: 8,
          price: 2
        },
        limits: {
          amount: {
            min: 0.001,
            max: 1000
          },
          price: {
            min: 0.01,
            max: 100000
          },
          cost: {
            min: 1,
            max: 100000
          }
        }
      }
    };
  }
  
  /**
   * Load markets wrapper
   */
  async loadMarkets(): Promise<any> {
    return await this.fetchMarkets();
  }
}

// Export a function to patch the ExchangeService
export function patchExchangeService(exchangeService: any): void {
  // Store the original initializeExchange method
  const originalInitializeExchange = exchangeService.initializeExchange.bind(exchangeService);
  
  // Replace with our patched version that uses CoinbaseWrapper for Coinbase
  exchangeService.initializeExchange = async function(credentials: ExchangeCredentials): Promise<any> {
    try {
      const exchangeId = credentials.exchange.toLowerCase();
      
      // If this is Coinbase, use our custom wrapper
      if (exchangeId === 'coinbase') {
        log('Using custom CoinbaseWrapper instead of CCXT for Coinbase', 'exchange');
        
        const uniqueKey = `${credentials.userId}-${exchangeId}`;
        
        // Check if we already have an instance
        if (this.exchanges.has(uniqueKey)) {
          const exchange = this.exchanges.get(uniqueKey)!;
          
          // Fast authentication check
          try {
            await exchange.fetchStatus();
            return exchange;
          } catch (e) {
            // Connection might be stale, recreate
            this.exchanges.delete(uniqueKey);
            log(`Removed stale Coinbase connection for ${uniqueKey}`, 'exchange');
          }
        }
        
        // Create a new wrapper
        const wrapper = new CoinbaseWrapper(credentials);
        
        // Store it in the exchange map
        this.exchanges.set(uniqueKey, wrapper);
        
        // No need to load markets in background, wrapper handles it
        
        log(`Successfully connected to Coinbase for user ${credentials.userId} using custom wrapper`, 'exchange');
        return wrapper;
      }
      
      // For all other exchanges, use the original method
      return await originalInitializeExchange(credentials);
      
    } catch (error: any) {
      log(`Failed to initialize exchange: ${error.message}`, 'exchange');
      throw new Error(`Failed to connect to exchange: ${error.message}`);
    }
  };
  
  log('Exchange service patched to use custom Coinbase implementation', 'exchange');
}