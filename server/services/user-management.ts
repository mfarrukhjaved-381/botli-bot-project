/**
 * User Management Service
 * 
 * Provides direct database operations for user management
 * Used for admin operations like user deletion
 */

import { db } from '../db';
import { users, userActionLogs, emailVerificationTokens, twoFactorVerificationTokens, bots, tradingSignals } from '@shared/schema';
import { eq, and, sql } from 'drizzle-orm';

/**
 * Soft delete a user (mark as deleted but keep in database)
 */
export async function softDeleteUser(userId: number, adminId: number, reason?: string): Promise<boolean> {
  try {
    // Don't allow deleting admin users
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    
    if (!user) return false;
    
    if (user.isAdmin || user.role === 'admin') {
      return false;
    }
    
    // Update the user with soft deletion flags
    // Note: Only updating fields that exist in the schema
    await db.update(users)
      .set({
        isDeleted: true,
        deletedAt: new Date()
        // The schema doesn't have deletedBy or deletionReason fields for users
      })
      .where(eq(users.id, userId));
      
    // Log the action using raw SQL to avoid schema mapping issues
    await db.execute(sql`
      INSERT INTO user_action_logs (user_id, action_type, reason, admin_id, additional_data)
      VALUES (${userId}, 'delete', ${reason || 'No reason provided'}, ${adminId}, ${JSON.stringify({
        email: user.email,
        username: user.username || '',
        membershipTier: user.membershipTier || ''
      })})
    `);
    
    return true;
  } catch (error) {
    console.error('Error soft deleting user:', error);
    return false;
  }
}

/**
 * Permanently delete a user and all their data
 */
export async function permanentlyDeleteUser(userId: number, adminId: number, reason?: string): Promise<boolean> {
  try {
    console.log(`[USER-MGMT] Starting permanent deletion for user ${userId} by admin ${adminId}`);
    
    // Get user to check existence
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    
    if (!user) {
      console.log(`[USER-MGMT] User ${userId} not found`);
      return false;
    }
    
    // Prevent deletion of admin users and self-deletion
    if (user.isAdmin || user.role === 'admin' || userId === adminId) {
      console.log(`[USER-MGMT] Cannot delete admin users or self (admin ID ${adminId})`);
      return false;
    }
    
    console.log(`[USER-MGMT] Proceeding with deletion of regular user: ${user.email}`);
    
    // Store user details for action log before deletion
    const userData = {
      email: user.email,
      username: user.username || '',
      membershipTier: user.membershipTier || ''
    };
    
    // Delete all related data first to avoid foreign key constraints
    // Using raw SQL for reliable deletion across all related tables
    
    try {
      // Start a transaction for atomic deletion
      await db.transaction(async (tx) => {
        // Delete email verification tokens
        await tx.execute(sql`DELETE FROM email_verification_tokens WHERE user_id = ${userId}`);
        
        // Delete two-factor verification tokens
        await tx.execute(sql`DELETE FROM two_factor_verification_tokens WHERE user_id = ${userId}`);
        
        // Delete trading signals
        await tx.execute(sql`DELETE FROM trading_signals WHERE user_id = ${userId}`);
        
        // Delete user bots (this will cascade to related bot data)
        await tx.execute(sql`DELETE FROM bots WHERE user_id = ${userId}`);
        
        // Finally, permanently delete the user
        await tx.delete(users).where(eq(users.id, userId));
      });
      
      console.log(`Successfully permanently deleted user ${userId} and all related data`);
    } catch (error) {
      console.error(`Error permanently deleting user ${userId}:`, error);
      throw error;
    }
    
    // Log the action using raw SQL to avoid schema mapping issues
    await db.execute(sql`
      INSERT INTO user_action_logs (user_id, action_type, reason, admin_id, additional_data)
      VALUES (${userId}, 'permanent-delete', ${reason || 'No reason provided'}, ${adminId}, ${JSON.stringify(userData)})
    `);
    
    return true;
  } catch (error) {
    console.error('Error permanently deleting user:', error);
    return false;
  }
}

/**
 * Block a user from accessing the platform
 */
export async function blockUser(userId: number, adminId: number, reason: string): Promise<boolean> {
  try {
    // Don't allow blocking admin users
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    
    if (!user) return false;
    
    if (user.isAdmin || user.role === 'admin') {
      return false;
    }
    
    // Update the user with blocking flags
    // Only update fields that exist in the schema
    await db.update(users)
      .set({
        isBlocked: true,
        blockReason: reason,
        blockedAt: new Date()
        // blockedBy field doesn't exist in schema
      })
      .where(eq(users.id, userId));
      
    // Log the action using raw SQL to avoid schema mapping issues
    await db.execute(sql`
      INSERT INTO user_action_logs (user_id, action_type, reason, admin_id, additional_data)
      VALUES (${userId}, 'block', ${reason}, ${adminId}, ${JSON.stringify({
        email: user.email,
        username: user.username || '',
        membershipTier: user.membershipTier || ''
      })})
    `);
    
    return true;
  } catch (error) {
    console.error('Error blocking user:', error);
    return false;
  }
}

/**
 * Unblock a previously blocked user
 */
export async function unblockUser(userId: number, adminId: number): Promise<boolean> {
  try {
    // Get the user to unblock
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    
    if (!user) return false;
    
    // Update the user by removing blocking flags
    // Only update fields that exist in the schema
    await db.update(users)
      .set({
        isBlocked: false,
        blockReason: null,
        blockedAt: null
        // blockedBy field doesn't exist in schema
      })
      .where(eq(users.id, userId));
      
    // Log the action using raw SQL to avoid schema mapping issues
    await db.execute(sql`
      INSERT INTO user_action_logs (user_id, action_type, admin_id, additional_data)
      VALUES (${userId}, 'unblock', ${adminId}, ${JSON.stringify({
        email: user.email,
        username: user.username || '',
        membershipTier: user.membershipTier || ''
      })})
    `);
    
    return true;
  } catch (error) {
    console.error('Error unblocking user:', error);
    return false;
  }
}