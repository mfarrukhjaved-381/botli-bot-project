/**
 * Secure Session Configuration with AWS Secrets Manager
 * 
 * This service provides session configuration using encrypted secrets
 * from AWS Secrets Manager for enhanced security.
 */

import session from 'express-session';
import crypto from 'crypto';
import { awsSecretsManager } from './aws-secrets-manager';

let sessionSecret: string = 'temp-session-secret';

/**
 * Initialize session secret from AWS Secrets Manager
 */
async function initializeSessionSecret() {
  try {
    const securityKeys = await awsSecretsManager.getSecurityKeys();
    sessionSecret = securityKeys.sessionSecret;
    console.log('[SESSION] Using encrypted session secret from AWS Secrets Manager');
    return true;
  } catch (error) {
    console.error('[SESSION] Failed to load session secret from AWS, using environment fallback');
    // Fail fast in production - no insecure fallbacks allowed
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Session secret not available from AWS Secrets Manager in production');
    }
    
    sessionSecret = process.env.SESSION_SECRET || 
                   crypto.randomBytes(32).toString('hex'); // Secure random generation
    console.warn('[SESSION] Using temporary session secret - sessions will not persist across restarts');
    return false;
  }
}

// Session secret will be initialized on first use

/**
 * Get secure session configuration optimized for AWS deployment
 */
export function getSessionConfig(store?: session.Store): session.SessionOptions {
  // Initialize session secret on first use if not already done
  if (!sessionSecret || sessionSecret === 'temp-session-secret') {
    initializeSessionSecret().catch(error => {
      console.error('[SESSION] Failed to initialize session secret:', error);
      // Use a fallback for immediate use
      sessionSecret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
    });
    // Use temporary value while async initialization completes
    sessionSecret = sessionSecret || process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
  }

  // Determine if we're in a secure environment (production with HTTPS)
  const isSecureEnvironment = process.env.NODE_ENV === 'production' && !process.env.REPLIT_DEV_DOMAIN;
  
  console.log('[SESSION] Configuration:', {
    environment: process.env.NODE_ENV,
    replit: !!process.env.REPLIT_DEV_DOMAIN,
    secure: isSecureEnvironment,
    hasStore: !!store
  });
  
  return {
    secret: sessionSecret,
    resave: false,
    saveUninitialized: true, // Enable for AWS deployment compatibility
    name: 'botli.sid',
    store: store, // Use provided store (PostgreSQL in production, memory in development)
    proxy: true, // Trust first proxy for AWS deployment
    cookie: {
      secure: isSecureEnvironment, // Use secure cookies only in production HTTPS
      httpOnly: false, // Allow client access for iframe compatibility
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
      sameSite: isSecureEnvironment ? 'none' : 'lax', // Use 'none' for production cross-domain, 'lax' for development
      domain: undefined, // Let browser determine domain
      path: '/' // Explicit path for all routes
    },
    rolling: true // Extend session on each request
  };
}

/**
 * Get admin credentials from AWS Secrets Manager
 */
export async function getAdminCredentials() {
  try {
    return await awsSecretsManager.getAdminCredentials();
  } catch (error) {
    console.error('[SESSION] Failed to load admin credentials from AWS');
    // Fail fast in production - no default admin credentials allowed
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Admin credentials not available from AWS Secrets Manager in production');
    }
    
    console.error('[SECURITY WARNING] No admin credentials available - system will not function');
    throw new Error('Admin credentials must be configured via environment variables or AWS Secrets Manager');
  }
}

/**
 * Refresh session secret (for rotation)
 */
export async function refreshSessionSecret() {
  await initializeSessionSecret();
  return sessionSecret;
}