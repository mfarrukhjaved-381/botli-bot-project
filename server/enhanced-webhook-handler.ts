/**
 * Enhanced webhook signal detection and processing
 * Handles multiple webhook format types with particular focus on TradingView's signal format
 */

type WebhookSignal = {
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
};

type ParsedSignal = {
  action: 'buy' | 'sell';
  extractedPair: string;
  message: string;
  confidence: number;
  detectionMethod: string;
};

/**
 * Process webhook signal data to detect the intended action and trading pair
 */
export function parseWebhookSignal(signal: WebhookSignal): ParsedSignal {
  // Default values
  let action: 'buy' | 'sell' = 'buy';
  let pair = 'BTCUSDT';
  let detectionMethod = 'default';
  let message = 'Entry signal triggered';
  let confidence = 0.7;
  
  // 1. Check for TradingView-style nested format with strategy object
  if (signal.strategy && typeof signal.strategy === 'object') {
    console.log("Detected TradingView format with strategy object");
    
    // Extract order action from TradingView format
    if (signal.strategy.order_action) {
      const tvAction = signal.strategy.order_action.toLowerCase();
      if (tvAction === 'sell') {
        action = 'sell';
        confidence = 0.9;
      } else if (tvAction === 'buy') {
        action = 'buy';
        confidence = 0.9;
      }
      detectionMethod = 'tradingview_strategy';
    }
    
    // TradingView can also specify position as "flat" when exiting a position
    if (signal.strategy.position) {
      const position = signal.strategy.position.toLowerCase();
      if (position === 'flat') {
        action = 'sell';
        confidence = 0.9;
        detectionMethod = 'tradingview_position';
      } else if (position === 'long') {
        action = 'buy';
        confidence = 0.8;
      } else if (position === 'short') {
        action = 'sell';
        confidence = 0.8;
      }
    }
    
    // Extract pair from TradingView format (called ticker in TradingView)
    if (signal.strategy.ticker) {
      pair = signal.strategy.ticker;
    }
    
    // Get strategy name for better messages
    const strategyName = signal.strategy.strategy_name || 'TradingView';
    message = action === 'sell' 
      ? `Exit signal from ${strategyName} for ${pair}`
      : `Entry signal from ${strategyName} for ${pair}`;
  } 
  // 2. Check for signal with type field
  else if (signal.type) {
    const signalType = signal.type.toLowerCase();
    
    if (signalType === 'sell' || signalType === 'exit' || signalType === 'close') {
      action = 'sell';
      confidence = 0.8;
      detectionMethod = 'type_field';
    } else if (signalType === 'buy' || signalType === 'entry' || signalType === 'open') {
      action = 'buy';
      confidence = 0.8;
      detectionMethod = 'type_field';
    }
    
    // Extract pair
    pair = signal.symbol || signal.ticker || signal.pair || pair;
    
    // Use provided message or construct one
    message = signal.message || 
      (action === 'sell' ? `Exit signal for ${pair}` : `Entry signal for ${pair}`);
  }
  // 3. Check for standard action field
  else if (signal.action) {
    const actionValue = signal.action.toLowerCase();
    
    if (actionValue === 'sell' || actionValue === 'exit' || actionValue === 'close') {
      action = 'sell';
      confidence = 0.8;
    } else if (actionValue === 'buy' || actionValue === 'entry' || actionValue === 'open') {
      action = 'buy';
      confidence = 0.8;
    }
    
    detectionMethod = 'action_field';
    
    // Extract pair
    pair = signal.symbol || signal.pair || pair;
    
    // Use provided message or construct one
    message = signal.message || 
      (action === 'sell' ? `Exit signal for ${pair}` : `Entry signal for ${pair}`);
  }
  // 4. Check for direction field
  else if (signal.direction) {
    const direction = signal.direction.toLowerCase();
    
    if (direction === 'short' || direction === 'sell' || direction === 'down') {
      action = 'sell';
      confidence = 0.7;
      detectionMethod = 'direction_field';
    } else if (direction === 'long' || direction === 'buy' || direction === 'up') {
      action = 'buy';
      confidence = 0.7;
      detectionMethod = 'direction_field';
    }
    
    // Extract pair
    pair = signal.symbol || signal.ticker || signal.pair || pair;
    
    // Create appropriate message
    message = signal.message || `${direction.toUpperCase()} signal for ${pair}`;
  }
  // 5. Finally check message content as last resort
  else if (signal.message && typeof signal.message === 'string') {
    const lowerMessage = signal.message.toLowerCase();
    if (lowerMessage.includes('sell') || lowerMessage.includes('exit') || 
        lowerMessage.includes('close') || lowerMessage.includes('take profit') || 
        lowerMessage.includes('stop loss')) {
      action = 'sell';
      confidence = 0.6;
      message = signal.message;
      detectionMethod = 'message_content';
    } else if (lowerMessage.includes('buy') || lowerMessage.includes('entry') || 
              lowerMessage.includes('open') || lowerMessage.includes('long')) {
      action = 'buy';
      confidence = 0.6;
      message = signal.message;
      detectionMethod = 'message_content';
    }
  }
  
  // Return the parsed signal data
  return {
    action,
    extractedPair: pair,
    message,
    confidence,
    detectionMethod
  };
}