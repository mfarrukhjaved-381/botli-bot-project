/**
 * Admin API Routes
 * 
 * Provides secure API endpoints for admin portal functionality
 * Accessible only to admin users with proper authentication
 */

import express from 'express';
import { requireAdmin } from '../middleware/unified-auth';
import { storage } from '../storage';
import { auditAdminAction as coreAuditAdminAction } from '../services/audit';
import { z } from 'zod';
// Import the db directly from the file path
import { db } from '../db';
import { users, bots } from '@shared/schema';
import { eq, and, desc } from 'drizzle-orm';

// Create express router
const router = express.Router();

// Define Zod schema for bot protection requests
const botProtectionSchema = z.object({
  isProtected: z.boolean()
});

/**
 * Helper function for consistent admin action auditing
 * This adapts between the two different audit functions in the codebase
 */
async function logAdminAction(
  adminUserId: number | string, 
  action: string, 
  details: Record<string, any> = {},
  isError: boolean = false
) {
  try {
    // Try the new format first (direct implementation)
    return await coreAuditAdminAction(
      // Convert action to uppercase for consistency with existing audit logs
      action.toUpperCase(),
      isError ? 'FAILURE' : 'SUCCESS',
      {
        // Include admin user ID in the details
        details: {
          ...details,
          adminUserId
        }
      }
    );
  } catch (error) {
    // Fallback: log error but don't fail the request
    console.error(`Failed to audit admin action "${action}":`, error);
  }
}

/**
 * GET /api/admin/user-stats
 * 
 * Returns user statistics for the admin dashboard
 * Restricted to admin users
 */
router.get('/user-stats', requireAdmin, async (req, res) => {
  try {
    console.log('Admin accessing user statistics');
    
    // Get all users from storage
    const users = await storage.getAllUsers();
    
    // Get all bots from database directly for consistency
    let botsData = [];
    try {
      // Query all bots directly from the database for reliability
      const dbBots = await db.select().from(bots);
      
      // Log raw data for debugging
      console.log('Raw bot data from database:', JSON.stringify(dbBots));
      
      // Format the bots for statistics calculation
      botsData = dbBots.map(bot => ({
        id: bot.id,
        name: bot.name || 'Unnamed Bot',
        userId: bot.userId,
        user_id: bot.userId,
        strategy: bot.strategy || 'Unknown',
        active: !!bot.active,
        is_active: !!bot.active,
        isPublished: !!bot.isPublished,
        is_published: !!bot.isPublished,
        subscriptionPrice: bot.subscriptionPrice || 0,
        subscription_price: bot.subscriptionPrice || 0,
        createdAt: bot.createdAt || new Date()
      }));
      
      console.log('Got bots using direct DB query for stats, count:', botsData.length);
      console.log('Processed bot data for statistics:', JSON.stringify(botsData));
    } catch (dbError) {
      console.error('Failed to get bots from direct DB query for stats:', dbError);
    }
    
    // Calculate user stats
    const totalUsers = users.length;
    const totalAdmins = users.filter(user => user.isAdmin || user.role === 'admin').length;
    const totalSupportUsers = users.filter(user => user.role === 'support').length;
    const activeUsers = users.filter(user => !user.isDeleted && !user.isBlocked).length;
    const deletedUsers = users.filter(user => user.isDeleted).length;
    const blockedUsers = users.filter(user => user.isBlocked).length;
    const verifiedUsers = users.filter(user => user.emailVerified).length;
    const unverifiedUsers = users.filter(user => !user.emailVerified).length;
    
    // Calculate membership stats
    const membershipTiers = {};
    users.forEach(user => {
      const tier = user.membershipTier || 'free';
      membershipTiers[tier] = (membershipTiers[tier] || 0) + 1;
    });
    
    // Calculate bot stats
    const totalBots = botsData.length;
    const activeBots = botsData.filter(bot => bot.active || bot.is_active).length;
    const publishedBots = botsData.filter(bot => bot.isPublished || bot.is_published).length;
    
    // Calculate number of unique bot creators
    const uniqueCreators = new Set();
    botsData.forEach(bot => {
      uniqueCreators.add(bot.userId || bot.user_id);
    });
    const botCreators = uniqueCreators.size;
    
    // Calculate average subscription price
    let avgSubscriptionPrice = 0;
    if (publishedBots > 0) {
      const totalPrice = botsData.reduce((sum, bot) => {
        const price = bot.subscriptionPrice || bot.subscription_price || 0;
        return sum + price;
      }, 0);
      avgSubscriptionPrice = Math.round((totalPrice / publishedBots) * 100) / 100;
    }
    
    // Track bot strategies
    const botStrategies = {};
    botsData.forEach(bot => {
      const strategy = bot.strategy || 'unknown';
      botStrategies[strategy] = (botStrategies[strategy] || 0) + 1;
    });
    
    // Calculate financial stats (if available)
    const paidSubscriptions = users.filter(user => 
      user.membershipTier && 
      user.membershipTier !== 'free' && 
      user.membershipExpiry && 
      new Date(user.membershipExpiry) > new Date()
    ).length;
    
    // Calculate other platform metrics
    const newUsersLast7Days = users.filter(user => {
      const createdAt = user.createdAt || user.signupDate;
      if (!createdAt) return false;
      const date = new Date(createdAt);
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      return date >= sevenDaysAgo;
    }).length;
    
    // Compile the stats
    const stats = {
      users: {
        total: totalUsers,
        active: activeUsers,
        admins: totalAdmins,
        support: totalSupportUsers,
        deleted: deletedUsers,
        blocked: blockedUsers,
        verified: verifiedUsers,
        unverified: unverifiedUsers,
        new_last_7_days: newUsersLast7Days,
        membership_tiers: membershipTiers,
        paid_subscriptions: paidSubscriptions
      },
      bots: {
        total: totalBots,
        active: activeBots,
        published: publishedBots,
        strategies: botStrategies,
        // Add fields in the format that the client expects
        total_bots: totalBots,
        published_bots: publishedBots,
        bot_creators: botCreators,
        avg_subscription_price: avgSubscriptionPrice
      },
      platform: {
        start_date: process.env.PLATFORM_START_DATE || '2023-01-01',
        uptime_days: Math.floor((Date.now() - new Date('2023-01-01').getTime()) / (1000 * 60 * 60 * 24))
      }
    };
    
    // Audit this admin action
    try {
      await logAdminAction(req.user?.id || 0, 'view_user_stats', {
        totalUsers,
        totalAdmins,
        totalSupportUsers,
        totalBots
      });
    } catch (auditError) {
      console.error('Failed to audit admin action:', auditError);
    }
    
    // Log the stats for debugging
    console.log('Final statistics data being sent to client:', JSON.stringify(stats));
    
    // Return the stats
    res.json(stats);
  } catch (error) {
    console.error('Error fetching user stats for admin:', error);
    
    // Audit the error
    try {
      await logAdminAction(req.user?.id || 0, 'view_user_stats_failed', {
        error: error instanceof Error ? error.message : String(error)
      }, true);
    } catch (auditError) {
      console.error('Failed to audit error:', auditError);
    }
    
    res.status(500).json({ 
      message: 'Failed to fetch user stats',
      error: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * GET /api/admin/support-users
 * 
 * Returns a list of support users
 * Restricted to admin users
 */
router.get('/support-users', requireAdmin, async (req, res) => {
  try {
    // Get all users from storage
    const allUsers = await storage.getAllUsers();
    
    // Filter for admin and support users
    const supportUsers = allUsers.filter(user => 
      user.isAdmin || 
      user.role === 'admin' || 
      user.role === 'support'
    ).map(user => ({
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role || (user.isAdmin ? 'admin' : 'user'),
      isAdmin: !!user.isAdmin
    }));
    
    // Audit this admin action
    try {
      await logAdminAction(req.user?.id || 0, 'view_support_users', {
        count: supportUsers.length
      });
    } catch (auditError) {
      console.error('Failed to audit admin action:', auditError);
    }
    
    // Return the support users list
    res.json(supportUsers);
  } catch (error) {
    console.error('Error fetching support users:', error);
    
    // Audit the error
    try {
      await logAdminAction(req.user?.id || 0, 'view_support_users_failed', {
        error: error instanceof Error ? error.message : String(error)
      }, true);
    } catch (auditError) {
      console.error('Failed to audit error:', auditError);
    }
    
    res.status(500).json({ message: 'Failed to fetch support users' });
  }
});

/**
 * POST /api/admin/create-support-user
 * 
 * Creates a new support user with appropriate permissions
 * Restricted to admin users
 */
router.post('/create-support-user', requireAdmin, async (req, res) => {
  try {
    // Create schema for validating the request
    const createSupportUserSchema = z.object({
      username: z.string().min(3).max(30),
      email: z.string().email(),
      password: z.string().min(8)
    });
    
    // Validate the request
    const validationResult = createSupportUserSchema.safeParse(req.body);
    
    if (!validationResult.success) {
      // Return validation errors
      return res.status(400).json({ 
        message: 'Validation error', 
        errors: validationResult.error.format() 
      });
    }
    
    const { username, email, password } = validationResult.data;
    
    // Check if user already exists
    const existingUser = await storage.getUserByEmail(email);
    if (existingUser) {
      return res.status(409).json({ message: 'User with this email already exists' });
    }
    
    // Create the support user
    const newUser = await storage.createUserWithRole({
      username,
      email,
      password,
      role: 'support',
      isAdmin: false,
      emailVerified: true // Auto-verify support users
    });
    
    // Audit this admin action
    try {
      await logAdminAction(req.user?.id || 0, 'create_support_user', {
        newUserId: newUser.id,
        newUserEmail: email,
        role: 'support'
      });
    } catch (auditError) {
      console.error('Failed to audit admin action:', auditError);
    }
    
    // Return success
    res.status(201).json({
      message: 'Support user created successfully',
      user: {
        id: newUser.id,
        username: newUser.username,
        email: newUser.email,
        role: 'support'
      }
    });
  } catch (error) {
    console.error('Error creating support user:', error);
    
    // Audit the error
    try {
      await logAdminAction(req.user?.id || 0, 'create_support_user_failed', {
        error: error instanceof Error ? error.message : String(error),
        requestedEmail: validationResult?.data?.email || 'unknown'
      }, true);
    } catch (auditError) {
      console.error('Failed to audit error:', auditError);
    }
    
    res.status(500).json({ message: 'Failed to create support user' });
  }
});

/**
 * GET /api/admin/bots
 * 
 * Retrieves all bots in the system for admin management
 * Restricted to admin users
 */
router.get('/bots', requireAdmin, async (req, res) => {
  try {
    console.log('Admin accessing all bots');
    
    // Use a direct implementation for better reliability
    // Get all bots directly from the database using the storage API
    let allBots;
    
    try {
      // Always use direct database query for reliability
      // Import db and bots schema directly
      const { db } = await import('../db');
      const { bots } = await import('@shared/schema');
      
      // Query all bots directly from the database
      const dbBots = await db.select().from(bots);
      console.log('Got bots using direct DB query, count:', dbBots.length);
      allBots = dbBots;
    } catch (error) {
      console.error('Failed to retrieve bots:', error);
      throw new Error('Failed to retrieve bots from database');
    }
    
    // Format the response for the admin API
    const processedBots = allBots.map(bot => ({
      id: bot.id,
      name: bot.name || 'Unnamed Bot',
      user_id: bot.userId,
      strategy: bot.strategy || 'Unknown',
      config: bot.config || {},
      is_published: !!bot.isPublished,
      is_active: !!bot.active,
      subscription_price: bot.subscriptionPrice || 0,
      created_at: bot.createdAt || new Date(),
      webhook_key: bot.webhookKey || '',
      api_key: bot.apiKey || '',
      creator_earnings: bot.creatorEarnings || 0,
      profit_loss: bot.profitLoss || 0,
      trades: bot.trades || 0
    }));
    
    // Log success
    console.log(`Successfully processed ${processedBots.length} bots for admin portal`);
    
    // Try to audit this action (but don't fail if audit fails)
    try {
      await logAdminAction(req.user?.id || 0, 'view_all_bots', {
        count: processedBots.length
      });
    } catch (auditError) {
      console.error('Failed to audit admin action:', auditError);
    }
    
    // Return the bots list
    res.json(processedBots);
  } catch (error) {
    console.error('Error fetching all bots for admin:', error);
    
    // Try to audit the error
    try {
      await logAdminAction(req.user?.id || 0, 'view_all_bots_failed', {
        error: error instanceof Error ? error.message : String(error)
      }, true);
    } catch (auditError) {
      console.error('Failed to audit error:', auditError);
    }
    
    // Return a proper error response
    res.status(500).json({ 
      message: 'Failed to fetch all bots',
      error: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * GET /api/admin/users
 * 
 * Retrieves all users for admin management
 * Includes options for filtering and sorting
 * Restricted to admin users
 */
router.get('/users', requireAdmin, async (req, res) => {
  try {
    console.log('Admin accessing all users');
    
    // Get query parameters
    const includeDeleted = req.query.includeDeleted === 'true';
    
    // Get all users from storage, including deleted ones if requested
    const allUsers = await storage.getAllUsers(true); // Always get all users including deleted
    
    // Filter users based on parameters
    const filteredUsers = includeDeleted 
      ? allUsers 
      : allUsers.filter(user => !user.isDeleted);
    
    // Process users for admin display (removing sensitive data)
    const processedUsers = filteredUsers.map((user: any) => ({
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role || (user.isAdmin ? 'admin' : 'user'),
      isAdmin: !!user.isAdmin,
      membershipTier: user.membershipTier,
      membershipExpiry: user.membershipExpiry,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt || new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      signupDate: user.signupDate || new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      lastLogin: user.lastLogin || new Date(),
      isDeleted: user.isDeleted || false,
      isBlocked: user.isBlocked || false,
      blockReason: user.blockReason || null,
      // Omit password and other sensitive fields
    }));
    
    // Audit this admin action
    try {
      await logAdminAction(req.user?.id || 0, 'view_all_users', {
        count: processedUsers.length,
        includeDeleted
      });
    } catch (auditError) {
      console.error('Failed to audit admin action:', auditError);
      // Continue processing even if audit fails
    }
    
    // Return the users list
    res.json(processedUsers);
  } catch (error) {
    console.error('Error fetching all users for admin:', error);
    
    // Audit the error
    try {
      await logAdminAction(req.user?.id || 0, 'view_all_users_failed', {
        error: error instanceof Error ? error.message : String(error)
      }, true);
    } catch (auditError) {
      console.error('Failed to audit error:', auditError);
    }
    
    res.status(500).json({ message: 'Failed to fetch all users' });
  }
});

/**
 * GET /api/admin/user-action-logs
 * 
 * Retrieves user action logs for admin auditing
 * Restricted to admin users
 */
router.get('/user-action-logs', requireAdmin, async (req, res) => {
  try {
    console.log('Admin accessing user action logs');
    
    // Get user action logs from storage 
    const actionLogs = await storage.getUserActionLogs();
    
    // Process logs for admin display
    const processedLogs = actionLogs.map(log => ({
      id: log.id,
      timestamp: log.timestamp,
      userId: log.userId,
      action: log.action,
      status: log.status,
      details: log.details,
    }));
    
    // Audit this admin action
    try {
      await logAdminAction(req.user?.id || 0, 'view_action_logs', {
        count: processedLogs.length
      });
    } catch (auditError) {
      console.error('Failed to audit admin action:', auditError);
    }
    
    // Return the action logs
    res.json(processedLogs);
  } catch (error) {
    console.error('Error fetching user action logs for admin:', error);
    
    // Audit the error
    try {
      await logAdminAction(req.user?.id || 0, 'view_action_logs_failed', {
        error: error instanceof Error ? error.message : String(error)
      }, true);
    } catch (auditError) {
      console.error('Failed to audit error:', auditError);
    }
    
    res.status(500).json({ message: 'Failed to fetch user action logs' });
  }
});

// Import the user management functions
import { softDeleteUser, permanentlyDeleteUser, blockUser, unblockUser } from '../services/user-management';

/**
 * DELETE /api/admin/users/:id
 * 
 * Soft deletes a user (marks as deleted but keeps in database)
 * Restricted to admin users
 */
router.delete('/users/:id', requireAdmin, async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    
    if (isNaN(userId)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }
    
    // Improved error logging for debugging
    console.log('DELETE user request received:', {
      userId,
      adminId: req.user?.id,
      body: req.body
    });
    
    // Check if user exists and can be deleted
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    
    if (!user) {
      console.log('User not found for deletion:', userId);
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Check if this is a permanent deletion request
    const { reason } = req.body;
    const isPermanentDelete = reason === 'PERMANENTLY DELETE';
    
    // Block admin deletion for both soft and permanent deletes
    if (user.isAdmin || user.role === 'admin') {
      console.log('Attempted to delete admin user:', userId);
      return res.status(403).json({ message: 'Cannot delete admin users' });
    }
    
    console.log('Attempting to delete user:', userId, 'Admin ID:', req.user?.id, 'Reason:', reason);
    
    // Handle permanent deletion if requested
    if (isPermanentDelete) {
      console.log('Processing permanent deletion for user:', userId);
      const result = await storage.permanentlyDeleteUser(userId, req.user?.id || 0, reason);
      
      if (result) {
        try {
          await logAdminAction(req.user?.id || 0, 'permanent_delete_user', {
            targetUserId: userId,
            reason: reason || 'No reason provided'
          });
        } catch (auditError) {
          console.error('Failed to audit admin action:', auditError);
        }
        
        console.log('User permanently deleted successfully:', userId);
        return res.json({ 
          message: 'User permanently deleted successfully',
          userId,
          adminId: req.user?.id || 0
        });
      } else {
        console.error('Permanent delete operation returned false for user:', userId);
        return res.status(500).json({ message: 'Failed to permanently delete user' });
      }
    }
    
    // Use our direct user management function for soft deletion
    const result = await softDeleteUser(userId, req.user?.id || 0, reason);
    
    if (result) {
      // Audit this action separately
      try {
        await logAdminAction(req.user?.id || 0, 'delete_user', {
          targetUserId: userId,
          reason: reason || 'No reason provided'
        });
      } catch (auditError) {
        console.error('Failed to audit admin action:', auditError);
      }
      
      console.log('User soft deleted successfully:', userId);
      res.json({ 
        message: 'User soft deleted successfully',
        userId,
        adminId: req.user?.id || 0
      });
    } else {
      console.error('Soft delete operation returned false for user:', userId);
      res.status(500).json({ message: 'Failed to delete user' });
    }
  } catch (error) {
    console.error('Error in admin user deletion:', error);
    res.status(500).json({ 
      message: 'Failed to delete user', 
      error: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * POST /api/admin/users/:id/permanent-delete
 * 
 * Permanently deletes a user and all associated data
 * Requires confirmation text and reason
 * Restricted to admin users
 */
router.post('/users/:id/permanent-delete', requireAdmin, async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    
    if (isNaN(userId)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }
    
    // Get the reason and confirmation text from the request body
    const { reason, confirmText } = req.body;
    
    // Ensure confirmation text is correct - this is a destructive action
    if (confirmText !== 'PERMANENTLY DELETE') {
      return res.status(400).json({ 
        message: 'Confirmation text does not match required text' 
      });
    }
    
    console.log('Processing permanent deletion for user:', userId, 'Admin ID:', req.user.id, 'Reason:', reason);
    
    // Use our direct user management function for permanent deletion
    const result = await permanentlyDeleteUser(userId, req.user.id, reason);
    
    console.log('Permanent deletion result:', result);
    
    if (result) {
      // Audit this admin action
      try {
        await logAdminAction(req.user.id, 'permanent_delete_user', {
          targetUserId: userId,
          reason: reason || 'No reason provided'
        });
      } catch (auditError) {
        console.error('Failed to audit admin action:', auditError);
      }
      
      res.json({ 
        message: 'User permanently deleted successfully',
        userId,
        adminId: req.user.id
      });
    } else {
      res.status(500).json({ message: 'Failed to permanently delete user' });
    }
  } catch (error) {
    console.error('Error in admin user permanent deletion:', error);
    res.status(500).json({ 
      message: 'Failed to permanently delete user', 
      error: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * POST /api/admin/users/:id/block
 * 
 * Blocks a user from accessing the platform
 * Restricted to admin users
 */
router.post('/users/:id/block', requireAdmin, async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    
    if (isNaN(userId)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }
    
    // Get the reason from the request body
    const { reason } = req.body;
    
    if (!reason) {
      return res.status(400).json({ 
        message: 'A reason is required when blocking a user' 
      });
    }
    
    // Use direct database operations to block the user
    const result = await blockUser(userId, req.user.id, reason);
    
    if (result) {
      // Audit this admin action
      try {
        await logAdminAction(req.user.id, 'block_user', {
          targetUserId: userId,
          reason: reason || 'No reason provided'
        });
      } catch (auditError) {
        console.error('Failed to audit admin action:', auditError);
      }
      
      res.json({ 
        message: 'User blocked successfully',
        userId,
        adminId: req.user.id
      });
    } else {
      res.status(500).json({ message: 'Failed to block user' });
    }
  } catch (error) {
    console.error('Error in admin user blocking:', error);
    res.status(500).json({ 
      message: 'Failed to block user', 
      error: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * POST /api/admin/users/:id/unblock
 * 
 * Unblocks a previously blocked user
 * Restricted to admin users
 */
router.post('/users/:id/unblock', requireAdmin, async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    
    if (isNaN(userId)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }
    
    // Use direct database operations to unblock the user
    const result = await unblockUser(userId, req.user.id);
    
    if (result) {
      // Audit this admin action
      try {
        await logAdminAction(req.user.id, 'unblock_user', {
          targetUserId: userId
        });
      } catch (auditError) {
        console.error('Failed to audit admin action:', auditError);
      }
      
      res.json({ 
        message: 'User unblocked successfully',
        userId,
        adminId: req.user.id
      });
    } else {
      res.status(500).json({ message: 'Failed to unblock user' });
    }
  } catch (error) {
    console.error('Error in admin user unblocking:', error);
    res.status(500).json({ 
      message: 'Failed to unblock user', 
      error: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * POST /api/admin/users/:id/permanent-delete
 * 
 * Permanently deletes a user and all their data
 * Restricted to admin users
 */
router.post('/users/:id/permanent-delete', requireAdmin, async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    
    if (isNaN(userId)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }
    
    // Prevent deletion of current admin's own account
    if (userId === req.user.id) {
      return res.status(403).json({ 
        message: 'Cannot permanently delete your own account' 
      });
    }
    
    // Get the reason from the request body
    const { reason } = req.body;
    
    // Use the user management service for permanent deletion
    const { permanentlyDeleteUser } = await import('../services/user-management');
    const result = await permanentlyDeleteUser(userId, req.user.id, reason);
    
    if (result) {
      // Audit this admin action
      try {
        await logAdminAction(req.user.id, 'permanent_delete_user', {
          targetUserId: userId,
          reason: reason || 'No reason provided'
        });
      } catch (auditError) {
        console.error('Failed to audit admin action:', auditError);
      }
      
      res.json({ 
        message: 'User permanently deleted successfully',
        userId,
        adminId: req.user.id
      });
    } else {
      res.status(500).json({ message: 'Failed to permanently delete user' });
    }
  } catch (error) {
    console.error('Error in admin permanent user deletion:', error);
    res.status(500).json({ 
      message: 'Failed to permanently delete user', 
      error: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * POST /api/admin/bots/:id/protection
 * 
 * Toggle protection status for a bot to prevent it from being deactivated/unpublished
 * Restricted to admin users
 */
/**
 * DELETE /api/admin/bots/:id
 * 
 * Admin-only endpoint to delete a bot regardless of protection status
 * This bypasses normal protections and allows direct deletion of any bot
 * Restricted to admin users
 */
router.delete('/bots/:id', requireAdmin, async (req, res) => {
  try {
    const botId = parseInt(req.params.id, 10);
    
    if (isNaN(botId)) {
      return res.status(400).json({ message: 'Invalid bot ID' });
    }
    
    // Log the deletion attempt
    console.log(`Admin user ${req.user?.id} force-deleting bot ${botId}`);
    
    // Check if the bot exists
    const bot = await storage.getBot(botId);
    if (!bot) {
      return res.status(404).json({ message: 'Bot not found' });
    }
    
    // Record this action before deletion
    await logAdminAction(req.user?.id || 0, 'delete_bot', {
      botId,
      botName: bot.name,
      isProtected: bot.isProtected,
      isPublished: bot.isPublished,
      force: true
    });
    
    // Perform the actual deletion - we're using the direct method
    // from storage to bypass protection checks
    await storage.deleteBot(botId);
    
    // Return success
    res.json({ 
      success: true,
      message: `Bot ${botId} was successfully deleted by admin`,
      botId
    });
  } catch (error) {
    console.error(`Error in admin bot deletion for bot ID ${req.params.id}:`, error);
    
    // Audit the failed deletion
    await logAdminAction(req.user?.id || 0, 'delete_bot_failed', {
      botId: req.params.id,
      error: error instanceof Error ? error.message : String(error)
    }, true);
    
    // Return an appropriate error
    res.status(500).json({ 
      message: 'Failed to delete bot',
      error: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * POST /api/admin/bots/:id/protection
 * 
 * Toggle protection status for a bot to prevent it from being deactivated/unpublished
 * Restricted to admin users
 */
router.post('/bots/:id/protection', requireAdmin, async (req, res) => {
  try {
    const botId = parseInt(req.params.id, 10);
    
    if (isNaN(botId)) {
      return res.status(400).json({ message: 'Invalid bot ID' });
    }
    
    const { isProtected } = req.body;
    
    if (typeof isProtected !== 'boolean') {
      return res.status(400).json({ message: 'isProtected must be a boolean value' });
    }
    
    console.log(`Admin user ${req.user?.id} setting bot ${botId} protection status to ${isProtected}`);
    
    // Check if bot exists
    const bot = await storage.getBot(botId);
    if (!bot) {
      return res.status(404).json({ message: 'Bot not found' });
    }
    
    // Update the bot's protection status in the database
    const [updatedBot] = await db.update(bots)
      .set({ isProtected })
      .where(eq(bots.id, botId))
      .returning();
    
    if (!updatedBot) {
      throw new Error(`Failed to update bot ${botId} protection status`);
    }
    
    // Log the admin action
    await logAdminAction(req.user?.id || 0, 'toggle_bot_protection_status', {
      botId,
      previousStatus: bot.isProtected,
      newStatus: isProtected
    });
    
    // Return the updated bot
    res.json({
      message: `Bot protection status updated successfully to ${isProtected ? 'protected' : 'unprotected'}`,
      bot: updatedBot
    });
  } catch (error) {
    console.error('Error updating bot protection status:', error);
    
    // Log failure
    await logAdminAction(req.user?.id || 0, 'toggle_bot_protection_status_failed', {
      error: error instanceof Error ? error.message : String(error)
    }, true);
    
    res.status(500).json({ 
      message: 'Failed to update bot protection status',
      error: error instanceof Error ? error.message : String(error)
    });
  }
});

// Webhook Library Routes (Admin Only)

/**
 * GET /api/admin/webhook-library
 * 
 * Retrieves all webhook library entries for admin viewing
 * Restricted to admin users
 */
router.get('/webhook-library', requireAdmin, async (req, res) => {
  try {
    const entries = await storage.getAllWebhookLibraryEntries();
    console.log(`📚 WEBHOOK LIBRARY: Retrieved ${entries.length} webhook entries`);
    res.json(entries);
  } catch (error) {
    console.error('Failed to get webhook library entries:', error);
    res.status(500).json({ error: "Failed to retrieve webhook library entries" });
  }
});

/**
 * POST /api/admin/webhook-library
 * 
 * Creates a new webhook library entry for storing bot webhook references
 * Restricted to admin users
 */
router.post('/webhook-library', requireAdmin, async (req, res) => {
  try {
    const user = req.user;
    const entry = await storage.createWebhookLibraryEntry(req.body, user.id);
    console.log(`📚 WEBHOOK LIBRARY: Created new entry for bot "${entry.botName}"`);
    
    // Log admin action
    await logAdminAction(user.id, 'create_webhook_library_entry', {
      botName: entry.botName,
      webhookUrl: entry.webhookUrl,
      entryId: entry.id
    });
    
    res.json(entry);
  } catch (error) {
    console.error('Failed to create webhook library entry:', error);
    res.status(500).json({ error: "Failed to create webhook library entry" });
  }
});

/**
 * PUT /api/admin/webhook-library/:id
 * 
 * Updates an existing webhook library entry
 * Restricted to admin users
 */
router.put('/webhook-library/:id', requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const entry = await storage.updateWebhookLibraryEntry(id, req.body);
    
    if (!entry) {
      return res.status(404).json({ error: "Webhook library entry not found" });
    }
    
    console.log(`📚 WEBHOOK LIBRARY: Updated entry ${id}`);
    
    // Log admin action
    await logAdminAction(req.user.id, 'update_webhook_library_entry', {
      entryId: id,
      updates: req.body
    });
    
    res.json(entry);
  } catch (error) {
    console.error('Failed to update webhook library entry:', error);
    res.status(500).json({ error: "Failed to update webhook library entry" });
  }
});

/**
 * DELETE /api/admin/webhook-library/:id
 * 
 * Deletes a webhook library entry
 * Restricted to admin users
 */
router.delete('/webhook-library/:id', requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    
    // Get entry details before deletion for logging
    const entry = await storage.getWebhookLibraryEntry(id);
    
    await storage.deleteWebhookLibraryEntry(id);
    console.log(`📚 WEBHOOK LIBRARY: Deleted entry ${id}`);
    
    // Log admin action
    await logAdminAction(req.user.id, 'delete_webhook_library_entry', {
      entryId: id,
      botName: entry?.botName || 'Unknown'
    });
    
    res.json({ success: true });
  } catch (error) {
    console.error('Failed to delete webhook library entry:', error);
    res.status(500).json({ error: "Failed to delete webhook library entry" });
  }
});

/**
 * POST /api/admin/webhook-library/:id/mark-used
 * 
 * Marks a webhook library entry as recently used by updating lastUsed timestamp
 * Restricted to admin users
 */
router.post('/webhook-library/:id/mark-used', requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await storage.updateWebhookLibraryLastUsed(id);
    console.log(`📚 WEBHOOK LIBRARY: Marked entry ${id} as used`);
    
    // Log admin action
    await logAdminAction(req.user.id, 'mark_webhook_library_used', {
      entryId: id
    });
    
    res.json({ success: true });
  } catch (error) {
    console.error('Failed to mark webhook as used:', error);
    res.status(500).json({ error: "Failed to mark webhook as used" });
  }
});

// Export the router
export default router;