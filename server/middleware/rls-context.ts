/**
 * Row-Level Security Context Middleware
 * 
 * Sets database session variables for RLS policies to enforce user isolation
 */

import { Request, Response, NextFunction } from 'express';
import { db } from '../db';
import { sql } from 'drizzle-orm';

import { User } from '@shared/schema';

export interface RLSRequest extends Request {
  user?: User;
}

/**
 * Middleware to set RLS context for authenticated requests
 */
export const setRLSContext = async (req: RLSRequest, res: Response, next: NextFunction) => {
  try {
    if (req.user) {
      // Set user context for RLS policies
      await db.execute(sql`SELECT set_config('app.current_user_id', ${req.user.id.toString()}, true)`);
      await db.execute(sql`SELECT set_config('app.is_admin', ${req.user.isAdmin.toString()}, true)`);
      
      // Add RLS context to request for debugging
      req.rlsContext = {
        userId: req.user.id,
        isAdmin: req.user.isAdmin,
        contextSet: true
      };
    } else {
      // Clear any existing context for anonymous requests
      await db.execute(sql`SELECT set_config('app.current_user_id', '0', true)`);
      await db.execute(sql`SELECT set_config('app.is_admin', 'false', true)`);
      
      req.rlsContext = {
        userId: 0,
        isAdmin: false,
        contextSet: false
      };
    }
    
    next();
  } catch (error) {
    console.error('Error setting RLS context:', error);
    // Don't block request on RLS context failure, but log the error
    next();
  }
};

/**
 * Middleware to clear RLS context after request
 */
export const clearRLSContext = async (req: RLSRequest, res: Response, next: NextFunction) => {
  try {
    // Clear session variables
    await db.execute(sql`SELECT set_config('app.current_user_id', '', true)`);
    await db.execute(sql`SELECT set_config('app.is_admin', '', true)`);
  } catch (error) {
    console.error('Error clearing RLS context:', error);
  }
  
  next();
};

/**
 * Apply RLS policies by executing the SQL file
 */
export const applyRLSPolicies = async (): Promise<void> => {
  try {
    console.log('Applying Row-Level Security policies...');
    
    // Read and execute RLS policies
    const fs = require('fs');
    const path = require('path');
    const rlsPolicyFile = path.join(process.cwd(), 'rls-policies.sql');
    
    if (fs.existsSync(rlsPolicyFile)) {
      const policies = fs.readFileSync(rlsPolicyFile, 'utf8');
      
      // Split by statement and execute each one
      const statements = policies.split(';').filter(stmt => stmt.trim().length > 0);
      
      for (const statement of statements) {
        try {
          await db.execute(sql.raw(statement.trim()));
        } catch (error: any) {
          // Some statements may fail if they already exist (policies, functions, etc.)
          if (!error.message.includes('already exists') && 
              !error.message.includes('already enabled')) {
            console.warn('RLS Policy execution warning:', error.message);
          }
        }
      }
      
      console.log('✅ Row-Level Security policies applied successfully');
    } else {
      console.warn('⚠️ RLS policies file not found - creating tables without RLS');
    }
  } catch (error) {
    console.error('❌ Error applying RLS policies:', error);
    throw error;
  }
};

// Extend Request interface
declare global {
  namespace Express {
    interface Request {
      rlsContext?: {
        userId: number;
        isAdmin: boolean;
        contextSet: boolean;
      };
    }
  }
}