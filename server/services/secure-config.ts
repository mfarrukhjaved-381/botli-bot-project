/**
 * Secure Configuration Service
 * 
 * This service provides encrypted configuration values from AWS Secrets Manager
 * with fallback to environment variables for graceful degradation.
 */

import crypto from 'crypto';
import { awsSecretsManager } from './aws-secrets-manager';

class SecureConfig {
  private cache = new Map<string, any>();
  private cacheExpiry = new Map<string, number>();
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  /**
   * Get cached value or fetch from AWS
   */
  private async getCached<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
    const now = Date.now();
    
    if (this.cache.has(key)) {
      const expiry = this.cacheExpiry.get(key) || 0;
      if (now < expiry) {
        return this.cache.get(key);
      }
    }

    try {
      const value = await fetcher();
      this.cache.set(key, value);
      this.cacheExpiry.set(key, now + this.CACHE_TTL);
      return value;
    } catch (error) {
      // Return cached value if available, even if expired
      if (this.cache.has(key)) {
        console.warn(`[SECURE-CONFIG] Using cached value for ${key} due to fetch error`);
        return this.cache.get(key);
      }
      throw error;
    }
  }

  /**
   * Get JWT secret with fallback
   */
  async getJWTSecret(): Promise<string> {
    return this.getCached('jwt-secret', async () => {
      try {
        const keys = await awsSecretsManager.getSecurityKeys();
        return keys.jwtSecret;
      } catch (error) {
        console.warn('[SECURE-CONFIG] Using environment fallback for JWT secret');
        const envSecret = process.env.JWT_SECRET || process.env.EMAIL_SECRET_KEY;
        if (!envSecret && process.env.NODE_ENV === 'production') {
          throw new Error('JWT secret not available from AWS Secrets Manager or environment in production');
        }
        return envSecret || crypto.randomBytes(32).toString('hex');
      }
    });
  }

  /**
   * Get session secret with fallback
   */
  async getSessionSecret(): Promise<string> {
    return this.getCached('session-secret', async () => {
      try {
        const keys = await awsSecretsManager.getSecurityKeys();
        return keys.sessionSecret;
      } catch (error) {
        console.warn('[SECURE-CONFIG] Using environment fallback for session secret');
        const envSecret = process.env.SESSION_SECRET;
        if (!envSecret && process.env.NODE_ENV === 'production') {
          throw new Error('Session secret not available from AWS Secrets Manager or environment in production');
        }
        return envSecret || crypto.randomBytes(32).toString('hex');
      }
    });
  }

  /**
   * Get email configuration with fallback
   */
  async getEmailConfig(): Promise<{
    user: string;
    pass: string;
    host: string;
    port: number;
    secure: boolean;
  }> {
    return this.getCached('email-config', async () => {
      // Prioritize environment variables since they were working before the domain change
      if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
        console.log('[SECURE-CONFIG] Using environment variables for email credentials (priority over AWS)');
        return {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS,
          host: process.env.EMAIL_HOST || 'smtp.gmail.com',
          port: parseInt(process.env.EMAIL_PORT || '587'),
          secure: process.env.EMAIL_SECURE === 'true'
        };
      }
      
      try {
        const creds = await awsSecretsManager.getEmailCredentials();
        console.log('[SECURE-CONFIG] Using AWS Secrets Manager for email credentials');
        return {
          user: creds.emailUser,
          pass: creds.emailPass,
          host: process.env.EMAIL_HOST || 'smtp.gmail.com',
          port: parseInt(process.env.EMAIL_PORT || '587'),
          secure: process.env.EMAIL_SECURE === 'true'
        };
      } catch (error) {
        console.warn('[SECURE-CONFIG] AWS Secrets Manager failed, using environment fallback for email config');
        
        // Gmail fallback with proper priority: EMAIL_PASS > EMAIL_PASSWORD
        console.log('[SECURE-CONFIG] Using EMAIL_PASS for Gmail authentication (working configuration)');
        return {
          user: process.env.EMAIL_USER || '',
          pass: process.env.EMAIL_PASS || process.env.EMAIL_PASSWORD || '',
          host: process.env.EMAIL_HOST || 'smtp.gmail.com',
          port: parseInt(process.env.EMAIL_PORT || '587'),
          secure: process.env.EMAIL_SECURE === 'true'
        };
      }
    });
  }

  /**
   * Get admin credentials with fallback
   */
  async getAdminCredentials(): Promise<{ email: string; password: string }> {
    return this.getCached('admin-creds', async () => {
      try {
        const creds = await awsSecretsManager.getAdminCredentials();
        return {
          email: creds.adminEmail,
          password: creds.adminPassword
        };
      } catch (error) {
        console.warn('[SECURE-CONFIG] Using environment fallback for admin credentials');
        if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
          throw new Error('Admin credentials must be configured via environment variables or AWS Secrets Manager');
        }
        return {
          email: process.env.ADMIN_EMAIL,
          password: process.env.ADMIN_PASSWORD
        };
      }
    });
  }

  /**
   * Get Coinbase credentials with fallback
   */
  async getCoinbaseCredentials(): Promise<{ apiKey: string; apiSecret: string }> {
    return this.getCached('coinbase-creds', async () => {
      try {
        const creds = await awsSecretsManager.getCoinbaseCredentials();
        return {
          apiKey: creds.apiKey,
          apiSecret: creds.apiSecret
        };
      } catch (error) {
        console.warn('[SECURE-CONFIG] Using environment fallback for Coinbase credentials');
        return {
          apiKey: process.env.COINBASE_API_KEY || '',
          apiSecret: process.env.COINBASE_API_SECRET || ''
        };
      }
    });
  }

  /**
   * Clear cache (useful for testing or forced refresh)
   */
  clearCache(): void {
    this.cache.clear();
    this.cacheExpiry.clear();
  }
}

export const secureConfig = new SecureConfig();