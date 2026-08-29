/**
 * Signal Parser Utility
 * 
 * This utility provides functions to analyze and parse trading signals
 * from various sources (TradingView, webhooks, etc.) to properly
 * classify them as buy/entry or sell/exit signals.
 */

// Type definition for signal data
interface SignalData {
  action?: string;
  message?: string;
  symbol?: string;
  pair?: string;
  side?: string;
  position?: string;
  type?: string;
  direction?: string;
  [key: string]: any; // Allow any other properties
}

// Result interface for parsed signal
interface ParsedSignal {
  action: string;
  extractedPair: string;
  message: string;
  confidence: number;
  detectionMethod: string;
}

/**
 * Parses a trading signal to determine if it's a buy/entry or sell/exit signal
 * Uses multiple detection methods for reliability:
 * 1. Direct action field
 * 2. Message content analysis
 * 3. Side/direction/position field analysis
 * 4. Keywords in various fields
 */
export function parseSignalAction(signal: SignalData): ParsedSignal {
  // Default result to be returned if analysis is inconclusive
  const defaultResult: ParsedSignal = {
    action: 'buy',
    extractedPair: signal.symbol || signal.pair || 'BTCUSDT',
    message: signal.message || 'Signal triggered',
    confidence: 0,
    detectionMethod: 'default'
  };
  
  // Pre-process TradingView Pine Script format (strategy object)
  if (signal.strategy && typeof signal.strategy === 'object') {
    const strategy = signal.strategy;
    
    // Extract relevant fields from TradingView strategy object
    if (strategy.order_action) {
      signal.action = strategy.order_action;
    }
    
    if (strategy.position_size !== undefined) {
      // Negative position size often indicates closing/exit
      if (strategy.position_size < 0) {
        signal.action = 'sell';
      } else if (strategy.position_size > 0) {
        signal.action = 'buy';
      }
    }
    
    // Market position changes
    if (strategy.market_position) {
      if (strategy.market_position === 'flat' && strategy.prev_market_position === 'long') {
        signal.action = 'sell'; // Closing a long position
      } else if (strategy.market_position === 'long' && 
                (strategy.prev_market_position === 'flat' || !strategy.prev_market_position)) {
        signal.action = 'buy'; // Opening a long position
      }
    }
    
    // Order ID often contains information
    if (strategy.order_id && typeof strategy.order_id === 'string') {
      const orderId = strategy.order_id.toLowerCase();
      if (orderId.includes('close') || orderId.includes('exit')) {
        signal.action = 'sell';
      } else if (orderId.includes('open') || orderId.includes('entry')) {
        signal.action = 'buy';
      }
    }
  }
  
  // Convert signal to lowercase for easier string matching
  const lowerCaseSignal = Object.entries(signal).reduce((acc, [key, value]) => {
    if (typeof value === 'string') {
      acc[key] = value.toLowerCase();
    } else {
      acc[key] = value;
    }
    return acc;
  }, {} as Record<string, any>);
  
  // Log the normalized signal for debugging
  console.log('Normalized signal for parsing:', lowerCaseSignal);
  
  // Detection method 1: Check direct action field
  if (lowerCaseSignal.action) {
    const action = lowerCaseSignal.action;
    
    // Direct sell action indicators
    if (
      action === 'sell' || 
      action === 'exit' || 
      action === 'close' || 
      action === 'short'
    ) {
      return {
        action: 'sell',
        extractedPair: signal.symbol || signal.pair || 'BTCUSDT',
        message: signal.message || 'Exit/Sell signal triggered',
        confidence: 0.9,
        detectionMethod: 'action_field'
      };
    }
    
    // Direct buy action indicators
    if (
      action === 'buy' || 
      action === 'entry' || 
      action === 'open' || 
      action === 'long'
    ) {
      return {
        action: 'buy',
        extractedPair: signal.symbol || signal.pair || 'BTCUSDT',
        message: signal.message || 'Entry/Buy signal triggered',
        confidence: 0.9,
        detectionMethod: 'action_field'
      };
    }
  }
  
  // Detection method 2: Check side or position fields
  if (lowerCaseSignal.side || lowerCaseSignal.position || lowerCaseSignal.direction) {
    const sideValue = (lowerCaseSignal.side || lowerCaseSignal.position || lowerCaseSignal.direction || '').toLowerCase();
    
    if (sideValue === 'sell' || sideValue === 'short' || sideValue === 'exit' || sideValue === 'down') {
      return {
        action: 'sell',
        extractedPair: signal.symbol || signal.pair || 'BTCUSDT',
        message: signal.message || 'Exit/Sell signal triggered',
        confidence: 0.85,
        detectionMethod: 'side_field'
      };
    }
    
    if (sideValue === 'buy' || sideValue === 'long' || sideValue === 'entry' || sideValue === 'up') {
      return {
        action: 'buy',
        extractedPair: signal.symbol || signal.pair || 'BTCUSDT',
        message: signal.message || 'Entry/Buy signal triggered',
        confidence: 0.85,
        detectionMethod: 'side_field'
      };
    }
  }
  
  // Detection method 3: Check message content (most complex)
  if (lowerCaseSignal.message) {
    const message = lowerCaseSignal.message.toLowerCase();
    
    // Exit/Sell signal indicators in message
    const exitKeywords = [
      'exit', 'sell', 'close', 'sold', 'short', 'take profit', 'stop loss',
      'exited', 'closed', 'shorted', 'exit signal', 'sell signal'
    ];
    
    for (const keyword of exitKeywords) {
      if (message.includes(keyword)) {
        return {
          action: 'sell',
          extractedPair: signal.symbol || signal.pair || 'BTCUSDT',
          message: signal.message || 'Exit/Sell signal from message content',
          confidence: 0.8,
          detectionMethod: 'message_content'
        };
      }
    }
    
    // Entry/Buy signal indicators in message
    const entryKeywords = [
      'entry', 'buy', 'open', 'bought', 'long', 'enter', 
      'entered', 'opened', 'longed', 'entry signal', 'buy signal'
    ];
    
    for (const keyword of entryKeywords) {
      if (message.includes(keyword)) {
        return {
          action: 'buy',
          extractedPair: signal.symbol || signal.pair || 'BTCUSDT',
          message: signal.message || 'Entry/Buy signal from message content',
          confidence: 0.8,
          detectionMethod: 'message_content'
        };
      }
    }
  }
  
  // Detection method 4: Check for type field indicators
  if (lowerCaseSignal.type) {
    const type = lowerCaseSignal.type.toLowerCase();
    
    if (type === 'exit' || type === 'sell' || type === 'close' || type === 'short') {
      return {
        action: 'sell',
        extractedPair: signal.symbol || signal.pair || 'BTCUSDT',
        message: signal.message || 'Exit/Sell signal from type field',
        confidence: 0.75,
        detectionMethod: 'type_field'
      };
    }
    
    if (type === 'entry' || type === 'buy' || type === 'open' || type === 'long') {
      return {
        action: 'buy',
        extractedPair: signal.symbol || signal.pair || 'BTCUSDT',
        message: signal.message || 'Entry/Buy signal from type field',
        confidence: 0.75,
        detectionMethod: 'type_field'
      };
    }
  }
  
  // Final check: Extract cryptocurrency pair more reliably
  const extractedPair = extractCryptoPair(signal) || defaultResult.extractedPair;
  
  // At this point, we couldn't definitively determine the action type
  // Return the default with the extracted pair
  return {
    ...defaultResult,
    extractedPair,
    message: `${defaultResult.action.toUpperCase()} signal detected (low confidence)`,
    confidence: 0.4,
    detectionMethod: 'fallback'
  };
}

/**
 * Attempts to extract a cryptocurrency pair from a signal object
 * using various common field names and formats
 */
function extractCryptoPair(signal: SignalData): string | null {
  // Check direct pair fields first
  if (signal.symbol) return signal.symbol;
  if (signal.pair) return signal.pair;
  if (signal.ticker) return signal.ticker;
  if (signal.market) return signal.market;
  
  // Try to extract from the message if present
  if (signal.message) {
    const message = signal.message.toUpperCase();
    
    // Common patterns for crypto pairs
    const patterns = [
      /[A-Z]{2,5}\/[A-Z]{2,5}/,  // BTC/USD
      /[A-Z]{2,5}[_-][A-Z]{2,5}/, // BTC_USD or BTC-USD
      /[A-Z]{2,5}USD[TC]/,       // BTCUSDT or BTCUSDC 
      /[A-Z]{2,5}BTC/,           // ETHBTC
      /[A-Z]{2,5}ETH/            // LINKETH
    ];
    
    for (const pattern of patterns) {
      const match = message.match(pattern);
      if (match && match[0]) {
        return match[0];
      }
    }
  }
  
  // Default to BTCUSDT if no pair is found
  return null;
}