/**
 * Multi-Exchange Database Seeding Script
 * 
 * Initializes the database with supported exchanges, trading pairs, and their mappings.
 * This ensures the multi-exchange system can work immediately with your existing TradingView setup.
 */

import { db } from "../db";
import { 
  exchanges, 
  tradingPairs, 
  exchangePairs,
  InsertExchange,
  InsertTradingPair,
  InsertExchangePair
} from "@shared/schema";

export async function seedExchangeData(): Promise<void> {
  console.log('🔄 Seeding multi-exchange system...');

  try {
    // 1. Seed Exchanges
    await seedExchanges();
    
    // 2. Seed Trading Pairs
    await seedTradingPairs();
    
    // 3. Seed Exchange Pair Mappings
    await seedExchangePairs();
    
    console.log('✅ Multi-exchange system seeded successfully');
  } catch (error) {
    console.error('❌ Failed to seed exchange data:', error);
    throw error;
  }
}

async function seedExchanges(): Promise<void> {
  const exchangeData: InsertExchange[] = [
    {
      name: 'coinbase',
      displayName: 'Coinbase Advanced',
      apiVersion: 'v3',
      baseUrl: 'https://api.coinbase.com/api/v3/brokerage',
      websocketUrl: 'wss://advanced-trade-ws.coinbase.com',
      active: true,
      features: {
        spot: true,
        futures: false,
        margin: false,
        websockets: true,
        orderTypes: ['market', 'limit', 'stop', 'stop_limit'],
        timeInForce: ['GTC', 'IOC', 'FOK']
      },
      rateLimits: {
        requests_per_minute: 10000,
        orders_per_minute: 600
      },
      authRequirements: {
        apiKey: true,
        apiSecret: true,
        passphrase: false,
        sandbox: true
      },
      config: {
        minOrderSize: 0.00001,
        maxOrderSize: 1000000,
        pricePrecision: 8,
        quantityPrecision: 8,
        makerFee: 0.006,
        takerFee: 0.008
      }
    },

    {
      name: 'bitstamp',
      displayName: 'Bitstamp',
      apiVersion: 'v2',
      baseUrl: 'https://www.bitstamp.net/api/v2',
      websocketUrl: 'wss://ws.bitstamp.net',
      active: true,
      features: {
        spot: true,
        futures: false,
        margin: false,
        websockets: true,
        orderTypes: ['market', 'limit', 'stop'],
        timeInForce: ['GTC', 'IOC']
      },
      rateLimits: {
        requests_per_minute: 8000,
        orders_per_minute: 200
      },
      authRequirements: {
        apiKey: true,
        apiSecret: true,
        passphrase: true, // Customer ID
        sandbox: false
      },
      config: {
        minOrderSize: 0.00001,
        maxOrderSize: 1000000,
        pricePrecision: 8,
        quantityPrecision: 8,
        makerFee: 0.005,
        takerFee: 0.005
      }
    },

    {
      name: 'gemini',
      displayName: 'Gemini',
      apiVersion: 'v1',
      baseUrl: 'https://api.gemini.com/v1',
      websocketUrl: 'wss://api.gemini.com/v1/marketdata',
      active: true,
      features: {
        spot: true,
        futures: false,
        margin: false,
        websockets: true,
        orderTypes: ['market', 'limit', 'stop_limit'],
        timeInForce: ['GTC', 'IOC', 'FOK']
      },
      rateLimits: {
        requests_per_minute: 1200,
        orders_per_minute: 300
      },
      authRequirements: {
        apiKey: true,
        apiSecret: true,
        passphrase: false,
        sandbox: true
      },
      config: {
        minOrderSize: 0.00001,
        maxOrderSize: 1000000,
        pricePrecision: 8,
        quantityPrecision: 8,
        makerFee: 0.0035,
        takerFee: 0.0035
      }
    },

    {
      name: 'kraken',
      displayName: 'Kraken',
      apiVersion: 'v0',
      baseUrl: 'https://api.kraken.com/0',
      active: true,
      features: {
        spot: true,
        futures: true,
        margin: true,
        websockets: true,
        orderTypes: ['market', 'limit', 'stop', 'stop_limit'],
        timeInForce: ['GTC', 'IOC', 'FOK']
      },
      rateLimits: {
        requests_per_minute: 900,
        orders_per_minute: 60
      },
      authRequirements: {
        apiKey: true,
        apiSecret: true,
        passphrase: false,
        sandbox: false
      },
      config: {
        minOrderSize: 0.0001,
        maxOrderSize: 500000,
        pricePrecision: 8,
        quantityPrecision: 8,
        makerFee: 0.0016,
        takerFee: 0.0026
      }
    }
  ];

  // Insert exchanges, handling duplicates
  for (const exchange of exchangeData) {
    try {
      await db.insert(exchanges)
        .values(exchange)
        .onConflictDoUpdate({
          target: exchanges.name,
          set: {
            displayName: exchange.displayName,
            apiVersion: exchange.apiVersion,
            baseUrl: exchange.baseUrl,
            websocketUrl: exchange.websocketUrl,
            active: exchange.active,
            features: exchange.features,
            rateLimits: exchange.rateLimits,
            authRequirements: exchange.authRequirements,
            config: exchange.config,
            updatedAt: new Date()
          }
        });
      
      console.log(`📊 Seeded exchange: ${exchange.displayName}`);
    } catch (error) {
      console.error(`Failed to seed exchange ${exchange.name}:`, error);
    }
  }
}

async function seedTradingPairs(): Promise<void> {
  const tradingPairData: InsertTradingPair[] = [
    // Major crypto pairs
    { symbol: 'BTC/USD', baseAsset: 'BTC', quoteAsset: 'USD', category: 'spot' },
    { symbol: 'BTC/USDT', baseAsset: 'BTC', quoteAsset: 'USDT', category: 'spot' },
    { symbol: 'BTC/USDC', baseAsset: 'BTC', quoteAsset: 'USDC', category: 'spot' },
    { symbol: 'ETH/USD', baseAsset: 'ETH', quoteAsset: 'USD', category: 'spot' },
    { symbol: 'ETH/USDT', baseAsset: 'ETH', quoteAsset: 'USDT', category: 'spot' },
    { symbol: 'ETH/USDC', baseAsset: 'ETH', quoteAsset: 'USDC', category: 'spot' },
    { symbol: 'ETH/BTC', baseAsset: 'ETH', quoteAsset: 'BTC', category: 'spot' },
    
    // Popular altcoins
    { symbol: 'SOL/USD', baseAsset: 'SOL', quoteAsset: 'USD', category: 'spot' },
    { symbol: 'SOL/USDT', baseAsset: 'SOL', quoteAsset: 'USDT', category: 'spot' },
    { symbol: 'ADA/USD', baseAsset: 'ADA', quoteAsset: 'USD', category: 'spot' },
    { symbol: 'ADA/USDT', baseAsset: 'ADA', quoteAsset: 'USDT', category: 'spot' },
    { symbol: 'DOT/USD', baseAsset: 'DOT', quoteAsset: 'USD', category: 'spot' },
    { symbol: 'LINK/USD', baseAsset: 'LINK', quoteAsset: 'USD', category: 'spot' },
    { symbol: 'UNI/USD', baseAsset: 'UNI', quoteAsset: 'USD', category: 'spot' },
    { symbol: 'AAVE/USD', baseAsset: 'AAVE', quoteAsset: 'USD', category: 'spot' },
    
    // Layer 1 tokens
    { symbol: 'AVAX/USD', baseAsset: 'AVAX', quoteAsset: 'USD', category: 'spot' },
    { symbol: 'MATIC/USD', baseAsset: 'MATIC', quoteAsset: 'USD', category: 'spot' },
    { symbol: 'ATOM/USD', baseAsset: 'ATOM', quoteAsset: 'USD', category: 'spot' },
    { symbol: 'ALGO/USD', baseAsset: 'ALGO', quoteAsset: 'USD', category: 'spot' },
    
    // Traditional crypto
    { symbol: 'LTC/USD', baseAsset: 'LTC', quoteAsset: 'USD', category: 'spot' },
    { symbol: 'BCH/USD', baseAsset: 'BCH', quoteAsset: 'USD', category: 'spot' },
    { symbol: 'XRP/USD', baseAsset: 'XRP', quoteAsset: 'USD', category: 'spot' },
    { symbol: 'XLM/USD', baseAsset: 'XLM', quoteAsset: 'USD', category: 'spot' }
  ];

  // Insert trading pairs, handling duplicates
  for (const pair of tradingPairData) {
    try {
      await db.insert(tradingPairs)
        .values(pair)
        .onConflictDoUpdate({
          target: tradingPairs.symbol,
          set: {
            baseAsset: pair.baseAsset,
            quoteAsset: pair.quoteAsset,
            category: pair.category,
            updatedAt: new Date()
          }
        });
      
      console.log(`💱 Seeded trading pair: ${pair.symbol}`);
    } catch (error) {
      console.error(`Failed to seed trading pair ${pair.symbol}:`, error);
    }
  }
}

async function seedExchangePairs(): Promise<void> {
  // Get exchange and trading pair IDs
  const exchangeList = await db.select({ id: exchanges.id, name: exchanges.name }).from(exchanges);
  const pairList = await db.select({ id: tradingPairs.id, symbol: tradingPairs.symbol }).from(tradingPairs);

  const exchangeMap = new Map(exchangeList.map(e => [e.name, e.id]));
  const pairMap = new Map(pairList.map(p => [p.symbol, p.id]));

  // Define exchange-specific symbol mappings
  const exchangePairMappings = [
    // Coinbase mappings
    { exchange: 'coinbase', normalizedSymbol: 'BTC/USD', exchangeSymbol: 'BTC-USD', minOrderSize: 0.00001, fees: { maker: 0.006, taker: 0.008 } },
    { exchange: 'coinbase', normalizedSymbol: 'BTC/USDC', exchangeSymbol: 'BTC-USDC', minOrderSize: 0.00001, fees: { maker: 0.006, taker: 0.008 } },
    { exchange: 'coinbase', normalizedSymbol: 'ETH/USD', exchangeSymbol: 'ETH-USD', minOrderSize: 0.001, fees: { maker: 0.006, taker: 0.008 } },
    { exchange: 'coinbase', normalizedSymbol: 'ETH/USDC', exchangeSymbol: 'ETH-USDC', minOrderSize: 0.001, fees: { maker: 0.006, taker: 0.008 } },
    { exchange: 'coinbase', normalizedSymbol: 'ETH/BTC', exchangeSymbol: 'ETH-BTC', minOrderSize: 0.001, fees: { maker: 0.006, taker: 0.008 } },
    { exchange: 'coinbase', normalizedSymbol: 'SOL/USD', exchangeSymbol: 'SOL-USD', minOrderSize: 0.01, fees: { maker: 0.006, taker: 0.008 } },
    { exchange: 'coinbase', normalizedSymbol: 'ADA/USD', exchangeSymbol: 'ADA-USD', minOrderSize: 1, fees: { maker: 0.006, taker: 0.008 } },
    { exchange: 'coinbase', normalizedSymbol: 'DOT/USD', exchangeSymbol: 'DOT-USD', minOrderSize: 0.1, fees: { maker: 0.006, taker: 0.008 } },
    { exchange: 'coinbase', normalizedSymbol: 'LINK/USD', exchangeSymbol: 'LINK-USD', minOrderSize: 0.1, fees: { maker: 0.006, taker: 0.008 } },
    { exchange: 'coinbase', normalizedSymbol: 'UNI/USD', exchangeSymbol: 'UNI-USD', minOrderSize: 0.1, fees: { maker: 0.006, taker: 0.008 } },
    { exchange: 'coinbase', normalizedSymbol: 'AAVE/USD', exchangeSymbol: 'AAVE-USD', minOrderSize: 0.01, fees: { maker: 0.006, taker: 0.008 } },
    { exchange: 'coinbase', normalizedSymbol: 'AVAX/USD', exchangeSymbol: 'AVAX-USD', minOrderSize: 0.1, fees: { maker: 0.006, taker: 0.008 } },
    { exchange: 'coinbase', normalizedSymbol: 'MATIC/USD', exchangeSymbol: 'MATIC-USD', minOrderSize: 1, fees: { maker: 0.006, taker: 0.008 } },
    { exchange: 'coinbase', normalizedSymbol: 'ATOM/USD', exchangeSymbol: 'ATOM-USD', minOrderSize: 0.1, fees: { maker: 0.006, taker: 0.008 } },
    { exchange: 'coinbase', normalizedSymbol: 'ALGO/USD', exchangeSymbol: 'ALGO-USD', minOrderSize: 1, fees: { maker: 0.006, taker: 0.008 } },
    { exchange: 'coinbase', normalizedSymbol: 'LTC/USD', exchangeSymbol: 'LTC-USD', minOrderSize: 0.01, fees: { maker: 0.006, taker: 0.008 } },
    { exchange: 'coinbase', normalizedSymbol: 'BCH/USD', exchangeSymbol: 'BCH-USD', minOrderSize: 0.01, fees: { maker: 0.006, taker: 0.008 } },
    { exchange: 'coinbase', normalizedSymbol: 'XRP/USD', exchangeSymbol: 'XRP-USD', minOrderSize: 1, fees: { maker: 0.006, taker: 0.008 } },
    { exchange: 'coinbase', normalizedSymbol: 'XLM/USD', exchangeSymbol: 'XLM-USD', minOrderSize: 1, fees: { maker: 0.006, taker: 0.008 } },




    // Kraken mappings (different format)
    { exchange: 'kraken', normalizedSymbol: 'BTC/USD', exchangeSymbol: 'XXBTZUSD', minOrderSize: 0.0001, fees: { maker: 0.0016, taker: 0.0026 } },
    { exchange: 'kraken', normalizedSymbol: 'BTC/USDT', exchangeSymbol: 'XXBTZUSDT', minOrderSize: 0.0001, fees: { maker: 0.0016, taker: 0.0026 } },
    { exchange: 'kraken', normalizedSymbol: 'ETH/USD', exchangeSymbol: 'XETHZUSD', minOrderSize: 0.01, fees: { maker: 0.0016, taker: 0.0026 } },
    { exchange: 'kraken', normalizedSymbol: 'ETH/BTC', exchangeSymbol: 'XETHXXBT', minOrderSize: 0.01, fees: { maker: 0.0016, taker: 0.0026 } },
    { exchange: 'kraken', normalizedSymbol: 'SOL/USD', exchangeSymbol: 'SOLUSD', minOrderSize: 0.1, fees: { maker: 0.0016, taker: 0.0026 } },
    { exchange: 'kraken', normalizedSymbol: 'ADA/USD', exchangeSymbol: 'ADAUSD', minOrderSize: 10, fees: { maker: 0.0016, taker: 0.0026 } },
    { exchange: 'kraken', normalizedSymbol: 'DOT/USD', exchangeSymbol: 'DOTUSD', minOrderSize: 1, fees: { maker: 0.0016, taker: 0.0026 } },
    { exchange: 'kraken', normalizedSymbol: 'LINK/USD', exchangeSymbol: 'LINKUSD', minOrderSize: 1, fees: { maker: 0.0016, taker: 0.0026 } },
    { exchange: 'kraken', normalizedSymbol: 'UNI/USD', exchangeSymbol: 'UNIUSD', minOrderSize: 1, fees: { maker: 0.0016, taker: 0.0026 } },
    { exchange: 'kraken', normalizedSymbol: 'AAVE/USD', exchangeSymbol: 'AAVEUSD', minOrderSize: 0.1, fees: { maker: 0.0016, taker: 0.0026 } },
    { exchange: 'kraken', normalizedSymbol: 'AVAX/USD', exchangeSymbol: 'AVAXUSD', minOrderSize: 1, fees: { maker: 0.0016, taker: 0.0026 } },
    { exchange: 'kraken', normalizedSymbol: 'MATIC/USD', exchangeSymbol: 'MATICUSD', minOrderSize: 10, fees: { maker: 0.0016, taker: 0.0026 } },
    { exchange: 'kraken', normalizedSymbol: 'ATOM/USD', exchangeSymbol: 'ATOMUSD', minOrderSize: 1, fees: { maker: 0.0016, taker: 0.0026 } },
    { exchange: 'kraken', normalizedSymbol: 'ALGO/USD', exchangeSymbol: 'ALGOUSD', minOrderSize: 10, fees: { maker: 0.0016, taker: 0.0026 } },
    { exchange: 'kraken', normalizedSymbol: 'LTC/USD', exchangeSymbol: 'XLTCZUSD', minOrderSize: 0.1, fees: { maker: 0.0016, taker: 0.0026 } },
    { exchange: 'kraken', normalizedSymbol: 'BCH/USD', exchangeSymbol: 'BCHUSD', minOrderSize: 0.1, fees: { maker: 0.0016, taker: 0.0026 } },
    { exchange: 'kraken', normalizedSymbol: 'XRP/USD', exchangeSymbol: 'XXRPZUSD', minOrderSize: 10, fees: { maker: 0.0016, taker: 0.0026 } },
    { exchange: 'kraken', normalizedSymbol: 'XLM/USD', exchangeSymbol: 'XXLMZUSD', minOrderSize: 10, fees: { maker: 0.0016, taker: 0.0026 } },

    // Bitstamp mappings
    { exchange: 'bitstamp', normalizedSymbol: 'BTC/USD', exchangeSymbol: 'btcusd', minOrderSize: 0.00001, fees: { maker: 0.005, taker: 0.005 } },
    { exchange: 'bitstamp', normalizedSymbol: 'BTC/USDC', exchangeSymbol: 'btcusdc', minOrderSize: 0.00001, fees: { maker: 0.005, taker: 0.005 } },
    { exchange: 'bitstamp', normalizedSymbol: 'ETH/USD', exchangeSymbol: 'ethusd', minOrderSize: 0.001, fees: { maker: 0.005, taker: 0.005 } },
    { exchange: 'bitstamp', normalizedSymbol: 'ETH/USDC', exchangeSymbol: 'ethusdc', minOrderSize: 0.001, fees: { maker: 0.005, taker: 0.005 } },
    { exchange: 'bitstamp', normalizedSymbol: 'ETH/BTC', exchangeSymbol: 'ethbtc', minOrderSize: 0.001, fees: { maker: 0.005, taker: 0.005 } },
    { exchange: 'bitstamp', normalizedSymbol: 'LTC/USD', exchangeSymbol: 'ltcusd', minOrderSize: 0.01, fees: { maker: 0.005, taker: 0.005 } },
    { exchange: 'bitstamp', normalizedSymbol: 'XRP/USD', exchangeSymbol: 'xrpusd', minOrderSize: 1, fees: { maker: 0.005, taker: 0.005 } },
    { exchange: 'bitstamp', normalizedSymbol: 'ADA/USD', exchangeSymbol: 'adausd', minOrderSize: 1, fees: { maker: 0.005, taker: 0.005 } },
    { exchange: 'bitstamp', normalizedSymbol: 'DOT/USD', exchangeSymbol: 'dotusd', minOrderSize: 0.1, fees: { maker: 0.005, taker: 0.005 } },
    { exchange: 'bitstamp', normalizedSymbol: 'LINK/USD', exchangeSymbol: 'linkusd', minOrderSize: 0.1, fees: { maker: 0.005, taker: 0.005 } },
    { exchange: 'bitstamp', normalizedSymbol: 'UNI/USD', exchangeSymbol: 'uniusd', minOrderSize: 0.1, fees: { maker: 0.005, taker: 0.005 } },
    { exchange: 'bitstamp', normalizedSymbol: 'AAVE/USD', exchangeSymbol: 'aaveusd', minOrderSize: 0.01, fees: { maker: 0.005, taker: 0.005 } },
    { exchange: 'bitstamp', normalizedSymbol: 'MATIC/USD', exchangeSymbol: 'maticusd', minOrderSize: 1, fees: { maker: 0.005, taker: 0.005 } },
    { exchange: 'bitstamp', normalizedSymbol: 'ALGO/USD', exchangeSymbol: 'algousd', minOrderSize: 1, fees: { maker: 0.005, taker: 0.005 } },

    // Gemini mappings
    { exchange: 'gemini', normalizedSymbol: 'BTC/USD', exchangeSymbol: 'BTCUSD', minOrderSize: 0.00001, fees: { maker: 0.0035, taker: 0.0035 } },
    { exchange: 'gemini', normalizedSymbol: 'ETH/USD', exchangeSymbol: 'ETHUSD', minOrderSize: 0.001, fees: { maker: 0.0035, taker: 0.0035 } },
    { exchange: 'gemini', normalizedSymbol: 'ETH/BTC', exchangeSymbol: 'ETHBTC', minOrderSize: 0.001, fees: { maker: 0.0035, taker: 0.0035 } },
    { exchange: 'gemini', normalizedSymbol: 'LTC/USD', exchangeSymbol: 'LTCUSD', minOrderSize: 0.01, fees: { maker: 0.0035, taker: 0.0035 } },
    { exchange: 'gemini', normalizedSymbol: 'BCH/USD', exchangeSymbol: 'BCHUSD', minOrderSize: 0.01, fees: { maker: 0.0035, taker: 0.0035 } },
    { exchange: 'gemini', normalizedSymbol: 'LINK/USD', exchangeSymbol: 'LINKUSD', minOrderSize: 0.1, fees: { maker: 0.0035, taker: 0.0035 } },
    { exchange: 'gemini', normalizedSymbol: 'UNI/USD', exchangeSymbol: 'UNIUSD', minOrderSize: 0.1, fees: { maker: 0.0035, taker: 0.0035 } },
    { exchange: 'gemini', normalizedSymbol: 'AAVE/USD', exchangeSymbol: 'AAVEUSD', minOrderSize: 0.01, fees: { maker: 0.0035, taker: 0.0035 } },
    { exchange: 'gemini', normalizedSymbol: 'AVAX/USD', exchangeSymbol: 'AVAXUSD', minOrderSize: 0.1, fees: { maker: 0.0035, taker: 0.0035 } },
    { exchange: 'gemini', normalizedSymbol: 'DOT/USD', exchangeSymbol: 'DOTUSD', minOrderSize: 0.1, fees: { maker: 0.0035, taker: 0.0035 } }
  ];

  // Insert exchange pair mappings
  for (const mapping of exchangePairMappings) {
    const exchangeId = exchangeMap.get(mapping.exchange);
    const tradingPairId = pairMap.get(mapping.normalizedSymbol);

    if (!exchangeId || !tradingPairId) {
      console.warn(`Skipping mapping for ${mapping.exchange}:${mapping.normalizedSymbol} - missing IDs`);
      continue;
    }

    const exchangePairData: InsertExchangePair = {
      exchangeId,
      tradingPairId,
      exchangeSymbol: mapping.exchangeSymbol,
      exchangeMinOrderSize: mapping.minOrderSize,
      exchangeMaxOrderSize: 1000000,
      exchangeStepSize: mapping.minOrderSize,
      exchangeTickSize: 0.01,
      makerFee: mapping.fees.maker,
      takerFee: mapping.fees.taker,
      tradingEnabled: true
    };

    try {
      await db.insert(exchangePairs)
        .values(exchangePairData)
        .onConflictDoNothing(); // Avoid duplicates
      
      console.log(`🔗 Mapped ${mapping.exchange}: ${mapping.normalizedSymbol} -> ${mapping.exchangeSymbol}`);
    } catch (error) {
      console.error(`Failed to seed exchange pair mapping ${mapping.exchange}:${mapping.normalizedSymbol}:`, error);
    }
  }
}

// Export seeding function for use in other modules
export { seedExchangeData as default };