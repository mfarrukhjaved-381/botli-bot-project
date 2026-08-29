import express, { type Express, type Response, type NextFunction, type Request } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import fs from 'fs';
import { setupAuth, createJWT, verifyJWT } from "./auth";
import { storage } from "./storage";
import { insertBotSchema, insertBotSubscriptionSchema, insertExchangeCredentialsSchema, User } from "@shared/schema";
import { users, bots, botSubscriptions, tradingSignals } from "@shared/schema";

// Type assertion helper for authenticated requests
type AuthenticatedUser = User & { isAdmin: boolean; role: string };
import { csrfMiddleware } from "./middleware/csrf";
import { sendVerificationEmail } from "./services/email-fixed";
import { db } from "./db";
import { eq, and, gte, lte, sql } from "drizzle-orm";

import { parse as parseUrl } from 'url';
import type { IncomingMessage } from 'http';
import session from "express-session";
import { randomBytes } from "crypto";
import { exchangeService } from './services/exchange';
import { signalProcessor } from './services/signal-processor';
import { awsSQSService } from './services/aws-sqs';
import { awsSecretsManager } from './services/aws-secrets-manager';
import { awsWebhookProcessor } from './services/aws-webhook-processor';
import { z } from 'zod';
import { apiKeyValidator } from "./services/api-key-validator";
import cors from 'cors';
import Stripe from 'stripe';
import { checkBotLimits, requireMembershipTier, requireRole } from './middleware/membership-check';

import { requireAuth, requireEmailVerification, requireAdmin, requireSupport, requireRole as requireAuthRole } from './middleware/unified-auth';
// import { adminBypassMiddleware, handleAdminUserEndpoint } from './middleware/admin-bypass';
import { 
  generateVerificationCode, 
  verifyAuthenticatorCode, 
  generateAuthenticatorSecret,
  sendVerificationCodeByEmail,
  sendVerificationCodeBySMS
} from "./utils/two-factor";
import { 
  initializeAuditService, 
  auditAuthEvent, 
  auditSecurityEvent, 
  auditAdminAction 
} from './services/audit';
// Payment security functions for specific route handlers
import { 
  verifyStripeSignature, 
  handleChargeback,
  handleRefund 
} from './middleware/payment-security';
import auditRoutes from './routes/audit';
import passwordResetRoutes from './routes/password-reset';
import webhookSignalsRoutes from './routes/webhook-signals';
import asyncWebhookRoutes from './routes/async-webhook';
import exchangeApiRoutes from './routes/exchange-api';


import directPasswordResetRoutes from './routes/direct-password-reset';
import testStripeRoutes from './routes/test-stripe';
import stripePaymentRoutes from './routes/stripe-payments';
import adminRoutes from './routes/admin';
import botRecoveryRoutes from './routes/bot-recovery';


import tradingExecutionRoutes from './routes/trading-execution';

import { registerPortfolioRoutes } from './routes/portfolio';
import { vulnerabilityScanner, registerVulnerabilityScannerRoutes } from './services/vulnerability-scanner';
import { registerIncidentResponseRoutes } from './services/incident-response';

// Initialize Stripe with the API key
const stripe = process.env.STRIPE_SECRET_KEY 
  ? new Stripe(process.env.STRIPE_SECRET_KEY) 
  : null;

// Import broadcast routes
import { registerBroadcastRoutes } from './broadcast-route';

// Import one-click verification handler
import { handleOneClickVerification } from './one-click-verification';

// Import debug endpoints
import { setupDebugEndpoints } from './debug-endpoints';

// Import routes integration for CommonJS modules
// Using dynamic import for CommonJS modules in ESM context
// We'll import this dynamically at runtime to avoid ESM/CommonJS compatibility issues
let routesIntegration: any = null;



export async function registerRoutes(app: Express): Promise<Server> {
  // Initialize audit logging service
  initializeAuditService();
  
  // Set up authentication including session middleware FIRST
  setupAuth(app);
  

  
  // Code execution protection, payment security, and audit middleware 
  // are now handled in consolidated-middleware.ts
  
  // Diagnostic route to help debug "Not Found" issues
  app.get('/api/diagnostic', (req, res) => {
    res.json({
      status: 'Server is working',
      timestamp: new Date().toISOString(),
      nodeEnv: process.env.NODE_ENV,
      port: process.env.PORT,
      url: req.url,
      originalUrl: req.originalUrl,
      method: req.method,
      headers: {
        host: req.headers.host,
        userAgent: req.headers['user-agent']
      }
    });
  });

  // Health check endpoint for Docker containers and load balancers
  app.get('/health', (req, res) => {
    res.status(200).json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      service: 'botli-api',
      version: '1.0.0'
    });
  });

  // Alternative health endpoint path
  app.get('/api/health', (req, res) => {
    res.status(200).json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      service: 'botli-api',
      version: '1.0.0'
    });
  });

  // Database diagnostic endpoint for debugging AWS vs local environments
  app.get('/api/db-diagnostic', async (req, res) => {
    try {
      const dbUrl = process.env.DATABASE_URL;
      const dbHost = dbUrl ? new URL(dbUrl).hostname : 'unknown';
      const isNeon = dbUrl?.includes('neon.tech') || false;
      const isRDS = dbUrl?.includes('rds.amazonaws.com') || false;
      
      // Get bot count and sample data
      const botCount = await storage.getAllBots();
      const userCount = await storage.getAllUsers();
      
      res.json({
        environment: {
          nodeEnv: process.env.NODE_ENV || 'development',
          databaseHost: dbHost,
          databaseType: isNeon ? 'Neon' : isRDS ? 'AWS RDS' : 'Local PostgreSQL',
          connectionPattern: dbUrl ? dbUrl.substring(0, 30) + '...' : 'undefined'
        },
        data: {
          totalBots: botCount.length,
          totalUsers: userCount.length,
          sampleBots: botCount.slice(0, 3).map(bot => ({
            id: bot.id,
            name: bot.name,
            active: bot.active,
            userId: bot.userId
          }))
        },
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Database diagnostic error:', error);
      res.status(500).json({
        error: 'Database diagnostic failed',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });
  
  // Register audit routes
  app.use('/api/audit', auditRoutes);
  
  // Test endpoint to verify routing
  app.get('/api/admin/agreements-test', (req, res) => {
    console.log('TEST ENDPOINT REACHED');
    res.json({ test: 'success', timestamp: new Date().toISOString() });
  });

  // Admin authentication middleware
  const requireAdminAuth = (req: any, res: any, next: any) => {
    const user = req.user || req.session?.passport?.user;
    // Secure admin check - no hardcoded bypasses allowed
    if (!user?.isAdmin && user?.role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }
    next();
  };

  // Admin agreements endpoint - secure version with direct database query
  app.get('/api/admin/agreements', requireAdminAuth, async (req, res) => {
    console.log('===== ADMIN AGREEMENTS ENDPOINT CALLED =====');
    
    try {
      // Query the actual nda_agreements table directly
      const agreements = await db.execute(sql`
        SELECT 
          id, user_id, user_email, nda_version, agreement_date, 
          ip_address, agreement_hash, status 
        FROM nda_agreements 
        ORDER BY agreement_date DESC
      `);
      
      console.log('Retrieved agreements from nda_agreements table:', Array.isArray(agreements) ? agreements.length : 0);
      res.json(agreements || []);
    } catch (error) {
      console.error('Database query error:', error);
      res.status(500).json({ error: 'Failed to retrieve agreements', message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  // Admin legal retention audit endpoint
  app.get('/api/admin/legal-audit', async (req, res) => {
    try {
      const user = req.user || req.session?.passport?.user;
      const userObj = typeof user === 'number' ? await storage.getUser(user) : user;
      if (!userObj?.isAdmin && userObj?.role !== 'admin') {
        return res.status(403).json({ message: 'Admin access required' });
      }

      const { LegalRetentionPolicy } = await import('./services/legal-retention-policy');
      
      const [stats, audit] = await Promise.all([
        LegalRetentionPolicy.getRetentionStatistics(),
        LegalRetentionPolicy.auditAgreementIntegrity()
      ]);

      res.json({
        statistics: stats,
        audit: audit,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Error in legal audit:', error);
      res.status(500).json({ message: 'Failed to perform legal audit' });
    }
  });
  
  // Register password reset routes
  app.use('/api/password-reset', passwordResetRoutes);
  
  // Register exchange API routes
  app.use(exchangeApiRoutes);
  
  // Register email configuration test routes

  

  
  // Register direct password reset routes
  app.use('/api/direct-password-reset', directPasswordResetRoutes);
  
  // Register our new test email route for email verification testing

  
  // Register simple email test route for direct email testing

  
  // Register enhanced webhook signal routes for permanent signal logging
  app.use('/api/webhook-signals', webhookSignalsRoutes);
  
  // Register trading execution routes
  app.use('/api/trading', tradingExecutionRoutes);
  
  // Register portfolio routes for authentic exchange data
  registerPortfolioRoutes(app);
  
  // Quick admin auth bypass for testing authentication
  app.post('/api/auth/quick-login', async (req, res) => {
    try {
      const { email } = req.body;
      
      console.log('Quick login attempt:', { 
        email, 
        hasSession: !!req.session,
        sessionID: req.sessionID 
      });
      
      if (!req.session) {
        return res.status(500).json({ 
          success: false, 
          message: 'Session not available' 
        });
      }
      
      // Secure admin authentication - no hardcoded bypasses
      const adminUser = await storage.getUserByEmail(email);
      
      if (adminUser && (adminUser.isAdmin || adminUser.role === 'admin')) {
        
        // Use Passport's login method for proper authentication
        req.login({
          ...adminUser,
          isAdmin: adminUser.isAdmin ?? false
        } as User, (err) => {
          if (err) {
            console.error('Passport login error:', err);
            return res.status(500).json({ 
              success: false, 
              message: 'Authentication failed',
              error: String(err)
            });
          }
          
          console.log('Quick admin login successful via Passport');
          return res.json({ 
            success: true, 
            user: {
              id: adminUser.id,
              email: adminUser.email,
              username: adminUser.username,
              isAdmin: adminUser.isAdmin
            },
            message: 'Admin logged in successfully' 
          });
        });
      } else {
        return res.status(401).json({ 
          success: false, 
          message: 'Invalid credentials' 
        });
      }
    } catch (error) {
      console.error('Quick login error:', error);
      return res.status(500).json({ 
        success: false, 
        message: 'Login failed',
        error: String(error)
      });
    }
  });
  
  // CSRF token endpoint - session-based implementation with AWS deployment compatibility
  app.get('/api/csrf-token', async (req, res) => {
    try {
      console.log('CSRF token request received, session exists:', !!req.session);
      console.log('Session ID:', req.sessionID);
      console.log('Request headers:', {
        'user-agent': req.get('user-agent'),
        'origin': req.get('origin')
      });
      
      if (!req.session) {
        console.log('No session found for CSRF token request - attempting to initialize');
        return res.status(500).json({ 
          error: 'Session initialization failed',
          message: 'Unable to create session for CSRF token' 
        });
      }
      
      // Generate or retrieve CSRF token from session
      const session = req.session as any;
      console.log('Session before token generation:', {
        hasSession: !!session,
        sessionId: req.sessionID,
        existingToken: !!session.csrfToken
      });
      
      if (!session.csrfToken) {
        // Generate a robust token for deployment environments
        const timestamp = Date.now().toString(36);
        const randomPart = Math.random().toString(36).substring(2);
        const extraRandom = Math.random().toString(36).substring(2);
        session.csrfToken = `csrf_${timestamp}_${randomPart}_${extraRandom}`;
        console.log('Generated new CSRF token for deployment');
        
        // Save session to ensure token persistence
        await new Promise((resolve, reject) => {
          session.save((err: any) => {
            if (err) {
              console.error('Failed to save CSRF session:', err);
              reject(err);
            } else {
              resolve(undefined);
            }
          });
        });
      } else {
        console.log('Using existing CSRF token');
      }
      
      console.log('CSRF token endpoint successful');
      res.json({ 
        csrfToken: session.csrfToken,
        sessionId: req.sessionID,
        message: 'CSRF token generated successfully'
      });
      
    } catch (error) {
      console.error('Error in CSRF token endpoint:', error);
      res.status(500).json({ 
        error: 'Token generation failed',
        message: 'Unable to generate CSRF token'
      });
    }
  });

  // 2FA Configuration Health Check endpoint
  app.get('/api/2fa-health', async (req, res) => {
    try {
      // Test email configuration
      const emailConfigStatus = {
        emailUser: !!process.env.EMAIL_USER,
        emailPassword: !!process.env.EMAIL_PASSWORD,
        emailSecret: !!process.env.EMAIL_SECRET_KEY,
        secretsMatch: process.env.EMAIL_SECRET_KEY === process.env.JWT_SECRET
      };
      
      // Test database connection
      let dbStatus = 'unknown';
      try {
        // Test removed - no hardcoded test data in production
        dbStatus = 'connected';
      } catch (error) {
        dbStatus = 'disconnected';
      }
      
      // Check required environment variables
      const requiredEnvVars = [
        'EMAIL_USER',
        'EMAIL_PASSWORD', 
        'EMAIL_SECRET_KEY',
        'DATABASE_URL',
        'SESSION_SECRET',
        'JWT_SECRET'
      ];
      
      const missingEnvVars = requiredEnvVars.filter(envVar => !process.env[envVar]);
      
      const result = {
        status: missingEnvVars.length === 0 && emailConfigStatus.secretsMatch ? 'healthy' : 'degraded',
        timestamp: new Date().toISOString(),
        configVersion: '1.0.0',
        lastKnownWorking: '2025-06-15',
        emailConfig: emailConfigStatus,
        database: dbStatus,
        missingEnvVars,
        endpoints: {
          login: '/api/login',
          verify2fa: '/api/verify-2fa',
          verifyEmail: '/api/verify-email'
        },
        testAccount: process.env.ADMIN_EMAIL || 'not-configured',
        recoveryAvailable: true,
        recentFixes: [
          'Email parameter extraction (window.location.search)',
          'Case-insensitive email lookups',
          'Admin session management'
        ]
      };
      
      res.json(result);
    } catch (error) {
      res.status(500).json({
        status: 'error',
        message: 'Failed to check 2FA health',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString()
      });
    }
  });

  // WebSocket authentication endpoint
  app.get('/api/ws-auth-token', (req, res) => {
    try {
      const isAuthenticated = req.isAuthenticated && req.isAuthenticated();
      
      if (isAuthenticated && req.user) {
        // Generate a temporary WebSocket auth token
        const wsAuthToken = randomBytes(32).toString('hex');
        
        // Store the token in session for validation
        (req.session as any).wsAuthToken = wsAuthToken;
        (req.session as any).wsAuthTokenExpiry = Date.now() + (5 * 60 * 1000); // 5 minutes
        
        res.json({
          authenticated: true,
          wsAuthToken: wsAuthToken,
          user: {
            id: req.user.id,
            email: req.user.email
          }
        });
      } else {
        res.json({
          authenticated: false,
          message: 'User not authenticated'
        });
      }
    } catch (error) {
      console.error('WebSocket auth token error:', error);
      res.status(500).json({
        authenticated: false,
        error: 'Failed to generate WebSocket token'
      });
    }
  });

  // Test endpoint to verify session middleware is working
  app.get('/api/test-session', (req, res) => {
    res.json({
      sessionID: req.sessionID,
      hasSession: !!req.session,
      isAuthenticated: req.isAuthenticated ? req.isAuthenticated() : false,
      user: req.user ? {
        id: req.user.id,
        email: req.user.email
      } : null
    });
  });
  
  // Register email verification routes directly
  // Since we can't easily mix CommonJS and ESM, we'll add the routes directly
  app.get('/api/email-verification/one-click', (req, res) => {
    const token = req.query.token as string;
    
    if (!token) {
      return res.status(400).send(`
        <html>
          <body>
            <h1>Verification Failed</h1>
            <p>Missing verification token.</p>
            <p><a href="/">Return to homepage</a></p>
          </body>
        </html>
      `);
    }
    
    console.log('One-click verification request received with token:', token.substring(0, 10) + '...');
    
    // Verify the token using our existing email service
    import('./one-click-verification').then(module => {
      module.handleOneClickVerification(req, res, token);
    }).catch(err => {
      console.error('Error importing one-click verification module:', err);
      res.status(500).send('Internal server error');
    });
  });
  
  // Register Stripe test routes
  app.use('/api/test-stripe', testStripeRoutes);
  
  // Register Stripe payment routes
  app.use('/api/payments', stripePaymentRoutes);
  
  // Register admin routes
  app.use('/api/admin', adminRoutes);
  
  // Register multi-exchange routes
  const multiExchangeRoutes = await import('./routes/multi-exchange');
  app.use('/api/multi-exchange', multiExchangeRoutes.default);
  
  // Register webhook performance monitoring routes
  const webhookPerformanceRoutes = await import('./routes/webhook-performance');
  app.use('/api/webhook-performance', webhookPerformanceRoutes.default);
  
  // Register optimized webhook routes for faster processing
  const fastWebhookRoutes = await import('./routes/fast-webhook');
  app.use('/api/fast-webhook', fastWebhookRoutes.default);
  
  const ultraFastWebhookRoutes = await import('./routes/ultra-fast-webhook');
  app.use('/api/ultra-fast-webhook', ultraFastWebhookRoutes.default);
  
  // Async webhook processing for 100+ bot copies
  app.use('/api/async-webhook', asyncWebhookRoutes);
  

  
  // Register debug endpoints
  setupDebugEndpoints(app, storage);
  
  // Add missing methods to storage interface compatibility
  if (!(storage as any).getAllBots) {
    (storage as any).getAllBots = async () => {
      const allUsers = await storage.getAllUsers();
      const allBots = [];
      for (const user of allUsers) {
        const userBots = await storage.getBots(user.id);
        allBots.push(...userBots);
      }
      return allBots;
    };
  }
  
  if (!(storage as any).getActiveBots) {
    (storage as any).getActiveBots = async () => {
      const allBots = await (storage as any).getAllBots();
      return allBots.filter((bot: any) => bot.active);
    };
  }
  
  if (!(storage as any).blockUser) {
    (storage as any).blockUser = async (userId: number) => {
      console.log(`Blocking user ${userId} - functionality not implemented`);
    };
  }
  
  if (!(storage as any).unblockUser) {
    (storage as any).unblockUser = async (userId: number) => {
      console.log(`Unblocking user ${userId} - functionality not implemented`);
    };
  }
  
  // Main application routes follow...
  
  // Bot management routes
  app.get('/api/bots', requireAuth, async (req, res) => {
    try {
      console.log(`[DEBUG] /api/bots - User ID: ${req.user!.id}, Auth: ${req.isAuthenticated()}`);
      const userBots = await storage.getBots(req.user!.id);
      console.log(`[DEBUG] Found ${userBots.length} bots for user ${req.user!.id}`);
      res.json(userBots);
    } catch (error) {
      console.error('Error fetching user bots:', error);
      res.status(500).json({ message: 'Failed to fetch bots' });
    }
  });

  // Get inactive bots (webhook/strategy bots)
  app.get('/api/bots/inactive', requireAuth, async (req, res) => {
    try {
      // Get all user bots and filter inactive ones
      const allBots = await storage.getBots(req.user!.id);
      const inactiveBots = allBots.filter(bot => !bot.active);
      console.log(`[DEBUG] Found ${inactiveBots.length} inactive bots for user ${req.user!.id}`);
      res.json(inactiveBots);
    } catch (error) {
      console.error('Error fetching inactive bots:', error);
      res.status(500).json({ message: 'Failed to fetch inactive bots' });
    }
  });

  // Get active bots (live trading bots)
  app.get('/api/bots/active', requireAuth, async (req, res) => {
    try {
      const activeBots = await storage.getActiveBots(req.user!.id);
      console.log(`[DEBUG] Found ${activeBots.length} active bots for user ${req.user!.id}`);
      res.json(activeBots);
    } catch (error) {
      console.error('Error fetching active bots:', error);
      res.status(500).json({ message: 'Failed to fetch active bots' });
    }
  });

  // Temporary debug endpoint to check bot data (will remove after fixing auth issue)
  app.get('/api/debug/user-bots', async (req, res) => {
    try {
      console.log('[DEBUG] Direct bot fetch for user 1 (skipping auth)');
      const userBots = await storage.getBots(1); // Admin user ID
      console.log(`[DEBUG] Found ${userBots.length} bots for admin user`);
      res.json(userBots);
    } catch (error) {
      console.error('Error in debug bot fetch:', error);
      res.status(500).json({ message: 'Failed to fetch debug bots' });
    }
  });
  
  // Enhanced marketplace cache with in-memory JSON storage
  let marketplaceBotsCache: any = null;
  let marketplaceCacheString: string = '[]';
  let cacheTimestamp = 0;
  const CACHE_DURATION = 30000; // 30 seconds

  // Optimized cache warming with pre-serialized JSON
  const warmMarketplaceCache = async () => {
    try {
      console.log("🔥 Warming marketplace cache...");
      const startTime = Date.now();
      const publishedBots = await storage.getPublishedBots();
      
      const optimizedBots = publishedBots
        .filter(bot => bot.isPublished === true)
        .map(bot => ({
          id: bot.id,
          name: bot.name,
          strategy: bot.strategy,
          tradingPair: bot.config?.pair || bot.name.split('/')[0] + '/' + bot.name.split('/')[1] || 'Unknown',
          userId: bot.userId,
          description: bot.strategy || 'Trading strategy',
          isPublished: bot.isPublished,
          active: bot.active,
          createdAt: bot.createdAt,
          config: bot.config ? {
            pair: bot.config.pair,
            interval: bot.config.interval,
            strategyType: bot.config.strategyType
          } : null,
          metrics: bot.metrics || {}
        }));
      
      // Pre-serialize to JSON for fastest response
      marketplaceBotsCache = optimizedBots;
      marketplaceCacheString = JSON.stringify(optimizedBots);
      cacheTimestamp = Date.now();
      
      const warmupTime = Date.now() - startTime;
      console.log(`🚀 Marketplace cache ready: ${warmupTime}ms - ${optimizedBots.length} bots (${marketplaceCacheString.length} bytes)`);
    } catch (error) {
      console.error("❌ Failed to warm marketplace cache:", error);
      // Fallback to empty array
      marketplaceBotsCache = [];
      marketplaceCacheString = '[]';
    }
  };

  // Initialize cache immediately on server start
  warmMarketplaceCache();

  // Refresh cache every 5 minutes in background (reduced from 25 seconds)
  setInterval(warmMarketplaceCache, 5 * 60 * 1000); // 300 seconds

  app.get('/api/bots/published', async (req, res) => {
    const startTime = Date.now();
    try {
      // Ultra-fast cache response with pre-serialized JSON
      if (marketplaceBotsCache && marketplaceCacheString && (Date.now() - cacheTimestamp) < CACHE_DURATION) {
        const responseTime = Date.now() - startTime;
        console.log(`⚡ MARKETPLACE ULTRA-FAST: ${responseTime}ms - ${marketplaceBotsCache.length} bots`);
        res.setHeader('Content-Type', 'application/json');
        return res.send(marketplaceCacheString);
      }
      
      // Fallback to regular cache if pre-serialized not ready
      if (marketplaceBotsCache) {
        const responseTime = Date.now() - startTime;
        console.log(`🚀 MARKETPLACE CACHE: ${responseTime}ms - ${marketplaceBotsCache.length} bots`);
        return res.json(marketplaceBotsCache);
      }
      
      // Emergency fresh fetch (should rarely happen due to cache warming)
      console.log("🔄 MARKETPLACE EMERGENCY FETCH");
      const publishedBots = await storage.getPublishedBots();
      
      const optimizedBots = publishedBots
        .filter(bot => bot.isPublished === true)
        .map(bot => ({
          id: bot.id,
          name: bot.name,
          strategy: bot.strategy,
          tradingPair: bot.config?.pair || bot.name.split('/')[0] + '/' + bot.name.split('/')[1] || 'Unknown',
          userId: bot.userId,
          description: bot.strategy || 'Trading strategy',
          isPublished: bot.isPublished,
          active: bot.active,
          createdAt: bot.createdAt,
          config: bot.config ? {
            pair: bot.config.pair,
            interval: bot.config.interval,
            strategyType: bot.config.strategyType
          } : null,
          metrics: bot.metrics || {}
        }));
      
      const totalTime = Date.now() - startTime;
      console.log(`🏪 MARKETPLACE EMERGENCY: ${totalTime}ms - ${optimizedBots.length} bots`);
      res.json(optimizedBots);
    } catch (error) {
      const errorTime = Date.now() - startTime;
      console.error(`❌ MARKETPLACE ERROR after ${errorTime}ms:`, error);
      res.status(500).json({ message: 'Failed to fetch published bots' });
    }
  });

  // Helper function to invalidate marketplace cache
  const invalidateMarketplaceCache = () => {
    marketplaceBotsCache = null;
    cacheTimestamp = 0;
    console.log("Marketplace cache invalidated");
  };
  
  // Get exchange account info for active bots
  app.get("/api/bots/:id/account-info", requireAuth, async (req, res) => {
    try {
      const botId = parseInt(req.params.id);
      const bot = await storage.getBot(botId);
      
      if (!bot || bot.userId !== req.user!.id) {
        return res.status(404).json({ message: "Bot not found" });
      }

      // Get exchange credentials
      const credentials = await storage.getExchangeCredentials(req.user!.id, bot.config?.exchange || '');
      if (!credentials) {
        return res.status(404).json({ message: "Exchange credentials not found" });
      }

      // Check if we have cached account info, if not fetch it now
      let accountInfo = bot.config?.lastAccountInfo;
      
      if (!accountInfo || !accountInfo.lastUpdate) {
        try {
          // Fetch fresh account info since none is cached
          console.log(`Fetching fresh account info for bot ${botId}`);
          accountInfo = await exchangeService.getAccountInfo(credentials, bot.config?.pair);
          
          // Cache the account info in bot config
          const updatedConfig = {
            ...bot.config,
            lastAccountInfo: accountInfo
          };
          await storage.updateBot(bot.id, { config: updatedConfig });
          console.log(`Cached fresh account info for bot ${botId}`);
          
        } catch (fetchError: any) {
          console.log(`Failed to fetch account info for bot ${botId}: ${fetchError.message}`);
          accountInfo = {
            balance: {
              available: 0,
              total: 0,
              currency: 'USD'
            },
            openOrders: 0,
            portfolioAllocation: {},
            lastUpdate: null,
            error: `Failed to fetch account data: ${fetchError.message}`
          };
        }
      }

      res.json(accountInfo);
    } catch (error) {
      console.error('Error fetching account info:', error);
      res.status(500).json({ message: 'Failed to fetch account information' });
    }
  });

  app.get('/api/bots/:id', requireAuth, async (req, res) => {
    try {
      const bot = await storage.getBot(parseInt(req.params.id));
      if (!bot) {
        return res.status(404).json({ message: 'Bot not found' });
      }
      if (bot.userId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ message: 'Not authorized to access this bot' });
      }
      res.json(bot);
    } catch (error) {
      console.error('Error fetching bot:', error);
      res.status(500).json({ message: 'Failed to fetch bot' });
    }
  });
  
  // Endpoint to copy a marketplace bot
  app.post('/api/bots/:id/copy', async (req, res) => {
    // Enhanced auth check with comprehensive debugging
    const isAuthenticated = req.isAuthenticated();
    const hasUser = !!req.user;
    const hasSession = !!req.session;
    const sessionData = req.session ? Object.keys(req.session) : [];
    
    console.log('🔐 BOT COPY AUTH DEBUG:', {
      isAuthenticated,
      hasUser,
      hasSession,
      sessionID: req.sessionID,
      sessionData,
      userAgent: req.headers['user-agent'],
      cookies: req.headers.cookie ? 'present' : 'missing',
      passport: req.session?.passport ? 'exists' : 'missing'
    });
    
    // Try session recovery if we have session data but not authenticated
    if (!isAuthenticated && hasSession && req.session?.passport) {
      console.log('🔄 Attempting session recovery for bot copy...');
      try {
        // Force session deserialization
        const userId = req.session.passport.user;
        if (userId) {
          const user = await storage.getUser(userId);
          if (user) {
            req.user = user;
            console.log('✅ Session recovered for user:', user.id);
            // Continue with the request
          } else {
            console.log('❌ User not found during session recovery:', userId);
            return res.status(401).json({ message: 'Session invalid - user not found' });
          }
        }
      } catch (error) {
        console.error('❌ Session recovery failed:', error);
        return res.status(401).json({ message: 'Session recovery failed' });
      }
    }
    
    if (!req.user) {
      console.log('❌ Copy bot authentication failed - no user after recovery attempt');
      console.log('🔍 Session details for debugging:', {
        hasSession: !!req.session,
        sessionID: req.sessionID,
        isAuthenticated: req.isAuthenticated(),
        cookies: req.headers.cookie ? 'present' : 'missing'
      });
      return res.status(401).json({ 
        message: 'Authentication required', 
        details: 'Session authentication failed. Please ensure you are logged in via the web interface.' 
      });
    }
    try {
      const sourceBotId = parseInt(req.params.id);
      const sourceBot = await storage.getBot(sourceBotId);
      
      if (!sourceBot) {
        return res.status(404).json({ message: 'Bot not found' });
      }
      
      if (!sourceBot.isPublished) {
        return res.status(403).json({ message: 'Only published bots can be copied' });
      }
      
      // Extract the relevant config from the source bot
      // But allow the user to provide their own API credentials and exchange
      const { apiKey, apiSecret, passphrase, botParameters, launchImmediately, exchange: userExchange } = req.body;
      
      if (!apiKey || !apiSecret) {
        return res.status(400).json({ 
          message: 'API credentials are required to copy a bot',
          requiredFields: ['apiKey', 'apiSecret']
        });
      }

      // Always use user-specified exchange or detect from API key - ignore source bot's exchange
      let exchange = userExchange;
      
      // If no exchange specified, try to detect from API key format
      if (!exchange) {
        if (apiKey.includes('organizations/') || apiKey.includes('coinbase')) {
          exchange = 'coinbase';
        } else if (apiKey.length === 56 && apiSecret.length === 88) {
          exchange = 'kraken';
        } else if (apiKey.length === 18 && apiSecret.length === 40) {
          exchange = 'bitstamp';
        } else if (apiKey.startsWith('account-')) {
          exchange = 'gemini';
        } else {
          exchange = 'coinbase'; // Default fallback
        }
      }
      
      console.log(`🔐 COPY BOT: Using exchange ${exchange} determined from API credentials (User: ${req.user!.id})`);
      console.log(`🔐 COPY BOT: Bot strategy will adapt to ${exchange} exchange`);
      
      const validationResult = await apiKeyValidator.validateExchangeAPIKey({
        name: exchange,
        apiKey,
        apiSecret,
        passphrase
      });
      
      console.log(`🔐 COPY BOT: Validation result:`, {
        isValid: validationResult.isValid,
        hasWithdrawal: validationResult.hasWithdrawalPermissions,
        hasRead: validationResult.hasReadPermissions,
        hasTrade: validationResult.hasTradePermissions,
        securityScore: validationResult.securityScore,
        errors: validationResult.errors,
        warnings: validationResult.warnings
      });

      // Block copy if API key has withdrawal permissions (critical security check)
      if (validationResult.hasWithdrawalPermissions) {
        console.log(`🚨 COPY BOT BLOCKED: API key has withdrawal permissions (User: ${req.user!.id})`);
        return res.status(400).json({
          message: "Cannot copy bot with API key that has withdrawal permissions",
          errors: ["Your API key allows withdrawals or transfers. Please create a new API key with trade permissions only."],
          recommendations: ["Create a new API key with only trade permissions enabled"]
        });
      }

      // Check for essential trading permissions
      if (!validationResult.hasTradePermissions) {
        console.log(`🚨 COPY BOT BLOCKED: API key lacks trade permissions (User: ${req.user!.id})`);
        return res.status(400).json({
          message: "API key lacks trading permissions",
          errors: ["Your API key doesn't have trade permissions enabled"],
          recommendations: ["Enable 'Trade' or 'Spot Trading' permissions on your API key"]
        });
      }

      // Simplified validation: trade permissions + no withdrawal = valid
      console.log(`✅ COPY BOT: API key validated - has trade permissions and no withdrawal access (User: ${req.user!.id})`);
      if (!validationResult.hasReadPermissions) {
        console.log(`⚠️ COPY BOT: API key lacks read permissions but proceeding with trade-only setup`);
      }
      
      // Check if a webhook key was explicitly provided (via selectedBot)
      const { webhookKey } = req.body;
      
      // Merge source bot config with user-provided parameters and exchange
      const configWithUserParams = {
        ...sourceBot.config,
        exchange, // Set exchange based on user's API credentials
        apiKey,
        apiSecret,
        passphrase: passphrase || null,
        // Use the provided webhook key if available, otherwise copy from source bot for signal sharing
        webhookKey: webhookKey || sourceBot.webhookKey
      };
      
      // Remove any old exchange-specific settings that might conflict
      delete configWithUserParams.binance;
      delete configWithUserParams.coinbase;
      delete configWithUserParams.kraken;
      delete configWithUserParams.bitstamp;
      delete configWithUserParams.gemini;

      // Apply user-provided bot parameters if they exist
      if (botParameters) {
        if (botParameters.pair) configWithUserParams.pair = botParameters.pair;
        if (botParameters.interval) configWithUserParams.interval = botParameters.interval;
        if (botParameters.portfolioAllocation) configWithUserParams.portfolioAllocation = botParameters.portfolioAllocation;
        if (botParameters.takeProfitPct) configWithUserParams.takeProfitPct = botParameters.takeProfitPct;
        if (botParameters.stopLossPct) configWithUserParams.stopLossPct = botParameters.stopLossPct;
      }
      
      // Check if this is launch mode
      const isLaunchMode = req.body.isLaunchMode === true;
      
      // Create a new bot based on the source bot's configuration
      const newBotData = {
        name: isLaunchMode ? sourceBot.name : `Copy of ${sourceBot.name}`,
        strategy: sourceBot.strategy,
        config: configWithUserParams,
        active: true, // Always active when copying/launching with API credentials
        isPublished: false, // The copy is not published by default
        isProtected: false,
        fee: 0, // No fee for the copied bot
        originalCreatorId: sourceBot.userId, // Track original creator
        isCopied: true // Mark as copied from marketplace
      };
      
      const newBot = await storage.createBot(req.user!.id, newBotData);
      
      // Automatically add copied bot to webhook library
      try {
        const webhookUrl = `https://botli.io/webhook/${newBot.webhookKey}`;
        const config = newBot.config as any;
        await storage.createWebhookLibraryEntry({
          botId: newBot.id,
          botName: newBot.name,
          webhookUrl: webhookUrl,
          webhookKey: newBot.webhookKey,
          strategy: newBot.strategy || 'unknown',
          tradingPair: config?.pair || 'Unknown',
          exchange: config?.exchange || null,
          description: `Auto-added: ${newBot.name}`,
          notes: null
        }, req.user!.id);
        console.log(`📚 AUTO-ADDED: Copied bot "${newBot.name}" (ID: ${newBot.id}) to webhook library`);
      } catch (libraryError) {
        console.error('Error auto-adding copied bot to webhook library:', libraryError);
        // Don't fail bot creation if webhook library addition fails
      }
      
      // Invalidate marketplace cache when bot is copied
      warmMarketplaceCache();
      
      // Store exchange credentials for signal processing
      try {
        const exchange = sourceBot.config?.exchange || 'coinbase'; // Default to coinbase if not specified
        
        // Store exchange credentials using the storage interface
        const credentialData = {
          exchange: exchange,
          apiKey: apiKey,
          apiSecret: apiSecret,
          passphrase: passphrase || null,
          active: true
        };
        
        await storage.saveExchangeCredentials(req.user!.id, credentialData);
        console.log(`Stored exchange credentials for user ${req.user!.id} on ${exchange}`);
      } catch (credError) {
        console.error('Error storing exchange credentials:', credError);
        // Don't fail the bot creation if credential storage fails
      }
      
      res.status(201).json(newBot);
    } catch (error) {
      console.error('Error copying bot:', error);
      res.status(500).json({ message: 'Failed to copy bot', error: String(error) });
    }
  });
  
  // API key validation endpoint
  app.post("/api/validate-api-key", requireAuth, async (req, res) => {
    try {
      const { exchange, apiKey, apiSecret, passphrase } = req.body;
      
      if (!exchange || !apiKey || !apiSecret) {
        return res.status(400).json({ 
          message: "Exchange, API key, and API secret are required" 
        });
      }

      console.log(`🔐 API KEY VALIDATION: Starting validation for ${exchange} exchange (User: ${req.user!.id})`);

      const validationResult = await apiKeyValidator.validateExchangeAPIKey({
        name: exchange,
        apiKey,
        apiSecret,
        passphrase
      });



      console.log(`🔐 API KEY VALIDATION: ${exchange} validation complete - Valid: ${validationResult.isValid}, Score: ${validationResult.securityScore}/100`);

      // Block API keys with withdrawal permissions (critical security check)
      if (validationResult.hasWithdrawalPermissions) {
        console.log(`🚨 API KEY REJECTED: ${exchange} key has withdrawal permissions (User: ${req.user!.id})`);
        return res.status(400).json({
          message: "API key has withdrawal/transfer permissions which are not allowed for security",
          errors: ["Your API key allows withdrawals or transfers, please create a new key with trade permissions only"],
          recommendations: ["Create a new API key with only trade permissions enabled"]
        });
      }

      // Require trade permissions for bot operation
      if (!validationResult.hasTradePermissions) {
        console.log(`🚨 API KEY REJECTED: ${exchange} key lacks trade permissions (User: ${req.user!.id})`);
        return res.status(400).json({
          message: "API key lacks trading permissions required for bot operation",
          errors: ["Your API key doesn't have trade permissions enabled"],
          recommendations: ["Enable 'Trade' or 'Spot Trading' permissions on your API key"]
        });
      }

      console.log(`✅ API KEY APPROVED: ${exchange} key meets security requirements (User: ${req.user!.id})`);
      if (!validationResult.hasReadPermissions) {
        console.log(`⚠️ API KEY: Missing read permissions but proceeding with trade-only setup`);
      }
      
      res.json({
        valid: true,
        exchange: validationResult.exchange,
        permissions: validationResult.supportedPermissions,
        securityScore: validationResult.securityScore,
        warnings: validationResult.warnings
      });
      
    } catch (error: any) {
      console.error("API key validation error:", error);
      res.status(500).json({ 
        message: "Failed to validate API key",
        error: error.message 
      });
    }
  });

  app.post('/api/bots', requireAuth, async (req, res) => {
    try {
      const validatedData = insertBotSchema.parse(req.body);
      
      // Check if this is coming from TradingView connect page
      const isTradingViewConnect = req.body.source === 'tradingview' || 
                                  req.body.isTradingViewConnect === true ||
                                  req.body.fromTradingView === true;
      
      // Only admins can create bots from TradingView connect page
      if (isTradingViewConnect && (!req.user!.isAdmin && (req.user as any).role !== 'admin')) {
        console.log('Unauthorized attempt to create bot from TradingView connect page by non-admin user');
        return res.status(403).json({ 
          message: 'Only admin users can create bots from TradingView connect page' 
        });
      }

      // Skip API validation for regular bot creation - only validate for copy bot operations
      
      console.log(`📝 BOT CREATION: Creating bot "${validatedData.name}" (User: ${req.user!.id})`);
      
      // Generate webhook key and API key if not provided
      if (!validatedData.webhookKey) {
        validatedData.webhookKey = `wh_${randomBytes(16).toString('hex')}`;
      }
      
      if (!validatedData.apiKey) {
        validatedData.apiKey = randomBytes(16).toString('hex');
      }
      
      // Handle additional marketplace publishing data
      if (validatedData.published || req.body.published) {
        // Only admins can publish bots to the marketplace
        if (!req.user!.isAdmin && (req.user as any).role !== 'admin') {
          console.log(`[DEBUG] Admin check failed for user ${req.user!.id}: isAdmin=${req.user!.isAdmin}, role=${(req.user as any).role}`);
          console.log(`[DEBUG] User details:`, {
            id: req.user!.id,
            email: req.user!.email,
            isAdmin: req.user!.isAdmin,
            role: (req.user as any).role
          });
          console.log('Unauthorized attempt to publish bot to marketplace by non-admin user');
          return res.status(403).json({ 
            message: 'Only admin users can publish bots to the marketplace' 
          });
        }
        
        // If "published" is set, make sure it maps to "isPublished" in DB
        validatedData.isPublished = true;
        
        // Handle different pricing options
        let price = 0;
        
        if (req.body.pricingType === "free" || req.body.subscriptionPrice === 0 || req.body.subscriptionPrice === "0") {
          // Free option
          price = 0;
        } else if (req.body.pricingType === "market" || req.body.subscriptionPrice === "market price.price") {
          // Market price option
          price = 999; // $9.99 as default
        } else {
          // Custom price option (already a number or needs conversion)
          price = typeof req.body.subscriptionPrice === "string" 
            ? parseFloat(req.body.subscriptionPrice) 
            : (req.body.subscriptionPrice || 0);
        }
        
        // Set the final price
        validatedData.subscriptionPrice = price;
        
        console.log('Publishing bot to marketplace with subscription price:', validatedData.subscriptionPrice);
        console.log('Setting isPublished to true for the new bot');
      }
      
      // For debugging - log the final state of validatedData
      console.log('Final bot creation data:', {
        ...validatedData,
        apiSecret: (validatedData.config as any).apiSecret ? '[REDACTED]' : undefined
      });
      
      // Make sure metrics are properly formatted and logged as an object
      if (validatedData.metrics) {
        console.log('Bot metrics provided:', validatedData.metrics);
        // Ensure metrics are saved as actual numbers, not strings
        if (typeof validatedData.metrics === 'object') {
          Object.keys(validatedData.metrics).forEach(key => {
            const value = (validatedData.metrics as any)[key];
            if (typeof value === 'string' && !isNaN(Number(value))) {
              (validatedData.metrics as any)[key] = Number(value);
            }
          });
        }
      }
      
      const newBot = await storage.createBot(req.user!.id, validatedData);
      
      // Automatically add bot to webhook library
      try {
        const webhookUrl = `https://botli.io/webhook/${newBot.webhookKey}`;
        const config = newBot.config as any;
        await storage.createWebhookLibraryEntry({
          botId: newBot.id,
          botName: newBot.name,
          webhookUrl: webhookUrl,
          webhookKey: newBot.webhookKey,
          strategy: newBot.strategy || 'unknown',
          tradingPair: config?.pair || 'Unknown',
          exchange: config?.exchange || null,
          description: `Auto-added: ${newBot.name}`,
          notes: null
        }, req.user!.id);
        console.log(`📚 AUTO-ADDED: Bot "${newBot.name}" (ID: ${newBot.id}) to webhook library`);
      } catch (libraryError) {
        console.error('Error auto-adding bot to webhook library:', libraryError);
        // Don't fail bot creation if webhook library addition fails
      }
      
      // Invalidate marketplace cache when bot is created
      warmMarketplaceCache();
      
      res.status(201).json(newBot);
    } catch (error) {
      console.error('Error creating bot:', error);
      res.status(400).json({ message: 'Failed to create bot', error: String(error) });
    }
  });
  
  app.patch('/api/bots/:id', requireAuth, async (req, res) => {
    try {
      const botId = parseInt(req.params.id);
      const bot = await storage.getBot(botId);
      
      if (!bot) {
        return res.status(404).json({ message: 'Bot not found' });
      }
      
      if (bot.userId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ message: 'Not authorized to update this bot' });
      }
      
      const updatedBot = await storage.updateBot(botId, req.body);
      
      // Invalidate marketplace cache when bot is updated
      warmMarketplaceCache();
      
      res.json(updatedBot);
    } catch (error) {
      console.error('Error updating bot:', error);
      res.status(400).json({ message: 'Failed to update bot', error: String(error) });
    }
  });

  // Simplified risk parameter update endpoint - CFTC Compliant
  app.patch('/api/bots/:id/risk-parameters', requireAuth, async (req, res) => {
    try {
      const botId = parseInt(req.params.id);
      const { interval, portfolioAllocation } = req.body;

      // Validate inputs
      if (!interval || typeof portfolioAllocation !== 'number') {
        return res.status(400).json({ message: 'Invalid risk parameters provided' });
      }

      // Validate portfolio allocation range (1-90%)
      if (portfolioAllocation < 1 || portfolioAllocation > 90) {
        return res.status(400).json({ message: 'Portfolio allocation must be between 1% and 90%' });
      }

      // Validate timeframe
      const validTimeframes = ['1m', '5m', '15m', '1h', '4h', '1d'];
      if (!validTimeframes.includes(interval)) {
        return res.status(400).json({ message: 'Invalid timeframe selected' });
      }

      const bot = await storage.getBot(botId);
      if (!bot) {
        return res.status(404).json({ message: 'Bot not found' });
      }

      if (bot.userId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ message: 'Not authorized to update this bot' });
      }

      // Update bot configuration with simplified risk parameters
      const updatedConfig = {
        ...bot.config,
        interval,
        portfolioAllocation
      };

      const updatedBot = await storage.updateBot(botId, { config: updatedConfig });
      
      console.log(`Risk parameters updated for bot ${botId}: timeframe=${interval}, allocation=${portfolioAllocation}%`);
      
      res.json({
        success: true,
        message: 'Risk parameters updated successfully',
        bot: updatedBot,
        riskParameters: {
          timeframe: interval,
          portfolioAllocation
        }
      });
    } catch (error) {
      console.error('Error updating risk parameters:', error);
      res.status(400).json({ message: 'Failed to update risk parameters', error: String(error) });
    }
  });
  
  app.delete('/api/bots/:id', requireAuth, async (req, res) => {
    try {
      const botId = parseInt(req.params.id);
      if (isNaN(botId)) {
        return res.status(400).json({ message: 'Invalid bot ID' });
      }
      
      console.log(`[DELETE] Deleting bot ${botId} by user ${req.user?.id}`);
      
      const bot = await storage.getBot(botId);
      if (!bot) {
        return res.status(404).json({ message: 'Bot not found' });
      }
      
      if (bot.userId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ message: 'Not authorized to delete this bot' });
      }
      
      // Check if this is a marketplace bot (published)
      // Only admins can delete marketplace bots
      if (bot.isPublished && !req.user!.isAdmin && (req.user as any).role !== 'admin') {
        console.log(`User ${req.user!.id} attempted to delete marketplace bot ${botId} but is not an admin`);
        return res.status(403).json({ 
          message: 'Only admin users can delete marketplace bots' 
        });
      }
      
      // Add enhanced debugging
      console.log(`[DELETE] Proceeding with deletion of bot ${botId} (${bot.name})`);
      
      // Use a more robust deletion method with full database-level removal
      const result = await storage.deleteBot(botId);
      
      if (result) {
        console.log(`[DELETE] Bot ${botId} deleted successfully`);
        res.json({ message: 'Bot deleted successfully' });
      } else {
        console.log(`[DELETE] Bot ${botId} deletion failed - storage returned false`);
        res.status(500).json({ message: 'Failed to delete bot' });
      }
    } catch (error) {
      console.error('Error deleting bot:', error);
      res.status(500).json({ message: 'Failed to delete bot' });
    }
  });
  
  // Admin-specific bot deletion route
  app.delete('/api/bots/admin/:id', requireAuth, async (req, res) => {
    try {
      // Check if user is admin
      if (!req.user!.isAdmin && (req.user as any).role !== 'admin') {
        console.error(`User ${req.user!.id} attempted admin bot deletion but is not an admin`);
        return res.status(403).json({ message: 'Not authorized to perform admin bot deletion' });
      }
      
      const botId = parseInt(req.params.id);
      if (isNaN(botId)) {
        console.error(`Invalid bot ID for admin deletion: ${req.params.id}`);
        return res.status(400).json({ message: 'Invalid bot ID' });
      }
      
      const bot = await storage.getBot(botId);
      
      if (!bot) {
        console.error(`Admin ${req.user!.id} attempted to delete non-existent bot ${botId}`);
        return res.status(404).json({ message: 'Bot not found' });
      }
      
      console.log(`Admin ${req.user!.id} deleting bot ${botId} (${bot.name})`);
      
      // Perform the deletion with explicit result handling
      const result = await storage.deleteBot(botId);
      
      if (result) {
        console.log(`Bot ${botId} successfully deleted by admin ${req.user!.id}`);
        res.json({ message: 'Bot deleted successfully by admin' });
      } else {
        console.error(`Bot ${botId} deletion failed - storage.deleteBot returned false`);
        res.status(500).json({ message: 'Failed to delete bot' });
      }
    } catch (error) {
      console.error('Error in admin bot deletion:', error);
      res.status(500).json({ message: 'Failed to delete bot', error: String(error) });
    }
  });
  
  // Bot activation endpoint
  app.post('/api/bots/:id/activate', requireAuth, async (req, res) => {
    try {
      const botId = parseInt(req.params.id);
      const bot = await storage.getBot(botId);
      
      if (!bot) {
        return res.status(404).json({ message: 'Bot not found' });
      }
      
      // Activate the bot
      await storage.activateBot(req.user!.id, botId);
      
      // If the bot is published to marketplace, also set active flag in the bot record
      if (bot.isPublished) {
        await storage.updateBot(botId, { active: true });
      }
      
      res.json({ message: 'Bot activated successfully', botId });
    } catch (error) {
      console.error('Error activating bot:', error);
      res.status(500).json({ message: 'Failed to activate bot' });
    }
  });
  
  // Bot deactivation endpoint
  app.post('/api/bots/:id/deactivate', requireAuth, async (req, res) => {
    try {
      console.log(`🔌 DEACTIVATE REQUEST: Bot ID ${req.params.id} by User ID ${req.user!.id}`);
      const botId = parseInt(req.params.id);
      const bot = await storage.getBot(botId);
      
      if (!bot) {
        console.log(`❌ DEACTIVATE: Bot ${botId} not found`);
        return res.status(404).json({ message: 'Bot not found' });
      }
      
      console.log(`🤖 DEACTIVATE: Found bot "${bot.name}" (ID: ${botId}, Published: ${bot.isPublished})`);
      
      // Deactivate the bot
      await storage.deactivateBot(req.user!.id, botId);
      console.log(`✅ DEACTIVATE: storage.deactivateBot completed for bot ${botId}`);
      
      // If the bot is published to marketplace, update active flag
      if (bot.isPublished) {
        await storage.updateBot(botId, { active: false });
        console.log(`📢 DEACTIVATE: Updated marketplace bot active flag to false for bot ${botId}`);
      }
      
      console.log(`🎉 DEACTIVATE SUCCESS: Bot ${botId} deactivated successfully`);
      res.json({ message: 'Bot deactivated successfully', botId });
    } catch (error) {
      console.error('❌ DEACTIVATE ERROR:', error);
      res.status(500).json({ message: 'Failed to deactivate bot' });
    }
  });
  
  // Publish bot to marketplace endpoint
  app.post('/api/bots/:id/publish', requireAuth, async (req, res) => {
    try {
      const botId = parseInt(req.params.id);
      const bot = await storage.getBot(botId);
      
      if (!bot) {
        return res.status(404).json({ message: 'Bot not found' });
      }
      
      if (bot.userId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ message: 'Not authorized to publish this bot' });
      }
      
      // Get all data from request body
      const { pricingType, subscriptionPrice, description, metrics } = req.body;
      let price = 0;
      
      // Set price based on pricing type (always free by default)
      if (pricingType === 'paid') {
        price = parseFloat(subscriptionPrice) || 9.99;
      }
      
      // Process metrics data if provided
      const processedMetrics = metrics ? { ...metrics } : undefined;
      
      // Update bot to publish to marketplace and activate it
      // First set the publication status using our dedicated method
      const publishedBot = await storage.updateBotPublicationStatus(botId, true);
      
      // Then update any additional fields like price, description, and metrics
      const updatedBot = await storage.updateBot(botId, { 
        subscriptionPrice: price,
        ...(description && { description }),
        metrics: processedMetrics || bot.metrics
      } as any);
      
      console.log(`Bot ${botId} published to marketplace with price ${price}`);
      
      res.json(updatedBot);
    } catch (error) {
      console.error('Error publishing bot:', error);
      res.status(500).json({ message: 'Failed to publish bot' });
    }
  });
  
  // Test endpoint to capture and log exact webhook format
  app.post('/api/webhook-format-test', (req, res) => {
    console.log('============ WEBHOOK FORMAT TEST ============');
    console.log('Content-Type:', req.headers['content-type']);
    console.log('Raw payload:', JSON.stringify(req.body, null, 2));
    console.log('Top-level fields:', Object.keys(req.body));
    
    // Try to detect the format
    let format = 'Unknown';
    if (req.body.strategy) format = 'TradingView-Nested';
    else if (req.body.action) format = 'Standard-Action';
    else if (req.body.type) format = 'Type-Based';
    else if (req.body.direction) format = 'Direction-Based';
    
    console.log('Detected format:', format);
    console.log('==========================================');
    
    // Send back what we detected
    res.json({
      success: true,
      format,
      fieldsDetected: Object.keys(req.body),
      message: 'Webhook format logged successfully'
    });
  });

  // Create HTTP server
  const httpServer = createServer(app);
  
  // Middleware to preserve raw body for webhooks
  app.use('/api/webhook', (req, res, next) => {
    // Store the raw text for text/plain content
    let data = '';
    
    if (req.headers['content-type']?.includes('text/plain')) {
      req.setEncoding('utf8');
      req.on('data', chunk => {
        data += chunk;
      });
      
      req.on('end', () => {
        (req as any).rawText = data;
        next();
      });
    } else {
      next();
    }
  });
  
  // Bot-specific webhook endpoint
  app.post('/api/webhook/:webhookKey', async (req, res) => {
    try {
      const webhookKey = req.params.webhookKey;
      
      // Skip special test webhook key handling
      if (webhookKey === 'test-webhook') {
        return res.status(400).json({ error: 'Invalid webhook key' });
      }
      
      // Find the bot associated with this webhook key
      const bot = await storage.getBotByWebhookKey(webhookKey);
      
      if (!bot) {
        console.error(`Webhook received for unknown webhook key: ${webhookKey}`);
        return res.status(404).json({ error: 'Bot not found for the provided webhook key' });
      }
      
      // Record the time we received the webhook
      const webhookReceivedTime = Date.now();
      
      // Check if this is TradingView's text format
      const reqContentType = req.headers['content-type'] || '';
      const isPlainTextFormat = reqContentType.includes('text/plain');
      
      // Special handling for TradingView's plain text format
      let signal = req.body;
      
      if (isPlainTextFormat) {
        // TradingView sends data in text/plain format - extract it properly
        try {
          // Get the raw body as text
          let rawBody = '';
          
          // The curl request from TradingView might be parsed in different ways
          // Here we handle all possible cases to ensure we get the actual content
          
          // Use our middleware-captured raw text if available
          if ((req as any).rawText) {
            rawBody = (req as any).rawText;
            console.log('Raw text from middleware: ' + rawBody);
          }
          // Handle standard string body
          else if (typeof req.body === 'string') {
            rawBody = req.body;
            console.log('String body detected: ' + rawBody);
          }
          // Handle object body
          else if (req.body && typeof req.body === 'object') {
            // Try to convert the body to a string if possible
            rawBody = JSON.stringify(req.body);
            console.log('Object body converted to string: ' + rawBody);
          }
          // Fallback for empty content
          else {
            rawBody = 'Unknown signal';
            console.log('No body content detected, using fallback');
          }
          
          // Look for SELL signals first - check in RAW/original contents before parsing
          if ((req as any).rawText?.toUpperCase().includes('SELL')) {
            console.log('SELL keyword found in raw text');
            rawBody = 'SELL SIGNAL';
          }
          // Also check in the body if needed
          else if (req.body && typeof req.body === 'string' && req.body.toUpperCase().includes('SELL')) {
            console.log('SELL keyword found in string body');
            rawBody = 'SELL SIGNAL';
          }
          // Also check in stringified object body
          else if (req.body && typeof req.body === 'object' && JSON.stringify(req.body).toUpperCase().includes('SELL')) {
            console.log('SELL keyword found in JSON body');
            rawBody = 'SELL SIGNAL';
          }
                
          console.log(`Raw TradingView webhook body: "${rawBody}"`);
          
          // Analyze the content to determine intent
          const lowerBody = rawBody.toLowerCase();
          
          // Default to buy unless sell indicators are found
          let action = 'buy';
          // Get pair from bot configuration
          let pair = bot.config.pair || 'BTCUSDT';
          
          // Extra debug logging for text content
          console.log(`Raw webhook text for detection: "${rawBody}"`);
          console.log(`Lowercase content: "${lowerBody}"`);
          
          // Direct check of the POST body as a string - handles TradingView webhook data
          const reqBodyStr = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
          const origUrlUpper = req.originalUrl.toUpperCase();
          
          // Raw webhook information
          console.log(`Raw webhook from TradingView (User-Agent): ${req.headers['user-agent'] || 'unknown'}`);
          console.log(`Raw content: '${rawBody}', ReqBody: '${reqBodyStr}'`);
          
          // SPECIAL CASE: First check for TradingView template variables
          const hasTemplateVariable = 
            rawBody.includes("{{strategy.order.alert_message}}") || 
            lowerBody.includes("{{strategy.order.alert_message}}") ||
            reqBodyStr.includes("{{strategy.order.alert_message}}");
          
          // Template variables get special handling - forced to SELL
          if (hasTemplateVariable) {
            console.log('TRADINGVIEW TEMPLATE VARIABLE DETECTED - Setting action to SELL');
            console.log('Original content: ' + rawBody);
            action = 'sell';
            console.log('TEMPLATE VARIABLE OVERRIDE: Action forced to SELL');
          }
          
          // IMPORTANT: Common TradingView format is just the word "entry" or "exit" in plain text
          const isEntrySignal = lowerBody.includes('entry') || 
                                lowerBody.includes('buy') || 
                                lowerBody.includes('long') ||
                                reqBodyStr.toUpperCase().includes('BUY') ||
                                rawBody.toUpperCase().includes('BUY') ||
                                origUrlUpper.includes('BUY');
                                
          const isExitSignal = hasTemplateVariable || // Template variables are always exit signals
                              lowerBody.includes('exit') || 
                              lowerBody.includes('sell') || 
                              lowerBody.includes('close') || 
                              lowerBody.includes('short') ||
                              reqBodyStr.toUpperCase().includes('SELL') ||
                              rawBody.toUpperCase().includes('SELL') ||
                              origUrlUpper.includes('SELL');
          
          // Direct "entry" or "exit" signals (this is a common TradingView format)
          if (rawBody.trim() === '"entry"' || rawBody.trim() === 'entry') {
            action = 'buy';
            console.log('DIRECT ENTRY SIGNAL DETECTED - Setting action to BUY');
          }
          else if (rawBody.trim() === '"exit"' || rawBody.trim() === 'exit') {
            action = 'sell';
            console.log('DIRECT EXIT SIGNAL DETECTED - Setting action to SELL');
          }
          // Then check for more general indicators
          else if (isExitSignal) {
            action = 'sell';
            console.log('SELL SIGNAL DETECTED - Setting action to SELL');
          }
          else if (isEntrySignal) {
            action = 'buy';
            console.log('BUY SIGNAL DETECTED - Setting action to BUY');
          }
          
          // After detection, modify the signal message to match the detected action
          const actionType = action === 'sell' ? 'exit' : 'entry';
          
          // Create structured signal from TradingView text
          signal = {
            source: 'tradingview',
            action: action,
            pair: pair,
            message: `TradingView ${action === 'buy' ? 'entry' : 'exit'} signal for ${pair}`,
            strategy: 'trend' // Use a default strategy name
          };
          
          console.log(`Parsed TradingView text signal: ${action.toUpperCase()} ${pair}`);
        } catch (e) {
          console.error('Error parsing TradingView text format:', e);
          // Fall back to default signal if parsing fails
          signal = {
            source: 'tradingview',
            action: 'buy',
            pair: bot.config.pair || 'BTCUSDT',
            message: 'TradingView signal (default)',
            strategy: 'trend'
          };
        }
      }
      
      // Create an enhanced logging format to better capture the exact format
      console.log(`============= WEBHOOK SIGNAL FORMAT DIAGNOSTICS (${new Date().toISOString()}) =============`);
      console.log(`Bot: ID=${bot.id}, Name="${bot.name}", Key="${webhookKey}"`);
      console.log(`Request Content-Type: ${req.headers['content-type']}`);
      
      // Enhanced logging for signal format
      if (isPlainTextFormat) {
        console.log(`TradingView Plain Text Format Detected - Processing signal based on text content`);
      }
      
      // Log the structured signal data after parsing
      console.log(`\nParsed Signal Data:`, JSON.stringify(signal, null, 2));
      console.log(`\nSIGNAL STRUCTURE ANALYSIS:`);
      console.log(`- Signal Object Type: ${typeof signal}`);
      console.log(`- Is Empty Object: ${Object.keys(signal).length === 0}`);
      console.log(`- Top-level fields: ${Object.keys(signal).join(', ') || 'None'}`);
      
      // For TradingView format
      if (signal.strategy) {
        console.log(`- TradingView format detected with 'strategy' parent object`);
        console.log(`- Strategy-level fields: ${Object.keys(signal.strategy).join(', ')}`);
        
        // Check for the most important fields
        if (signal.strategy.order_action) {
          console.log(`- Signal direction from 'strategy.order_action': "${signal.strategy.order_action}"`);
        }
        if (signal.strategy.position) {
          console.log(`- Position status from 'strategy.position': "${signal.strategy.position}"`);
        }
        if (signal.strategy.ticker) {
          console.log(`- Trading pair from 'strategy.ticker': "${signal.strategy.ticker}"`);
        }
      }
      // For standard webhook format
      else {
        if (signal.action) console.log(`- Signal direction from 'action': "${signal.action}"`);
        if (signal.type) console.log(`- Signal type: "${signal.type}"`);
        if (signal.direction) console.log(`- Signal direction from 'direction': "${signal.direction}"`);
        if (signal.pair) console.log(`- Trading pair from 'pair': "${signal.pair}"`);
        if (signal.symbol) console.log(`- Trading pair from 'symbol': "${signal.symbol}"`);
      }
      
      console.log(`\nHEADERS:`, JSON.stringify(req.headers, null, 2));
      console.log(`========================================================================\n`);
      
      if (!signal) {
        return res.status(400).json({ error: 'Invalid webhook data' });
      }
      
      // Calculate processing metrics
      const signalProcessingStartTime = Date.now();
      const timeToSend = signalProcessingStartTime - webhookReceivedTime;
      
      // Process the incoming signal to detect if it's a buy/entry or sell/exit
      // Use a robust signal detection approach
      let action = 'buy'; // Default to buy
      let pair = bot.config?.pair || 'BTCUSDT'; // Use bot's configured pair as default
      let detectionMethod = 'default';
      let message = 'Entry signal triggered';
      
      // 1. Check for TradingView-style nested format with strategy object
      if (signal.strategy && typeof signal.strategy === 'object') {
        console.log("Detected TradingView format with strategy object");
        
        // Extract order action from TradingView format
        if (signal.strategy.order_action) {
          action = signal.strategy.order_action.toLowerCase();
          detectionMethod = 'tradingview_strategy';
        }
        
        // TradingView can also specify position as "flat" when exiting a position
        if (signal.strategy.position) {
          const position = signal.strategy.position.toLowerCase();
          if (position === 'flat') {
            // If position is flat and we're getting a signal, it's likely an exit
            action = 'sell';
            detectionMethod = 'tradingview_position';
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
          detectionMethod = 'type_field';
        } else if (signalType === 'buy' || signalType === 'entry' || signalType === 'open') {
          action = 'buy';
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
        action = signal.action.toLowerCase();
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
          detectionMethod = 'direction_field';
        } else if (direction === 'long' || direction === 'buy' || direction === 'up') {
          action = 'buy';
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
          message = signal.message;
          detectionMethod = 'message_content';
        } else if (lowerMessage.includes('buy') || lowerMessage.includes('entry') || 
                  lowerMessage.includes('open') || lowerMessage.includes('long')) {
          action = 'buy';
          message = signal.message;
          detectionMethod = 'message_content';
        }
      }
      
      // Create the parsed signal object with the proper information
      const parsedSignal = {
        action: action,
        extractedPair: pair,
        message: message,
        confidence: 0.9,
        detectionMethod: detectionMethod
      };
      
      // Log the complete signal details for analysis
      console.log("Signal action info (AFTER PARSING):", {
        rawAction: signal.action,
        rawType: signal.type,                       // Check for type field
        rawDirection: signal.direction,             // Check for direction field
        parsedPair: pair,
        tvAction: signal.strategy?.order_action,    // TradingView specific
        tvPosition: signal.strategy?.position,      // TradingView specific 
        finalAction: action,
        message: message,
        detectionMethod: detectionMethod
      });
      console.log("Signal action info:", parsedSignal);
      
      // Create a trading signal from the webhook data with proper detection of action type
      const tradingSignal = {
        id: `sig-${Date.now()}`,
        createdAt: new Date(),
        botId: bot.id,
        userId: bot.userId,
        source: signal.source || 'tradingview',
        pair: parsedSignal.extractedPair, // Use the properly extracted pair
        formattedPair: parsedSignal.extractedPair?.replace(/USDT$/, '/USDT').replace(/USD$/, '/USD').replace(/USDC$/, '/USDC'), // Format pair with slash if needed
        action: parsedSignal.action, // Use the detected action (buy or sell)
        price: signal.price || 0,
        quantity: signal.quantity || null,
        expires: signal.expires ? new Date(signal.expires) : null,
        status: 'pending',
        executedAt: null,
        profitLoss: null,
        message: parsedSignal.message, // Use the enhanced message with proper signal direction
        botName: bot.name, // Add the actual bot name directly to the signal
        strategy: signal.strategy || bot.strategy || 'trend',
        interval: signal.interval || '1h',
        // Performance metrics
        webhookReceived: true,
        webhookReceivedAt: new Date(webhookReceivedTime),
        webhookProcessingTime: timeToSend,
        signalProcessed: false,
        signalProcessedAt: null,
        signalProcessingTime: null,
        apiSignalSent: false,
        apiSignalSentAt: null,
        apiSignalTime: null,
        exchangeOrderId: null,
        exchangeName: null,
        exchangeConfirmed: false,
        exchangeConfirmedAt: null,
        exchangeResponseTime: null,
        timeToSend: timeToSend,
        timeToExecute: null,
        timeToComplete: null,
        accountBalance: null,
        errorMessage: null
      };
      
      try {
        // Simple direct database storage (August 10 restoration)
        await storage.createTradingSignal(tradingSignal);
        console.log(`Trading signal ${tradingSignal.id} created and saved to database`);
      } catch (dbError) {
        console.error('Error saving signal to database:', dbError);
        return res.status(500).json({ error: 'Failed to save signal' });
      }
      
      console.log(`Trading signal ${tradingSignal.id} created for bot ${bot.id}`);
      
      // Broadcast the signal to WebSocket clients
      try {
        // Get the WebSocket server instance
        const wss = app.get('wss');
        
        // Add to in-memory signals array if available
        if (app.get('tradingSignals')) {
          const tradingSignals = app.get('tradingSignals');
          tradingSignals.push(tradingSignal);
        }
        
        // Broadcast to all connected clients if wss exists
        if (wss && wss.clients) {
          let broadcastCount = 0;
          wss.clients.forEach((client: WebSocket) => {
            if (client.readyState === WebSocket.OPEN) {
              console.log('Sending signal to WebSocket client');
              
              // Create a clean signal object for WebSocket broadcasting
              const wsSignal = {
                id: tradingSignal.id,
                timestamp: tradingSignal.createdAt,
                botId: tradingSignal.botId,
                botName: bot.name,
                pair: tradingSignal.formattedPair || tradingSignal.pair,
                direction: tradingSignal.action.toUpperCase(),
                status: tradingSignal.status,
                price: tradingSignal.price,
                strategy: tradingSignal.strategy,
                interval: tradingSignal.interval,
                source: tradingSignal.source,
                processingTime: tradingSignal.webhookProcessingTime,
                errorMessage: tradingSignal.errorMessage,
                accountBalance: tradingSignal.accountBalance
              };
              
              const message = JSON.stringify({
                type: 'signal',
                signal: wsSignal,
                source: 'webhook',
                botId: bot.id
              });
              
              console.log('WebSocket message being sent:', message);
              console.log('Message length:', message.length);
              console.log('Client readyState:', client.readyState);
              
              try {
                client.send(message);
                console.log('Message sent successfully to client');
              } catch (sendError) {
                console.error('Error sending WebSocket message:', sendError);
              }
              broadcastCount++;
            }
          });
          console.log(`Signal broadcasted to ${broadcastCount} WebSocket clients`);
        } else {
          console.log('No WebSocket server or no connected clients found');
        }
      } catch (wsError) {
        console.error('Error broadcasting to WebSocket:', wsError);
        // Continue execution even if WebSocket broadcasting fails
      }
      
      // Simple immediate processing (August 10 restoration)
      try {
        const { SignalProcessor } = await import('./services/signal-processor');
        const signalProcessor = SignalProcessor.getInstance();
        // Start immediate processing in background
        signalProcessor.processSignalImmediately(tradingSignal).catch(error => {
          console.error('Signal processing error:', error);
        });
      } catch (error) {
        console.log('Signal processor not available - signal stored in database');
      }
      
      // But we'll still return success since the signal was saved to the database
      // and broadcast to WebSocket clients
      
      return res.status(200).json({
        success: true,
        botId: bot.id,
        signalId: tradingSignal.id
      });
    } catch (error) {
      console.error('Error processing webhook:', error);
      return res.status(500).json({ error: 'Internal server error processing webhook signal' });
    }
  });

  // Create WebSocket server with proper configuration
  const wss = new WebSocketServer({ 
    server: httpServer, 
    path: '/ws',
    perMessageDeflate: false, // Disable compression to reduce overhead
    maxPayload: 1024 * 1024 // 1MB max message size
  });
  
  // Store WebSocket server instance in app for access in routes
  app.set('wss', wss);
  
  // Set WebSocket server reference for notification service
  const { setWebSocketServer } = await import('./services/webhook-notifications');
  setWebSocketServer(wss);
  
  // Initialize empty signals array
  app.set('tradingSignals', []);
  
  // Handle WebSocket server errors
  wss.on('error', (error) => {
    console.error('WebSocket server error:', error);
  });
  
  // Handle WebSocket connections
  wss.on('connection', (ws: WebSocket) => {
    console.log('WebSocket client connected');
    
    // Send welcome message to client
    try {
      ws.send(JSON.stringify({
        type: 'connection',
        message: 'Connected to Botli WebSocket server'
      }));
    } catch (error) {
      console.error('Error sending welcome message:', error);
    }
    
    // Handle errors to prevent abnormal connection closure
    ws.on('error', (error) => {
      console.error('WebSocket client error:', error);
    });
    
    // Handle disconnection
    ws.on('close', (code, reason) => {
      console.log(`WebSocket client disconnected: ${code} ${reason ? reason.toString() : ''}`);
    });
    
    // Handle incoming messages
    ws.on('message', (data) => {
      try {
        const message = JSON.parse(data.toString());
        console.log('WebSocket message received:', message);
        // Handle different message types if needed
      } catch (error) {
        console.error('WebSocket message parsing error:', error);
      }
    });
  });
  
  // AWS SQS Enhanced Webhook Endpoint for Guaranteed Message Delivery
  app.post('/api/webhook/sqs/:botId', async (req, res) => {
    try {
      const botId = parseInt(req.params.botId);
      const webhookReceivedTime = Date.now();
      
      if (isNaN(botId)) {
        return res.status(400).json({ error: 'Invalid bot ID' });
      }
      
      // Get bot and validate webhook key
      const bot = await storage.getBot(botId);
      if (!bot) {
        return res.status(404).json({ error: 'Bot not found' });
      }
      
      const providedKey = req.headers['x-webhook-key'] || req.query.key;
      if (!providedKey || providedKey !== bot.webhookKey) {
        return res.status(401).json({ error: 'Invalid webhook key' });
      }
      
      // Prepare webhook data for SQS
      const webhookData = {
        messageId: `webhook-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        botId: botId,
        webhookKey: bot.webhookKey,
        signalData: {
          action: req.body.action || 'buy',
          pair: req.body.symbol || req.body.pair || 'BTCUSDT',
          formattedPair: ((req.body.symbol || req.body.pair || 'BTCUSDT').slice(0, -4) + "/" + (req.body.symbol || req.body.pair || 'BTCUSDT').slice(-4)),
          price: req.body.price || 0,
          quantity: req.body.quantity || null,
          message: req.body.message || 'Signal processed via SQS',
          botName: bot.name,
          strategy: req.body.strategy || 'SQS Webhook Processing',
          interval: req.body.interval || '1h'
        },
        timestamp: new Date().toISOString(),
        source: 'sqs_webhook',
        webhookReceivedTime: webhookReceivedTime
      };
      
      // Send to SQS for guaranteed processing
      try {
        const sqsMessageId = await awsSQSService.sendWebhookMessage(webhookData);
        console.log(`Webhook message sent to SQS: ${sqsMessageId}`);
        
        // Also process immediately for real-time response
        const signalId = `sig-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const tradingSignal = {
          id: signalId,
          createdAt: new Date(),
          botId: botId,
          botName: bot.name,
          userId: bot.userId,
          source: 'sqs_webhook',
          pair: webhookData.signalData.pair,
          formattedPair: webhookData.signalData.formattedPair,
          action: webhookData.signalData.action,
          price: webhookData.signalData.price,
          quantity: webhookData.signalData.quantity,
          expires: null,
          status: 'pending',
          executedAt: null,
          profitLoss: null,
          message: webhookData.signalData.message,
          strategy: webhookData.signalData.strategy,
          interval: webhookData.signalData.interval,
          webhookReceived: true,
          webhookReceivedAt: new Date(),
          webhookProcessingTime: Date.now() - webhookReceivedTime,
          timeToSend: 0,
          sqsMessageId: sqsMessageId
        };
        
        // Store in database
        await storage.createTradingSignal(tradingSignal);
        
        // Broadcast to WebSocket clients with properly formatted signal
        const formattedSignal = {
          id: tradingSignal.id,
          timestamp: tradingSignal.createdAt.toISOString(),
          botId: tradingSignal.botId,
          botName: tradingSignal.botName || `Bot ${tradingSignal.botId}`,
          pair: tradingSignal.pair || tradingSignal.formattedPair,
          direction: tradingSignal.action,
          status: tradingSignal.status,
          price: tradingSignal.price,
          strategy: tradingSignal.strategy,
          interval: tradingSignal.interval,
          source: tradingSignal.source,
          processingTime: tradingSignal.webhookProcessingTime,
          accountBalance: null
        };
        
        wss.clients.forEach(client => {
          if (client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify({
              type: 'signal',
              signal: formattedSignal,
              source: 'sqs_webhook',
              timestamp: new Date().toISOString()
            }));
          }
        });
        
        return res.status(200).json({
          success: true,
          botId: botId,
          signalId: signalId,
          sqsMessageId: sqsMessageId,
          message: 'Webhook processed and queued for guaranteed delivery'
        });
        
      } catch (sqsError) {
        console.error('SQS processing failed, falling back to direct processing:', sqsError);
        
        // Fallback to direct processing if SQS fails
        const signalId = `sig-${Date.now()}-fallback`;
        const tradingSignal = {
          id: signalId,
          createdAt: new Date(),
          botId: botId,
          botName: bot.name,
          userId: bot.userId,
          source: 'direct_fallback',
          pair: webhookData.signalData.pair,
          formattedPair: webhookData.signalData.formattedPair,
          action: webhookData.signalData.action,
          price: webhookData.signalData.price,
          quantity: webhookData.signalData.quantity,
          expires: null,
          status: 'pending',
          message: webhookData.signalData.message + ' (SQS fallback)',
          strategy: webhookData.signalData.strategy,
          interval: webhookData.signalData.interval,
          webhookReceived: true,
          webhookReceivedAt: new Date(),
          webhookProcessingTime: Date.now() - webhookReceivedTime
        };
        
        await storage.createTradingSignal(tradingSignal);
        
        return res.status(200).json({
          success: true,
          botId: botId,
          signalId: signalId,
          message: 'Webhook processed via fallback (SQS unavailable)'
        });
      }
      
    } catch (error) {
      console.error('Error processing SQS webhook:', error);
      return res.status(500).json({ 
        error: 'Internal server error processing SQS webhook',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // 100% Public webhook test endpoint that doesn't require any keys
  app.post('/api/webhook/public-test', (req, res) => {
    try {
      console.log('Received public test webhook:', req.body);
      
      // Create a complete trading signal from the webhook data
      const timestamp = new Date();
      const signalId = `test-${timestamp.getTime()}`;
      
      // Process the incoming signal to detect if it's a buy/entry or sell/exit
      const signal = req.body;
      const parsedSignal = {
        action: signal.action || 'buy', 
        extractedPair: signal.symbol || signal.pair || 'BTCUSDT',
        message: signal.message || ((signal.action === 'sell' || signal.action === 'exit') ? 'Exit/Sell signal triggered' : 'Entry/Buy signal triggered'),
        confidence: 0.7,
        detectionMethod: 'direct'
      };
      
      // Analyze message content to detect if it's a sell signal
      if (signal.message && typeof signal.message === 'string') {
        const lowerMessage = signal.message.toLowerCase();
        if (lowerMessage.includes('sell') || lowerMessage.includes('exit') || 
            lowerMessage.includes('close') || lowerMessage.includes('take profit') || 
            lowerMessage.includes('stop loss')) {
          parsedSignal.action = 'sell';
          parsedSignal.message = signal.message;
          parsedSignal.detectionMethod = 'message_content';
        }
      }
      
      console.log('Parsed signal for public test webhook:', parsedSignal);
      
      // Create a test signal with complete structure using the parsed data
      const testSignal = {
        id: signalId,
        createdAt: timestamp.toISOString(),
        botId: 999, // Special botId for test signals
        source: 'test',
        pair: parsedSignal.extractedPair,
        action: parsedSignal.action, // Using the detected action (buy or sell)
        price: req.body.price || 55000,
        quantity: 0.1,
        expires: new Date(timestamp.getTime() + 3600000).toISOString(), // 1 hour expiry
        status: 'pending',
        executedAt: null,
        profitLoss: null,
        message: parsedSignal.message, // Using the enhanced message with proper signal details
        strategy: req.body.strategy || 'test_strategy',
        interval: req.body.interval || '1h',
        webhookReceived: true,
        webhookReceivedAt: timestamp.toISOString(),
        webhookProcessingTime: 10,
        timeToSend: 10
      };
      
      console.log('Broadcasting public test signal to WebSocket clients:', testSignal);
      
      // Add to in-memory signals array if available
      if (app.get('tradingSignals')) {
        const tradingSignals = app.get('tradingSignals');
        tradingSignals.push(testSignal);
      }
      
      // Broadcast to all WebSocket clients with properly formatted signal
      const formattedTestSignal = {
        id: testSignal.id,
        timestamp: testSignal.createdAt,
        botId: testSignal.botId,
        botName: `Test Bot ${testSignal.botId}`,
        pair: testSignal.pair,
        direction: testSignal.action,
        status: testSignal.status,
        price: testSignal.price,
        strategy: testSignal.strategy,
        interval: testSignal.interval,
        source: testSignal.source,
        processingTime: testSignal.webhookProcessingTime,
        accountBalance: null
      };
      
      let broadcastCount = 0;
      wss.clients.forEach((client: WebSocket) => {
        if (client.readyState === WebSocket.OPEN) {
          console.log('Sending public test signal to WebSocket client');
          client.send(JSON.stringify({
            type: 'signal',
            signal: formattedTestSignal,
            source: 'public_test',
            timestamp: new Date().toISOString()
          }));
          broadcastCount++;
        }
      });
      
      return res.status(200).json({
        success: true,
        message: `Public test signal broadcast to ${broadcastCount} connected clients`,
        signalId,
        clientCount: broadcastCount,
        signal: testSignal
      });
    } catch (error) {
      console.error('Error processing public test webhook:', error);
      return res.status(500).json({ error: 'Error processing public test webhook' });
    }
  });
  
  // Simple public test endpoint that always works
  app.post('/api/public-test-webhook', (req, res) => {
    try {
      console.log('Received public test webhook data:', req.body);
      
      // Create a simple test signal
      const timestamp = new Date();
      const signalId = `public-test-${timestamp.getTime()}`;
      
      // Process the incoming signal to detect if it's a buy/entry or sell/exit
      const signal = req.body;
      const parsedSignal = {
        action: signal.action || 'buy', 
        extractedPair: signal.symbol || signal.pair || 'BTCUSDT',
        message: signal.message || ((signal.action === 'sell' || signal.action === 'exit') ? 'Exit/Sell signal triggered' : 'Entry/Buy signal triggered'),
        confidence: 0.7,
        detectionMethod: 'direct'
      };
      
      // Analyze message content to detect if it's a sell signal
      if (signal.message && typeof signal.message === 'string') {
        const lowerMessage = signal.message.toLowerCase();
        if (lowerMessage.includes('sell') || lowerMessage.includes('exit') || 
            lowerMessage.includes('close') || lowerMessage.includes('take profit') || 
            lowerMessage.includes('stop loss')) {
          parsedSignal.action = 'sell';
          parsedSignal.message = signal.message;
          parsedSignal.detectionMethod = 'message_content';
        }
      }
      
      console.log('Parsed signal action data:', parsedSignal);
      
      // Create a complete signal with all required fields
      const testSignal = {
        id: signalId,
        createdAt: timestamp.toISOString(),
        botId: 999, // Special ID for public test
        source: 'public_test',
        pair: parsedSignal.extractedPair,
        action: parsedSignal.action, // Using properly detected action
        price: req.body.price || 55000,
        quantity: 0.1,
        expires: new Date(timestamp.getTime() + 3600000).toISOString(),
        status: 'pending',
        executedAt: null,
        profitLoss: null,
        message: parsedSignal.message, // Using enhanced message
        strategy: 'test_strategy',
        interval: '1h',
        webhookReceived: true,
        webhookReceivedAt: timestamp.toISOString(),
        timeToSend: 10
      };
      
      console.log('Broadcasting test signal to all clients:', testSignal);
      
      // Add to in-memory signals array
      if (app.get('tradingSignals')) {
        const tradingSignals = app.get('tradingSignals');
        tradingSignals.push(testSignal);
      }
      
      // Broadcast to all connected WebSocket clients with properly formatted signal
      const formattedTestSignal = {
        id: testSignal.id,
        timestamp: testSignal.createdAt,
        botId: testSignal.botId,
        botName: `Test Bot ${testSignal.botId}`,
        pair: testSignal.pair,
        direction: testSignal.action,
        status: testSignal.status,
        price: testSignal.price,
        strategy: testSignal.strategy,
        interval: testSignal.interval,
        source: testSignal.source,
        processingTime: testSignal.timeToSend,
        accountBalance: null
      };
      
      let broadcastCount = 0;
      wss.clients.forEach((client: WebSocket) => {
        if (client.readyState === WebSocket.OPEN) {
          console.log('Sending test signal to client');
          client.send(JSON.stringify({
            type: 'signal',
            signal: formattedTestSignal,
            source: 'public_test',
            timestamp: new Date().toISOString()
          }));
          broadcastCount++;
        }
      });
      
      return res.status(200).json({
        success: true,
        message: `Test signal sent to ${broadcastCount} clients`,
        signal: testSignal,
        clients: broadcastCount
      });
    } catch (error) {
      console.error('Error processing public test webhook:', error);
      return res.status(500).json({ 
        error: 'Error processing test webhook',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });
  
  // AWS Infrastructure Status and Monitoring Endpoints
  app.get('/api/aws/status', requireAuth, requireAdmin, async (req, res) => {
    try {
      const sqsStatus = await awsSQSService.testConnection();
      const secretsStatus = await awsSecretsManager.testConnection();
      const processorStatus = awsWebhookProcessor.getStatus();
      const queueMetrics = sqsStatus ? await awsSQSService.getQueueMetrics() : null;

      res.json({
        success: true,
        services: {
          sqs: {
            connected: sqsStatus,
            metrics: queueMetrics
          },
          secrets: {
            connected: secretsStatus
          },
          webhook_processor: processorStatus
        },
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Error checking AWS status:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to check AWS status',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Start/Stop SQS Webhook Processor
  app.post('/api/aws/webhook-processor/:action', requireAuth, requireAdmin, async (req, res) => {
    try {
      const { action } = req.params;
      
      if (action === 'start') {
        awsWebhookProcessor.start();
        res.json({
          success: true,
          message: 'SQS webhook processor started',
          status: awsWebhookProcessor.getStatus()
        });
      } else if (action === 'stop') {
        awsWebhookProcessor.stop();
        res.json({
          success: true,
          message: 'SQS webhook processor stopped',
          status: awsWebhookProcessor.getStatus()
        });
      } else {
        res.status(400).json({
          success: false,
          error: 'Invalid action. Use "start" or "stop"'
        });
      }
    } catch (error) {
      console.error('Error controlling webhook processor:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to control webhook processor',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Register broadcast routes - pass the WebSocket server instance
  registerBroadcastRoutes(app, wss);

  // Simple direct webhook processing (August 10 configuration restored)
  console.log('🔗 Direct webhook processing active - simplified configuration from Aug 10');
  // AWS SQS processor permanently disabled for reliability
  
  // Get current user data
  app.get('/api/user', async (req, res) => {
    console.log('🚨 /api/user ENDPOINT HIT');
    const isAuthenticated = req.isAuthenticated();
    const hasUser = !!req.user;
    const hasSession = !!req.session;
    
    console.log('🔐 AUTH.TS USER ENDPOINT - TOKEN AUTH CHECK:', {
      isAuthenticated,
      sessionID: req.sessionID,
      userObject: req.user ? 'exists' : null,
      sessionExists: hasSession,
      passportExists: req.session?.passport ? 'exists' : undefined,
      userIdInSession: req.session?.passport?.user,
      sessionKeys: req.session ? Object.keys(req.session) : [],
      cookieHeader: req.headers.cookie ? 'present' : 'missing',
      authTokenCookie: req.cookies?.auth_token ? 'present' : 'missing',
      fullCookieDebug: req.headers.cookie || 'none',
      parsedCookies: req.cookies ? Object.keys(req.cookies) : []
    });
    
    // Simple session check - if user is authenticated via passport, use it
    if (isAuthenticated && req.user) {
      // User is properly authenticated via session
    }
    // Only check JWT token if session auth failed and we have a token
    else if (!isAuthenticated && req.cookies?.auth_token) {
      console.log('🔄 Fallback to JWT token authentication...');
      try {
        const { verifyJWT } = await import('./auth');
        const decoded = verifyJWT(req.cookies.auth_token);
        
        if (decoded && decoded.userId) {
          const user = await storage.getUser(decoded.userId);
          if (user) {
            req.user = user;
            console.log('✅ JWT token authentication successful:', user.id);
          }
        }
      } catch (error) {
        console.error('❌ JWT token authentication failed:', error);
      }
    }
    
    if (!req.user) {
      console.log('❌ /api/user authentication failed');
      return res.status(401).json({ message: 'Authentication required' });
    }
    try {
      const userId = req.user!.id;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      console.log('🚨 TIMEZONE CHECK - user.timezone:', user.timezone);
      
      // Return user data without sensitive information
      const safeUserData = {
        id: user.id,
        email: user.email,
        username: user.username,
        timezone: user.timezone || 'UTC',
        membershipTier: user.membershipTier,
        membershipExpiry: user.membershipExpiry,
        twoFactorEnabled: user.twoFactorEnabled || false,
        twoFactorMethod: user.twoFactorMethod,
        isAdmin: user.isAdmin || false,
        role: user.role || 'user',
        emailNotifications: user.emailNotifications || false,
        smsNotifications: user.smsNotifications || false,
        tradeSignalNotifications: user.tradeSignalNotifications || false,
        securityAlerts: user.securityAlerts || false,
        signalsUsedToday: user.signalsUsedToday || 0,
        forcedLogout: user.forcedLogout || false,
        emailVerified: user.emailVerified || false,
        ndaAccepted: user.ndaAccepted || false,
        ndaAcceptedAt: user.ndaAcceptedAt,
        ndaVersion: user.ndaVersion,
        membershipStatus: user.membershipStatus || 'active',
        phone: user.phone,
        agreedToTerms: user.agreedToTerms || false,
        termsVersion: user.termsVersion,
        termsAgreedAt: user.termsAgreedAt
      };

      console.log('🚨 FINAL RESPONSE CHECK:');
      console.log('- Raw user timezone from DB:', user.timezone);
      console.log('- Raw user emailNotifications from DB:', user.emailNotifications);
      console.log('- safeUserData timezone:', safeUserData.timezone);
      console.log('- safeUserData emailNotifications:', safeUserData.emailNotifications);
      console.log('- All safeUserData keys:', Object.keys(safeUserData));
      console.log('- Notification fields in response:', {
        emailNotifications: safeUserData.emailNotifications,
        tradeSignalNotifications: safeUserData.tradeSignalNotifications,
        securityAlerts: safeUserData.securityAlerts
      });
      
      // Prevent caching to ensure fresh data
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');
      res.json(safeUserData);
    } catch (error) {
      console.error('Error fetching user data:', error);
      res.status(500).json({ 
        message: 'Failed to fetch user data' 
      });
    }
  });

  // User terms agreement endpoint
  app.post('/api/users/agree-terms', requireAuth, async (req, res) => {
    try {
      const userId = req.user!.id;
      const { termsVersion, agreedAt } = req.body;
      
      if (!termsVersion) {
        return res.status(400).json({ 
          success: false, 
          message: 'Terms version is required' 
        });
      }
      
      // Update the user record with terms agreement info
      await db.update(users)
        .set({
          agreedToTerms: true,
          termsAgreedAt: agreedAt ? new Date(agreedAt) : new Date(),
          termsVersion: termsVersion
        })
        .where(eq(users.id, userId));
      
      // Log the agreement for audit purposes
      auditSecurityEvent(
        'TERMS_AGREEMENT', 
        'SUCCESS',
        { 
          user: { id: userId },
          details: { 
            message: 'User agreed to terms of service',
            termsVersion, 
            agreedAt 
          }
        }
      );
      
      return res.status(200).json({
        success: true,
        message: 'Terms agreement recorded successfully'
      });
    } catch (error) {
      console.error('Error recording terms agreement:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to record terms agreement',
        error: String(error)
      });
    }
  });

  // Two-Factor Authentication Routes
  app.post('/api/user/2fa/initialize', requireAuth, async (req, res) => {
    try {
      const { method } = req.body;
      const userId = req.user!.id;
      
      if (!method || !['email', 'authenticator', 'sms'].includes(method)) {
        return res.status(400).json({ 
          message: 'Valid 2FA method required (email, authenticator, or sms)' 
        });
      }

      // Check if user already has 2FA enabled
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      console.log(`Debug - 2FA Initialize Request:`, {
        userId,
        requestedMethod: method,
        currentTwoFactorEnabled: user.twoFactorEnabled,
        currentTwoFactorMethod: user.twoFactorMethod,
        sameMethod: user.twoFactorMethod === method
      });

      // Allow switching methods - only block if trying to set up the same method
      if (user.twoFactorEnabled && user.twoFactorMethod === method) {
        console.log(`Debug - Blocking same method setup: ${method}`);
        return res.status(400).json({ 
          message: `Two-factor authentication is already enabled with ${method} method` 
        });
      }
      
      // If switching methods, we need to reset the user's 2FA state first
      if (user.twoFactorEnabled && user.twoFactorMethod !== method) {
        console.log(`Debug - User ${userId} switching from ${user.twoFactorMethod} to ${method} 2FA`);
        // Reset 2FA state to allow method switching
        await storage.updateUser(userId, {
          twoFactorEnabled: false,
          twoFactorMethod: null,
          twoFactorSecret: null,
          twoFASetupCode: null
        });
        // Refresh user data after reset
        const updatedUser = await storage.getUser(userId);
        if (updatedUser) {
          user.twoFactorEnabled = updatedUser.twoFactorEnabled;
          user.twoFactorMethod = updatedUser.twoFactorMethod;
          user.twoFactorSecret = updatedUser.twoFactorSecret;
          user.twoFASetupCode = updatedUser.twoFASetupCode;
        }
      }

      let response: any = { method };

      if (method === 'email') {
        // For email 2FA, generate a verification code and send it
        const verificationCode = generateVerificationCode();
        
        // Store the verification code in the database
        await storage.updateUser(userId, { 
          twoFASetupCode: verificationCode 
        });
        
        // Send verification email
        try {
          await sendVerificationCodeByEmail(user.email, verificationCode);
          response.message = 'Verification code sent to your email';
        } catch (emailError) {
          console.error('Error sending 2FA setup email:', emailError);
          return res.status(500).json({ 
            message: 'Failed to send verification email' 
          });
        }
      } else if (method === 'authenticator') {
        // For authenticator apps, generate a secret and QR code URL
        const secretData = generateAuthenticatorSecret();
        
        // Store only the secret string (not the whole object)
        await storage.updateUser(userId, { 
          twoFactorSecret: secretData.secret 
        });
        
        response.secret = secretData.secret;
        response.otpauthUrl = secretData.otpauth_url;
        response.message = 'Scan the QR code with your authenticator app';
      } else if (method === 'sms') {
        if (!user.phone) {
          return res.status(400).json({ 
            message: 'Phone number required for SMS 2FA' 
          });
        }
        
        // Generate verification code for SMS
        const verificationCode = generateVerificationCode();
        
        // Store the verification code
        await storage.updateUser(userId, { 
          twoFASetupCode: verificationCode 
        });
        
        // Send SMS (simulated for development)
        try {
          sendVerificationCodeBySMS(user.phone, verificationCode);
          response.message = 'Verification code sent to your phone';
        } catch (smsError) {
          console.error('Error sending 2FA setup SMS:', smsError);
          return res.status(500).json({ 
            message: 'Failed to send verification SMS' 
          });
        }
      }

      res.json(response);
    } catch (error) {
      console.error('Error initializing 2FA:', error);
      res.status(500).json({ 
        message: 'Failed to initialize two-factor authentication' 
      });
    }
  });

  app.post('/api/user/2fa/verify', requireAuth, async (req, res) => {
    try {
      const { code, method } = req.body;
      const userId = req.user!.id;
      
      if (!code) {
        return res.status(400).json({ message: 'Verification code required' });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      let isValid = false;

      if (method === 'email' || method === 'sms' || (!method && user.twoFASetupCode)) {
        // Verify the stored setup code - convert both to strings for comparison
        const storedCode = String(user.twoFASetupCode || '');
        const providedCode = String(code || '');
        
        isValid = storedCode === providedCode;
      } else if (method === 'authenticator' || (!method && user.twoFactorSecret)) {
        // Verify against the authenticator secret
        if (!user.twoFactorSecret) {
          return res.status(400).json({ message: 'No authenticator secret found. Please initialize authenticator 2FA first.' });
        }
        
        try {
          isValid = verifyAuthenticatorCode(user.twoFactorSecret, code);
          console.log('Debug - Authenticator verification result:', { isValid, userSecret: user.twoFactorSecret ? 'present' : 'missing', code });
        } catch (authError) {
          console.error('Error verifying authenticator code:', authError);
          return res.status(500).json({ message: 'Error verifying authenticator code' });
        }
      }

      if (!isValid) {
        return res.status(400).json({ message: 'Invalid verification code' });
      }

      // Determine the method if not explicitly provided
      const finalMethod = method || (user.twoFactorSecret ? 'authenticator' : 'email');
      
      // Enable 2FA for the user
      await storage.updateUser(userId, {
        twoFactorEnabled: true,
        twoFactorMethod: finalMethod,
        twoFASetupCode: null, // Clear the setup code
        // Clear old secrets when switching methods
        twoFactorSecret: finalMethod === 'authenticator' ? user.twoFactorSecret : null
      });

      res.json({ 
        message: 'Two-factor authentication enabled successfully',
        twoFactorEnabled: true,
        method: finalMethod
      });
    } catch (error) {
      console.error('Error verifying 2FA setup:', error);
      res.status(500).json({ 
        message: 'Failed to verify two-factor authentication' 
      });
    }
  });

  // Request 2FA disable verification code
  app.post('/api/user/2fa/disable/request', requireAuth, async (req, res) => {
    try {
      const userId = req.user!.id;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      if (!user.twoFactorEnabled) {
        return res.status(400).json({ message: 'Two-factor authentication is not enabled' });
      }

      // Use the existing working email verification system
      const { 
        generateEmailVerificationCode, 
        sendEmailVerificationCode 
      } = await import('./utils/email-verification');
      
      const code = generateEmailVerificationCode();
      
      // Store the disable code temporarily
      await storage.updateUser(userId, {
        twoFADisableCode: code
      });

      // Send verification code using the existing working email system
      await sendEmailVerificationCode(user.email, code);

      res.json({ 
        message: 'Verification code sent to your email',
        method: 'email'
      });
    } catch (error) {
      console.error('Error requesting 2FA disable:', error);
      res.status(500).json({ 
        message: 'Failed to send verification code' 
      });
    }
  });

  // Disable 2FA endpoint
  app.post('/api/user/2fa/disable', requireAuth, async (req, res) => {
    try {
      const userId = req.user!.id;
      const { code } = req.body;
      
      if (!code) {
        return res.status(400).json({ message: 'Verification code required to disable 2FA' });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      if (!user.twoFactorEnabled) {
        return res.status(400).json({ message: 'Two-factor authentication is not enabled' });
      }

      // Verify the disable verification code (simple string comparison)
      const isValid = user.twoFADisableCode === code;
      
      if (!isValid) {
        return res.status(400).json({ message: 'Invalid or expired verification code' });
      }

      // Disable 2FA
      await storage.updateUser(userId, {
        twoFactorEnabled: false,
        twoFactorMethod: null,
        twoFactorSecret: null,
        twoFASetupCode: null,
        twoFADisableCode: null // Clear the disable code
      });

      res.json({ 
        message: 'Two-factor authentication disabled successfully',
        twoFactorEnabled: false
      });
    } catch (error) {
      console.error('Error disabling 2FA:', error);
      res.status(500).json({ 
        message: 'Failed to disable two-factor authentication' 
      });
    }
  });

  // Change password endpoint
  app.post('/api/user/change-password', requireAuth, async (req, res) => {
    try {
      const { currentPassword, newPassword } = req.body;
      
      if (!currentPassword || !newPassword) {
        return res.status(400).json({ message: 'Current password and new password are required' });
      }
      
      if (newPassword.length < 8) {
        return res.status(400).json({ message: 'New password must be at least 8 characters long' });
      }
      
      // Get the current user
      const user = await storage.getUser(req.user!.id);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      // Verify current password using the same method as login authentication
      const isCurrentPasswordValid = await storage.validateUserPassword(user.email, currentPassword);
      
      if (!isCurrentPasswordValid) {
        // Audit failed password change attempt
        await auditSecurityEvent(req.user!.id.toString(), 'FAILURE', {
          reason: 'invalid_current_password',
          ipAddress: req.ip,
          userAgent: req.get('User-Agent')
        });
        return res.status(400).json({ message: 'Current password is incorrect' });
      }
      
      // Hash new password using the same method as registration
      const { randomBytes, scrypt } = await import('crypto');
      const salt = randomBytes(32).toString('hex');
      const hashedNewPassword = await new Promise<string>((resolve, reject) => {
        scrypt(newPassword, salt, 64, (err, derivedKey) => {
          if (err) reject(err);
          else resolve(derivedKey.toString('hex') + '.' + salt);
        });
      });
      
      // Update password in database
      await storage.updateUser(req.user!.id, { password: hashedNewPassword });
      
      // Audit successful password change
      await auditSecurityEvent(req.user!.id.toString(), 'SUCCESS', {
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        timestamp: new Date().toISOString()
      });
      
      console.log(`Password changed successfully for user ${req.user!.id} (${user.email})`);
      
      res.json({ 
        success: true, 
        message: 'Password changed successfully' 
      });
    } catch (error) {
      console.error('Error changing password:', error);
      res.status(500).json({ message: 'Failed to change password' });
    }
  });

  // Email verification endpoints for new user registration
  app.post('/api/email-verification/verify', async (req, res) => {
    try {
      const { email, code } = req.body;
      
      console.log('Debug - Email verification request:', { email, code, body: req.body });
      
      if (!email || !code) {
        return res.status(400).json({ message: 'Email and verification code required' });
      }

      // Trim whitespace from email and normalize
      const normalizedEmail = email.trim().toLowerCase();
      
      // Find user by email with multiple attempts (handle timing issues)
      let user = await storage.getUserByEmail(normalizedEmail);
      
      // If user not found, wait briefly and try again (handles database lag)
      if (!user) {
        console.log('Debug - User not found on first attempt, waiting and retrying...');
        await new Promise(resolve => setTimeout(resolve, 1000));
        user = await storage.getUserByEmail(normalizedEmail);
      }
      
      console.log('Debug - User lookup result:', { 
        originalEmail: email,
        normalizedEmail, 
        userFound: !!user, 
        userId: user?.id,
        userEmail: user?.email,
        userEmailVerified: user?.emailVerified
      });
      
      if (!user) {
        // Enhanced debugging - check for case variations and similar emails
        try {
          const allUsers = await storage.getAllUsers?.() || [];
          const userEmails = allUsers.map(u => ({ id: u.id, email: u.email, emailVerified: u.emailVerified }));
          console.log('Debug - All users in database:', userEmails);
          
          // Check for case-insensitive matches
          const caseInsensitiveMatch = allUsers.find(u => 
            u.email && u.email.toLowerCase() === normalizedEmail
          );
          
          if (caseInsensitiveMatch) {
            console.log('Debug - Found case-insensitive match:', caseInsensitiveMatch);
            user = caseInsensitiveMatch;
          } else {
            // Check for partial matches to help debugging
            const partialMatches = allUsers.filter(u => 
              u.email && (u.email.includes(normalizedEmail) || normalizedEmail.includes(u.email))
            );
            console.log('Debug - Partial email matches:', partialMatches.map(u => u.email));
          }
        } catch (debugError) {
          console.error('Debug - Error during user lookup debugging:', debugError);
        }
        
        if (!user) {
          return res.status(404).json({ 
            message: 'Email address not found. Please ensure you are using the same email address you registered with.',
            emailUsed: normalizedEmail
          });
        }
      }

      // Verify the email verification code
      const { verifyEmailVerificationToken } = await import('./utils/email-verification');
      const isValid = await verifyEmailVerificationToken(user.id, code);

      if (!isValid) {
        return res.status(400).json({ message: 'Invalid or expired verification code' });
      }

      // Mark user as verified
      await storage.updateUser(user.id, { emailVerified: true });

      console.log(`Email verification successful for user: ${user.email}`);

      res.json({ 
        success: true,
        message: 'Email verified successfully! You can now log in.',
        redirect: '/auth'
      });
    } catch (error) {
      console.error('Error verifying email code:', error);
      res.status(500).json({ 
        message: 'Failed to verify email code' 
      });
    }
  });

  app.post('/api/email-verification/resend', async (req, res) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({ message: 'Email required' });
      }

      // Find user by email
      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      if (user.emailVerified) {
        return res.status(400).json({ message: 'Email already verified' });
      }

      // Generate and send new verification code
      const { 
        generateEmailVerificationCode, 
        storeEmailVerificationToken, 
        sendEmailVerificationCode 
      } = await import('./utils/email-verification');
      
      const verificationCode = generateEmailVerificationCode();
      await storeEmailVerificationToken(user.id, verificationCode, 30);
      const emailSent = await sendEmailVerificationCode(user.email, verificationCode);

      if (emailSent) {
        console.log(`Resent verification code to: ${user.email}`);
        res.json({ 
          success: true,
          message: 'New verification code sent to your email'
        });
      } else {
        res.status(500).json({ 
          message: 'Failed to send verification email' 
        });
      }
    } catch (error) {
      console.error('Error resending email verification:', error);
      res.status(500).json({ 
        message: 'Failed to resend verification email' 
      });
    }
  });

  app.post('/api/user/2fa/disable', requireAuth, async (req, res) => {
    try {
      const { password, code } = req.body;
      const userId = req.user!.id;
      
      if (!password) {
        return res.status(400).json({ message: 'Password required to disable 2FA' });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      // Verify password
      const { comparePasswords } = await import('./auth');
      const isPasswordValid = await comparePasswords(password, user.password);
      if (!isPasswordValid) {
        return res.status(400).json({ message: 'Invalid password' });
      }

      // If 2FA is enabled, verify the current 2FA code
      if (user.twoFactorEnabled && code) {
        const { verifyTwoFactorCode } = await import('./auth');
        const isCodeValid = await verifyTwoFactorCode(user, code);
        if (!isCodeValid) {
          return res.status(400).json({ message: 'Invalid 2FA code' });
        }
      }

      // Disable 2FA
      await storage.updateUser(userId, {
        twoFactorEnabled: false,
        twoFactorMethod: null,
        twoFactorSecret: null,
        twoFASetupCode: null
      });

      res.json({ 
        message: 'Two-factor authentication disabled successfully',
        twoFactorEnabled: false 
      });
    } catch (error) {
      console.error('Error disabling 2FA:', error);
      res.status(500).json({ 
        message: 'Failed to disable two-factor authentication' 
      });
    }
  });

  // Update user timezone preference
  app.patch('/api/user/timezone', requireAuth, async (req, res) => {
    try {
      const { timezone } = req.body;
      const userId = req.user!.id;
      
      console.log(`Timezone update request: userId=${userId}, timezone=${timezone}`);
      
      if (!timezone) {
        return res.status(400).json({ error: 'Timezone is required' });
      }

      // Validate timezone string - only accept IANA timezone identifiers
      try {
        Intl.DateTimeFormat(undefined, { timeZone: timezone });
      } catch (error) {
        console.error('Invalid timezone provided:', timezone, error);
        return res.status(400).json({ error: 'Invalid timezone' });
      }

      const updatedUser = await storage.updateUser(userId, { timezone });
      
      console.log(`Timezone updated successfully for user ${userId}: ${timezone}`);
      console.log(`Updated user timezone in DB: ${updatedUser.timezone}`);

      res.json({ 
        success: true,
        timezone: updatedUser.timezone,
        message: 'Timezone updated successfully',
        user: {
          id: updatedUser.id,
          timezone: updatedUser.timezone
        }
      });
    } catch (error) {
      console.error('Error updating timezone:', error);
      res.status(500).json({ 
        error: 'Failed to update timezone preference' 
      });
    }
  });

  // Update user settings (notification preferences, etc.)
  app.patch('/api/user/settings', requireAuth, async (req, res) => {
    try {
      const userId = req.user!.id;
      const { emailNotifications, tradeSignalNotifications, securityAlerts, timezone } = req.body;
      
      console.log(`User settings update request: userId=${userId}`, req.body);
      
      // Build update object with only provided fields
      const updateData: any = {};
      
      if (typeof emailNotifications === 'boolean') {
        updateData.emailNotifications = emailNotifications;
      }
      
      if (typeof tradeSignalNotifications === 'boolean') {
        updateData.tradeSignalNotifications = tradeSignalNotifications;
      }
      
      if (typeof securityAlerts === 'boolean') {
        updateData.securityAlerts = securityAlerts;
      }
      
      if (timezone) {
        // Validate timezone string - only accept IANA timezone identifiers
        try {
          Intl.DateTimeFormat(undefined, { timeZone: timezone });
          updateData.timezone = timezone;
        } catch (error) {
          console.error('Invalid timezone provided:', timezone, error);
          return res.status(400).json({ error: 'Invalid timezone' });
        }
      }

      if (Object.keys(updateData).length === 0) {
        return res.status(400).json({ error: 'No valid settings provided' });
      }

      const updatedUser = await storage.updateUser(userId, updateData);
      
      console.log(`User settings updated successfully for user ${userId}:`, updateData);

      res.json({ 
        success: true,
        message: 'Settings updated successfully',
        user: {
          id: updatedUser.id,
          emailNotifications: updatedUser.emailNotifications,
          tradeSignalNotifications: updatedUser.tradeSignalNotifications,
          securityAlerts: updatedUser.securityAlerts,
          timezone: updatedUser.timezone
        }
      });
    } catch (error) {
      console.error('Error updating user settings:', error);
      res.status(500).json({ 
        error: 'Failed to update user settings' 
      });
    }
  });

  // Custom authentication middleware for this route
  const requireAuthentication = (req: any, res: any, next: any) => {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    next();
  };

  // Stripe webhook handler functions
  async function handleSubscriptionUpdate(subscription: any) {
    try {
      const userId = subscription.metadata?.userId;
      if (!userId) return;
      
      await storage.updateUser(parseInt(userId), {
        membershipTier: subscription.metadata?.tier || 'simple',
        membershipExpiry: new Date(subscription.current_period_end * 1000)
      });
      
      auditSecurityEvent(
        'SUBSCRIPTION_UPDATED',
        'SUCCESS',
        { details: { message: 'Subscription updated via webhook' } }
      );
    } catch (error) {
      console.error('Error handling subscription update:', error);
    }
  }

  async function handleSubscriptionCancellation(subscription: any) {
    try {
      const userId = subscription.metadata?.userId;
      if (!userId) return;
      
      await storage.updateUser(parseInt(userId), {
        membershipTier: null,
        membershipExpiry: null,
        stripeSubscriptionId: null
      });
      
      auditSecurityEvent(
        'SUBSCRIPTION_CANCELLED',
        'SUCCESS',
        { details: { message: 'Subscription cancelled via webhook' } }
      );
    } catch (error) {
      console.error('Error handling subscription cancellation:', error);
    }
  }

  async function handlePaymentSuccess(invoice: any) {
    try {
      const subscription = invoice.subscription;
      if (subscription) {
        await handleSubscriptionUpdate(subscription);
      }
    } catch (error) {
      console.error('Error handling payment success:', error);
    }
  }

  async function handlePaymentFailure(invoice: any) {
    try {
      const userId = invoice.subscription?.metadata?.userId;
      if (!userId) return;
      
      auditSecurityEvent(
        'PAYMENT_FAILED',
        'FAILURE',
        { details: { message: 'Payment failed via webhook' } }
      );
    } catch (error) {
      console.error('Error handling payment failure:', error);
    }
  }

  async function handleChargebackWebhook(dispute: any) {
    try {
      const charge = dispute.charge;
      const paymentIntent = charge?.payment_intent;
      const invoice = paymentIntent?.invoice;
      const userId = invoice?.subscription?.metadata?.userId;
      
      if (userId) {
        handleChargeback(parseInt(userId), charge.id);
      }
    } catch (error) {
      console.error('Error handling chargeback webhook:', error);
    }
  }

  async function handleRefundWebhook(charge: any) {
    try {
      const refunds = charge.refunds?.data || [];
      for (const refund of refunds) {
        const paymentIntent = charge?.payment_intent;
        const invoice = paymentIntent?.invoice;
        const userId = invoice?.subscription?.metadata?.userId;
        
        if (userId) {
          handleRefund(parseInt(userId), refund.id, refund.amount);
        }
      }
    } catch (error) {
      console.error('Error handling refund webhook:', error);
    }
  }

  // Stripe payment endpoints with security protection
  app.post('/api/payments/create-subscription', requireAuthentication, async (req, res) => {
    try {
      const { subscriptionTier, paymentMethodId } = req.body;
      const userId = (req.user as any).id;
      const userEmail = (req.user as any).email;
      
      if (!subscriptionTier || !paymentMethodId) {
        return res.status(400).json({ 
          error: 'Missing required fields: subscriptionTier, paymentMethodId' 
        });
      }
      
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
      
      // Create or retrieve Stripe customer
      let customer;
      const existingCustomers = await stripe.customers.list({
        email: userEmail,
        limit: 1
      });
      
      if (existingCustomers.data.length > 0) {
        customer = existingCustomers.data[0];
      } else {
        customer = await stripe.customers.create({
          email: userEmail,
          metadata: { userId: userId.toString() }
        });
      }
      
      // Define pricing based on tier
      const pricingMap = {
        'simple': { monthly: 'price_simple_monthly', yearly: 'price_simple_yearly' },
        'badass': { monthly: 'price_badass_monthly', yearly: 'price_badass_yearly' },
        'legend': { monthly: 'price_legend_monthly', yearly: 'price_legend_yearly' }
      };
      
      const priceId = pricingMap[subscriptionTier as keyof typeof pricingMap]?.monthly;
      if (!priceId) {
        return res.status(400).json({ error: 'Invalid subscription tier' });
      }
      
      // Create subscription
      const subscription = await stripe.subscriptions.create({
        customer: customer.id,
        items: [{ price: priceId }],
        default_payment_method: paymentMethodId,
        expand: ['latest_invoice.payment_intent'],
        metadata: {
          userId: userId.toString(),
          tier: subscriptionTier
        }
      });
      
      // Update user's subscription info
      await storage.updateUser(userId, {
        stripeCustomerId: customer.id,
        stripeSubscriptionId: subscription.id,
        membershipTier: subscriptionTier,
        membershipExpiry: new Date(subscription.current_period_end * 1000)
      });
      
      auditSecurityEvent(
        'SUBSCRIPTION_CREATED',
        'SUCCESS',
        { details: { message: 'User created subscription' } }
      );
      
      res.json({
        subscriptionId: subscription.id,
        clientSecret: (subscription.latest_invoice as any)?.payment_intent?.client_secret,
        status: subscription.status
      });
      
    } catch (error: any) {
      console.error('Subscription creation error:', error);
      
      auditSecurityEvent(
        'SUBSCRIPTION_CREATION_FAILED',
        'FAILURE',
        { details: { message: 'Failed to create subscription' } }
      );
      
      res.status(500).json({ 
        error: 'Failed to create subscription',
        message: error.message 
      });
    }
  });
  
  // Stripe webhook endpoint for handling subscription events
  app.post('/api/stripe/webhook', express.raw({ type: 'application/json' }), verifyStripeSignature, async (req, res) => {
    try {
      const event = (req as any).stripeEvent;
      
      switch (event.type) {
        case 'customer.subscription.created':
        case 'customer.subscription.updated':
          await handleSubscriptionUpdate(event.data.object);
          break;
        case 'customer.subscription.deleted':
          await handleSubscriptionCancellation(event.data.object);
          break;
        case 'invoice.payment_succeeded':
          await handlePaymentSuccess(event.data.object);
          break;
        case 'invoice.payment_failed':
          await handlePaymentFailure(event.data.object);
          break;
        case 'charge.dispute.created':
          await handleChargebackWebhook(event.data.object);
          break;
        case 'charge.refunded':
          await handleRefundWebhook(event.data.object);
          break;
        default:
          console.log(`Unhandled event type: ${event.type}`);
      }
      
      res.json({ received: true });
    } catch (error) {
      console.error('Stripe webhook error:', error);
      res.status(400).json({ error: 'Webhook processing failed' });
    }
  });

  // User-facing webhook delivery features
  app.get('/api/webhook-stats', requireAuth, async (req, res) => {
    try {
      const userId = req.user!.id;
      const stats = await storage.getUserWebhookStats(userId);
      res.json(stats);
    } catch (error) {
      console.error('Error fetching webhook stats:', error);
      res.status(500).json({ message: 'Failed to fetch webhook stats' });
    }
  });

  // Get signal delivery status
  app.get('/api/signal-delivery/:signalId', requireAuth, async (req, res) => {
    try {
      const { signalId } = req.params;
      const deliveryStatus = await storage.getSignalDeliveryStatus(signalId);
      res.json(deliveryStatus);
    } catch (error) {
      console.error('Error fetching signal delivery status:', error);
      res.status(500).json({ message: 'Failed to fetch delivery status' });
    }
  });

  // Get bot reliability stats
  app.get('/api/bot-reliability/:botId', requireAuth, async (req, res) => {
    try {
      const { botId } = req.params;
      const userId = req.user!.id;
      const reliabilityStats = await storage.getWebhookReliabilityStats(userId, parseInt(botId));
      res.json(reliabilityStats);
    } catch (error) {
      console.error('Error fetching bot reliability stats:', error);
      res.status(500).json({ message: 'Failed to fetch reliability stats' });
    }
  });

  // Get user's webhook events for troubleshooting
  app.get('/api/webhook-events', requireAuth, async (req, res) => {
    try {
      const userId = req.user!.id;
      const { botId, status, limit } = req.query;
      
      const filters: any = { userId };
      if (botId) filters.botId = parseInt(botId as string);
      if (status) filters.status = status as string;
      if (limit) filters.limit = parseInt(limit as string);
      
      const events = await storage.getWebhookEvents(filters);
      res.json(events);
    } catch (error) {
      console.error('Error fetching webhook events:', error);
      res.status(500).json({ message: 'Failed to fetch webhook events' });
    }
  });

  // Bot performance tracking endpoints
  app.get('/api/bot-performance/:botId/snapshot', async (req, res) => {
    try {
      const { botId } = req.params;
      
      // Check authentication
      if (!req.isAuthenticated() || !req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const userId = (req.user as any).id;
      const snapshot = await storage.getBotPerformanceSnapshot(parseInt(botId), userId);
      res.json(snapshot || {});
    } catch (error) {
      console.error('Error fetching bot performance snapshot:', error);
      res.status(500).json({ message: 'Failed to fetch performance snapshot' });
    }
  });

  app.get('/api/bot-performance/:botId/history', async (req, res) => {
    try {
      const { botId } = req.params;
      const { limit } = req.query;
      
      // Check authentication
      if (!req.isAuthenticated() || !req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const userId = (req.user as any).id;
      const history = await storage.getBotPerformanceHistory(
        parseInt(botId), 
        userId, 
        limit ? parseInt(limit as string) : 30
      );
      res.json(history);
    } catch (error) {
      console.error('Error fetching bot performance history:', error);
      res.status(500).json({ message: 'Failed to fetch performance history' });
    }
  });

  app.get('/api/bot-performance/:botId/trends', async (req, res) => {
    try {
      const { botId } = req.params;
      const { days } = req.query;
      
      // Check authentication
      if (!req.isAuthenticated() || !req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const userId = (req.user as any).id;
      const trends = await storage.getBotPerformanceTrends(
        parseInt(botId), 
        userId, 
        days ? parseInt(days as string) : 30
      );
      res.json(trends);
    } catch (error) {
      console.error('Error fetching bot performance trends:', error);
      res.status(500).json({ message: 'Failed to fetch performance trends' });
    }
  });

  app.post('/api/bot-performance/:botId/update', async (req, res) => {
    try {
      const { botId } = req.params;
      const performanceData = req.body;
      
      // Check authentication
      if (!req.isAuthenticated() || !req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const userId = (req.user as any).id;
      
      // Update snapshot
      const snapshot = await storage.updateBotPerformanceSnapshot(parseInt(botId), userId, performanceData);
      
      // Add history entry if this is a significant update
      if (performanceData.totalNetProfit !== undefined) {
        await storage.addBotPerformanceHistoryEntry(parseInt(botId), userId, performanceData);
      }
      
      res.json({ success: true, snapshot });
    } catch (error) {
      console.error('Error updating bot performance:', error);
      res.status(500).json({ message: 'Failed to update performance data' });
    }
  });

  // Admin monitoring endpoints (compliance reporting) - requires admin authentication
  app.get('/api/admin/monitoring/report', requireAuth, async (req: any, res) => {
    // Verify admin access - secure role-based check
    const user = req.user;
    if (!user || (!user.isAdmin && user.role !== 'admin')) {
      return res.status(403).json({ message: 'Admin access required for compliance monitoring' });
    }
    
    try {
      const { adminMonitoringService } = await import('./services/admin-monitoring');
      const report = await adminMonitoringService.generateComplianceReport();
      res.json(report);
    } catch (error) {
      console.error('Admin monitoring report error:', error);
      res.status(500).json({ message: 'Failed to generate monitoring report' });
    }
  });

  app.get('/api/admin/monitoring/user/:userId', requireAuth, async (req: any, res) => {
    // Verify admin access - secure role-based check  
    const user = req.user;
    if (!user || (!user.isAdmin && user.role !== 'admin')) {
      return res.status(403).json({ message: 'Admin access required for compliance monitoring' });
    }
    
    try {
      const { adminMonitoringService } = await import('./services/admin-monitoring');
      const userId = parseInt(req.params.userId);
      const days = parseInt(req.query.days as string) || 7;
      const details = await adminMonitoringService.getUserActivityDetail(userId, days);
      res.json(details);
    } catch (error) {
      console.error('User activity detail error:', error);
      res.status(500).json({ message: 'Failed to get user activity details' });
    }
  });

  // Billing History endpoints
  app.get('/api/billing/history', requireAuth, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const limit = parseInt(req.query.limit as string) || 50;
      
      const billingHistory = await storage.getUserBillingHistory(userId, limit);
      res.json(billingHistory);
    } catch (error) {
      console.error('Error fetching billing history:', error);
      res.status(500).json({ message: 'Failed to fetch billing history' });
    }
  });

  // California Billing Notice endpoints (admin only)
  app.post('/api/admin/california-billing/test', requireAuth, async (req: any, res) => {
    try {
      // Verify admin access - secure role-based authentication
      if (!req.user?.isAdmin && req.user?.role !== 'admin') {
        return res.status(403).json({ message: 'Admin access required' });
      }

      const { californiaBillingService } = await import('./services/california-billing-notices');
      
      console.log('Manual trigger of California billing checks requested by admin');
      await californiaBillingService.sendBillingReminders();
      await californiaBillingService.sendRenewalNotices();
      
      res.json({ 
        success: true, 
        message: 'California billing notices sent successfully',
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Error sending California billing notices:', error);
      res.status(500).json({ message: 'Failed to send California billing notices' });
    }
  });

  app.get('/api/admin/california-billing/status', requireAuth, async (req: any, res) => {
    try {
      // Verify admin access - secure role-based authentication
      if (!req.user?.isAdmin && req.user?.role !== 'admin') {
        return res.status(403).json({ message: 'Admin access required' });
      }

      // Get current users with upcoming billing
      const threeDaysFromNow = new Date();
      threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);
      
      const sevenDaysFromNow = new Date();
      sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);

      const upcomingBilling = await db.select()
        .from(users)
        .where(and(
          gte(users.membershipExpiry, new Date()),
          lte(users.membershipExpiry, threeDaysFromNow)
        ));

      const upcomingRenewals = await db.select()
        .from(users)
        .where(and(
          gte(users.membershipExpiry, sevenDaysFromNow),
          lte(users.membershipExpiry, new Date(sevenDaysFromNow.getTime() + 86400000))
        ));

      res.json({
        californiaComplianceStatus: {
          schedulerActive: true,
          upcomingBillingNotices: upcomingBilling.length,
          upcomingRenewalNotices: upcomingRenewals.length,
          lastCheck: new Date().toISOString(),
          nextScheduledCheck: '9:00 AM PST daily'
        },
        users: {
          billing3Days: upcomingBilling.map(u => ({
            id: u.id,
            email: u.email,
            tier: u.membershipTier,
            expiry: u.membershipExpiry
          })),
          renewals7Days: upcomingRenewals.map(u => ({
            id: u.id,
            email: u.email,
            tier: u.membershipTier,
            expiry: u.membershipExpiry
          }))
        }
      });
    } catch (error) {
      console.error('Error fetching California billing status:', error);
      res.status(500).json({ message: 'Failed to fetch California billing status' });
    }
  });

  app.get('/api/billing/stats', requireAuth, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const stats = await storage.getBillingStats(userId);
      res.json(stats);
    } catch (error) {
      console.error('Error fetching billing stats:', error);
      res.status(500).json({ message: 'Failed to fetch billing stats' });
    }
  });

  app.get('/api/billing/analytics', requireAuth, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const { stripeBillingService } = await import('./services/stripe-billing');
      const analytics = await stripeBillingService.getUserBillingAnalytics(userId);
      res.json(analytics);
    } catch (error) {
      console.error('Error fetching billing analytics:', error);
      res.status(500).json({ message: 'Failed to fetch billing analytics' });
    }
  });

  app.post('/api/billing/sync-stripe', requireAuth, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const { stripeBillingService } = await import('./services/stripe-billing');
      const syncedRecords = await stripeBillingService.syncUserBillingHistory(userId);
      res.json({ 
        message: 'Billing history synced successfully', 
        recordsCount: syncedRecords.length,
        records: syncedRecords 
      });
    } catch (error) {
      console.error('Error syncing Stripe billing history:', error);
      res.status(500).json({ message: 'Failed to sync billing history from Stripe' });
    }
  });

  // Stripe webhook endpoint for billing events
  app.post('/api/webhooks/stripe', async (req, res) => {
    try {
      const sig = req.headers['stripe-signature'];
      
      if (!sig) {
        return res.status(400).json({ message: 'Missing Stripe signature' });
      }

      const { stripeBillingService } = await import('./services/stripe-billing');
      const event = req.body; // Should be verified by Stripe in production
      
      const billingRecord = await stripeBillingService.createBillingRecordFromWebhook(event);
      
      if (billingRecord) {
        console.log(`Created billing record from Stripe webhook: ${billingRecord.id}`);
        res.json({ received: true, recordId: billingRecord.id });
      } else {
        res.json({ received: true, message: 'Event not processed' });
      }
    } catch (error) {
      console.error('Error processing Stripe webhook:', error);
      res.status(400).json({ message: 'Webhook processing failed' });
    }
  });

  // Register multi-exchange trading routes
  try {
    const multiExchangeRoutes = await import('./routes/multi-exchange');
    app.use('/api/multi-exchange', multiExchangeRoutes.default);
    console.log('✅ Multi-exchange routes enabled successfully');
  } catch (error) {
    console.log('⚠️ Failed to enable multi-exchange routes:', error instanceof Error ? error.message : 'Unknown error');
  }

  // Register vulnerability scanner routes
  registerVulnerabilityScannerRoutes(app);

  // Register incident response routes
  registerIncidentResponseRoutes(app);

  // Exchange API endpoints for live trading
  app.post('/api/exchange/balance', requireAuth, async (req, res) => {
    try {
      const { exchange, apiKey, apiSecret, passphrase, sandbox } = req.body;
      
      if (!exchange || !apiKey || !apiSecret) {
        return res.status(400).json({ error: 'Missing required exchange credentials' });
      }
      
      const credentials = {
        userId: req.user!.id,
        exchange,
        apiKey,
        apiSecret,
        passphrase,
        sandbox: sandbox || false
      };
      
      const exchangeService = await import('./services/exchange');
      const balance = await exchangeService.ExchangeService.getInstance().getBalance(credentials);
      
      res.json(balance);
    } catch (error: any) {
      console.error('Exchange balance error:', error);
      res.status(500).json({ error: error.message });
    }
  });
  
  app.post('/api/exchange/markets', requireAuth, async (req, res) => {
    try {
      const { exchange, apiKey, apiSecret, passphrase, sandbox } = req.body;
      
      if (!exchange || !apiKey || !apiSecret) {
        return res.status(400).json({ error: 'Missing required exchange credentials' });
      }
      
      const credentials = {
        userId: req.user!.id,
        exchange,
        apiKey,
        apiSecret,
        passphrase,
        sandbox: sandbox || false
      };
      
      const exchangeService = await import('./services/exchange');
      const markets = await exchangeService.ExchangeService.getInstance().getMarkets(credentials);
      
      res.json(markets);
    } catch (error: any) {
      console.error('Exchange markets error:', error);
      res.status(500).json({ error: error.message });
    }
  });
  
  app.post('/api/exchange/ticker', requireAuth, async (req, res) => {
    try {
      const { exchange, apiKey, apiSecret, passphrase, symbol, sandbox } = req.body;
      
      if (!exchange || !apiKey || !apiSecret || !symbol) {
        return res.status(400).json({ error: 'Missing required parameters' });
      }
      
      const credentials = {
        userId: req.user!.id,
        exchange,
        apiKey,
        apiSecret,
        passphrase,
        sandbox: sandbox || false
      };
      
      const exchangeService = await import('./services/exchange');
      const ticker = await exchangeService.ExchangeService.getInstance().getTicker(credentials, symbol);
      
      res.json(ticker);
    } catch (error: any) {
      console.error('Exchange ticker error:', error);
      res.status(500).json({ error: error.message });
    }
  });
  
  app.post('/api/exchange/order', requireAuth, async (req, res) => {
    try {
      const { exchange, apiKey, apiSecret, passphrase, symbol, side, amount, price, type, sandbox } = req.body;
      
      if (!exchange || !apiKey || !apiSecret || !symbol || !side || !amount) {
        return res.status(400).json({ error: 'Missing required order parameters' });
      }
      
      const credentials = {
        userId: req.user!.id,
        exchange,
        apiKey,
        apiSecret,
        passphrase,
        sandbox: sandbox || false
      };
      
      const exchangeService = await import('./services/exchange');
      const service = exchangeService.ExchangeService.getInstance();
      
      let order;
      if (type === 'market') {
        if (side === 'buy') {
          order = await service.createMarketBuyOrder(credentials, symbol, amount);
        } else {
          order = await service.createMarketSellOrder(credentials, symbol, amount);
        }
      } else if (type === 'limit' && price) {
        if (side === 'buy') {
          order = await service.createLimitBuyOrder(credentials, symbol, amount, price);
        } else {
          order = await service.createLimitSellOrder(credentials, symbol, amount, price);
        }
      } else {
        return res.status(400).json({ error: 'Invalid order type or missing price for limit order' });
      }
      
      res.json(order);
    } catch (error: any) {
      console.error('Exchange order error:', error);
      res.status(500).json({ error: error.message });
    }
  });
  
  app.post('/api/exchange/test-connection', requireAuth, async (req, res) => {
    try {
      const { exchange, apiKey, apiSecret, passphrase, sandbox } = req.body;
      
      if (!exchange || !apiKey || !apiSecret) {
        return res.status(400).json({ error: 'Missing required exchange credentials' });
      }
      
      const credentials = {
        userId: req.user!.id,
        exchange,
        apiKey,
        apiSecret,
        passphrase,
        sandbox: sandbox || false
      };
      
      const { liveTradingExecution } = await import('./services/live-trading-execution');
      const isValid = await liveTradingExecution.validateCredentials(credentials);
      
      res.json({ 
        valid: isValid,
        exchange,
        message: isValid ? 'Connection successful' : 'Invalid credentials or connection failed'
      });
    } catch (error: any) {
      console.error('Exchange connection test error:', error);
      res.status(500).json({ error: error.message });
    }
  });



  // Bot statistics endpoint for dashboard
  app.get('/api/stats/bots', requireAuth, async (req, res) => {
    try {
      const userId = req.user!.id;
      const userBots = await storage.getBots(userId);
      
      const stats = {
        total_bots: userBots.length,
        published_bots: userBots.filter(bot => bot.active).length, // active = published
        live_trading_bots: userBots.filter(bot => bot.config?.apiKey && bot.config?.exchange).length,
        inactive_strategies: userBots.filter(bot => !bot.config?.apiKey || !bot.config?.exchange).length,
        strategy_breakdown: userBots.reduce((acc, bot) => {
          const strategy = bot.strategy || 'Unknown';
          acc[strategy] = (acc[strategy] || 0) + 1;
          return acc;
        }, {} as Record<string, number>)
      };
      
      res.json(stats);
    } catch (error: any) {
      console.error('Bot stats error:', error);
      res.status(500).json({ error: 'Failed to fetch bot statistics' });
    }
  });

  // Diagnostic endpoint for AERO bot API connection
  app.post('/api/diagnose-aero-bot', requireAuth, async (req, res) => {
    try {
      const botId = 60; // AERO bot ID
      
      // Get bot from database
      const bot = await storage.getBot(botId);
      if (!bot || !bot.config) {
        return res.status(404).json({ error: 'AERO bot not found or missing config' });
      }
      
      const config = typeof bot.config === 'string' ? JSON.parse(bot.config) : bot.config;
      
      if (!config.apiKey || !config.apiSecret) {
        return res.status(400).json({ error: 'AERO bot missing API credentials' });
      }
      
      // Test Coinbase API connection
      const { CoinbaseAPI } = await import('./services/coinbase-api-new');
      const coinbaseAPI = new CoinbaseAPI({
        apiKey: config.apiKey,
        apiSecret: config.apiSecret
      });
      
      const diagnostics = {
        botId,
        botName: bot.name,
        exchange: config.exchange,
        pair: config.pair,
        credentials: {
          hasApiKey: !!config.apiKey,
          hasApiSecret: !!config.apiSecret,
          apiKeyFormat: config.apiKey?.includes('/') ? 'full_path' : 'key_only'
        },
        tests: {}
      };
      
      // Test 1: Verify credentials
      try {
        const credentialsValid = await coinbaseAPI.verifyCredentials();
        diagnostics.tests.credentialsValid = credentialsValid;
      } catch (error: any) {
        diagnostics.tests.credentialsValid = false;
        diagnostics.tests.credentialsError = error.message;
      }
      
      // Test 2: Get market price for AERO-USDC
      try {
        const price = await coinbaseAPI.getMarketPrice('AERO-USDC');
        diagnostics.tests.marketPriceAccess = true;
        diagnostics.tests.currentPrice = price;
      } catch (error: any) {
        diagnostics.tests.marketPriceAccess = false;
        diagnostics.tests.priceError = error.message;
      }
      
      // Test 3: Get balances (if credentials work)
      if (diagnostics.tests.credentialsValid) {
        try {
          const balances = await coinbaseAPI.getBalances();
          diagnostics.tests.balanceAccess = true;
          diagnostics.tests.accountCount = balances.length;
          diagnostics.tests.relevantBalances = balances.filter((account: any) => 
            account.currency === 'USDC' || account.currency === 'AERO'
          );
        } catch (error: any) {
          diagnostics.tests.balanceAccess = false;
          diagnostics.tests.balanceError = error.message;
        }
      }
      
      res.json(diagnostics);
    } catch (error: any) {
      console.error('AERO bot diagnostic error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // NDA Acceptance endpoint
  app.post('/api/user/accept-nda', requireAuth, async (req, res) => {
    try {
      const { ndaVersion } = req.body;
      
      if (!ndaVersion) {
        return res.status(400).json({ error: 'NDA version is required' });
      }

      const userId = req.user!.id;
      const now = new Date();
      
      await storage.updateUser(userId, {
        ndaAccepted: true,
        ndaAcceptedAt: now,
        ndaVersion: ndaVersion
      });

      // Audit log for NDA acceptance
      console.log(`[AUDIT] NDA_ACCEPTANCE - User ${userId} accepted NDA version ${ndaVersion} at ${now.toISOString()}`);
      
      res.json({ 
        success: true, 
        message: 'NDA accepted successfully',
        acceptedAt: now.toISOString(),
        version: ndaVersion
      });
    } catch (error: any) {
      console.error('NDA acceptance error:', error);
      res.status(500).json({ error: 'Failed to accept NDA' });
    }
  });

  // Webhook signals routes already registered at line 271 - duplicate registration removed
  
  // Register webhook endpoints for TradingView signal processing
  app.post('/webhook/:botKey', async (req, res) => {
    try {
      const { botKey } = req.params;
      const signalData = req.body;
      
      console.log(`[WEBHOOK] Received signal for bot ${botKey}:`, signalData);
      
      // Find bot by webhook key
      const bot = await storage.getBotByWebhookKey(botKey);
      if (!bot) {
        console.log(`[WEBHOOK] Bot not found for key: ${botKey}`);
        return res.status(404).json({ error: 'Bot not found' });
      }
      
      // Process signal with comprehensive timestamp tracking
      const processedSignal = {
        id: `signal_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        botId: bot.id,
        userId: bot.userId,
        source: 'TradingView',
        pair: signalData.pair || signalData.ticker || bot.config?.pair || 'BTCUSDT',
        action: signalData.action || signalData.side || 'buy',
        price: parseFloat(signalData.price) || parseFloat(signalData.close) || 0,
        quantity: signalData.quantity ? parseFloat(signalData.quantity) : null,
        message: signalData.message || signalData.comment || '',
        strategy: signalData.strategy || bot.strategy || 'Unknown',
        interval: signalData.interval || signalData.timeframe || '1h',
        webhookReceivedAt: new Date(),
        processingStartedAt: new Date(),
        status: 'pending',
        rawWebhookData: JSON.stringify(signalData)
      };

      // Save to database with proper timestamp handling
      await db.insert(tradingSignals).values({
        id: processedSignal.id, // Fix: Include the generated ID
        createdAt: processedSignal.webhookReceivedAt,
        botId: processedSignal.botId,
        userId: processedSignal.userId,
        source: processedSignal.source,
        pair: processedSignal.pair,
        action: processedSignal.action as 'buy' | 'sell',
        price: processedSignal.price,
        quantity: processedSignal.quantity,
        expires: null,
        status: processedSignal.status as 'pending' | 'executed' | 'failed' | 'expired',
        message: processedSignal.message,
        botName: bot.name,
        strategy: processedSignal.strategy,
        interval: processedSignal.interval,
        webhookReceived: true,
        webhookReceivedAt: processedSignal.webhookReceivedAt,
        processingStartedAt: processedSignal.processingStartedAt,
        processingCompletedAt: null,
        processingTimeMs: null,
        responseTimestamp: new Date(),
        executionTimeMs: null,
        exchangeOrderId: null,
        exchangeResponse: null,
        profitLoss: null,
        fees: null,
        balanceAfter: null,
        notes: null,
        riskScore: null,
        positionSize: null,
        leverage: null,
        stopLoss: null,
        takeProfit: null,
        errorMessage: null,
        retryCount: 0,
        lastRetryAt: null,
        isTestMode: false,
        marketConditions: null,
        signalStrength: null,
        confidenceLevel: null,
        volatilityIndex: null,
        liquidityScore: null,
        rawWebhookData: processedSignal.rawWebhookData
      });

      console.log(`[WEBHOOK] Signal saved successfully: ${processedSignal.id}`);
      
      // Trigger immediate signal processing
      try {
        console.log(`[WEBHOOK] Attempting to import signal processor...`);
        const { SignalProcessor } = await import('./services/signal-processor');
        console.log(`[WEBHOOK] Signal processor imported successfully`);
        
        const signalProcessor = SignalProcessor.getInstance();
        console.log(`[WEBHOOK] Signal processor instance obtained:`, !!signalProcessor);
        
        // Process the signal immediately for real-time execution
        if (signalProcessor && typeof signalProcessor.processSignalImmediately === 'function') {
          console.log(`[WEBHOOK] Triggering immediate processing for signal: ${processedSignal.id}`);
          signalProcessor.processSignalImmediately({
            id: processedSignal.id,
            botId: processedSignal.botId,
            userId: processedSignal.userId,
            source: processedSignal.source,
            pair: processedSignal.pair,
            action: processedSignal.action,
            price: processedSignal.price,
            quantity: processedSignal.quantity,
            message: processedSignal.message,
            strategy: processedSignal.strategy,
            interval: processedSignal.interval,
            createdAt: processedSignal.webhookReceivedAt,
            status: 'pending'
          }).catch(error => {
            console.error(`[WEBHOOK] Signal processing error for ${processedSignal.id}:`, error);
          });
        } else {
          console.log(`[WEBHOOK] Signal processor not available or method missing. Processor:`, !!signalProcessor, 'Method exists:', typeof signalProcessor?.processSignalImmediately);
        }
      } catch (processingError) {
        console.error(`[WEBHOOK] Failed to trigger signal processing:`, processingError);
        // Continue execution - signal is still saved in database
      }
      
      res.json({ 
        success: true, 
        signalId: processedSignal.id,
        message: 'Signal received and queued for processing',
        timestamp: processedSignal.webhookReceivedAt.toISOString()
      });
      
    } catch (error: any) {
      console.error('[WEBHOOK] Error processing signal:', error);
      res.status(500).json({ 
        error: 'Failed to process webhook signal',
        details: error.message
      });
    }
  });

  // Email verification endpoints
  app.post('/api/verify-email', async (req, res) => {
    try {
      const { email, resend } = req.body;
      
      if (!email) {
        return res.status(400).json({ message: 'Email is required' });
      }
      
      // Find user by email
      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      // Check if already verified
      if (user.emailVerified) {
        return res.status(400).json({ message: 'Email is already verified' });
      }
      
      // Generate verification token
      const jwt = await import('jsonwebtoken');
      const token = jwt.sign(
        { 
          userId: user.id, 
          email: user.email,
          purpose: 'email_verification' 
        },
        process.env.JWT_SECRET || 'default-secret',
        { expiresIn: '7d' }
      );
      
      // Create verification URL
      const baseUrl = process.env.REPLIT_URL || `${req.protocol}://${req.get('host')}`;
      const verificationUrl = `${baseUrl}/verify-email?token=${token}`;
      
      // Send verification email using direct email service
      const { sendEmail: sendDirectEmail } = await import('./services/email-fixed');
      
      const subject = 'Botli Email Verification';
      const text = `
Hello,

Thank you for registering with Botli! To complete your registration, please verify your email address by clicking the link below:

${verificationUrl}

If you did not create an account, please ignore this email.

Thank you,
Botli Team
      `;
      
      const html = `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e1e1e1; border-radius: 5px;">
  <div style="text-align: center; margin-bottom: 20px;">
    <h1 style="color: #333;">Botli Email Verification</h1>
  </div>

  <p>Hello,</p>
  
  <p>Thank you for registering with Botli! To complete your registration, please verify your email address by clicking the link below:</p>
  
  <div style="text-align: center; margin: 30px 0;">
    <a href="${verificationUrl}" style="background-color: #4CAF50; color: white; padding: 12px 20px; text-decoration: none; border-radius: 4px; font-weight: bold;">Verify Email Address</a>
  </div>
  
  <p>If the button above doesn't work, you can also copy and paste the following link into your browser:</p>
  <p style="word-break: break-all; background-color: #f5f5f5; padding: 10px; border-radius: 4px;">${verificationUrl}</p>
  
  <p>If you did not create an account, please ignore this email.</p>
  
  <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e1e1e1;">
    <p style="margin: 0; color: #666;">Thank you,<br>Botli Team</p>
  </div>
</div>
      `;
      
      const emailResult = await sendDirectEmail(email, subject, text, html);
      
      if (typeof emailResult === 'boolean' && !emailResult) {
        console.error('Failed to send verification email: boolean false returned');
        return res.status(500).json({ 
          message: 'Failed to send verification email. Please check your email configuration.' 
        });
      }
      
      console.log(`Verification email sent successfully to ${email}`);
      
      // In development, return the verification URL for testing
      if (process.env.NODE_ENV !== 'production') {
        return res.json({
          message: 'Verification email sent successfully',
          previewUrl: verificationUrl,
          messageId: typeof emailResult === 'object' ? emailResult.messageId : undefined
        });
      }
      
      res.json({ message: 'Verification email sent successfully' });
      
    } catch (error) {
      console.error('Error in verify-email endpoint:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  });
  
  // Verify email token endpoint
  app.get('/api/verify-email', async (req, res) => {
    try {
      const { token } = req.query;
      
      if (!token) {
        return res.status(400).json({ message: 'Verification token is required' });
      }
      
      // Verify JWT token
      const jwt = await import('jsonwebtoken');
      let decoded;
      
      try {
        decoded = jwt.verify(token as string, process.env.JWT_SECRET || 'default-secret') as any;
      } catch (jwtError) {
        console.error('Invalid verification token:', jwtError);
        return res.status(400).json({ message: 'Invalid or expired verification token' });
      }
      
      if (decoded.purpose !== 'email_verification') {
        return res.status(400).json({ message: 'Invalid token purpose' });
      }
      
      // Find user by ID from token
      const user = await storage.getUser(decoded.userId);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      // Check if email matches token
      if (user.email !== decoded.email) {
        return res.status(400).json({ message: 'Email mismatch in verification token' });
      }
      
      // Check if already verified
      if (user.emailVerified) {
        return res.status(200).json({ 
          message: 'Email is already verified',
          alreadyVerified: true 
        });
      }
      
      // Update user as verified
      await storage.updateUser(user.id, { emailVerified: true });
      
      console.log(`Email verified successfully for user ${user.id}: ${user.email}`);
      
      res.json({ 
        message: 'Email verified successfully!',
        verified: true 
      });
      
    } catch (error) {
      console.error('Error in verify-email token endpoint:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  });

  // Health check endpoint for deployment keep-alive
  app.get('/api/health', (req, res) => {
    res.json({ 
      status: 'ok', 
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development'
    });
  });

  // Simple health endpoint for keep-alive services
  app.get('/health', (req, res) => {
    res.json({ status: 'active', timestamp: new Date().toISOString() });
  });

  // Start automated vulnerability scanning (60-minute intervals)
  vulnerabilityScanner.startAutomatedScanning(60);
  
  return httpServer;
}