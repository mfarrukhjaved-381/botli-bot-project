/**
 * Comprehensive Payment Security Middleware
 * 
 * Protects against payment fraud, trial abuse, and fake payments for Stripe subscriptions.
 * Implements signature verification, device fingerprinting, and fraud detection.
 */

import { Request, Response, NextFunction } from 'express';
import Stripe from 'stripe';
import crypto from 'crypto';
import { auditSecurityEvent } from '../services/audit';
import { db } from '../db';
import { paymentSecurity, trialAttempts, sessionSecurity, securityEvents } from '../../shared/schema';
import { eq, and, gte, sql } from 'drizzle-orm';

interface PaymentFingerprint {
  ipAddress: string;
  userAgent: string;
  acceptLanguage: string;
  screenResolution?: string;
  timezone?: string;
  deviceHash: string;
  createdAt: number;
}

interface TrialAttempt {
  userId?: number;
  email: string;
  ipAddress: string;
  deviceHash: string;
  timestamp: number;
  blocked: boolean;
  reason?: string;
}

interface PaymentFraudData {
  userId: number;
  email: string;
  paymentMethodId?: string;
  chargebackCount: number;
  refundCount: number;
  refundAmount: number;
  lastChargeback?: number;
  lastRefund?: number;
  riskScore: number;
  status: 'safe' | 'warning' | 'blocked';
  blockedReason?: string;
  trialAbuse: boolean;
}

// Database-backed security storage (replaces in-memory Maps)
// These functions use persistent PostgreSQL storage for multi-instance compatibility

/**
 * Generate device fingerprint from request headers
 */
function generateDeviceFingerprint(req: Request): PaymentFingerprint {
  const ipAddress = getClientIP(req);
  const userAgent = req.headers['user-agent'] || '';
  const acceptLanguage = req.headers['accept-language'] || '';
  const screenResolution = req.headers['x-screen-resolution'] as string;
  const timezone = req.headers['x-timezone'] as string;
  
  // Create device hash from multiple factors
  const deviceData = `${ipAddress}:${userAgent}:${acceptLanguage}:${screenResolution}:${timezone}`;
  const deviceHash = crypto.createHash('sha256').update(deviceData).digest('hex');
  
  return {
    ipAddress,
    userAgent,
    acceptLanguage,
    screenResolution,
    timezone,
    deviceHash,
    createdAt: Date.now()
  };
}

/**
 * Get real client IP address
 */
function getClientIP(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'] as string;
  const realIp = req.headers['x-real-ip'] as string;
  
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  
  if (realIp) {
    return realIp;
  }
  
  return req.connection.remoteAddress || req.socket.remoteAddress || 'unknown';
}

/**
 * Verify Stripe webhook signature
 */
export function verifyStripeSignature(req: Request, res: Response, next: NextFunction) {
  const signature = req.headers['stripe-signature'] as string;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  
  if (!signature || !webhookSecret) {
    auditSecurityEvent(
      'stripe_signature_missing',
      'FAILURE',
      {
        details: {
          hasSignature: !!signature,
          hasSecret: !!webhookSecret,
          endpoint: req.path
        }
      }
    );
    
    return res.status(400).json({
      error: 'Missing signature or webhook secret'
    });
  }
  
  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
    const payload = req.body;
    
    // Verify the signature
    const event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
    
    // Store verified event for route handler
    (req as any).stripeEvent = event;
    
    auditSecurityEvent(
      'stripe_signature_verified',
      'SUCCESS',
      {
        details: {
          eventType: event.type,
          eventId: event.id,
          created: event.created
        }
      }
    );
    
    next();
  } catch (error: any) {
    auditSecurityEvent(
      'stripe_signature_invalid',
      'FAILURE',
      {
        details: {
          error: error.message,
          signature: signature.substring(0, 20) + '...',
          endpoint: req.path
        }
      }
    );
    
    console.error('Stripe signature verification failed:', error.message);
    return res.status(400).json({
      error: 'Invalid signature'
    });
  }
}

/**
 * Get payment security data from database
 */
async function getPaymentSecurityData(userId?: number, email?: string, deviceHash?: string) {
  try {
    const conditions = [];
    if (userId) conditions.push(eq(paymentSecurity.userId, userId));
    if (email) conditions.push(eq(paymentSecurity.email, email));
    if (deviceHash) conditions.push(eq(paymentSecurity.deviceHash, deviceHash));
    
    if (conditions.length === 0) return null;
    
    const result = await db.select().from(paymentSecurity).where(and(...conditions)).limit(1);
    return result[0] || null;
  } catch (error) {
    console.error('Error fetching payment security data:', error);
    return null;
  }
}

/**
 * Check trial attempts from database
 */
async function checkTrialAttempts(email: string, ipAddress: string, deviceHash: string) {
  try {
    const oneWeek = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    
    const attempts = await db.select().from(trialAttempts)
      .where(and(
        gte(trialAttempts.createdAt, oneWeek),
        sql`(${trialAttempts.email} = ${email} OR ${trialAttempts.ipAddress} = ${ipAddress} OR ${trialAttempts.deviceHash} = ${deviceHash})`
      ));
      
    return attempts;
  } catch (error) {
    console.error('Error checking trial attempts:', error);
    return [];
  }
}

/**
 * Record trial attempt in database
 */
async function recordTrialAttempt(userId: number | undefined, email: string, ipAddress: string, deviceHash: string, blocked: boolean, reason?: string) {
  try {
    await db.insert(trialAttempts).values({
      userId,
      email,
      ipAddress,
      deviceHash,
      blocked,
      reason
    });
  } catch (error) {
    console.error('Error recording trial attempt:', error);
  }
}

/**
 * Update or create payment security record in database
 */
async function updatePaymentSecurityData(userId: number, email: string, fingerprint: PaymentFingerprint, updates: Partial<PaymentFraudData>) {
  try {
    const existing = await getPaymentSecurityData(userId, email, fingerprint.deviceHash);
    
    if (existing) {
      await db.update(paymentSecurity)
        .set({
          chargebackCount: updates.chargebackCount ?? existing.chargebackCount,
          refundCount: updates.refundCount ?? existing.refundCount,
          refundAmount: updates.refundAmount ?? existing.refundAmount,
          lastChargeback: updates.lastChargeback ? new Date(updates.lastChargeback) : existing.lastChargeback,
          lastRefund: updates.lastRefund ? new Date(updates.lastRefund) : existing.lastRefund,
          riskScore: updates.riskScore ?? existing.riskScore,
          status: updates.status ?? existing.status,
          blockedReason: updates.blockedReason ?? existing.blockedReason,
          trialAbuse: updates.trialAbuse ?? existing.trialAbuse,
          updatedAt: new Date()
        })
        .where(eq(paymentSecurity.id, existing.id));
    } else {
      await db.insert(paymentSecurity).values({
        userId,
        email,
        deviceHash: fingerprint.deviceHash,
        ipAddress: fingerprint.ipAddress,
        userAgent: fingerprint.userAgent,
        acceptLanguage: fingerprint.acceptLanguage,
        screenResolution: fingerprint.screenResolution,
        timezone: fingerprint.timezone,
        chargebackCount: updates.chargebackCount ?? 0,
        refundCount: updates.refundCount ?? 0,
        refundAmount: updates.refundAmount ?? 0,
        lastChargeback: updates.lastChargeback ? new Date(updates.lastChargeback) : null,
        lastRefund: updates.lastRefund ? new Date(updates.lastRefund) : null,
        riskScore: updates.riskScore ?? 0,
        status: updates.status ?? 'safe',
        blockedReason: updates.blockedReason,
        trialAbuse: updates.trialAbuse ?? false
      });
    }
  } catch (error) {
    console.error('Error updating payment security data:', error);
  }
}

/**
 * Check for trial abuse by tracking attempts across IP, device, and email
 */
export function preventTrialAbuse() {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email } = req.body;
      const fingerprint = generateDeviceFingerprint(req);
      const userId = (req.user as any)?.id;
      
      // Check payment security status from database
      const securityData = await getPaymentSecurityData(userId, email, fingerprint.deviceHash);
      
      if (securityData?.status === 'blocked') {
        auditSecurityEvent(
          'trial_abuse_blocked_device',
          'FAILURE',
          {
            details: {
              deviceHash: fingerprint.deviceHash,
              ipAddress: fingerprint.ipAddress,
              email,
              blockedReason: securityData.blockedReason
            }
          }
        );
        
        return res.status(429).json({
          error: 'Account blocked due to trial abuse',
          code: 'ACCOUNT_BLOCKED'
        });
      }
      
      // Check recent trial attempts
      const recentAttempts = await checkTrialAttempts(email, fingerprint.ipAddress, fingerprint.deviceHash);
      
      if (recentAttempts.length >= 3) {
        // Record this blocked attempt
        await recordTrialAttempt(userId, email, fingerprint.ipAddress, fingerprint.deviceHash, true, 'Excessive trial attempts');
        
        auditSecurityEvent(
          'trial_abuse_excessive_attempts',
          'FAILURE',
          {
            details: {
              email,
              ipAddress: fingerprint.ipAddress,
              deviceHash: fingerprint.deviceHash,
              attemptCount: recentAttempts.length
            }
          }
        );
        
        return res.status(429).json({
          error: 'Too many trial attempts detected',
          code: 'TRIAL_ABUSE'
        });
      }
      
      // Record this legitimate attempt
      await recordTrialAttempt(userId, email, fingerprint.ipAddress, fingerprint.deviceHash, false);
      
      next();
    } catch (error) {
      console.error('Error in preventTrialAbuse:', error);
      // Continue on error to avoid blocking legitimate users
      next();
    }
  };
}

/**
 * Calculate fraud risk score based on payment history
 */
function calculateRiskScore(fraudData: PaymentFraudData): number {
  let score = 0;
  
  // Chargeback history (high risk)
  score += fraudData.chargebackCount * 30;
  
  // Refund history (medium risk)
  score += fraudData.refundCount * 15;
  
  // Large refund amounts (high risk)
  if (fraudData.refundAmount > 1000) score += 25;
  else if (fraudData.refundAmount > 500) score += 15;
  else if (fraudData.refundAmount > 100) score += 10;
  
  // Recent chargebacks (very high risk)
  if (fraudData.lastChargeback && Date.now() - fraudData.lastChargeback < 30 * 24 * 60 * 60 * 1000) {
    score += 40;
  }
  
  // Recent refunds (medium risk)
  if (fraudData.lastRefund && Date.now() - fraudData.lastRefund < 7 * 24 * 60 * 60 * 1000) {
    score += 20;
  }
  
  // Trial abuse (medium risk)
  if (fraudData.trialAbuse) {
    score += 25;
  }
  
  return Math.min(score, 100); // Cap at 100
}

/**
 * Check payment fraud risk using database
 */
export function checkPaymentFraud() {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req.user as any)?.id;
      const email = (req.user as any)?.email || req.body.email;
      
      if (!userId && !email) {
        return next(); // Skip check if no user data
      }
      
      // Get security data from database
      let securityData = await getPaymentSecurityData(userId, email);
      
      if (!securityData) {
        // Create new security record
        const fingerprint = generateDeviceFingerprint(req);
        await updatePaymentSecurityData(userId, email, fingerprint, {
          chargebackCount: 0,
          refundCount: 0,
          refundAmount: 0,
          riskScore: 0,
          status: 'safe',
          trialAbuse: false
        });
        securityData = await getPaymentSecurityData(userId, email);
      }
      
      if (!securityData) {
        console.error('Failed to create security data record');
        return next();
      }
      
      // Calculate current risk score
      const fraudData = {
        userId: securityData.userId || 0,
        email: securityData.email,
        chargebackCount: securityData.chargebackCount,
        refundCount: securityData.refundCount,
        refundAmount: securityData.refundAmount,
        lastChargeback: securityData.lastChargeback?.getTime(),
        lastRefund: securityData.lastRefund?.getTime(),
        riskScore: securityData.riskScore,
        status: securityData.status as 'safe' | 'warning' | 'blocked',
        trialAbuse: securityData.trialAbuse
      };
      
      const currentRiskScore = calculateRiskScore(fraudData);
      
      // Update risk score if changed
      if (currentRiskScore !== securityData.riskScore) {
        let newStatus = securityData.status;
        if (currentRiskScore >= 80) {
          newStatus = 'blocked';
        } else if (currentRiskScore >= 50) {
          newStatus = 'warning';
        } else {
          newStatus = 'safe';
        }
        
        await updatePaymentSecurityData(userId, email, generateDeviceFingerprint(req), {
          riskScore: currentRiskScore,
          status: newStatus
        });
        
        fraudData.riskScore = currentRiskScore;
        fraudData.status = newStatus;
      }
      
      // Block high-risk payments
      if (fraudData.status === 'blocked') {
        auditSecurityEvent(
          'payment_fraud_blocked',
          'FAILURE',
          {
            details: {
              userId,
              email,
              riskScore: fraudData.riskScore,
              chargebackCount: fraudData.chargebackCount,
              refundCount: fraudData.refundCount,
              refundAmount: fraudData.refundAmount
            }
          }
        );
        
        return res.status(403).json({
          error: 'Payment blocked due to fraud risk',
          riskScore: fraudData.riskScore,
          code: 'PAYMENT_FRAUD_RISK'
        });
      }
      
      // Log warning for medium-risk payments
      if (fraudData.status === 'warning') {
        auditSecurityEvent(
          'payment_fraud_warning',
          'FAILURE',
          {
            details: {
              userId,
              email,
              riskScore: fraudData.riskScore,
              chargebackCount: fraudData.chargebackCount,
              refundCount: fraudData.refundCount
            }
          }
        );
      }
      
      // Store fraud data for request
      (req as any).paymentFraudData = fraudData;
      
      next();
    } catch (error) {
      console.error('Error in checkPaymentFraud:', error);
      // Continue to avoid blocking legitimate users
      next();
    }
  };
}

/**
 * Handle chargeback notifications from Stripe using database
 */
export async function handleChargeback(userId: number, chargeId: string): Promise<void> {
  try {
    const securityData = await getPaymentSecurityData(userId);
    const currentCount = securityData?.chargebackCount || 0;
    const newCount = currentCount + 1;
    
    const fraudData = {
      userId,
      email: securityData?.email || '',
      chargebackCount: newCount,
      refundCount: securityData?.refundCount || 0,
      refundAmount: securityData?.refundAmount || 0,
      lastChargeback: Date.now(),
      lastRefund: securityData?.lastRefund?.getTime(),
      riskScore: 0,
      status: 'safe' as const,
      trialAbuse: securityData?.trialAbuse || false
    };
    
    fraudData.riskScore = calculateRiskScore(fraudData);
    
    // Update status
    let newStatus = fraudData.status;
    let blockedReason;
    if (fraudData.riskScore >= 80) {
      newStatus = 'blocked';
      blockedReason = 'Chargeback abuse detected';
    }
    
    await updatePaymentSecurityData(userId, fraudData.email, generateDeviceFingerprint({} as Request), {
      chargebackCount: newCount,
      lastChargeback: fraudData.lastChargeback,
      riskScore: fraudData.riskScore,
      status: newStatus,
      blockedReason
    });
    
    auditSecurityEvent(
      'chargeback_processed',
      'FAILURE',
      {
        details: {
          userId,
          chargeId,
          chargebackCount: newCount,
          newRiskScore: fraudData.riskScore,
          status: newStatus
        }
      }
    );
  } catch (error) {
    console.error('Error handling chargeback:', error);
  }
}

/**
 * Handle refund notifications from Stripe using database
 */
export async function handleRefund(userId: number, refundId: string, amount: number): Promise<void> {
  try {
    const securityData = await getPaymentSecurityData(userId);
    const currentCount = securityData?.refundCount || 0;
    const currentAmount = securityData?.refundAmount || 0;
    const newCount = currentCount + 1; 
    const newAmount = currentAmount + amount;
    
    const fraudData = {
      userId,
      email: securityData?.email || '',
      chargebackCount: securityData?.chargebackCount || 0,
      refundCount: newCount,
      refundAmount: newAmount,
      lastChargeback: securityData?.lastChargeback?.getTime(),
      lastRefund: Date.now(),
      riskScore: 0,
      status: 'safe' as const,
      trialAbuse: securityData?.trialAbuse || false
    };
    
    fraudData.riskScore = calculateRiskScore(fraudData);
    
    // Update status
    let newStatus = fraudData.status;
    let blockedReason;
    if (fraudData.riskScore >= 80) {
      newStatus = 'blocked';
      blockedReason = 'Excessive refunds detected';
    }
    
    await updatePaymentSecurityData(userId, fraudData.email, generateDeviceFingerprint({} as Request), {
      refundCount: newCount,
      refundAmount: newAmount,
      lastRefund: fraudData.lastRefund,
      riskScore: fraudData.riskScore,
      status: newStatus,
      blockedReason
    });
    
    auditSecurityEvent(
      'refund_processed',
      'SUCCESS',
      {
        details: {
          userId,
          refundId,
          amount,
          refundCount: newCount,
          totalRefundAmount: newAmount,
          newRiskScore: fraudData.riskScore,
          status: newStatus
        }
      }
    );
  } catch (error) {
    console.error('Error handling refund:', error);
  }
}

/**
 * Validate payment amount to prevent manipulation
 */
export function validatePaymentAmount() {
  return (req: Request, res: Response, next: NextFunction) => {
    const { amount, priceId, subscriptionTier } = req.body;
    
    // Define valid pricing tiers
    const validPricing = {
      'simple': { monthly: 2999, yearly: 29990 }, // $29.99/$299.90
      'badass': { monthly: 4999, yearly: 49990 }, // $49.99/$499.90
      'legend': { monthly: 9999, yearly: 99990 }  // $99.99/$999.90
    };
    
    if (amount && subscriptionTier) {
      const tierPricing = validPricing[subscriptionTier as keyof typeof validPricing];
      if (!tierPricing) {
        return res.status(400).json({
          error: 'Invalid subscription tier',
          code: 'INVALID_TIER'
        });
      }
      
      const validAmounts = Object.values(tierPricing);
      if (!validAmounts.includes(amount)) {
        auditSecurityEvent(
          'payment_amount_manipulation',
          'FAILURE',
          {
            details: {
              submittedAmount: amount,
              validAmounts,
              subscriptionTier,
              userId: (req.user as any)?.id
            }
          }
        );
        
        return res.status(400).json({
          error: 'Invalid payment amount',
          code: 'AMOUNT_MANIPULATION'
        });
      }
    }
    
    next();
  };
}

/**
 * Rate limit payment attempts to prevent abuse using database
 */
export function rateLimitPayments() {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const fingerprint = generateDeviceFingerprint(req);
      const now = new Date();
      const oneHour = new Date(now.getTime() - 60 * 60 * 1000);
      
      // Check recent attempts from database
      const recentAttempts = await db.select()
        .from(securityEvents)
        .where(and(
          eq(securityEvents.eventType, 'payment_attempt'),
          eq(securityEvents.ipAddress, fingerprint.ipAddress),
          gte(securityEvents.createdAt, oneHour)
        ));
      
      // Check rate limit (max 10 payment attempts per hour per IP)
      if (recentAttempts.length >= 10) {
        auditSecurityEvent(
          'payment_rate_limit_exceeded',
          'FAILURE',
          {
            details: {
              ipAddress: fingerprint.ipAddress,
              deviceHash: fingerprint.deviceHash,
              attempts: recentAttempts.length
            }
          }
        );
        
        return res.status(429).json({
          error: 'Too many payment attempts',
          retryAfter: 3600,
          code: 'PAYMENT_RATE_LIMIT'
        });
      }
      
      // Record this attempt
      await db.insert(securityEvents).values({
        eventType: 'payment_attempt',
        severity: 'INFO',
        ipAddress: fingerprint.ipAddress,
        userAgent: fingerprint.userAgent,
        description: 'Payment attempt recorded',
        metadata: { deviceHash: fingerprint.deviceHash }
      });
      
      next();
    } catch (error) {
      console.error('Error in rateLimitPayments:', error);
      // Continue to avoid blocking legitimate users
      next();
    }
  };
}

/**
 * Get fraud status for a user from database
 */
export async function getUserFraudStatus(userId: number): Promise<PaymentFraudData | null> {
  try {
    const securityData = await getPaymentSecurityData(userId);
    if (!securityData) return null;
    
    return {
      userId: securityData.userId || 0,
      email: securityData.email,
      chargebackCount: securityData.chargebackCount,
      refundCount: securityData.refundCount,
      refundAmount: securityData.refundAmount,
      lastChargeback: securityData.lastChargeback?.getTime(),
      lastRefund: securityData.lastRefund?.getTime(),
      riskScore: securityData.riskScore,
      status: securityData.status as 'safe' | 'warning' | 'blocked',
      blockedReason: securityData.blockedReason || undefined,
      trialAbuse: securityData.trialAbuse
    };
  } catch (error) {
    console.error('Error getting fraud status:', error);
    return null;
  }
}

/**
 * Manually block a user for fraud using database
 */
export async function blockUserForFraud(userId: number, reason: string): Promise<void> {
  try {
    await updatePaymentSecurityData(userId, '', generateDeviceFingerprint({} as Request), {
      status: 'blocked',
      blockedReason: reason,
      riskScore: 100
    });
    
    auditSecurityEvent(
      'user_manually_blocked',
      'FAILURE',
      {
        details: {
          userId,
          reason,
          adminAction: true
        }
      }
    );
  } catch (error) {
    console.error('Error blocking user for fraud:', error);
  }
}

/**
 * Clean up old security data from database
 */
export async function cleanupPaymentSecurityData(): Promise<void> {
  try {
    const thirtyDays = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    
    // Clean up old trial attempts
    const deletedTrials = await db.delete(trialAttempts)
      .where(sql`${trialAttempts.createdAt} < ${thirtyDays}`);
    
    // Clean up old security events
    const deletedEvents = await db.delete(securityEvents)
      .where(sql`${securityEvents.createdAt} < ${thirtyDays}`);
    
    console.log(`Payment security cleanup completed - removed ${deletedTrials.rowCount || 0} trials, ${deletedEvents.rowCount || 0} events`);
  } catch (error) {
    console.error('Error cleaning up payment security data:', error);
  }
}

// Start cleanup interval (run every 24 hours)
setInterval(cleanupPaymentSecurityData, 24 * 60 * 60 * 1000);