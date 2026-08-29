import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { setupMembershipCronJobs } from "./cron/membership-checks";
import { checkMembershipStatus } from "./middleware/membership-check";
import { attachCSRFToken, handleCSRFError } from "./middleware/csrf";
import { cspViolationHandler } from "./middleware/security-headers";
import { applyConsolidatedMiddleware } from "./middleware/consolidated-middleware";
import { verifyDatabaseSchema } from "./utils/schema-verify";
import { ensureDbInitialized } from "./db";
import { startAWSDeploymentMonitor, stopAWSDeploymentMonitor } from "./utils/aws-deployment-monitor";
import path from "path";
import cors from "cors";
import compression from "compression";

// Database-first storage architecture
import { initializeJWTSecret } from './services/secure-jwt-config';

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Add cookie parser for token authentication
import cookieParser from 'cookie-parser';
app.use(cookieParser());

// Add CORS headers for preview window iframe compatibility
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Credentials', 'true');
  res.header('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization, Cookie');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  next();
});

// Apply consolidated middleware architecture
applyConsolidatedMiddleware(app);

// Add CSP violation reporting endpoint
app.post('/api/csp-report', express.json({ type: 'application/csp-report' }), cspViolationHandler);

// Add global CORS configuration optimized for AWS deployment
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, curl, Postman, direct IP access)
    if (!origin) return callback(null, true);
    
    // Production AWS deployment domains
    const productionOrigins = [
      'https://botli.io',
      'https://www.botli.io',
      'https://app.botli.io',
      'https://api.botli.io'
    ];
    
    // Development and Replit domains
    const developmentOrigins = [
      /^https?:\/\/.*\.replit\.app$/,
      /^https?:\/\/.*\.replit\.dev$/,
      /^https?:\/\/localhost/,
      /^http:\/\/127\.0\.0\.1/
    ];
    
    // Check production origins first
    if (productionOrigins.includes(origin)) {
      console.log(`[CORS] Allowing production origin: ${origin}`);
      return callback(null, true);
    }
    
    // Check development origins
    const isDevelopmentOrigin = developmentOrigins.some(pattern => pattern.test(origin));
    if (isDevelopmentOrigin) {
      console.log(`[CORS] Allowing development origin: ${origin}`);
      return callback(null, true);
    }
    
    // Log rejected origins for debugging
    if (process.env.NODE_ENV === 'production') {
      console.warn(`[CORS] Rejecting unknown origin in production: ${origin}`);
      return callback(new Error('CORS policy violation: Origin not allowed'), false);
    } else {
      console.log(`[CORS] Allowing unknown origin in development: ${origin}`);
      return callback(null, true);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin', 'Cache-Control', 'Pragma', 'X-CSRF-Token'],
  exposedHeaders: ['Set-Cookie', 'X-CSRF-Token']
}));

// CSRF error handler and token attachment
app.use(handleCSRFError);
app.use(attachCSRFToken);

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

// Middleware to check membership status on all authenticated API routes
// This ensures user's membership tier is validated against expiry dates
app.use('/api', (req, res, next) => {
  // Only apply to authenticated users
  if (req.isAuthenticated && req.isAuthenticated()) {
    // Pass to membership check middleware
    checkMembershipStatus(req, res, next);
  } else {
    // Skip for unauthenticated users
    next();
  }
});

// Health check endpoint for production deployment
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// Add additional health check endpoints for AWS compatibility
app.get('/healthz', (req, res) => {
  res.status(200).send('OK');
});

app.get('/_health', (req, res) => {
  res.status(200).json({ 
    service: 'botli-trading-platform',
    status: 'running',
    version: '1.0.0'
  });
});

// Global error handling for AWS deployment stability
process.on('unhandledRejection', (reason, promise) => {
  console.error('🚨 Unhandled Rejection at:', promise, 'reason:', reason);
  console.error('Stack trace:', reason instanceof Error ? reason.stack : 'No stack trace available');
  
  // Continue execution to prevent AWS container restarts
  console.error('AWS deployment mode: Continuing execution despite unhandled rejection');
});

process.on('uncaughtException', (error) => {
  console.error('🚨 Uncaught Exception:', error);
  console.error('Stack trace:', error.stack);
  
  // Continue execution to maintain service availability
  console.error('AWS deployment mode: Continuing execution despite uncaught exception');
});

// Graceful shutdown handlers for AWS ECS
let server: any;

// Main async application startup
(async () => {
  try {
    // Initialize JWT secret cache FIRST before any other initialization
    // This must happen before database init and route registration
    try {
      await initializeJWTSecret();
      log('JWT security configuration initialized');
    } catch (jwtError) {
      log(`WARNING: JWT initialization failed: ${jwtError}`);
      
      // In production, ensure we have SOME JWT secret available for emergency fallback
      if (process.env.NODE_ENV === 'production') {
        const emergencySecret = process.env.JWT_SECRET || process.env.SESSION_SECRET;
        if (!emergencySecret) {
          log('CRITICAL: No JWT secret available in production - application cannot start safely');
          throw new Error('Production JWT secret requirement not met');
        } else {
          log('Emergency JWT secret from environment variables will be used');
        }
      }
    }
    
    // Initialize database connection
    await ensureDbInitialized();
    log('Database initialization completed');
    
    // Verify database schema to detect mismatches before they cause runtime errors
    try {
      await verifyDatabaseSchema();
      log('Database schema verification completed');
    } catch (schemaError) {
      log(`WARNING: Database schema verification failed: ${schemaError}`);
      log('The application will continue to run, but some features may not work correctly');
      log('Please check the schema-verify.ts file for expected columns');
    }
    
    // Add admin tool HTML routes before registering the main routes
    // Serve the admin verification tool directly
    app.get('/admin-verification-tool.html', (req, res) => {
      res.sendFile(path.resolve('.', 'admin-verification-tool.html'));
    });
    
    // Serve other admin HTML tools
    app.get('/admin-login.html', (req, res) => {
      res.sendFile(path.resolve('.', 'admin-login.html'));
    });
    
    app.get('/fix-admin.html', (req, res) => {
      res.sendFile(path.resolve('.', 'fix-admin.html'));
    });
    
    server = await registerRoutes(app);

    app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
      const status = err.status || err.statusCode || 500;
      const message = err.message || "Internal Server Error";
      res.status(status).json({ message });
    });

    // importantly only setup vite in development and after
    // setting up all the other routes so the catch-all route
    // doesn't interfere with the other routes
    
    // Always use Vite for Replit deployments since they need development mode
    // Only use static file serving for true production builds with built assets
    console.log('Using Vite development mode for React app serving');
    await setupVite(app, server);

    // Use PORT environment variable for deployment, fallback to 5000 for development
    const port = parseInt(process.env.PORT || '5000', 10);
    server.listen({
      port,
      host: "0.0.0.0",
      reusePort: true,
    }, async () => {
      log(`serving on port ${port}`);
      
      // Keep-alive mechanism for AWS ECS deployment
      if (process.env.NODE_ENV === 'production' || process.env.PORT) {
        const keepAliveInterval = setInterval(async () => {
          try {
            // Self-ping to maintain process activity for AWS ECS
            await fetch(`http://localhost:${port}/health`, { 
              headers: { 'User-Agent': 'AWS-KeepAlive' }
            }).catch(() => {
              log('Keep-alive ping failed, but continuing...');
            });
            
            // Log process health for AWS monitoring
            const memUsage = process.memoryUsage();
            log(`AWS Health Check: Memory=${Math.round(memUsage.heapUsed / 1024 / 1024)}MB, Uptime=${Math.round(process.uptime())}s`);
          } catch (error) {
            log(`Keep-alive error: ${error}`);
          }
        }, 2 * 60 * 1000); // Ping every 2 minutes for AWS
        
        log('AWS ECS Keep-alive mechanism started (2-minute intervals)');
        
        // Start comprehensive AWS deployment monitoring
        const deploymentMonitor = startAWSDeploymentMonitor(port);
        
        // Handle graceful shutdown with cleanup
        const handleShutdown = (signal: string) => {
          log(`📡 ${signal} received, starting graceful shutdown...`);
          clearInterval(keepAliveInterval);
          stopAWSDeploymentMonitor();
          log('AWS deployment monitoring stopped');
          
          if (server && server.close) {
            server.close((err: any) => {
              if (err) {
                console.error('Error during graceful shutdown:', err);
                process.exit(1);
              }
              log('✅ Server closed gracefully');
              process.exit(0);
            });
            
            // Force exit after 30 seconds if graceful shutdown hangs
            setTimeout(() => {
              log('⚠️ Force shutdown after timeout');
              process.exit(1);
            }, 30000);
          } else {
            process.exit(0);
          }
        };
        
        // Override the shutdown handlers to include cleanup
        process.removeAllListeners('SIGTERM');
        process.removeAllListeners('SIGINT');
        process.on('SIGINT', () => handleShutdown('SIGINT'));
        process.on('SIGTERM', () => handleShutdown('SIGTERM'));
      }
      
      // Initialize membership expiry check cron jobs
      setupMembershipCronJobs();
      log('Membership expiry check cron jobs initialized');
      
      // Initialize California billing notice scheduler
      try {
        const { startCaliforniaBillingScheduler } = await import('./cron/california-billing-scheduler');
        startCaliforniaBillingScheduler();
        log('California billing notice scheduler initialized');
      } catch (error) {
        log(`⚠️ Failed to initialize California billing scheduler: ${error}`);
      }
      
      // Initialize multi-exchange trading system
      try {
        await import('./exchanges/initialize-system');
        log('🚀 Multi-exchange trading system initialized');
      } catch (error) {
        log(`⚠️ Failed to initialize multi-exchange system: ${error}`);
      }

      // Using custom exchange implementations for all exchanges (CCXT-free)
      log('✅ All exchanges using pure custom implementations - no legacy patches needed');
      
      // Use database for persistent storage
      log('Using database for persistent storage');
      log('Bot parameters and trading signals will be stored in the database');
      
      // Production optimizations
      if (process.env.NODE_ENV === 'production') {
        app.use(compression());
        log('Compression enabled for production');
        
        // Memory monitoring
        setInterval(() => {
          const memUsage = process.memoryUsage();
          if (memUsage.heapUsed > 500 * 1024 * 1024) {
            log(`Memory usage warning: ${Math.round(memUsage.heapUsed / 1024 / 1024)}MB`);
          }
        }, 60000);
        
        // Graceful shutdown handlers
        process.on('SIGTERM', gracefulShutdown);
        process.on('SIGINT', gracefulShutdown);
      }
      
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    log(`Application startup error: ${errorMessage}`);
    process.exit(1);
  }
})();

// Fallback graceful shutdown function for development
async function fallbackGracefulShutdown(signal: string) {
  log(`Received ${signal}, starting graceful shutdown...`);
  
  try {
    const { storage } = await import('./storage');
    
    // Close database connections
    if (storage && typeof storage.close === 'function') {
      await storage.close();
      log('Database connections closed');
    }
  } catch (error) {
    log(`Error closing database: ${error}`);
  }
  
  log('Graceful shutdown complete');
  process.exit(0);
}
