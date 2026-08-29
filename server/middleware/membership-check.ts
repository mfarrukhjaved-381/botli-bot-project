import { Request, Response, NextFunction } from 'express';
import { membershipDetails } from '../../shared/schema';
import { db } from '../db';
import { users } from '../../shared/schema';
import { eq } from 'drizzle-orm';

import { bots } from '../../shared/schema';

// Define role types for better type safety
export type UserRole = 'admin' | 'support' | 'user';

/**
 * Middleware to check if a user's subscription is active by verifying their membership expiry date
 * This allows users to continue using features until their pre-paid membership expires
 */
export function checkMembershipStatus(req: any, res: Response, next: NextFunction) {
  // Skip check if not authenticated
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const user = req.user;

  // Admins bypass all membership checks
  if (user.isAdmin || ['SilentStoic', 'admin'].includes(user.username)) {
    return next();
  }

  // Check if membership has expired
  const now = new Date();
  const membershipExpiry = user.membershipExpiry ? new Date(user.membershipExpiry) : null;
  
  // If the membership has expired, downgrade to free tier 
  // But keep the bots, just suspend them
  if (membershipExpiry && membershipExpiry < now && user.membershipTier !== 'free') {
    console.log(`User ${user.id} membership expired on ${membershipExpiry}. Downgrading to free tier.`);
    
    // Update the user in the database and suspend bots
    (async () => {
      try {
        // Update user membership status
        await db.update(users)
          .set({
            membershipTier: 'free',
            membershipStatus: 'expired'
          })
          .where(eq(users.id, user.id));
          
        // Suspend all user's active bots
        await db.update(bots)
          .set({
            isSuspended: true,
            suspensionReason: 'membership_expired'
          })
          .where(eq(bots.userId, user.id));
          
        // Update the user object in the session
        req.user.membershipTier = 'free';
        req.user.membershipStatus = 'expired';
      } catch (error) {
        console.error('Error downgrading expired membership:', error);
      }
    })();
  }
  
  next();
}

/**
 * Middleware to check if a user has access to a specific tier's features
 * @param requiredTier The minimum membership tier required for access
 */
export function requireMembershipTier(requiredTier: 'free' | 'simple' | 'badass' | 'legend') {
  return (req: any, res: Response, next: NextFunction) => {
    // Call the membership status check first to ensure up-to-date tier info
    checkMembershipStatus(req, res, () => {
      // Skip check if not authenticated
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      
      const user = req.user;
      
      // Admins bypass all membership checks
      if (user.isAdmin || ['SilentStoic', 'admin'].includes(user.username)) {
        return next();
      }
      
      const tierLevels = {
        'free': 0,
        'simple': 1,
        'badass': 2,
        'legend': 3
      };
      
      // Get the user's current tier
      const userTier = user.membershipTier || 'free';
      
      // Check if the user's tier is sufficient
      if (tierLevels[userTier] < tierLevels[requiredTier]) {
        const requiredPrice = membershipDetails[requiredTier].price;
        return res.status(403).json({
          error: `Upgrade required`,
          message: `This feature requires the ${membershipDetails[requiredTier].name} plan or higher ($${requiredPrice}/month)`,
          requiredTier,
          currentTier: userTier
        });
      }
      
      next();
    });
  };
}

/**
 * Middleware to check if a user has the required role
 * @param requiredRole The role required to access this resource (admin, support)
 * @param allowHigherRoles Whether to allow roles higher in the hierarchy (e.g., admin can access support resources)
 */
export function requireRole(requiredRole: UserRole, allowHigherRoles: boolean = true) {
  return (req: any, res: Response, next: NextFunction) => {
    // Skip check if not authenticated
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    
    const user = req.user;
    const userRole = user.role || 'user'; // Default to 'user' if role is not set
    
    // Special admin handling for compatibility
    if (user.isAdmin || ['SilentStoic', 'admin'].includes(user.username)) {
      if (requiredRole === 'admin' || allowHigherRoles) {
        return next();
      }
    }
    
    const roleHierarchy = {
      'admin': 3,
      'support': 2,
      'user': 1
    };
    
    // Check if the user's role is sufficient
    const hasRequiredRole = allowHigherRoles 
      ? roleHierarchy[userRole] >= roleHierarchy[requiredRole]
      : userRole === requiredRole;
    
    if (!hasRequiredRole) {
      return res.status(403).json({
        error: 'Access denied',
        message: `This resource requires ${requiredRole} access.`,
        requiredRole,
        currentRole: userRole
      });
    }
    
    next();
  };
}

/**
 * Middleware to check if a user has remaining bot slots based on their membership tier
 * Used when creating or copying bots
 */
export function checkBotLimits(req: any, res: Response, next: NextFunction) {
  // Call the membership status check first to ensure up-to-date tier info
  checkMembershipStatus(req, res, async () => {
    // Skip check if not authenticated
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    
    const user = req.user;
    
    // Admins bypass all bot limits
    if (user.isAdmin || ['SilentStoic', 'admin'].includes(user.username)) {
      return next();
    }
    
    try {
      // Get the user's current tier
      const userTier = user.membershipTier || 'free';
      const maxBots = membershipDetails[userTier as keyof typeof membershipDetails].maxBots;
      
      // Count how many bots the user already has
      const result = await db.query.bots.findMany({
        where: (bots, { eq }) => eq(bots.userId, user.id)
      });
      
      const currentBotCount = result.length;
      
      // Check if the user has reached their bot limit
      if (currentBotCount >= maxBots) {
        return res.status(403).json({
          error: 'Bot limit reached',
          message: `You have reached the maximum number of bots (${maxBots}) for your ${userTier} membership tier. Please upgrade your membership to create more bots.`,
          currentCount: currentBotCount,
          maxAllowed: maxBots,
          currentTier: userTier
        });
      }
      
      next();
    } catch (error) {
      console.error('Error checking bot limits:', error);
      res.status(500).json({ error: 'Failed to check bot limits' });
    }
  });
}