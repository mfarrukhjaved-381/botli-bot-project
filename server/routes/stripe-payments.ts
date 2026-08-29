/**
 * Stripe Payment Routes
 * 
 * This file handles all Stripe-related payment processing, including:
 * - Creating payment intents
 * - Processing webhooks
 * - Managing subscriptions
 * - Testing Stripe functionality
 */
import { Router, Request, Response, NextFunction } from 'express';
import Stripe from 'stripe';
import { z } from 'zod';
import { storage } from '../storage';
import { logAuditEvent, AuditCategory, AuditSeverity } from '../services/audit';
import { requireAuth } from '../middleware/unified-auth';

const router = Router();

// Initialize Stripe with the API key
if (!process.env.STRIPE_SECRET_KEY) {
  console.error('STRIPE_SECRET_KEY environment variable is not set. Stripe payment functionality will be disabled.');
}

const stripe = process.env.STRIPE_SECRET_KEY 
  ? new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2023-10-16' as any }) 
  : null;

// Constants for validation
const MAX_ALLOWED_AMOUNT = 10000; // $10,000 USD
const MIN_ALLOWED_AMOUNT = 0.5; // $0.50 USD

// Rate limiting implementation
const requestCounts = new Map<string, { count: number, timestamp: number }>();

/**
 * Simple rate limiting middleware for payment endpoints
 * Limits to 10 requests per IP address per minute
 */
const rateLimit = (req: Request, res: Response, next: NextFunction) => {
  const identifier = req.ip || 'unknown';
  const now = Date.now();
  const windowMs = 60 * 1000; // 1 minute
  const maxRequests = 10; // 10 requests per minute

  const current = requestCounts.get(identifier) || { count: 0, timestamp: now };
  
  // Reset count if window has expired
  if (now - current.timestamp > windowMs) {
    current.count = 0;
    current.timestamp = now;
  }

  // Increment count
  current.count++;
  requestCounts.set(identifier, current);

  // Check if over limit
  if (current.count > maxRequests) {
    logAuditEvent(
      AuditCategory.SECURITY,
      AuditSeverity.WARNING,
      'RATE_LIMIT_EXCEEDED',
      'FAILURE',
      {
        req,
        details: { 
          ip: identifier, 
          endpoint: req.originalUrl,
          requestCount: current.count
        }
      }
    );
    return res.status(429).json({ 
      error: 'Too many requests, please try again later',
      retryAfter: Math.ceil((current.timestamp + windowMs - now) / 1000)
    });
  }

  next();
};

/**
 * Helper for creating secure idempotency keys
 */
const generateIdempotencyKey = (req: Request, suffix = ''): string => {
  const sessionPart = req.sessionID?.substring(0, 10) || 'no-session';
  const timestamp = Date.now();
  return `payment_${sessionPart}_${timestamp}${suffix ? '_' + suffix : ''}`;
};

/**
 * Public test endpoint for Stripe
 * 
 * This endpoint allows verifying that the Stripe integration is working
 * without requiring authentication
 */
router.get('/public-test', async (req: Request, res: Response) => {
  try {
    if (!stripe) {
      // Log the configuration error
      logAuditEvent(
        AuditCategory.PAYMENT,
        AuditSeverity.ERROR,
        'STRIPE_PUBLIC_TEST_FAILED',
        'FAILURE',
        {
          details: { 
            reason: 'Stripe not configured',
            ip: req.ip
          },
          resource: 'stripe.test'
        }
      );
      
      return res.status(500).json({ 
        error: 'Stripe is not configured. Please contact support.' 
      });
    }

    // Create a small test payment intent
    console.log('Creating test payment intent');
    const operationId = `test_${Date.now()}`;
    
    const paymentIntent = await stripe.paymentIntents.create({
      amount: 50, // $0.50
      currency: 'usd',
      metadata: { 
        test: 'true',
        operationId
      }
    });

    // Log successful test
    logAuditEvent(
      AuditCategory.PAYMENT,
      AuditSeverity.INFO,
      'STRIPE_PUBLIC_TEST',
      'SUCCESS',
      {
        details: { 
          operationId,
          ip: req.ip,
          testPaymentIntentId: paymentIntent.id
        },
        resource: 'stripe.test'
      }
    );

    return res.status(200).json({
      success: true,
      message: 'Stripe is configured and working correctly',
      clientSecret: paymentIntent.client_secret
    });
  } catch (error) {
    console.error('Error testing Stripe:', error);
    
    // Log the error with audit service
    logAuditEvent(
      AuditCategory.PAYMENT,
      AuditSeverity.ERROR,
      'STRIPE_PUBLIC_TEST_ERROR',
      'FAILURE',
      {
        details: { 
          ip: req.ip,
          error: error instanceof Error ? error.message : 'Unknown error',
          stack: error instanceof Error ? error.stack : undefined
        },
        resource: 'stripe.test'
      }
    );
    
    return res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Error testing Stripe integration'
    });
  }
});

// Schema for validating payment intent creation requests
const createPaymentIntentSchema = z.object({
  amount: z.number().positive(),
  currency: z.string().default('usd'),
  metadata: z.record(z.string()).optional(),
  userId: z.string().optional(), // User ID can be provided for authenticated checkout
  tier: z.string().optional(),   // Membership tier for tracking purchase purpose
  email: z.string().email().optional() // Optional email for guest checkouts
});

/**
 * Create a payment intent
 * 
 * This endpoint creates a new Stripe payment intent and returns the client secret
 * to the client for processing with Stripe.js
 * 
 * Note: This endpoint does not require authentication for testing purposes
 * but implements rate limiting and strict validation
 */
router.post('/create-payment-intent', rateLimit, async (req: Request, res: Response) => {
  const startTime = Date.now();
  const requestId = generateIdempotencyKey(req, 'req');
  
  // Define validation result in the outer scope so it's accessible in the catch block
  let validationSuccess = false;
  let validationData: any = null;
  
  try {
    if (!stripe) {
      logAuditEvent(
        AuditCategory.PAYMENT,
        AuditSeverity.ERROR,
        'CREATE_PAYMENT_INTENT_FAILED',
        'FAILURE',
        {
          req,
          details: { requestId },
          resource: 'stripe.payment_intent'
        }
      );
      return res.status(503).json({ error: 'Stripe payment processing is not available' });
    }

    console.log('Creating payment intent with data:', req.body);
    
    // Validate the request body using Zod schema
    const validation = createPaymentIntentSchema.safeParse(req.body);
    validationSuccess = validation.success;
    
    if (validation.success) {
      validationData = validation.data;
    }
    if (!validation.success) {
      logAuditEvent(
        AuditCategory.PAYMENT,
        AuditSeverity.WARNING,
        'PAYMENT_VALIDATION_FAILED',
        'FAILURE',
        {
          req,
          details: { 
            requestId,
            errors: validation.error.format()
          },
          resource: 'stripe.payment_intent'
        }
      );
      
      return res.status(400).json({ 
        error: 'Invalid request data',
        details: validation.error.format() 
      });
    }
    
    const { amount, currency, metadata = {}, userId, tier, email } = validation.data;
    
    // Additional security validation
    if (amount < MIN_ALLOWED_AMOUNT || amount > MAX_ALLOWED_AMOUNT) {
      logAuditEvent(
        AuditCategory.PAYMENT,
        AuditSeverity.WARNING,
        'PAYMENT_AMOUNT_INVALID',
        'FAILURE',
        {
          req,
          details: { 
            requestId,
            amount,
            minAllowed: MIN_ALLOWED_AMOUNT,
            maxAllowed: MAX_ALLOWED_AMOUNT
          },
          resource: 'stripe.payment_intent'
        }
      );
      
      return res.status(400).json({ 
        error: `Amount must be between $${MIN_ALLOWED_AMOUNT} and $${MAX_ALLOWED_AMOUNT}` 
      });
    }

    // Create an operation ID for idempotency and tracking
    const operationId = `payment_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
    
    // Define type for enhanced metadata - all values must be strings
    interface EnhancedMetadata {
      [key: string]: string;
      operationId: string;
      requestId: string;
      createdAt: string;
      ip: string;
      userAgent: string;
    }
    
    // Prepare enhanced metadata with security and tracking information
    const enhancedMetadata: EnhancedMetadata = {
      ...metadata,
      operationId,
      requestId,
      createdAt: new Date().toISOString(),
      ip: req.ip || 'unknown',
      userAgent: req.headers['user-agent'] || 'unknown'
    };
    
    // Add user information if available (converted to strings)
    if (userId) enhancedMetadata['userId'] = String(userId);
    if (tier) enhancedMetadata['tier'] = String(tier);
    if (email) enhancedMetadata['email'] = String(email);
    if (req.isAuthenticated && req.isAuthenticated()) {
      enhancedMetadata['authenticatedUserId'] = String(req.user.id);
    }

    // Create the payment intent with Stripe
    console.log(`Creating payment intent for amount: ${amount} ${currency}, operation: ${operationId}`);
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100), // Stripe expects amount in cents
      currency,
      metadata: enhancedMetadata,
      automatic_payment_methods: {
        enabled: true,
      },
    });

    console.log(`Payment intent created with ID: ${paymentIntent.id}`);
    
    // Log the event (without checking authentication)
    logAuditEvent(
      AuditCategory.PAYMENT,
      AuditSeverity.INFO,
      'PAYMENT_INTENT_CREATED',
      'SUCCESS',
      {
        req,
        details: {
          paymentIntentId: paymentIntent.id,
          amount,
          currency,
          requestId,
          operationId,
          processingTime: `${Date.now() - startTime}ms`,
          hasUserId: !!userId,
          hasTier: !!tier,
          hasEmail: !!email,
          isAuthenticated: !!(req.isAuthenticated && req.isAuthenticated()),
          clientSecretProvided: !!paymentIntent.client_secret
        },
        resource: 'stripe.payment_intent'
      }
    );
    
    // Return the client secret to the client
    return res.status(200).json({
      clientSecret: paymentIntent.client_secret,
    });
  } catch (error) {
    console.error('Error creating payment intent:', error);
    
    // Use our validation information from the outer scope
    const validationStatus = validationSuccess ? 'success' : 'failed';
    
    // Comprehensive error logging with full context
    logAuditEvent(
      AuditCategory.PAYMENT,
      AuditSeverity.ERROR,
      'PAYMENT_INTENT_CREATION_FAILED',
      'FAILURE',
      {
        req,
        details: { 
          requestId,
          processingTime: `${Date.now() - startTime}ms`,
          error: error instanceof Error ? error.message : 'Unknown error',
          stack: error instanceof Error ? error.stack : undefined,
          validationStatus,
          isAuthenticated: !!(req.isAuthenticated && req.isAuthenticated())
        },
        resource: 'stripe.payment_intent'
      }
    );
    
    // Return a useful error message to the client with tracking ID for support
    return res.status(500).json({
      error: error instanceof Error ? error.message : 'Failed to create payment intent',
      requestId: requestId, // Include request ID for support reference
      timestamp: new Date().toISOString() // Include timestamp for correlation
    });
  }
});

/**
 * Create a subscription
 * 
 * This endpoint creates a new Stripe subscription and returns the client secret
 * It requires authentication and implements rate limiting for security
 */
router.post('/create-subscription', requireAuth, rateLimit, async (req: Request, res: Response) => {
  // Track operation for comprehensive auditing and troubleshooting
  const startTime = Date.now();
  const requestId = generateIdempotencyKey(req, 'sub-req');
  const operationId = `stripe_subscription_${requestId}_${Date.now()}`;
  
  console.log(`Processing subscription request: ${operationId}`);
  
  // Define variables in outer scope for proper error handling and audit tracking
  let validationSuccess = false;
  let validationData: any = null;
  let user: any = null;
  let customerId: string | null = null;
  
  try {
    if (!stripe) {
      console.log(`Stripe not configured for subscription creation: ${operationId}`);
      logAuditEvent(
        AuditCategory.PAYMENT,
        AuditSeverity.ERROR,
        'CREATE_SUBSCRIPTION_FAILED',
        'FAILURE',
        {
          req,
          details: { 
            requestId,
            operationId,
            reason: 'Stripe not configured',
            timestamp: new Date().toISOString()
          },
          resource: 'stripe.subscription'
        }
      );
      return res.status(500).json({ 
        error: 'Stripe is not configured. Please contact support.',
        requestId,
        operationId
      });
    }
    
    // Validate the request body with enhanced tracking
    console.log(`Validating subscription request data: ${operationId}`);
    const validation = createPaymentIntentSchema.safeParse(req.body);
    validationSuccess = validation.success;
    
    if (validation.success) {
      validationData = validation.data;
      
      // Log successful validation for audit trail
      logAuditEvent(
        AuditCategory.PAYMENT,
        AuditSeverity.INFO,
        'SUBSCRIPTION_VALIDATION_SUCCESS',
        'SUCCESS',
        {
          details: { 
            requestId,
            operationId,
            processingTime: `${Date.now() - startTime}ms`,
            dataFields: Object.keys(validationData).join(',')
          },
          resource: 'stripe.subscription'
        }
      );
    } else {
      console.warn(`Subscription validation failed: ${operationId}`);
      
      logAuditEvent(
        AuditCategory.PAYMENT,
        AuditSeverity.WARNING,
        'SUBSCRIPTION_VALIDATION_FAILED',
        'FAILURE',
        {
          req,
          details: { 
            requestId,
            operationId,
            processingTime: `${Date.now() - startTime}ms`,
            errors: validation.error.format(),
            receivedFields: Object.keys(req.body || {}).join(',')
          },
          resource: 'stripe.subscription'
        }
      );
      
      return res.status(400).json({ 
        error: 'Invalid request data',
        details: validation.error.format(),
        requestId,
        operationId
      });
    }
    
    const { amount, metadata } = validationData;
    
    // Store user in our outer scope variable to access in error handlers
    user = req.user;

    if (!user || !user.email) {
      console.warn(`Subscription attempt without valid user or email: ${operationId}`);
      logAuditEvent(
        AuditCategory.PAYMENT,
        AuditSeverity.WARNING,
        'SUBSCRIPTION_USER_VALIDATION_FAILED',
        'FAILURE',
        {
          req,
          details: { 
            requestId,
            operationId,
            reason: 'Missing user email',
            hasUser: !!user,
            processingTime: `${Date.now() - startTime}ms`
          },
          resource: 'stripe.subscription'
        }
      );
      
      return res.status(400).json({ 
        error: 'User email is required for subscription',
        requestId,
        operationId
      });
    }

    // Check if the user already has a Stripe customer ID
    customerId = user.stripeCustomerId;
    
    // Create a customer if they don't have one
    if (!customerId) {
      console.log(`Creating Stripe customer for user ${user.id}: ${operationId}`);
      
      const customer = await stripe.customers.create({
        email: user.email,
        name: user.username || user.email,
        metadata: {
          userId: user.id.toString(),
          operationId,
          createdAt: new Date().toISOString(),
          environment: process.env.NODE_ENV || 'development'
        }
      });
      
      customerId = customer.id;
      
      // Store the customer ID in our database
      await storage.updateUserStripeInfo(user.id, { 
        stripeCustomerId: customerId 
      });
      
      console.log(`Customer created and saved: ${customerId}`);
    }

    // Get the membership tier from metadata to use correct Stripe Product ID
    const membershipTier = metadata?.tier || 'tradingview_connect';
    console.log(`Creating subscription for tier: ${membershipTier}, operation: ${operationId}`);
    
    // Map membership tiers to your actual Stripe Price IDs
    const stripePriceIds = {
      'simple': 'price_1Rc6kqLgK2UVXVW7cZTumVwF',      // $29 Botli Simple
      'badass': 'price_1Rc6kqLgK2UVXVW7dV5Xkutl',      // $59 Botli Bad ASS
      'legend': 'price_1Rc6kqLgK2UVXVW7Tha5CulD',      // $129 Botli Legend
      'tradingview_connect': 'price_1Rc6kqLgK2UVXVW7chp3cmgf'  // $99 TradingView Connect
    };
    
    const priceId = stripePriceIds[membershipTier as keyof typeof stripePriceIds];
    
    if (!priceId) {
      throw new Error(`Invalid membership tier: ${membershipTier}`);
    }
    
    console.log(`Using Stripe Price ID: ${priceId} for tier: ${membershipTier}`);
    
    // Define enhanced metadata with security and tracking information
    interface EnhancedMetadata {
      [key: string]: string;
      operationId: string;
      requestId: string;
      createdAt: string;
      ip: string;
      userAgent: string;
      userId: string;
      username: string;
    }
    
    // Create enhanced metadata object
    const enhancedMetadata: EnhancedMetadata = {
      ...(metadata as Record<string, string> || {}),
      operationId,
      requestId,
      createdAt: new Date().toISOString(),
      ip: req.ip || 'unknown',
      userAgent: req.headers['user-agent'] || 'unknown',
      userId: String(user.id),
      username: user.username || 'unknown'
    };
    
    console.log(`Creating subscription for user ${user.id}, operation: ${operationId}`);
    
    // Create subscription using your actual Stripe Price ID
    const subscription = await stripe.subscriptions.create({
      customer: customerId,
      items: [
        {
          price: priceId, // Use your actual Stripe Price ID
        },
      ],
      payment_behavior: 'default_incomplete',
      expand: ['latest_invoice.payment_intent'],
      metadata: enhancedMetadata,
    });

    // Update user with subscription ID
    await storage.updateUserStripeInfo(user.id, {
      stripeSubscriptionId: subscription.id
    });

    // Log the subscription creation with comprehensive tracking
    logAuditEvent(
      AuditCategory.PAYMENT,
      AuditSeverity.INFO,
      'SUBSCRIPTION_CREATED',
      'SUCCESS',
      {
        user,
        req,
        details: {
          subscriptionId: subscription.id,
          customerId: customerId,
          amount,
          requestId,
          operationId,
          processingTime: `${Date.now() - startTime}ms`,
          priceId: priceId,
          hasValidation: validationSuccess,
          metadataTracking: !!enhancedMetadata,
          isAuthenticated: !!(req.isAuthenticated && req.isAuthenticated())
        },
        resource: 'stripe.subscription'
      }
    );
    
    // Extract the client secret from the invoice's payment intent
    const invoice = subscription.latest_invoice as Stripe.Invoice;
    const paymentIntent = invoice.payment_intent as Stripe.PaymentIntent;
    
    return res.json({
      subscriptionId: subscription.id,
      clientSecret: paymentIntent.client_secret,
    });
  } catch (error) {
    console.error('Error creating subscription:', error);
    
    // Use validation information from outer scope for error context
    const validationStatus = validationSuccess ? 'success' : 'failed';
    
    // Comprehensive error logging with full context
    logAuditEvent(
      AuditCategory.PAYMENT,
      AuditSeverity.ERROR,
      'SUBSCRIPTION_CREATION_FAILED',
      'FAILURE',
      {
        req,
        user: req.user,
        details: { 
          requestId,
          processingTime: `${Date.now() - startTime}ms`,
          error: error instanceof Error ? error.message : 'Unknown error',
          stack: error instanceof Error ? error.stack : undefined,
          validationStatus,
          isAuthenticated: !!(req.isAuthenticated && req.isAuthenticated())
        },
        resource: 'stripe.subscription'
      }
    );
    
    // Return a useful error message to the client with tracking ID for support
    return res.status(500).json({
      error: error instanceof Error ? error.message : 'Failed to create subscription',
      requestId: requestId, // Include request ID for support reference
      timestamp: new Date().toISOString() // Include timestamp for correlation
    });
  }
});

/**
 * Webhook to handle Stripe events
 * 
 * This endpoint processes webhook events from Stripe, such as:
 * - payment_intent.succeeded
 * - payment_intent.payment_failed
 * - invoice.paid
 * - subscription_schedule.canceled
 * - etc.
 */
router.post('/webhook', async (req: Request, res: Response) => {
  // Track operation for comprehensive auditing and troubleshooting
  const startTime = Date.now();
  const webhookId = generateIdempotencyKey(req, 'webhook');
  const operationId = `stripe_webhook_${webhookId}_${Date.now()}`;
  
  console.log(`Processing webhook: ${operationId}`);
  
  // Define variables in outer scope for use in catch block and audit trail
  let signatureVerified = false;
  let eventType: string | null = null;
  let eventId: string | null = null;
  let eventObject: string | null = null;
  let eventCreated: number | null = null;
  
  try {
    if (!stripe) {
      logAuditEvent(
        AuditCategory.PAYMENT,
        AuditSeverity.ERROR,
        'WEBHOOK_PROCESSING_FAILED',
        'FAILURE',
        {
          req,
          details: { 
            reason: 'Stripe not configured', 
            webhookId,
            operationId,
            timestamp: new Date().toISOString(),
            processingTime: `${Date.now() - startTime}ms`
          },
          resource: 'stripe.webhook'
        }
      );
      return res.status(500).json({ 
        error: 'Stripe is not configured',
        requestId: webhookId,
        operationId
      });
    }

    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
      logAuditEvent(
        AuditCategory.SECURITY,
        AuditSeverity.WARNING,
        'WEBHOOK_SIGNATURE_VERIFICATION_SKIPPED',
        'SUCCESS', // The handler still proceeds, so this is technically "successful"
        {
          req,
          details: { 
            reason: 'Missing webhook secret',
            webhookId,
            operationId,
            sourceIp: req.ip || 'unknown',
            timestamp: new Date().toISOString(),
            processingTime: `${Date.now() - startTime}ms`
          },
          resource: 'stripe.webhook'
        }
      );
      console.warn(`Stripe webhook secret not configured (operation: ${operationId}). Skipping signature verification.`);
      // For development, we can continue without verification, but in production this should be required
    }

    let event: Stripe.Event;
    
    // Verify the webhook signature if we have a secret
    if (webhookSecret) {
      const signature = req.headers['stripe-signature'] as string;
      if (!signature) {
        logAuditEvent(
          AuditCategory.SECURITY,
          AuditSeverity.WARNING,
          'WEBHOOK_SIGNATURE_MISSING',
          'FAILURE',
          {
            req,
            details: { 
              webhookId,
              operationId,
              sourceIp: req.ip || 'unknown',
              timestamp: new Date().toISOString(),
              processingTime: `${Date.now() - startTime}ms`,
              userAgent: req.headers['user-agent'] || 'unknown'
            },
            resource: 'stripe.webhook'
          }
        );
        return res.status(400).json({ 
          error: 'Missing Stripe signature',
          requestId: webhookId,
          operationId
        });
      }
      
      try {
        event = stripe.webhooks.constructEvent(
          req.body,
          signature,
          webhookSecret
        );
        
        // Mark signature as verified for use in catch block
        signatureVerified = true;
        
        // Store event information in outer scope variables for error handling
        eventType = event.type;
        eventId = event.id;
        eventObject = event.object;
        eventCreated = event.created;
        
        // Log successful signature verification with enhanced tracking
        logAuditEvent(
          AuditCategory.SECURITY,
          AuditSeverity.INFO,
          'WEBHOOK_SIGNATURE_VERIFIED',
          'SUCCESS',
          {
            req,
            details: { 
              webhookId,
              operationId,
              processingTime: `${Date.now() - startTime}ms`,
              sourceIp: req.ip || 'unknown',
              eventType: event.type,
              eventId: event.id,
              eventObject: event.object,
              eventCreatedAt: new Date(event.created * 1000).toISOString(),
              timestamp: new Date().toISOString()
            },
            resource: 'stripe.webhook'
          }
        );
      } catch (err) {
        // Log signature verification failure with comprehensive details
        logAuditEvent(
          AuditCategory.SECURITY,
          AuditSeverity.ERROR,
          'WEBHOOK_SIGNATURE_INVALID',
          'FAILURE',
          {
            req,
            details: { 
              webhookId,
              operationId,
              error: err instanceof Error ? err.message : 'Unknown error',
              stack: err instanceof Error ? err.stack : undefined,
              sourceIp: req.ip || 'unknown',
              processingTime: `${Date.now() - startTime}ms`,
              timestamp: new Date().toISOString(),
              userAgent: req.headers['user-agent'] || 'unknown'
            },
            resource: 'stripe.webhook'
          }
        );
        console.error(`Webhook signature verification failed (operation: ${operationId}):`, err);
        
        // Include operation and request IDs in response for tracking
        return res.status(400).json({ 
          error: 'Webhook signature verification failed',
          message: err instanceof Error ? err.message : 'Unknown error',
          requestId: webhookId,
          operationId
        });
      }
    } else {
      // Without signature verification, just use the event as-is (development only)
      event = req.body;
      
      // Log a security warning for skipping verification
      logAuditEvent(
        AuditCategory.SECURITY,
        AuditSeverity.WARNING,
        'WEBHOOK_VERIFICATION_BYPASSED',
        'SUCCESS', // Still processed, so technically a success
        {
          req,
          details: { 
            webhookId,
            operationId,
            sourceIp: req.ip || 'unknown',
            timestamp: new Date().toISOString(),
            environment: process.env.NODE_ENV || 'development',
            reason: 'No webhook secret configured',
            userAgent: req.headers['user-agent'] || 'unknown'
          },
          resource: 'stripe.webhook'
        }
      );
      
      console.warn(`⚠️ SECURITY WARNING: Processing webhook ${operationId} without signature verification`);
    }

    // Store event information in outer scope variables for error handling
    eventType = event.type;
    eventId = event.id;
    eventObject = event.object;
    eventCreated = event.created;
    
    // Handle different event types
    switch (event.type) {
      case 'payment_intent.succeeded':
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        const paymentSuccessTime = Date.now();
        console.log(`PaymentIntent ${paymentIntent.id} succeeded (operation: ${operationId})`);
        
        // Comprehensive audit logging of the successful payment with enhanced tracking
        logAuditEvent(
          AuditCategory.PAYMENT,
          AuditSeverity.INFO,
          'PAYMENT_INTENT_SUCCEEDED',
          'SUCCESS',
          {
            details: {
              paymentIntentId: paymentIntent.id,
              webhookId,
              operationId,
              amount: paymentIntent.amount / 100, // Convert back to dollars
              currency: paymentIntent.currency,
              customerId: paymentIntent.customer,
              metadata: paymentIntent.metadata,
              paymentMethod: paymentIntent.payment_method,
              receiptEmail: paymentIntent.receipt_email,
              signatureVerified,
              timestamp: new Date().toISOString(),
              webhookProcessingTime: `${paymentSuccessTime - startTime}ms`,
              sourceIp: req.ip || 'unknown',
              eventId,
              eventCreatedAt: eventCreated ? new Date(eventCreated * 1000).toISOString() : null
            },
            resource: 'stripe.payment_intent'
          }
        );
        
        // Handle specific payment intent logic here with better error tracking
        try {
          if (paymentIntent.metadata.tier) {
            await handleMembershipUpdate(paymentIntent);
          }
        } catch (error) {
          // Log membership update failure but don't fail the webhook response
          logAuditEvent(
            AuditCategory.PAYMENT,
            AuditSeverity.ERROR,
            'MEMBERSHIP_UPDATE_FAILED',
            'FAILURE',
            {
              details: {
                paymentIntentId: paymentIntent.id,
                operationId,
                webhookId,
                error: error instanceof Error ? error.message : 'Unknown error',
                stack: error instanceof Error ? error.stack : undefined,
                tier: paymentIntent.metadata.tier,
                timestamp: new Date().toISOString()
              },
              resource: 'stripe.membership'
            }
          );
          console.error(`Error updating membership for payment ${paymentIntent.id} (operation: ${operationId}):`, error);
        }
        break;
        
      case 'payment_intent.payment_failed':
        const failedPaymentIntent = event.data.object as Stripe.PaymentIntent;
        const paymentFailureTime = Date.now();
        console.log(`PaymentIntent ${failedPaymentIntent.id} failed (operation: ${operationId})`);
        
        // Enhanced audit logging for payment failures with detailed tracking
        logAuditEvent(
          AuditCategory.PAYMENT,
          AuditSeverity.WARNING,
          'PAYMENT_INTENT_FAILED',
          'FAILURE',
          {
            details: {
              paymentIntentId: failedPaymentIntent.id,
              webhookId,
              operationId,
              amount: failedPaymentIntent.amount / 100,
              currency: failedPaymentIntent.currency,
              customerId: failedPaymentIntent.customer,
              paymentMethod: failedPaymentIntent.payment_method,
              metadata: failedPaymentIntent.metadata,
              error: failedPaymentIntent.last_payment_error?.message,
              errorType: failedPaymentIntent.last_payment_error?.type,
              errorCode: failedPaymentIntent.last_payment_error?.code,
              declineCode: failedPaymentIntent.last_payment_error?.decline_code,
              timestamp: new Date().toISOString(),
              webhookProcessingTime: `${paymentFailureTime - startTime}ms`,
              signatureVerified,
              sourceIp: req.ip || 'unknown',
              eventId,
              eventCreatedAt: eventCreated ? new Date(eventCreated * 1000).toISOString() : null
            },
            resource: 'stripe.payment_intent'
          }
        );
        
        // Optional: Add a notification system for failed payments over a certain threshold
        if (failedPaymentIntent.amount >= 10000) { // $100 or more
          try {
            // This would be where you'd send a high-priority notification to an admin
            console.warn(`High-value payment failure detected: ${failedPaymentIntent.amount / 100} ${failedPaymentIntent.currency} (operation: ${operationId})`);
          } catch (notifyError) {
            console.error(`Failed to send high-value payment failure notification (operation: ${operationId}):`, notifyError);
          }
        }
        break;
        
      case 'invoice.paid':
        const invoice = event.data.object as Stripe.Invoice;
        const invoiceProcessTime = Date.now();
        console.log(`Invoice ${invoice.id} paid (operation: ${operationId})`);
        
        // Enhanced audit logging for invoice payments
        logAuditEvent(
          AuditCategory.PAYMENT,
          AuditSeverity.INFO,
          'INVOICE_PAID',
          'SUCCESS',
          {
            details: {
              invoiceId: invoice.id,
              webhookId,
              operationId,
              customerId: invoice.customer,
              amount: invoice.amount_paid / 100,
              currency: invoice.currency,
              subscriptionId: invoice.subscription,
              billingReason: invoice.billing_reason,
              periodStart: invoice.period_start ? new Date(invoice.period_start * 1000).toISOString() : null,
              periodEnd: invoice.period_end ? new Date(invoice.period_end * 1000).toISOString() : null,
              webhookProcessingTime: `${invoiceProcessTime - startTime}ms`,
              signatureVerified,
              sourceIp: req.ip || 'unknown',
              eventId,
              eventCreatedAt: eventCreated ? new Date(eventCreated * 1000).toISOString() : null,
              hostedInvoiceUrl: invoice.hosted_invoice_url
            },
            resource: 'stripe.invoice'
          }
        );
        
        // Handle subscription updates on invoice payment with error tracking
        if (invoice.subscription) {
          try {
            await handleSubscriptionUpdate(invoice.subscription as string);
          } catch (error) {
            // Log subscription update failure but don't fail the webhook response
            logAuditEvent(
              AuditCategory.PAYMENT,
              AuditSeverity.ERROR,
              'SUBSCRIPTION_UPDATE_FAILED',
              'FAILURE',
              {
                details: {
                  invoiceId: invoice.id,
                  operationId,
                  webhookId,
                  subscriptionId: invoice.subscription,
                  error: error instanceof Error ? error.message : 'Unknown error',
                  stack: error instanceof Error ? error.stack : undefined,
                  timestamp: new Date().toISOString()
                },
                resource: 'stripe.subscription'
              }
            );
            console.error(`Error updating subscription for invoice ${invoice.id} (operation: ${operationId}):`, error);
          }
        }
        break;
        
      case 'customer.subscription.deleted':
        const subscription = event.data.object as Stripe.Subscription;
        const cancellationTime = Date.now();
        console.log(`Subscription ${subscription.id} canceled (operation: ${operationId})`);
        
        // Enhanced audit logging for subscription cancellations
        logAuditEvent(
          AuditCategory.PAYMENT,
          AuditSeverity.INFO,
          'SUBSCRIPTION_CANCELED',
          'SUCCESS',
          {
            details: {
              subscriptionId: subscription.id,
              webhookId,
              operationId,
              customerId: subscription.customer,
              cancelAt: subscription.cancel_at ? new Date(subscription.cancel_at * 1000).toISOString() : null,
              canceledAt: subscription.canceled_at ? new Date(subscription.canceled_at * 1000).toISOString() : null,
              cancelReason: subscription.cancellation_details?.reason || null,
              cancelComment: subscription.cancellation_details?.comment || null,
              currentPeriodEnd: subscription.current_period_end ? new Date(subscription.current_period_end * 1000).toISOString() : null,
              status: subscription.status,
              webhookProcessingTime: `${cancellationTime - startTime}ms`,
              signatureVerified,
              sourceIp: req.ip || 'unknown',
              eventId,
              eventCreatedAt: eventCreated ? new Date(eventCreated * 1000).toISOString() : null
            },
            resource: 'stripe.subscription'
          }
        );
        
        // Handle subscription cancellation with error tracking
        try {
          await handleSubscriptionCancellation(subscription.id, subscription.customer as string);
        } catch (error) {
          // Log cancellation processing failure but don't fail the webhook response
          logAuditEvent(
            AuditCategory.PAYMENT,
            AuditSeverity.ERROR,
            'SUBSCRIPTION_CANCELLATION_PROCESSING_FAILED',
            'FAILURE',
            {
              details: {
                subscriptionId: subscription.id,
                operationId,
                webhookId,
                customerId: subscription.customer,
                error: error instanceof Error ? error.message : 'Unknown error',
                stack: error instanceof Error ? error.stack : undefined,
                timestamp: new Date().toISOString()
              },
              resource: 'stripe.subscription'
            }
          );
          console.error(`Error processing cancellation for subscription ${subscription.id} (operation: ${operationId}):`, error);
        }
        break;
        
      default:
        console.log(`Unhandled event type: ${event.type} (operation: ${operationId})`);
        
        // Track unhandled events for monitoring and future feature development
        logAuditEvent(
          AuditCategory.SYSTEM,
          AuditSeverity.INFO,
          'UNHANDLED_STRIPE_EVENT',
          'SUCCESS', // Not an error, just something we're not explicitly handling
          {
            details: {
              eventType: event.type,
              operationId,
              webhookId,
              eventId,
              timestamp: new Date().toISOString(),
              signatureVerified,
              sourceIp: req.ip || 'unknown',
              apiVersion: event.api_version,
              eventCreatedAt: eventCreated ? new Date(eventCreated * 1000).toISOString() : null
            },
            resource: 'stripe.webhook'
          }
        );
    }

    // Return a success response to Stripe
    res.status(200).json({ received: true });
  } catch (error) {
    console.error('Error handling Stripe webhook:', error);
    
    // Log the webhook processing error with enhanced tracking details
    logAuditEvent(
      AuditCategory.PAYMENT,
      AuditSeverity.ERROR,
      'WEBHOOK_PROCESSING_ERROR',
      'FAILURE',
      {
        req,
        details: { 
          webhookId,
          processingTime: `${Date.now() - startTime}ms`,
          error: error instanceof Error ? error.message : 'Unknown error',
          stack: error instanceof Error ? error.stack : undefined,
          sourceIp: req.ip || 'unknown',
          signatureVerified,
          eventType,
          signatureHeader: req.headers['stripe-signature'] ? 'present' : 'missing'
        },
        resource: 'stripe.webhook'
      }
    );
    
    // Return a 200 response to prevent Stripe from retrying
    // This is recommended by Stripe to avoid webhook delivery retries that will fail
    // We've logged the error for investigation, but we don't want to trigger retries
    // Include detailed error information in the response but still return 200
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorCode = `WEBHOOK_ERROR_${Date.now()}`;
    
    // Log the webhook error code for correlation
    console.log(`Webhook error [${errorCode}]: ${errorMessage} (ID: ${webhookId})`);
    
    return res.status(200).json({ 
      received: true,
      processed: false,
      error: 'Webhook processing failed',
      errorCode: errorCode,
      id: webhookId,
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * Handle membership updates after successful payment
 */
async function handleMembershipUpdate(paymentIntent: Stripe.PaymentIntent) {
  // Create an operation ID for tracking 
  const startTime = Date.now();
  const operationId = `membership_update_${paymentIntent.id}_${Date.now()}`;
  
  // Define variables at the function scope so they're accessible in the catch block
  let userId: string | undefined;
  let tier: string | undefined;
  let email: string | undefined;
  let error: Error | null = null;
  
  try {
    // Extract the user ID from metadata with better logging context
    userId = paymentIntent.metadata.userId;
    tier = paymentIntent.metadata.tier;
    email = paymentIntent.metadata.email;
    
    console.log(`Processing membership update: Operation=${operationId}, PaymentIntent=${paymentIntent.id}, UserId=${userId || 'unknown'}`);
    
    if (!userId) {
      logAuditEvent(
        AuditCategory.PAYMENT,
        AuditSeverity.ERROR,
        'MEMBERSHIP_UPDATE_FAILED',
        'FAILURE',
        {
          details: { 
            operationId,
            reason: 'Missing user ID in payment metadata',
            paymentIntentId: paymentIntent.id,
            metadataPresent: Object.keys(paymentIntent.metadata || {}).join(','),
            hasEmail: !!email,
            hasTier: !!tier,
            amount: paymentIntent.amount ? paymentIntent.amount / 100 : 0,
            metadata: paymentIntent.metadata
          },
          resource: 'stripe.membership'
        }
      );
      console.error('No user ID found in payment metadata');
      return;
    }
    
    // Extract tier information from metadata
    tier = paymentIntent.metadata.tier;
    if (!tier) {
      logAuditEvent(
        AuditCategory.PAYMENT,
        AuditSeverity.ERROR,
        'MEMBERSHIP_UPDATE_FAILED',
        'FAILURE',
        {
          details: { 
            reason: 'Missing tier information in payment metadata',
            paymentIntentId: paymentIntent.id,
            userId,
            metadata: paymentIntent.metadata,
            operationId
          },
          resource: 'stripe.membership'
        }
      );
      console.error('No tier information found in payment metadata');
      return;
    }
    
    console.log(`Updating membership for user ${userId} to tier ${tier}`);
    
    // Calculate expiry date (1 month from now)
    const expiryDate = new Date();
    expiryDate.setMonth(expiryDate.getMonth() + 1);
    
    // Log membership update attempt with enhanced tracking
    logAuditEvent(
      AuditCategory.PAYMENT,
      AuditSeverity.INFO,
      'MEMBERSHIP_UPDATE_ATTEMPT',
      'SUCCESS',
      {
        details: { 
          operationId,
          processingTime: `${Date.now() - startTime}ms`,
          userId: parseInt(userId),
          paymentIntentId: paymentIntent.id,
          tier,
          expiryDate,
          amount: paymentIntent.amount / 100
        },
        resource: 'stripe.membership'
      }
    );
    
    // Update user's membership tier and expiry
    await storage.updateUserMembership(parseInt(userId), {
      membershipTier: tier,
      membershipExpiry: expiryDate,
      membershipStatus: 'active'
    });
    
    console.log(`Membership updated successfully for user ${userId}`);
  } catch (caughtError) {
    error = caughtError instanceof Error ? caughtError : new Error(String(caughtError));
    console.error('Error updating membership after payment:', error);
    
    // Log the error with audit service
    logAuditEvent(
      AuditCategory.PAYMENT,
      AuditSeverity.ERROR,
      'MEMBERSHIP_UPDATE_ERROR',
      'FAILURE',
      {
        details: { 
          userId: userId ? parseInt(userId) : undefined,
          paymentIntentId: paymentIntent.id,
          tier: paymentIntent.metadata.tier || undefined,
          operationId,
          error: error.message || 'Unknown error',
          stack: error.stack,
          processingTime: `${Date.now() - startTime}ms`
        },
        resource: 'stripe.membership'
      }
    );
  }
  
  // Log completion regardless of success or failure, with enhanced tracking details
  const totalProcessingTime = Date.now() - startTime;
  logAuditEvent(
    AuditCategory.PAYMENT, 
    AuditSeverity.INFO,
    'MEMBERSHIP_UPDATE_COMPLETED',
    'SUCCESS',
    {
      details: {
        paymentIntentId: paymentIntent.id,
        operationId,
        totalProcessingTime: `${totalProcessingTime}ms`,
        userId: userId ? parseInt(userId) : undefined,
        tier,
        result: error ? 'ERROR' : 'SUCCESS'
      },
      resource: 'stripe.membership'
    }
  );
}

/**
 * Handle subscription updates after successful payment
 */
async function handleSubscriptionUpdate(subscriptionId: string) {
  const operationId = `subscription_update_${subscriptionId}`;
  
  try {
    if (!stripe) {
      logAuditEvent(
        AuditCategory.PAYMENT,
        AuditSeverity.ERROR,
        'SUBSCRIPTION_UPDATE_FAILED',
        'FAILURE',
        {
          details: { 
            reason: 'Stripe not initialized',
            subscriptionId,
            operationId
          },
          resource: 'stripe.subscription'
        }
      );
      return;
    }
    
    // Log the start of subscription processing
    logAuditEvent(
      AuditCategory.PAYMENT,
      AuditSeverity.INFO,
      'SUBSCRIPTION_UPDATE_STARTED',
      'SUCCESS',
      {
        details: { subscriptionId, operationId },
        resource: 'stripe.subscription'
      }
    );
    
    // Retrieve the subscription details from Stripe
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    
    // Find the user with this subscription ID
    const user = await storage.findUserByStripeSubscriptionId(subscriptionId);
    if (!user) {
      logAuditEvent(
        AuditCategory.PAYMENT,
        AuditSeverity.ERROR,
        'SUBSCRIPTION_UPDATE_FAILED',
        'FAILURE',
        {
          details: { 
            reason: 'No user found with subscription ID',
            subscriptionId,
            operationId,
            customerId: subscription.customer
          },
          resource: 'stripe.subscription'
        }
      );
      console.error(`No user found with subscription ID ${subscriptionId}`);
      return;
    }
    
    // Calculate new expiry date from the current period end
    const expiryDate = new Date(subscription.current_period_end * 1000);
    
    // Log the membership update attempt
    logAuditEvent(
      AuditCategory.PAYMENT,
      AuditSeverity.INFO,
      'SUBSCRIPTION_UPDATE_PROCESSING',
      'SUCCESS',
      {
        details: { 
          userId: user.id,
          subscriptionId,
          operationId,
          expiryDate,
          subscriptionStatus: subscription.status
        },
        resource: 'stripe.subscription'
      }
    );
    
    // Update user's membership expiry and status
    await storage.updateUserMembership(user.id, {
      membershipExpiry: expiryDate,
      membershipStatus: 'active'
    });
    
    console.log(`Subscription updated for user ${user.id}, new expiry: ${expiryDate}`);
    
    // Log successful update
    logAuditEvent(
      AuditCategory.PAYMENT,
      AuditSeverity.INFO,
      'SUBSCRIPTION_UPDATE_SUCCEEDED',
      'SUCCESS',
      {
        details: { 
          userId: user.id,
          subscriptionId,
          operationId,
          expiryDate
        },
        resource: 'stripe.subscription'
      }
    );
  } catch (error) {
    console.error('Error updating subscription:', error);
    
    // Log the error
    logAuditEvent(
      AuditCategory.PAYMENT,
      AuditSeverity.ERROR,
      'SUBSCRIPTION_UPDATE_ERROR',
      'FAILURE',
      {
        details: { 
          subscriptionId,
          operationId,
          error: error instanceof Error ? error.message : 'Unknown error',
          stack: error instanceof Error ? error.stack : undefined
        },
        resource: 'stripe.subscription'
      }
    );
  }
}

/**
 * Handle subscription cancellation
 */
async function handleSubscriptionCancellation(subscriptionId: string, customerId: string) {
  try {
    // Find the user with this subscription ID
    const user = await storage.findUserByStripeSubscriptionId(subscriptionId);
    if (!user) {
      console.error(`No user found with subscription ID ${subscriptionId}`);
      return;
    }
    
    // Update user's membership status to canceled
    await storage.updateUserMembership(user.id, {
      membershipStatus: 'canceled'
    });
    
    console.log(`Subscription canceled for user ${user.id}`);
  } catch (error) {
    console.error('Error handling subscription cancellation:', error);
  }
}

export default router;