/**
 * Emergency Bot Deletion Utility
 * 
 * This module provides an emergency route for deleting bots when the standard
 * deletion process fails. It includes additional authentication safeguards
 * and detailed logging to ensure proper execution.
 */

import { Request, Response, NextFunction } from 'express';
import { storage } from './storage';
import { z } from 'zod';
import { Express } from 'express';
import { auditSecurityEvent } from './services/audit';

// Validation schema for bot deletion request
const deleteBotSchema = z.object({
  botId: z.coerce.number().int().positive(),
  userId: z.coerce.number().int().positive(),
  forceDelete: z.boolean().optional().default(false)
});

// Function to register emergency deletion routes
export function registerEmergencyBotDeletionRoutes(app: Express) {
  console.log('🚨 Emergency bot deletion routes registered');

  // Special route with enhanced authentication for emergency bot deletion
  app.delete('/api/bots/emergency/:id', async (req: Request, res: Response) => {
    try {
      // Detailed logging of request
      console.log(`[EMERGENCY_DELETE] Request to delete bot ${req.params.id}`);
      console.log(`[EMERGENCY_DELETE] Authentication status: ${req.isAuthenticated ? (req.isAuthenticated() ? 'Authenticated' : 'Not authenticated') : 'Auth function missing'}`);
      console.log(`[EMERGENCY_DELETE] User info:`, req.user ? 'Present' : 'Missing');
      
      // Require authentication
      if (!req.isAuthenticated || !req.isAuthenticated()) {
        auditSecurityEvent(
          'EMERGENCY_BOT_DELETION_ATTEMPT',
          'FAILURE',
          {
            req,
            details: {
              botId: req.params.id,
              reason: 'Not authenticated'
            }
          }
        );
        
        return res.status(401).json({ 
          success: false, 
          message: 'Authentication required for emergency deletion' 
        });
      }
      
      // Get the bot ID from the request
      const botId = parseInt(req.params.id);
      if (isNaN(botId)) {
        return res.status(400).json({ 
          success: false, 
          message: 'Invalid bot ID' 
        });
      }
      
      // Get the user from the request
      const user = req.user as any;
      console.log(`[EMERGENCY_DELETE] Deletion requested by user:`, { 
        id: user.id, 
        isAdmin: user.isAdmin, 
        role: user.role 
      });
      
      // Get the bot
      const bot = await storage.getBot(botId);
      if (!bot) {
        return res.status(404).json({ 
          success: false, 
          message: 'Bot not found' 
        });
      }
      
      // Check authorization - user must be owner or admin
      const isOwner = bot.userId === user.id;
      const isAdmin = user.isAdmin === true || user.role === 'admin';
      
      if (!isOwner && !isAdmin) {
        auditSecurityEvent(
          'EMERGENCY_BOT_DELETION_ATTEMPT',
          'FAILURE',
          {
            user,
            req,
            details: {
              botId,
              reason: 'Not authorized'
            }
          }
        );
        
        return res.status(403).json({ 
          success: false, 
          message: 'Not authorized to delete this bot' 
        });
      }
      
      // Attempt deletion
      console.log(`[EMERGENCY_DELETE] Proceeding with emergency deletion of bot ${botId} (${bot.name})`);
      const result = await storage.deleteBot(botId);
      
      // Audit successful deletion
      auditSecurityEvent(
        'EMERGENCY_BOT_DELETION',
        'SUCCESS',
        {
          user,
          req,
          details: {
            botId,
            botName: bot.name,
            isOwner,
            isAdmin
          }
        }
      );
      
      // Return success response
      res.json({ 
        success: result, 
        message: result ? 'Bot deleted successfully' : 'Bot deletion failed',
        botId,
        botName: bot.name
      });
    } catch (error) {
      console.error('Error in emergency bot deletion:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Internal server error during emergency bot deletion' 
      });
    }
  });

  // Endpoint to check related data before deletion
  app.get('/api/bots/deletion-check/:id', async (req: Request, res: Response) => {
    try {
      // Require authentication
      if (!req.isAuthenticated || !req.isAuthenticated()) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const botId = parseInt(req.params.id);
      if (isNaN(botId)) {
        return res.status(400).json({ message: 'Invalid bot ID' });
      }
      
      // Get the user from the request
      const user = req.user as any;
      
      // Get the bot with related data counts
      const data = await storage.getBotWithRelatedData(botId);
      
      if (!data.bot) {
        return res.status(404).json({ message: 'Bot not found' });
      }
      
      // Check authorization - user must be owner or admin
      const isOwner = data.bot.userId === user.id;
      const isAdmin = user.isAdmin === true || user.role === 'admin';
      
      if (!isOwner && !isAdmin) {
        return res.status(403).json({ message: 'Not authorized to view this bot' });
      }
      
      res.json(data);
    } catch (error) {
      console.error('Error checking bot deletion data:', error);
      res.status(500).json({ message: 'Failed to check bot deletion data' });
    }
  });
}