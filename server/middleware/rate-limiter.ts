// Simple in-memory rate limiter
const requests = new Map<string, number[]>();

export function rateLimit(maxRequests: number = 10, windowMs: number = 60000) {
  return (req: any, res: any, next: any) => {
    const ip = req.ip || req.connection.remoteAddress || 'unknown';
    const now = Date.now();
    
    // Clean old requests
    if (requests.has(ip)) {
      const userRequests = requests.get(ip)!.filter(time => now - time < windowMs);
      requests.set(ip, userRequests);
    } else {
      requests.set(ip, []);
    }
    
    const userRequests = requests.get(ip)!;
    
    if (userRequests.length >= maxRequests) {
      return res.status(429).json({ error: 'Too many requests' });
    }
    
    userRequests.push(now);
    next();
  };
}