import { Router } from 'express';
import { db } from '../db';
import * as schema from '@shared/schema';
import { users, User } from '@shared/schema';
import { eq } from 'drizzle-orm';
import crypto from 'crypto';
import { log } from '../vite';
import jwt from 'jsonwebtoken';
import * as emailService from '../services/email-fixed';

const router = Router();

// JWT tokens for password reset will be verified directly
// This is more secure than storing in memory or db
// and leverages the existing email verification system

// Endpoint to request password reset
router.post('/request-reset', async (req, res) => {
  try {
    const { email } = req.body;
    
    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }
    
    // Check if user exists
    const user = await db.query.users.findFirst({
      where: eq(users.email, email),
    });
    
    if (!user) {
      // For security reasons, always return success even if email doesn't exist
      return res.status(200).json({ 
        message: 'If your email is registered, you will receive a password reset link shortly.' 
      });
    }
    
    // Get the actual application URL from request
    const host = req.get('host');
    const protocol = req.protocol || 'https';
    const appBaseUrl = process.env.BASE_URL || `${protocol}://${host}`;
    
    // Debug environment variables before sending
    console.log('==== ENVIRONMENT CHECK BEFORE SENDING EMAIL ====');
    console.log(`EMAIL_HOST: ${process.env.EMAIL_HOST?.substring(0, 5)}...`);
    console.log(`EMAIL_PORT: ${process.env.EMAIL_PORT}`);
    console.log(`EMAIL_USER exists: ${Boolean(process.env.EMAIL_USER)}`);
    console.log(`EMAIL_PASS exists: ${Boolean(process.env.EMAIL_PASS)}`);
    console.log(`EMAIL_FROM exists: ${Boolean(process.env.EMAIL_FROM)}`);
    console.log(`NODE_ENV: ${process.env.NODE_ENV || 'not set'}`);
    console.log('=============================================');

    console.log(`Attempting to send password reset email to ${email} with base URL: ${appBaseUrl}`);
    
    // Send email with reset link using the existing email service
    const emailResult = await emailService.sendPasswordResetEmail(user, appBaseUrl);
    
    // Log success/failure of email sending
    if (emailResult.success) {
      console.log(`Password reset email sent successfully to ${email}`);
      
      // In development mode, additional info for testing
      if (emailResult.previewUrl) {
        console.log(`Password reset email preview: ${emailResult.previewUrl}`);
        log(`[Password Reset] Email preview: ${emailResult.previewUrl}`);
      }
    } else {
      console.error(`Failed to send password reset email to ${email}`);
      // Log any error information that was returned
      if (emailResult.error) {
        console.error(`Email error details: ${emailResult.error}`);
      }
    }
    
    // Also log to the vite log for UI display (useful for development)
    log(`[Password Reset] Reset link sent to ${email}`);
    
    // For security reasons, don't confirm whether user exists or not
    // But in development mode, include extra info for testing
    const isDevelopment = process.env.NODE_ENV !== 'production';
    
    if (isDevelopment) {
      // Generate JWT token for displaying in dev mode UI
      // Similar format to what the email service uses
      const token = jwt.sign(
        { userId: user.id, purpose: 'password_reset' },
        emailService.JWT_SECRET,
        { expiresIn: '1h' }
      );
      
      // Create full reset link with proper host for dev display
      const resetLink = `${appBaseUrl}/reset-password?token=${token}`;
      
      // Log prominently for development/testing
      console.log(`\n\n==== PASSWORD RESET INFORMATION ====`);
      console.log(`Email: ${email}`);
      console.log(`Reset link: ${resetLink}`);
      console.log(`====================================\n\n`);
      
      res.status(200).json({ 
        message: 'If your email is registered, you will receive a password reset link shortly.',
        // Include the reset information for development/testing purposes only
        dev: {
          resetLink,
          token,
          email,
          previewUrl: emailResult.previewUrl
        }
      });
    } else {
      res.status(200).json({ 
        message: 'If your email is registered, you will receive a password reset link shortly.' 
      });
    }
  } catch (error) {
    console.error('Password reset request error:', error);
    res.status(500).json({ message: 'Failed to process password reset request' });
  }
});

// Endpoint to verify token
router.get('/verify-token/:token', (req, res) => {
  const { token } = req.params;
  
  try {
    // Verify the JWT token
    const decoded = jwt.verify(token, emailService.JWT_SECRET) as { userId: number, purpose: string };
    
    // Check if the token is specifically for password reset
    if (decoded.purpose !== 'password_reset') {
      return res.status(400).json({ valid: false, message: 'Invalid token purpose' });
    }
    
    // Now get the user to return their email
    db.query.users.findFirst({
      where: eq(users.id, decoded.userId),
    }).then((user: User | undefined) => {
      if (!user) {
        return res.status(400).json({ valid: false, message: 'User not found' });
      }
      
      res.status(200).json({ valid: true, email: user.email });
    });
  } catch (error) {
    console.error('Token verification error:', error);
    return res.status(400).json({ valid: false, message: 'Invalid or expired token' });
  }
});

// Endpoint to reset password
router.post('/reset-password', async (req, res) => {
  try {
    const { token, password } = req.body;
    
    if (!token || !password) {
      return res.status(400).json({ message: 'Token and password are required' });
    }
    
    try {
      // Verify the JWT token
      const decoded = jwt.verify(token, emailService.JWT_SECRET) as { userId: number, purpose: string };
      
      // Check if the token is specifically for password reset
      if (decoded.purpose !== 'password_reset') {
        return res.status(400).json({ message: 'Invalid token purpose' });
      }
      
      // Hash the new password
      const salt = crypto.randomBytes(16).toString('hex');
      const hashedPassword = Buffer.from(
        await crypto.scryptSync(password, salt, 64)
      ).toString('hex') + '.' + salt;
      
      // Update the user's password
      const result = await db.update(users)
        .set({ password: hashedPassword })
        .where(eq(users.id, decoded.userId));
      
      if (result.count === 0) {
        return res.status(400).json({ message: 'User not found' });
      }
      
      res.status(200).json({ message: 'Password has been reset successfully' });
      
    } catch (error) {
      console.error('Token verification error:', error);
      return res.status(400).json({ message: 'Invalid or expired token' });
    }
  } catch (error) {
    console.error('Password reset error:', error);
    res.status(500).json({ message: 'Failed to reset password' });
  }
});

export default router;