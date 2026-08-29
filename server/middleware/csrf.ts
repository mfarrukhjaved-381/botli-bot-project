/**
 * CSRF Protection Middleware
 * 
 * This middleware implements Cross-Site Request Forgery protection
 * by using the csurf library. It generates CSRF tokens for forms
 * and validates them on form submissions.
 */

import csrf from 'csurf';
import { Request, Response, NextFunction } from 'express';

// Extend the Request interface to include the csrfToken method
declare global {
  namespace Express {
    interface Request {
      csrfToken(): string;
    }
  }
}

// Configure CSRF protection to use the session instead of cookies
// This avoids conflicts with our secure cookie settings
export const csrfProtection = csrf({
  // Use session storage for CSRF tokens instead of cookies
  // This works better with our existing session configuration
  cookie: false,
  ignoreMethods: ['GET', 'HEAD', 'OPTIONS'],
  // Use a custom value function to handle deployment environments
  value: (req) => {
    // Try multiple CSRF token sources for better compatibility
    return req.body._csrf || 
           req.query._csrf || 
           req.headers['csrf-token'] ||
           req.headers['x-csrf-token'] ||
           req.headers['x-xsrf-token'];
  }
});

// Error handler middleware specifically for CSRF errors
export function handleCSRFError(err: any, req: Request, res: Response, next: NextFunction) {
  if (err.code !== 'EBADCSRFTOKEN') {
    return next(err);
  }
  
  // Log CSRF validation failure with relevant information for security monitoring
  console.log('CSRF validation failed:', {
    url: req.url,
    method: req.method,
    ip: req.ip,
    origin: req.get('origin'),
    referer: req.get('referer')
  });
  
  // Send 403 Forbidden response with clear error message
  res.status(403).json({ 
    message: 'Invalid or expired security token. Please refresh the page and try again.',
    error: 'CSRF_VALIDATION_FAILED'
  });
}

// Exemption list for paths that should not require CSRF protection
const csrfExemptPaths = [
  /^\/api\/ws-auth-token/,       // WebSocket auth token endpoint
  /^\/api\/webhook\/.*/,         // Webhook endpoints (for external services)
  /^\/api\/signals\/incoming/,   // Incoming signal webhooks
  /^\/api\/health/,              // Health check endpoint
  /^\/api\/public\/.*/,          // Public API endpoints
  /^\/_next\/.*/,                // Static Next.js resources
  /^\/static\/.*/,               // Static assets
  /^\/assets\/.*/,               // Asset files
  /^\/favicon\.ico$/,            // Favicon
  /^\/robots\.txt$/,             // Robots.txt
  /^\/api\/auth\/callback/,      // Auth callbacks (like OAuth)
  /^\/api\/login/,               // Login API endpoint
  /^\/api\/register/,            // Registration API endpoint
  /^\/api\/auth\/.*/,            // All auth-related endpoints
  /^\/api\/verify-email/,        // Email verification endpoint
  /^\/api\/reset-password/,      // Password reset endpoint
  /^\/api\/ws-auth-token/,       // WebSocket auth token
  /^\/api\/ws\/.*/,              // All WebSocket endpoints
  /^\/ws\/.*/,                   // WebSocket direct endpoint root
  /^\/ws$/,                      // WebSocket direct root endpoint
  /^\/api\/user.*/,              // All user data endpoints
  /^\/api\/admin\/.*/,           // All admin endpoints (always authenticated via session)
  /^\/api\/bots\/\d+\/copy$/,    // Bot copy/launch endpoints
  /^\/api\/bots\/\d+\/launch$/,  // Bot launch endpoints
  /^\/api\/validate-api-key$/,   // API key validation endpoint
  /^\/api\/bots$/,               // Bot creation endpoint
  /^\/api\/bots\/.*/,            // Bot management endpoints
  /^\/api\/exchanges\/.*/,       // Exchange credentials endpoints
  /^\/api\/signals\/.*/,         // Trading signals endpoints
  /^\/api\/csrf-token$/          // CSRF token endpoint
];

// Middleware to exempt certain paths from CSRF protection
export function csrfMiddleware(req: Request, res: Response, next: NextFunction) {
  // Skip CSRF protection for exempt paths
  const shouldExempt = csrfExemptPaths.some(pattern => pattern.test(req.path));
  
  if (shouldExempt) {
    return next();
  }
  
  // Apply CSRF protection for all other routes
  return csrfProtection(req, res, next);
}

// Helper middleware to attach CSRF token to response locals for views
export function attachCSRFToken(req: Request, res: Response, next: NextFunction) {
  try {
    // Check if csrfToken method exists and session is available
    if (typeof req.csrfToken === 'function' && req.session) {
      const token = req.csrfToken();
      // Add token to response locals for use in rendered views
      res.locals.csrfToken = token;
      
      // Also attach to custom header for API responses if client is expecting it
      res.set('X-CSRF-Token', token);
      console.log('Debug - CSRF token generated and attached');
    } else {
      console.log('Debug - CSRF token generation skipped - no session or csrfToken method');
    }
  } catch (error) {
    console.error('Debug - Error generating CSRF token:', error);
    // Continue without CSRF token in case of error
  }
  next();
}