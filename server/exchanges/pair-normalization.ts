/**
 * Cryptocurrency Pair Normalization System
 * 
 * Provides unified pair mapping across multiple exchanges, enabling
 * seamless TradingView webhook integration with different exchange formats.
 */

export interface NormalizedPair {
  base: string;          // BTC, ETH, etc.
  quote: string;         // USD, USDT, etc.
  symbol: string;        // Normalized format: BTC/USD
  exchanges: {
    [exchangeId: string]: {
      symbol: string;      // Exchange-specific format
      precision: {
        amount: number;
        price: number;
      };
      limits: {
        amount: { min: number; max: number };
        price: { min: number; max: number };
      };
    };
  };
}

/**
 * Exchange-specific pair mappings
 */
const EXCHANGE_PAIR_FORMATS = {
  coinbase: {
    format: (base: string, quote: string) => `${base}-${quote}`,
    parse: (symbol: string) => {
      const [base, quote] = symbol.split('-');
      return { base, quote };
    }
  },

  kraken: {
    format: (base: string, quote: string) => {
      // Kraken uses special naming conventions
      const krakenMap: { [key: string]: string } = {
        'BTC': 'XBT',
        'USD': 'ZUSD',
        'EUR': 'ZEUR'
      };
      const krakenBase = krakenMap[base] || base;
      const krakenQuote = krakenMap[quote] || quote;
      return `${krakenBase}${krakenQuote}`;
    },
    parse: (symbol: string) => {
      const reverseMap: { [key: string]: string } = {
        'XBT': 'BTC',
        'ZUSD': 'USD',
        'ZEUR': 'EUR'
      };
      
      const quotes = ['ZUSD', 'ZEUR', 'USD', 'EUR', 'XBT', 'BTC'];
      for (const quote of quotes) {
        if (symbol.endsWith(quote)) {
          const base = symbol.slice(0, -quote.length);
          return {
            base: reverseMap[base] || base,
            quote: reverseMap[quote] || quote
          };
        }
      }
      throw new Error(`Cannot parse Kraken symbol: ${symbol}`);
    }
  },

  bitstamp: {
    format: (base: string, quote: string) => `${base}${quote}`.toLowerCase(),
    parse: (symbol: string) => {
      const upperSymbol = symbol.toUpperCase();
      const quotes = ['USD', 'EUR', 'BTC', 'ETH', 'USDC', 'USDT'];
      for (const quote of quotes) {
        if (upperSymbol.endsWith(quote)) {
          return {
            base: upperSymbol.slice(0, -quote.length),
            quote
          };
        }
      }
      throw new Error(`Cannot parse Bitstamp symbol: ${symbol}`);
    }
  },

  gemini: {
    format: (base: string, quote: string) => `${base}${quote}`.toUpperCase(),
    parse: (symbol: string) => {
      const upperSymbol = symbol.toUpperCase();
      const quotes = ['USD', 'BTC', 'ETH', 'USDC', 'DAI'];
      for (const quote of quotes) {
        if (upperSymbol.endsWith(quote)) {
          return {
            base: upperSymbol.slice(0, -quote.length),
            quote
          };
        }
      }
      throw new Error(`Cannot parse Gemini symbol: ${symbol}`);
    }
  },

  bybit: {
    format: (base: string, quote: string) => `${base}${quote}`,
    parse: (symbol: string) => {
      const quotes = ['USDT', 'USD', 'BTC', 'ETH'];
      for (const quote of quotes) {
        if (symbol.endsWith(quote)) {
          return {
            base: symbol.slice(0, -quote.length),
            quote
          };
        }
      }
      throw new Error(`Cannot parse Bybit symbol: ${symbol}`);
    }
  }
};

/**
 * Common cryptocurrency pairs with exchange-specific mappings
 */
const NORMALIZED_PAIRS: { [symbol: string]: NormalizedPair } = {
  'BTC/USD': {
    base: 'BTC',
    quote: 'USD',
    symbol: 'BTC/USD',
    exchanges: {
      coinbase: {
        symbol: 'BTC-USD',
        precision: { amount: 8, price: 2 },
        limits: { amount: { min: 0.001, max: 1000 }, price: { min: 0.01, max: 1000000 } }
      },
      binance: {
        symbol: 'BTCUSDT',
        precision: { amount: 6, price: 2 },
        limits: { amount: { min: 0.00001, max: 9000 }, price: { min: 0.01, max: 1000000 } }
      },
      kraken: {
        symbol: 'XBTUSD',
        precision: { amount: 8, price: 1 },
        limits: { amount: { min: 0.0001, max: 9000 }, price: { min: 0.1, max: 1000000 } }
      }
    }
  },
  'ETH/USD': {
    base: 'ETH',
    quote: 'USD',
    symbol: 'ETH/USD',
    exchanges: {
      coinbase: {
        symbol: 'ETH-USD',
        precision: { amount: 8, price: 2 },
        limits: { amount: { min: 0.001, max: 5000 }, price: { min: 0.01, max: 50000 } }
      },
      binance: {
        symbol: 'ETHUSDT',
        precision: { amount: 6, price: 2 },
        limits: { amount: { min: 0.00001, max: 100000 }, price: { min: 0.01, max: 50000 } }
      },
      kraken: {
        symbol: 'ETHUSD',
        precision: { amount: 8, price: 2 },
        limits: { amount: { min: 0.001, max: 100000 }, price: { min: 0.01, max: 50000 } }
      }
    }
  },
  'BTC/USDT': {
    base: 'BTC',
    quote: 'USDT',
    symbol: 'BTC/USDT',
    exchanges: {
      binance: {
        symbol: 'BTCUSDT',
        precision: { amount: 6, price: 2 },
        limits: { amount: { min: 0.00001, max: 9000 }, price: { min: 0.01, max: 1000000 } }
      },
      bybit: {
        symbol: 'BTCUSDT',
        precision: { amount: 6, price: 2 },
        limits: { amount: { min: 0.001, max: 100 }, price: { min: 0.5, max: 1000000 } }
      }
    }
  }
};

/**
 * Normalize incoming TradingView pair format to standard format
 */
export function normalizeTradingViewPair(pair: string): string {
  // Common TradingView formats: BTCUSD, BTC-USD, BTCUSDT, etc.
  pair = pair.toUpperCase().trim();
  
  // Handle formats with separators
  if (pair.includes('-')) {
    const [base, quote] = pair.split('-');
    return `${base}/${quote}`;
  }
  
  if (pair.includes('_')) {
    const [base, quote] = pair.split('_');
    return `${base}/${quote}`;
  }
  
  if (pair.includes('/')) {
    return pair; // Already normalized
  }
  
  // Handle concatenated formats (BTCUSD, BTCUSDT, etc.)
  const commonQuotes = ['USDT', 'BUSD', 'USD', 'EUR', 'BTC', 'ETH', 'BNB'];
  for (const quote of commonQuotes) {
    if (pair.endsWith(quote)) {
      const base = pair.slice(0, -quote.length);
      return `${base}/${quote}`;
    }
  }
  
  throw new Error(`Cannot normalize TradingView pair: ${pair}`);
}

/**
 * Get normalized pair information
 */
export function getNormalizedPair(symbol: string): NormalizedPair | null {
  const normalizedSymbol = normalizeTradingViewPair(symbol);
  return NORMALIZED_PAIRS[normalizedSymbol] || null;
}

/**
 * Get exchange-specific symbol for a normalized pair
 */
export function getExchangeSymbol(normalizedSymbol: string, exchangeId: string): string | null {
  const pair = NORMALIZED_PAIRS[normalizedSymbol];
  if (!pair || !pair.exchanges[exchangeId]) {
    return null;
  }
  return pair.exchanges[exchangeId].symbol;
}

/**
 * Convert exchange-specific symbol to normalized format
 */
export function fromExchangeSymbol(exchangeSymbol: string, exchangeId: string): string | null {
  const formatter = EXCHANGE_PAIR_FORMATS[exchangeId as keyof typeof EXCHANGE_PAIR_FORMATS];
  if (!formatter) {
    return null;
  }
  
  try {
    const { base, quote } = formatter.parse(exchangeSymbol);
    return `${base}/${quote}`;
  } catch {
    return null;
  }
}

/**
 * Get all supported pairs for an exchange
 */
export function getSupportedPairs(exchangeId: string): string[] {
  const supportedPairs: string[] = [];
  
  for (const [normalizedSymbol, pair] of Object.entries(NORMALIZED_PAIRS)) {
    if (pair.exchanges[exchangeId]) {
      supportedPairs.push(normalizedSymbol);
    }
  }
  
  return supportedPairs;
}

/**
 * Get precision and limits for a pair on a specific exchange
 */
export function getPairLimits(normalizedSymbol: string, exchangeId: string) {
  const pair = NORMALIZED_PAIRS[normalizedSymbol];
  if (!pair || !pair.exchanges[exchangeId]) {
    return null;
  }
  
  return {
    precision: pair.exchanges[exchangeId].precision,
    limits: pair.exchanges[exchangeId].limits
  };
}

/**
 * Validate if a trading pair is supported on an exchange
 */
export function isPairSupported(normalizedSymbol: string, exchangeId: string): boolean {
  const pair = NORMALIZED_PAIRS[normalizedSymbol];
  return !!(pair && pair.exchanges[exchangeId]);
}

/**
 * Add new normalized pair (for dynamic pair discovery)
 */
export function addNormalizedPair(pair: NormalizedPair): void {
  NORMALIZED_PAIRS[pair.symbol] = pair;
}

/**
 * Get all normalized pairs
 */
export function getAllNormalizedPairs(): { [symbol: string]: NormalizedPair } {
  return { ...NORMALIZED_PAIRS };
}