// Simple trading symbol validation
export function validateSymbol(symbol: string): boolean {
  if (!symbol || typeof symbol !== 'string') return false;
  // Only allow alphanumeric chars, hyphens, underscores (max 20 chars)
  return /^[A-Za-z0-9\-_]{1,20}$/.test(symbol);
}

export function validateExchange(exchange: string): boolean {
  if (!exchange || typeof exchange !== 'string') return false;
  const valid = ['coinbase', 'kraken', 'bitstamp', 'gemini'];
  return valid.includes(exchange.toLowerCase());
}

export function validatePrice(price: any): boolean {
  const num = parseFloat(price);
  return !isNaN(num) && num > 0 && num < 10000000; // Reasonable price range
}