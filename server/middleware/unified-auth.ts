/**
 * Unified Authentication Middleware
 * 
 * Consolidates all authentication and authorization logic into a single,
 * configurable middleware system with comprehensive audit logging.
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { auditSecurityEvent, AuditCategory, AuditSeverity } from '../services/audit';
import { User } from '../../shared/schema';
import { storage } from '../storage.js';
import { getJWTSecretSync } from '../services/secure-jwt-config';

/**
 * Authentication levels for different endpoint requirements
 */
export enum AuthLevel {
  NONE = 'none',
  BASIC = 'basic',
  EMAIL_VERIFIED = 'email_verified',
  ADMIN = 'admin',
  SUPPORT = 'support',
  ROLE_SPECIFIC = 'role_specific'
}

/**
 * Configuration options for authentication middleware
 */
export interface AuthConfig {
  level: AuthLevel;
  role?: string;
  allowJWT?: boolean;
  allowSession?: boolean;
  requireEmailVerification?: boolean;
  skipAdminEmailVerification?: boolean;
}

/**
 * Default configurations for different auth levels
 */
const DEFAULT_CONFIGS: Record<AuthLevel, AuthConfig> = {
  [AuthLevel.NONE]: {
    level: AuthLevel.NONE,
    allowJWT: true,
    allowSession: true
  },
  [AuthLevel.BASIC]: {
    level: AuthLevel.BASIC,
    allowJWT: true,
    allowSession: true,
    requireEmailVerification: false
  },
  [AuthLevel.EMAIL_VERIFIED]: {
    level: AuthLevel.EMAIL_VERIFIED,
    allowJWT: true,
    allowSession: true,
    requireEmailVerification: true,
    skipAdminEmailVerification: true
  },
  [AuthLevel.ADMIN]: {
    level: AuthLevel.ADMIN,
    allowJWT: true,
    allowSession: true,
    requireEmailVerification: false
  },
  [AuthLevel.SUPPORT]: {
    level: AuthLevel.SUPPORT,
    allowJWT: true,
    allowSession: true,
    requireEmailVerification: false
  },
  [AuthLevel.ROLE_SPECIFIC]: {
    level: AuthLevel.ROLE_SPECIFIC,
    allowJWT: true,
    allowSession: true,
    requireEmailVerification: false
  }
};

/**
 * Extended request interface for TypeScript
 */
interface AuthenticatedRequest extends Request {
  user?: any;  // Use any to avoid type conflicts
  isAuthenticated(): boolean;
}

/**
 * Get JWT secret consistently across the application
 */
function getJWTSecret(): string {
  return getJWTSecretSync();
}

/**
 * Extract JWT token from request headers or cookies
 */
function extractToken(req: Request): string | null {
  console.log('[JWT-DEBUG] Starting token extraction...');
  console.log('[JWT-DEBUG] Request headers:', {
    authorization: req.headers.authorization,
    cookie: req.headers.cookie ? req.headers.cookie.substring(0, 100) + '...' : 'None'
  });

  // Try Authorization header first (preferred for mobile/deployment)
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    console.log('[JWT-DEBUG] Found Bearer token:', token.substring(0, 20) + '...');
    return token;
  }
  
  // Try auth_token cookie if no header
  if (req.headers.cookie) {
    const cookies = req.headers.cookie.split(';');
    console.log('[JWT-DEBUG] Parsing cookies, count:', cookies.length);
    
    for (const cookie of cookies) {
      const [name, value] = cookie.trim().split('=');
      console.log('[JWT-DEBUG] Cookie:', name, '=', value ? value.substring(0, 20) + '...' : 'empty');
      
      if (name === 'auth_token') {
        console.log('[JWT-DEBUG] Found auth_token cookie:', value.substring(0, 20) + '...');
        return value;
      }
    }
  }
  
  console.log('[JWT-DEBUG] No token found');
  return null;
}

/**
 * Authenticate user via JWT token
 */
async function authenticateJWT(token: string): Promise<User | null> {
  try {
    console.log('[JWT-DEBUG] Attempting to verify token...');
    const secret = getJWTSecret();
    console.log('[JWT-DEBUG] JWT secret available:', !!secret);
    
    const decoded = jwt.verify(token, secret) as any;
    console.log('[JWT-DEBUG] Token decoded successfully, userId:', decoded.userId);
    
    const user = await storage.getUser(decoded.userId);
    console.log('[JWT-DEBUG] User found in database:', !!user, user ? `ID: ${user.id}` : 'None');
    
    return user || null;
  } catch (error) {
    console.log('[JWT-DEBUG] JWT verification failed:', error instanceof Error ? error.message : String(error));
    return null;
  }
}

/**
 * Check if user has admin privileges
 */
function isAdmin(user: any): boolean {
  return user.isAdmin === true || 
         user.role === 'admin' || 
         user.role === 'support' || 
         user.membershipTier === 'admin' ||
         false; // No hardcoded admin bypasses
}

/**
 * Check if user has support privileges
 */
function isSupport(user: any): boolean {
  return isAdmin(user) || user.role === 'support';
}

/**
 * Main authentication handler
 */
async function authHandler(req: Request, res: Response, next: NextFunction, config: AuthConfig) {
  const authMethod = req.user ? 'Session' : 'Anonymous';
  console.log(`Auth check: ${req.method} ${req.path} - ${authMethod} (Level: ${config.level})`);

  let user: any = null;
  let authSource = 'none';

  // Try session authentication first if allowed
  if (config.allowSession && req.isAuthenticated && req.isAuthenticated() && req.user) {
    user = req.user as User;
    authSource = 'session';
    console.log(`Session auth successful for user: ${user.id}`);
  }

  // Try JWT authentication if no session auth and JWT is allowed
  if (!user && config.allowJWT) {
    console.log('[JWT-DEBUG] Attempting JWT authentication...');
    const token = extractToken(req);
    console.log('[JWT-DEBUG] Extracted token:', !!token);
    
    if (token) {
      user = await authenticateJWT(token);
      if (user) {
        req.user = user;
        authSource = 'jwt';
        console.log(`JWT auth successful for user: ${user.id}`);
      } else {
        console.log('[JWT-DEBUG] JWT authentication failed - no user found');
      }
    } else {
      console.log('[JWT-DEBUG] No JWT token found to authenticate');
    }
  }

  // Check authentication requirement
  if (config.level !== AuthLevel.NONE && !user) {
    console.log(`Authentication failed for ${req.method} ${req.path}`);
    auditSecurityEvent(
      'UNAUTHORIZED_ACCESS_ATTEMPT',
      'FAILURE',
      {
        req,
        details: {
          path: req.path,
          method: req.method,
          ip: req.ip || req.headers['x-forwarded-for'],
          requiredLevel: config.level,
          hasAuthHeader: !!req.headers.authorization,
          hasToken: !!extractToken(req)
        }
      }
    );
    
    return res.status(401).json({ 
      error: 'Authentication required',
      requiredLevel: config.level 
    });
  }

  // If we have a user, perform authorization checks
  if (user) {
    // Email verification check
    if (config.requireEmailVerification && !user.emailVerified) {
      // Skip email verification for admins if configured
      if (config.skipAdminEmailVerification && isAdmin(user)) {
        console.log(`Skipping email verification for admin user: ${user.id}`);
      } else {
        auditSecurityEvent(
          'UNVERIFIED_EMAIL_ACCESS_ATTEMPT',
          'FAILURE',
          {
            user,
            req,
            details: {
              userId: user.id,
              email: user.email,
              path: req.path,
              method: req.method,
              requiredLevel: config.level
            }
          }
        );
        
        return res.status(403).json({ 
          error: 'Email verification required',
          code: 'EMAIL_NOT_VERIFIED' 
        });
      }
    }

    // Admin privilege check
    if (config.level === AuthLevel.ADMIN && !isAdmin(user)) {
      console.log(`Admin check failed for user ${user.id}`);
      auditSecurityEvent(
        'UNAUTHORIZED_ADMIN_ACCESS_ATTEMPT',
        'FAILURE',
        {
          user,
          req,
          details: {
            userId: user.id,
            email: user.email,
            path: req.path,
            method: req.method,
            requiredLevel: config.level
          }
        }
      );
      
      return res.status(403).json({ 
        error: 'Admin privileges required',
        code: 'INSUFFICIENT_PRIVILEGES' 
      });
    }

    // Support privilege check
    if (config.level === AuthLevel.SUPPORT && !isSupport(user)) {
      console.log(`Support check failed for user ${user.id}`);
      auditSecurityEvent(
        'UNAUTHORIZED_SUPPORT_ACCESS_ATTEMPT',
        'FAILURE',
        {
          user,
          req,
          details: {
            userId: user.id,
            email: user.email,
            path: req.path,
            method: req.method,
            requiredLevel: config.level
          }
        }
      );
      
      return res.status(403).json({ 
        error: 'Support privileges required',
        code: 'INSUFFICIENT_PRIVILEGES' 
      });
    }

    // Role-specific check
    if (config.level === AuthLevel.ROLE_SPECIFIC && config.role) {
      if (user.role !== config.role && !isAdmin(user)) {
        auditSecurityEvent(
          'UNAUTHORIZED_ROLE_ACCESS_ATTEMPT',
          'FAILURE',
          {
            user,
            req,
            details: {
              userId: user.id,
              email: user.email,
              path: req.path,
              method: req.method,
              requiredRole: config.role,
              userRole: user.role
            }
          }
        );
        
        return res.status(403).json({ 
          error: `${config.role} role required`,
          code: 'INSUFFICIENT_ROLE' 
        });
      }
    }

    console.log(`Authorization successful for user ${user.id} via ${authSource}`);
  }

  next();
}

/**
 * Unified authentication middleware factory
 */
export function createAuth(configOrLevel: AuthConfig | AuthLevel = AuthLevel.BASIC) {
  const config = typeof configOrLevel === 'string' 
    ? { ...DEFAULT_CONFIGS[configOrLevel] }
    : { ...DEFAULT_CONFIGS[configOrLevel.level], ...configOrLevel };

  return (req: Request, res: Response, next: NextFunction) => {
    authHandler(req, res, next, config).catch(next);
  };
}

/**
 * Pre-configured authentication middleware for common use cases
 */
export const noAuth = createAuth(AuthLevel.NONE);
export const requireAuth = createAuth(AuthLevel.BASIC);
export const requireEmailVerification = createAuth(AuthLevel.EMAIL_VERIFIED);
export const requireAdmin = createAuth(AuthLevel.ADMIN);
export const requireSupport = createAuth(AuthLevel.SUPPORT);

/**
 * Factory function for role-specific authentication
 */
export function requireRole(role: string) {
  return createAuth({
    level: AuthLevel.ROLE_SPECIFIC,
    role,
    allowJWT: true,
    allowSession: true,
    requireEmailVerification: false
  });
}

/**
 * Utility functions for checking user privileges in route handlers
 */
export const AuthUtils = {
  isAdmin,
  isSupport,
  extractToken,
  getJWTSecret
};

/**
 * Export types and enums for use in other modules
 */
export type { AuthConfig };