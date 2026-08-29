import { Router, Request, Response, NextFunction } from "express";
import Stripe from "stripe";
import { v4 as uuidv4 } from "uuid";
import { AuditCategory, AuditSeverity, logAuditEvent } from "../services/audit";

// Initialize router
const router = Router();

// Initialize Stripe
if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('Missing required Stripe secret: STRIPE_SECRET_KEY');
}
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2023-10-16", // This is the latest stable version we're targeting
});

// Simple rate limiting middleware for payment endpoints
// Limits to 5 requests per minute per IP address
const requestCounts = new Map<string, { count: number, timestamp: number }>();
const RATE_LIMIT = 5;
const WINDOW_MS = 60 * 1000; // 1 minute

const rateLimit = (req: Request, res: Response, next: NextFunction) => {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const requestData = requestCounts.get(ip) || { count: 0, timestamp: now };
  
  // Reset if window has passed
  if (now - requestData.timestamp > WINDOW_MS) {
    requestData.count = 1;
    requestData.timestamp = now;
  } else {
    requestData.count += 1;
  }
  
  requestCounts.set(ip, requestData);
  
  // Log rate limiting attempt
  if (requestData.count > RATE_LIMIT) {
    logAuditEvent(
      AuditCategory.SECURITY,
      AuditSeverity.WARNING,
      'RATE_LIMIT_EXCEEDED',
      'FAILURE',
      {
        req,
        details: {
          ip,
          requestCount: requestData.count,
          endpoint: req.path,
          userAgent: req.headers['user-agent'] || 'unknown'
        },
        resource: 'stripe.test'
      }
    );
    
    return res.status(429).json({
      error: 'Too many requests. Please try again later.',
      retryAfter: Math.ceil((WINDOW_MS - (now - requestData.timestamp)) / 1000)
    });
  }
  
  next();
};

// Import crypto at the top level instead of using require
import crypto from 'crypto';

// Helper for creating secure idempotency keys
const generateIdempotencyKey = (req: Request, suffix = ''): string => {
  const base = `${req.ip || 'unknown'}-${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
  const hash = crypto.createHash('sha256').update(base + suffix).digest('hex').substring(0, 16);
  return hash;
};

// Create a payment intent endpoint for testing
router.post('/create-payment-intent', rateLimit, async (req: Request, res: Response) => {
  const operationId = uuidv4();
  const startTime = Date.now();
  
  try {
    console.log('Received payment intent request:', JSON.stringify(req.body, null, 2));
    const { amount, email } = req.body;
    
    if (!amount || amount <= 0) {
      console.log('Invalid amount detected:', amount);
      logAuditEvent(
        AuditCategory.PAYMENT,
        AuditSeverity.WARNING,
        'INVALID_PAYMENT_AMOUNT',
        'FAILURE',
        {
          req,
          details: {
            operationId,
            amount,
            email: email || 'not provided',
            ip: req.ip || 'unknown',
            timestamp: new Date().toISOString(),
            userAgent: req.headers['user-agent'] || 'unknown'
          },
          resource: 'stripe.test'
        }
      );
      
      return res.status(400).json({
        error: 'Invalid payment amount',
        operationId,
        traceId: operationId.split('-')[0]
      });
    }
    
    console.log('Stripe Secret Key check:', process.env.STRIPE_SECRET_KEY ? 'Present' : 'Missing');
    
    // Enhanced metadata for payment tracking
    interface EnhancedMetadata {
      [key: string]: string | number | null | undefined;
      operationId: string;
      requestId: string;
      createdAt: string;
      ip: string;
      userAgent: string;
      email?: string;
    }
    
    const enhancedMetadata: EnhancedMetadata = {
      operationId,
      requestId: uuidv4(),
      createdAt: new Date().toISOString(),
      ip: req.ip || 'unknown',
      userAgent: req.headers['user-agent'] || 'unknown'
    };
    
    if (email) {
      enhancedMetadata.email = email;
    }
    
    // Create payment intent with idempotency key for safety
    const idempotencyKey = generateIdempotencyKey(req, `${amount}`);
    
    // Convert enhancedMetadata to a compatible format
    const stripeMetadata: Record<string, string | number | null> = {};
    Object.entries(enhancedMetadata).forEach(([key, value]) => {
      if (value !== undefined) {
        stripeMetadata[key] = value;
      }
    });
    
    console.log('Creating Stripe payment intent with params:', {
      amount: Math.round(amount * 100),
      currency: "usd", 
      email: email || undefined,
      idempotencyKey
    });

    // Create the payment intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100), // Convert to cents
      currency: "usd",
      metadata: stripeMetadata,
      receipt_email: email || undefined,
      description: "Test payment with enhanced security"
    }, {
      idempotencyKey
    });
    
    console.log('Payment intent created successfully:', paymentIntent.id);
    
    // Log successful payment intent creation
    logAuditEvent(
      AuditCategory.PAYMENT,
      AuditSeverity.INFO,
      'PAYMENT_INTENT_CREATED',
      'SUCCESS',
      {
        req,
        details: {
          operationId,
          paymentIntentId: paymentIntent.id,
          amount,
          email: email || 'not provided',
          processingTime: `${Date.now() - startTime}ms`,
          currency: paymentIntent.currency,
          timestamp: new Date().toISOString()
        },
        resource: 'stripe.test'
      }
    );
    
    res.json({
      clientSecret: paymentIntent.client_secret,
      operationId,
      amount
    });
  } catch (error: any) {
    // Enhanced error tracking
    const errorId = uuidv4();
    
    logAuditEvent(
      AuditCategory.PAYMENT,
      AuditSeverity.ERROR,
      'PAYMENT_INTENT_CREATION_ERROR',
      'FAILURE',
      {
        req,
        details: {
          operationId,
          errorId,
          errorMessage: error.message,
          stackTrace: error.stack,
          stripeErrorCode: error.code,
          stripeErrorType: error.type,
          requestParams: {
            amount: req.body.amount,
            email: req.body.email || 'not provided'
          },
          timestamp: new Date().toISOString()
        },
        resource: 'stripe.test'
      }
    );
    
    res.status(500).json({
      error: 'Error creating payment intent',
      message: error.message,
      operationId,
      errorId,
      traceId: errorId.split('-')[0]
    });
  }
});

// Create a subscription endpoint for testing
router.post('/create-subscription', rateLimit, async (req: Request, res: Response) => {
  const operationId = uuidv4();
  const startTime = Date.now();
  
  try {
    const { email } = req.body;
    
    if (!email) {
      logAuditEvent(
        AuditCategory.PAYMENT,
        AuditSeverity.WARNING,
        'INVALID_SUBSCRIPTION_REQUEST',
        'FAILURE',
        {
          req,
          details: {
            operationId,
            ip: req.ip || 'unknown',
            reason: 'Email required',
            timestamp: new Date().toISOString(),
            userAgent: req.headers['user-agent'] || 'unknown'
          },
          resource: 'stripe.test'
        }
      );
      
      return res.status(400).json({
        error: 'Email is required for subscription',
        operationId,
        traceId: operationId.split('-')[0]
      });
    }
    
    // Enhanced metadata for payment tracking
    interface EnhancedMetadata {
      [key: string]: string | number | null | undefined;
      operationId: string;
      requestId: string;
      createdAt: string;
      ip: string;
      userAgent: string;
      email: string;
    }
    
    const enhancedMetadata: EnhancedMetadata = {
      operationId,
      requestId: uuidv4(),
      createdAt: new Date().toISOString(),
      ip: req.ip || 'unknown',
      userAgent: req.headers['user-agent'] || 'unknown',
      email
    };
    
    // For test purposes, we'll create a payment intent instead
    // In a real implementation, we would create a customer, price, and subscription
    const idempotencyKey = generateIdempotencyKey(req, email);
    
    // Convert enhancedMetadata to a compatible format
    const stripeMetadata: Record<string, string | number | null> = {};
    Object.entries(enhancedMetadata).forEach(([key, value]) => {
      if (value !== undefined) {
        stripeMetadata[key] = value;
      }
    });
    
    // Create the payment intent for subscription
    const paymentIntent = await stripe.paymentIntents.create({
      amount: 999, // $9.99
      currency: "usd",
      metadata: stripeMetadata,
      receipt_email: email,
      description: "Test subscription payment with enhanced security"
    }, {
      idempotencyKey
    });
    
    console.log('Subscription payment intent created successfully:', paymentIntent.id);
    
    // Log successful subscription creation
    logAuditEvent(
      AuditCategory.PAYMENT,
      AuditSeverity.INFO,
      'SUBSCRIPTION_PAYMENT_CREATED',
      'SUCCESS',
      {
        req,
        details: {
          operationId,
          paymentIntentId: paymentIntent.id,
          email,
          processingTime: `${Date.now() - startTime}ms`,
          timestamp: new Date().toISOString()
        },
        resource: 'stripe.test'
      }
    );
    
    res.json({
      clientSecret: paymentIntent.client_secret,
      operationId
    });
  } catch (error: any) {
    // Enhanced error tracking
    const errorId = uuidv4();
    
    logAuditEvent(
      AuditCategory.PAYMENT,
      AuditSeverity.ERROR,
      'SUBSCRIPTION_CREATION_ERROR',
      'FAILURE',
      {
        req,
        details: {
          operationId,
          errorId,
          errorMessage: error.message,
          stackTrace: error.stack,
          stripeErrorCode: error.code,
          stripeErrorType: error.type,
          requestParams: {
            email: req.body.email || 'not provided'
          },
          timestamp: new Date().toISOString()
        },
        resource: 'stripe.test'
      }
    );
    
    res.status(500).json({
      error: 'Error creating subscription',
      message: error.message,
      operationId,
      errorId,
      traceId: errorId.split('-')[0]
    });
  }
});

export default router;