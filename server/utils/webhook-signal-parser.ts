/**
 * Webhook Signal Parser
 * 
 * This utility helps detect and parse signals from various webhook formats,
 * with special focus on TradingView's nested structure.
 */

// Type definitions for signal formats
export interface WebhookSignal {
  action?: string;
  type?: string;
  side?: string;
  direction?: string;
  symbol?: string;
  pair?: string;
  ticker?: string;
  message?: string;
  strategy?: {
    order_action?: string;
    position?: string;
    ticker?: string;
    strategy_name?: string;
    [key: string]: any;
  };
  [key: string]: any;
}

export interface ParsedSignal {
  action: 'buy' | 'sell';
  pair: string;
  message: string;
  confidence: number;
  source: string;
}

/**
 * Parses a webhook signal to determine if it's a buy or sell signal
 */
export function parseWebhookSignal(signal: WebhookSignal): ParsedSignal {
  // Log the received signal structure
  console.log("Parsing webhook signal format:", {
    hasTradingViewFormat: !!signal.strategy,
    hasAction: !!signal.action,
    hasType: !!signal.type,
    hasDirection: !!signal.direction,
    topLevelKeys: Object.keys(signal)
  });
  
  // Default values
  let action: 'buy' | 'sell' = 'buy';
  let pair = 'BTCUSDT';
  let message = 'Trading signal received';
  let source = 'webhook';
  let confidence = 0.7;
  
  // CASE 1: TradingView format (nested strategy object)
  if (signal.strategy && typeof signal.strategy === 'object') {
    source = 'tradingview';
    
    // Extract trading pair
    if (signal.strategy.ticker) {
      pair = signal.strategy.ticker;
    }
    
    // Get strategy name for better messages
    const strategyName = signal.strategy.strategy_name || 'TradingView';
    
    // TradingView specifies the action in order_action field
    if (signal.strategy.order_action) {
      const orderAction = signal.strategy.order_action.toLowerCase();
      
      if (orderAction === 'sell') {
        action = 'sell';
        message = `Exit signal from ${strategyName} for ${pair}`;
        confidence = 0.9;
      } else if (orderAction === 'buy') {
        action = 'buy';
        message = `Entry signal from ${strategyName} for ${pair}`;
        confidence = 0.9;
      }
    }
    
    // Additional check for position (flat usually means exit)
    if (signal.strategy.position) {
      const position = signal.strategy.position.toLowerCase();
      
      if (position === 'flat') {
        action = 'sell';
        message = `Position closed for ${pair}`;
        confidence = 0.8;
      }
    }
  }
  // CASE 2: Simple action field format
  else if (signal.action) {
    const signalAction = signal.action.toLowerCase();
    
    if (signalAction === 'sell' || signalAction === 'exit') {
      action = 'sell';
      confidence = 0.8;
    } else if (signalAction === 'buy' || signalAction === 'entry') {
      action = 'buy';
      confidence = 0.8;
    }
    
    // Extract pair if available
    if (signal.symbol) pair = signal.symbol;
    else if (signal.pair) pair = signal.pair;
    
    // Extract message
    if (signal.message) {
      message = signal.message;
    } else {
      message = action === 'sell' ? `Exit signal for ${pair}` : `Entry signal for ${pair}`;
    }
    
    source = 'standard';
  }
  // CASE 3: Type or direction based format
  else if (signal.type || signal.direction) {
    const typeValue = (signal.type || signal.direction || '').toLowerCase();
    
    if (typeValue === 'sell' || typeValue === 'exit' || typeValue === 'short') {
      action = 'sell';
      confidence = 0.8;
    } else if (typeValue === 'buy' || typeValue === 'entry' || typeValue === 'long') {
      action = 'buy'; 
      confidence = 0.8;
    }
    
    // Extract pair if available
    if (signal.symbol) pair = signal.symbol;
    else if (signal.pair) pair = signal.pair;
    else if (signal.ticker) pair = signal.ticker;
    
    // Extract message
    if (signal.message) {
      message = signal.message;
    } else {
      message = action === 'sell' ? `Exit signal for ${pair}` : `Entry signal for ${pair}`;
    }
    
    source = 'type-based';
  }
  // CASE 4: Try to deduce from message content
  else if (signal.message) {
    const msgLower = signal.message.toLowerCase();
    
    if (msgLower.includes('sell') || msgLower.includes('exit') || 
        msgLower.includes('close') || msgLower.includes('short')) {
      action = 'sell';
      confidence = 0.7;
    } else if (msgLower.includes('buy') || msgLower.includes('entry') || 
              msgLower.includes('open') || msgLower.includes('long')) {
      action = 'buy';
      confidence = 0.7;
    }
    
    message = signal.message;
    source = 'message-content';
  }
  
  // Return the parsed result
  return {
    action,
    pair,
    message,
    confidence,
    source
  };
}