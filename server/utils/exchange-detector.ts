/**
 * Exchange Detection Utility
 * Automatically detects exchange from API key format
 */

export interface ExchangeDetectionResult {
  exchange: string;
  confidence: 'high' | 'medium' | 'low';
  detected: boolean;
}

/**
 * Detect exchange from API key format
 */
export function detectExchange(apiKey: string): ExchangeDetectionResult {
  if (!apiKey || typeof apiKey !== 'string') {
    return { exchange: 'unknown', confidence: 'low', detected: false };
  }

  // Coinbase Advanced Trade API format
  if (apiKey.includes('organizations/') && apiKey.includes('/apiKeys/')) {
    return { exchange: 'coinbase', confidence: 'high', detected: true };
  }

  // Coinbase Pro legacy format
  if (apiKey.match(/^[a-f0-9]{32}$/i)) {
    return { exchange: 'coinbase_pro', confidence: 'medium', detected: true };
  }

  // Kraken format
  if (apiKey.match(/^[A-Za-z0-9+/]{56}=*$/)) {
    return { exchange: 'kraken', confidence: 'high', detected: true };
  }

  // Bitstamp format (typically 32-character hex string)
  if (apiKey.match(/^[A-Za-z0-9]{32}$/)) {
    return { exchange: 'bitstamp', confidence: 'medium', detected: true };
  }

  // Gemini format (typically starts with "account-" followed by alphanumeric)
  if (apiKey.match(/^account-[A-Za-z0-9]+$/)) {
    return { exchange: 'gemini', confidence: 'high', detected: true };
  }

  // Bitfinex format
  if (apiKey.match(/^[A-Za-z0-9]{29}$/)) {
    return { exchange: 'bitfinex', confidence: 'medium', detected: true };
  }

  return { exchange: 'unknown', confidence: 'low', detected: false };
}

/**
 * Validate API key format for detected exchange
 */
export function validateApiKeyFormat(apiKey: string, exchange: string): boolean {
  const detection = detectExchange(apiKey);
  return detection.detected && detection.exchange === exchange;
}

/**
 * Get exchange display name
 */
export function getExchangeDisplayName(exchange: string): string {
  const names: Record<string, string> = {
    'coinbase': 'Coinbase Advanced Trade',
    'kraken': 'Kraken',
    'bitstamp': 'Bitstamp',
    'gemini': 'Gemini'
  };
  return names[exchange] || exchange.toUpperCase();
}