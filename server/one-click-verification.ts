/**
 * One-Click Email Verification Handler
 * 
 * This module provides a standalone one-click verification flow
 * that works with our existing JWT verification system.
 */

import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { storage } from './storage';
import { secureConfig } from './services/secure-config';

/**
 * Handle one-click email verification
 * This function processes the token and updates the user's verification status
 */
export async function handleOneClickVerification(req: Request, res: Response, token: string) {
  try {
    // Get the current JWT secret from secure config
    let jwtSecret: string;
    try {
      jwtSecret = await secureConfig.getJWTSecret();
    } catch (error) {
      // Fallback to environment variables if AWS secrets fail
      // Use secure JWT configuration - no fallbacks
      try {
        const { getJWTSecretSync } = require('./services/secure-jwt-config');
        jwtSecret = getJWTSecretSync();
      } catch (error) {
        console.error('[ONE-CLICK-VERIFICATION] Failed to get secure JWT secret:', error);
        throw new Error('JWT Secret not available - verification system cannot start');
      }
    }

    // Verify the token
    let decoded;
    try {
      decoded = jwt.verify(token, jwtSecret) as { userId: number, purpose: string };
    } catch (err) {
      console.error('Token verification error:', err);
      console.error('JWT Secret hash for debugging:', jwtSecret.substring(0, 8) + '...');
      return res.status(400).send(`
        <html>
          <body>
            <h1>Verification Failed</h1>
            <p>Invalid or expired verification token.</p>
            <p><a href="/">Return to homepage</a></p>
          </body>
        </html>
      `);
    }
    
    // Check token purpose
    if (decoded.purpose !== 'email_verification') {
      return res.status(400).send(`
        <html>
          <body>
            <h1>Verification Failed</h1>
            <p>Invalid token purpose.</p>
            <p><a href="/">Return to homepage</a></p>
          </body>
        </html>
      `);
    }
    
    const userId = decoded.userId;
    
    // Get the user from storage
    const user = await storage.getUserById(userId);
    if (!user) {
      return res.status(404).send(`
        <html>
          <body>
            <h1>Verification Failed</h1>
            <p>User not found.</p>
            <p><a href="/">Return to homepage</a></p>
          </body>
        </html>
      `);
    }
    
    // Update user's email verification status
    console.log('Verifying email for user ID:', userId);
    await storage.updateUser(userId, { emailVerified: true });
    
    // Session will be updated automatically on next request when user data is refreshed
    
    // Return simple success HTML page with login link
    res.send(`
      <html>
        <head>
          <style>
            body {
              font-family: Arial, sans-serif;
              line-height: 1.6;
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
              text-align: center;
            }
            .success-container {
              background-color: #f0f8ff;
              border-radius: 8px;
              padding: 20px;
              margin-top: 30px;
              box-shadow: 0 4px 8px rgba(0,0,0,0.1);
            }
            h1 {
              color: #4CAF50;
            }
            .btn {
              display: inline-block;
              background-color: #4CAF50;
              color: white;
              padding: 12px 20px;
              text-align: center;
              text-decoration: none;
              font-size: 16px;
              border-radius: 4px;
              margin-top: 20px;
              font-weight: bold;
            }
          </style>
        </head>
        <body>
          <div class="success-container">
            <h1>Email Verified Successfully!</h1>
            <p>Thank you for verifying your email address. Your account is now fully activated.</p>
            <p>You can now access all features of Botli.</p>
            <a href="/login" class="btn">Log In to Your Account</a>
          </div>
        </body>
      </html>
    `);
  } catch (error) {
    console.error('Error in one-click verification:', error);
    res.status(500).send(`
      <html>
        <body>
          <h1>Verification Error</h1>
          <p>An unexpected error occurred during verification.</p>
          <p>Error details: ${error instanceof Error ? error.message : 'Unknown error'}</p>
          <p><a href="/">Return to homepage</a></p>
        </body>
      </html>
    `);
  }
}