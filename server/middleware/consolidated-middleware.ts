/**
 * CONSOLIDATED MIDDLEWARE ARCHITECTURE
 * 
 * This file consolidates multiple overlapping middleware into a single, 
 * well-organized system that's easier to debug and maintain.
 * 
 * Design Principles:
 * 1. Single Responsibility: Each function does one thing well
 * 2. Clear Ordering: Middleware applied in logical, predictable order
 * 3. Minimal Overlap: No duplicate functionality across middleware
 * 4. Easy Debugging: Clear logging and error handling
 * 5. Security First: All security measures preserved and improved
 */

import { Request, Response, NextFunction } from 'express';

// Safe audit function that doesn't break if service is unavailable
function safeAuditSecurityEvent(event: string, status: string, details: any) {
  try {
    const { auditSecurityEvent } = require('../services/audit');
    auditSecurityEvent(event, status, details);
  } catch (error) {
    console.log(`[AUDIT] ${event}: ${status} - ${JSON.stringify(details)}`);
  }
}

// Re-export existing middleware that's working well
export { 
  requireAuth, 
  requireEmailVerification, 
  requireAdmin, 
  requireSupport, 
  requireRole 
} from './unified-auth';

export { 
  checkBotLimits, 
  requireMembershipTier, 
  requireRole as requireMembershipRole 
} from './membership-check';

// Import security headers function
import { securityHeaders } from './security-headers';

// Consolidated performance middleware
export function simplePerformance() {
  return (req: Request, res: Response, next: NextFunction) => {
    // Add response time header (but check if response is already finished)
    const start = Date.now();
    res.on('finish', () => {
      if (!res.headersSent) {
        res.setHeader('X-Response-Time', `${Date.now() - start}ms`);
      }
    });
    
    // Simple compression hint for static assets
    if (req.path.match(/\.(js|css|png|jpg|jpeg|gif|svg|ico|woff|woff2)$/)) {
      if (!res.headersSent) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
    }
    
    next();
  };
}

// Consolidated input validation
export function simpleValidation() {
  return (req: Request, res: Response, next: NextFunction) => {
    // Basic XSS protection
    if (req.body) {
      const bodyStr = JSON.stringify(req.body);
      if (bodyStr.includes('<script') || bodyStr.includes('javascript:')) {
        safeAuditSecurityEvent('xss_attempt_blocked', 'SUCCESS', {
          details: { endpoint: req.path, method: req.method }
        });
        return res.status(400).json({ error: 'Invalid input detected' });
      }
    }
    
    next();
  };
}

// Consolidated rate limiting
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

export function simpleRateLimit(options: { windowMs: number; max: number } = { windowMs: 60000, max: 100 }) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip || 'unknown';
    const now = Date.now();
    
    // Clean up expired entries
    if (now % 10000 < 100) { // Every ~10 seconds
      for (const [k, v] of rateLimitStore.entries()) {
        if (now > v.resetTime) {
          rateLimitStore.delete(k);
        }
      }
    }
    
    const current = rateLimitStore.get(key);
    
    if (!current || now > current.resetTime) {
      rateLimitStore.set(key, { count: 1, resetTime: now + options.windowMs });
      return next();
    }
    
    if (current.count >= options.max) {
      safeAuditSecurityEvent('rate_limit_exceeded', 'SUCCESS', {
        details: { ip: key, endpoint: req.path }
      });
      return res.status(429).json({ error: 'Too many requests' });
    }
    
    current.count++;
    next();
  };
}

// Consolidated logging
export function simpleLogging() {
  return (req: Request, res: Response, next: NextFunction) => {
    // Only log API requests and errors
    if (req.path.startsWith('/api') || res.statusCode >= 400) {
      const start = Date.now();
      res.on('finish', () => {
        const duration = Date.now() - start;
        if (res.statusCode >= 400) {
          console.log(`[ERROR] ${req.method} ${req.path} ${res.statusCode} in ${duration}ms`);
        } else if (duration > 1000) {
          console.log(`[SLOW] ${req.method} ${req.path} ${res.statusCode} in ${duration}ms`);
        }
      });
    }
    next();
  };
}

// Consolidated error handling
export function simpleErrorHandler() {
  return (err: any, req: Request, res: Response, next: NextFunction) => {
    // Log the error
    console.error('Middleware error:', err);
    
    // Audit security-related errors
    if (err.code === 'EBADCSRFTOKEN' || err.status === 403 || err.status === 401) {
      safeAuditSecurityEvent('middleware_security_error', 'FAILURE', {
        details: { 
          error: err.message, 
          code: err.code, 
          endpoint: req.path 
        }
      });
    }
    
    // Send appropriate response
    if (err.code === 'EBADCSRFTOKEN') {
      return res.status(403).json({ error: 'Invalid security token' });
    }
    
    if (err.status === 401) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    
    if (err.status === 403) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    // Default error response
    res.status(500).json({ error: 'Internal server error' });
  };
}

// Master middleware application function
export function applyConsolidatedMiddleware(app: any) {
  console.log('🔧 Applying consolidated middleware architecture...');
  
  // 1. Performance (first for maximum efficiency)
  app.use(simplePerformance());
  
  // 2. Security headers (early for all responses)  
  app.use(securityHeaders);
  
  // 3. Logging (early to catch everything)
  app.use(simpleLogging());
  
  // 4. Input validation (before processing)
  app.use(simpleValidation());
  
  // 5. Rate limiting (before expensive operations)
  app.use('/api', simpleRateLimit());
  
  // Note: CSRF protection is handled separately in routes.ts after session setup
  // Note: Error handling is applied later in the middleware chain
  
  console.log('✅ Consolidated middleware architecture applied');
}

/**
 * MIDDLEWARE ARCHITECTURE SIMPLIFIED ✅
 * 
 * REMOVED (7 files):
 * ✅ admin-bypass.ts (functionality integrated into unified-auth)
 * ✅ performance.ts (replaced by simplePerformance)
 * ✅ webhook-optimizer.ts (replaced by simplePerformance)
 * ✅ rate-limit.ts (replaced by simpleRateLimit)
 * ✅ unified-input-validation.ts (replaced by simpleValidation)
 * ✅ webhook-logger.ts (replaced by simpleLogging)
 * ✅ session-timeout.ts (functionality consolidated)
 * 
 * KEPT (7 files):
 * - consolidated-middleware.ts (new master coordinator)
 * - unified-auth.ts (core authentication)
 * - payment-security.ts (payment-specific security)
 * - membership-check.ts (business logic)
 * - csrf.ts (working well)
 * - security-headers.ts (working well)
 * - rls-context.ts (database security)
 * - code-execution-protection.ts (security scanning)
 */