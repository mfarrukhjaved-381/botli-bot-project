/**
 * Security Headers Middleware
 * 
 * Implements comprehensive security headers to protect against common web vulnerabilities
 * including XSS, clickjacking, MIME type confusion, and other security threats.
 */

import { Request, Response, NextFunction } from 'express';
import { logAuditEvent, AuditCategory, AuditSeverity } from '../services/audit';

/**
 * Security headers configuration
 */
const SECURITY_HEADERS = {
  // Prevent clickjacking attacks
  'X-Frame-Options': 'DENY',
  
  // Enable XSS protection in browsers
  'X-XSS-Protection': '1; mode=block',
  
  // Prevent MIME type sniffing
  'X-Content-Type-Options': 'nosniff',
  
  // Referrer policy for privacy
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  
  // Permissions policy to restrict dangerous features
  'Permissions-Policy': [
    'camera=()',
    'microphone=()',
    'geolocation=()',
    'payment=()',
    'usb=()',
    'magnetometer=()',
    'gyroscope=()',
    'accelerometer=()'
  ].join(', '),
  
  // Remove server information
  'X-Powered-By': '',
  
  // Cross-Origin policies
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-site'
};

/**
 * Content Security Policy configuration
 * Strict CSP to prevent XSS and injection attacks
 */
const CSP_DIRECTIVES = {
  'default-src': ["'self'"],
  'script-src': [
    "'self'",
    "'unsafe-inline'", // Required for Vite development
    "'unsafe-eval'", // Required for React development
    'https://js.stripe.com', // Stripe payments
    'https://checkout.stripe.com'
  ],
  'style-src': [
    "'self'",
    "'unsafe-inline'", // Required for styled components and CSS-in-JS
    'https://fonts.googleapis.com'
  ],
  'font-src': [
    "'self'",
    'https://fonts.gstatic.com'
  ],
  'img-src': [
    "'self'",
    'data:', // For base64 images
    'https:', // Allow HTTPS images
    'blob:' // For generated images/charts
  ],
  'connect-src': [
    "'self'",
    'https://api.stripe.com', // Stripe API
    'https://checkout.stripe.com',
    'wss:', // WebSocket connections
    'ws:' // WebSocket connections (development)
  ],
  'frame-src': [
    'https://js.stripe.com',
    'https://checkout.stripe.com'
  ],
  'object-src': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
  'frame-ancestors': ["'none'"], // Prevent embedding
  'block-all-mixed-content': [], // Block mixed content
  'upgrade-insecure-requests': [] // Upgrade HTTP to HTTPS
};

/**
 * HTTP Strict Transport Security (HSTS) configuration
 * Forces HTTPS connections and prevents downgrade attacks
 */
const HSTS_CONFIG = {
  maxAge: 31536000, // 1 year in seconds
  includeSubDomains: true,
  preload: true
};

/**
 * Generate Content Security Policy header value
 */
function generateCSP(): string {
  return Object.entries(CSP_DIRECTIVES)
    .map(([directive, sources]) => {
      if (sources.length === 0) {
        return directive;
      }
      return `${directive} ${sources.join(' ')}`;
    })
    .join('; ');
}

/**
 * Generate HSTS header value
 */
function generateHSTS(): string {
  let hsts = `max-age=${HSTS_CONFIG.maxAge}`;
  if (HSTS_CONFIG.includeSubDomains) {
    hsts += '; includeSubDomains';
  }
  if (HSTS_CONFIG.preload) {
    hsts += '; preload';
  }
  return hsts;
}

/**
 * Security headers middleware
 * Applies comprehensive security headers to all responses
 */
export function securityHeaders(req: Request, res: Response, next: NextFunction): void {
  // Apply standard security headers
  Object.entries(SECURITY_HEADERS).forEach(([header, value]) => {
    if (value) {
      res.setHeader(header, value);
    } else {
      // Remove header (like X-Powered-By)
      res.removeHeader(header);
    }
  });
  
  // Apply Content Security Policy
  res.setHeader('Content-Security-Policy', generateCSP());
  
  // Apply HSTS only for HTTPS connections
  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', generateHSTS());
  }
  
  // Log security header application for audit trail
  if (process.env.NODE_ENV !== 'production') {
    console.log(`Security headers applied to ${req.method} ${req.path}`);
  }
  
  next();
}

/**
 * Enhanced security headers for sensitive endpoints
 * Additional security measures for authentication and admin endpoints
 */
export function enhancedSecurityHeaders(req: Request, res: Response, next: NextFunction): void {
  // Apply base security headers first
  securityHeaders(req, res, next);
  
  // Additional headers for sensitive endpoints
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  
  // Prevent DNS prefetching for sensitive pages
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  
  // Log enhanced security application
  logAuditEvent(
    AuditCategory.SECURITY,
    AuditSeverity.INFO,
    'ENHANCED_SECURITY_HEADERS_APPLIED',
    'SUCCESS',
    {
      req,
      details: {
        endpoint: req.path,
        method: req.method,
        userAgent: req.get('User-Agent'),
        ip: req.ip
      }
    }
  );
}

/**
 * CSP violation reporting endpoint
 * Handles Content Security Policy violation reports
 */
export function cspViolationHandler(req: Request, res: Response): void {
  const violation = req.body;
  
  // Log CSP violation for security monitoring
  logAuditEvent(
    AuditCategory.SECURITY,
    AuditSeverity.WARNING,
    'CSP_VIOLATION_DETECTED',
    'FAILURE',
    {
      req,
      details: {
        violation: violation,
        userAgent: req.get('User-Agent'),
        ip: req.ip,
        timestamp: new Date().toISOString()
      }
    }
  );
  
  console.warn('CSP Violation detected:', {
    'blocked-uri': violation['blocked-uri'],
    'violated-directive': violation['violated-directive'],
    'original-policy': violation['original-policy'],
    'document-uri': violation['document-uri'],
    'referrer': violation['referrer'],
    'script-sample': violation['script-sample']
  });
  
  res.status(204).send(); // No content response
}

/**
 * Security header validation middleware
 * Ensures all required security headers are present
 */
export function validateSecurityHeaders(req: Request, res: Response, next: NextFunction): void {
  const originalSend = res.send;
  
  res.send = function(body: any) {
    // Check for required security headers before sending response
    const requiredHeaders = [
      'X-Frame-Options',
      'X-Content-Type-Options',
      'Content-Security-Policy'
    ];
    
    const missingHeaders = requiredHeaders.filter(header => !res.getHeader(header));
    
    if (missingHeaders.length > 0) {
      console.warn(`Missing security headers for ${req.path}:`, missingHeaders);
      
      logAuditEvent(
        AuditCategory.SECURITY,
        AuditSeverity.WARNING,
        'MISSING_SECURITY_HEADERS',
        'FAILURE',
        {
          req,
          details: {
            missingHeaders,
            endpoint: req.path,
            method: req.method
          }
        }
      );
    }
    
    return originalSend.call(this, body);
  };
  
  next();
}