import speakeasy from 'speakeasy';
import { randomBytes } from 'crypto';
import { db } from '../db';
import { twoFactorVerificationTokens, InsertTwoFactorToken } from '@shared/schema';
import { eq, and, gte, sql } from 'drizzle-orm';

/**
 * Generate a random 6-digit code for 2FA verification
 */
export function generateVerificationCode(): string {
  // Generate a 6-digit code
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * Generate a TOTP secret for authenticator apps
 */
export function generateAuthenticatorSecret(): { secret: string, otpauth_url: string } {
  // Generate a proper secret with Botli branding for the authenticator app
  const secretResult = speakeasy.generateSecret({
    name: 'Botli:TradingAccount', // Format: issuer:accountName as recommended for best compatibility
    length: 20,
  });
  
  // Always construct the otpauth URL manually to ensure consistency and correctness
  // Format: otpauth://totp/ISSUER:ACCOUNT?secret=SECRET&issuer=ISSUER
  const account = 'TradingAccount';
  const issuer = 'Botli';
  const secret = secretResult.base32;
  
  // Create a properly formatted otpauth URL for QR code generation
  const otpauthUrl = `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}`;
  
  console.log('Generated otpauth URL successfully:', otpauthUrl);
  
  // Override the generated URL with our manually crafted one
  secretResult.otpauth_url = otpauthUrl;
  
  return {
    secret: secretResult.base32,
    otpauth_url: secretResult.otpauth_url
  };
}

/**
 * Verify a code against a TOTP secret
 */
export function verifyAuthenticatorCode(secret: string, token: string): boolean {
  return speakeasy.totp.verify({
    secret,
    encoding: 'base32',
    token,
    window: 2, // Allow 2 time steps (±1 minute) in case of clock skew
  });
}

/**
 * Store a 2FA verification token in the database with expiration
 * @param userId User ID
 * @param token Verification token
 * @param expiresInMinutes Token expiration in minutes
 * @returns Stored token info
 */
export async function storeVerificationToken(userId: number, token: string, expiresInMinutes: number = 10) {
  try {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + expiresInMinutes * 60 * 1000);
    
    // Create token record
    const tokenData: InsertTwoFactorToken = {
      userId,
      token,
      expiresAt
    };
    
    // Store in database
    const result = await db.insert(twoFactorVerificationTokens).values(tokenData).returning();
    
    if (result && result.length > 0) {
      console.log(`2FA token stored for user ${userId}, expires at ${expiresAt}`);
      return result[0];
    } else {
      throw new Error('Failed to store 2FA token');
    }
  } catch (error) {
    console.error('Error storing 2FA token:', error);
    throw error;
  }
}

/**
 * Verify a 2FA token from the database
 * @param userId User ID
 * @param token Verification token
 * @returns True if token is valid and not expired
 */
export async function verifyDatabaseToken(userId: number, token: string): Promise<boolean> {
  try {
    // Get the token from database
    const now = new Date();
    
    // Clean up expired tokens first
    await cleanupExpiredTokens();
    
    // Find valid token
    const result = await db.select()
      .from(twoFactorVerificationTokens)
      .where(
        and(
          eq(twoFactorVerificationTokens.userId, userId),
          eq(twoFactorVerificationTokens.token, token),
          eq(sql`${twoFactorVerificationTokens.used}`, false),
          gte(twoFactorVerificationTokens.expiresAt, now)
        )
      );
    
    if (result && result.length > 0) {
      // Mark token as used
      await db.update(twoFactorVerificationTokens)
        .set({ used: true })
        .where(eq(twoFactorVerificationTokens.id, result[0].id));
      
      console.log(`2FA token verified successfully for user ${userId}`);
      return true;
    }
    
    console.log(`Invalid or expired 2FA token for user ${userId}`);
    return false;
  } catch (error) {
    console.error('Error verifying 2FA token:', error);
    return false;
  }
}

/**
 * Clean up expired tokens
 * This removes old tokens that have expired or been used
 */
export async function cleanupExpiredTokens(): Promise<void> {
  try {
    const now = new Date();
    
    // Delete expired tokens 
    await db.delete(twoFactorVerificationTokens)
      .where(
        sql`${twoFactorVerificationTokens.expiresAt} < ${now} OR ${sql`${twoFactorVerificationTokens.used}`} = true`
      );
  } catch (error) {
    console.error('Error cleaning up expired tokens:', error);
  }
}

/**
 * Send verification code via email
 * Uses the actual email service to send verification codes
 */
export async function sendVerificationCodeByEmail(email: string, code: string): Promise<void> {
  try {
    console.log(`===============================================`);
    console.log(`[2FA] Sending verification code to ${email}`);
    console.log(`Verification code: ${code}`);
    console.log(`===============================================`);
    
    // Import the nodemailer module directly
    const nodemailer = await import('nodemailer');
    const { createTransporter } = await import('../services/email-fixed');
    
    // Get the transporter
    const transporter = await createTransporter();
    
    // Create an email with a simple, clear format for the verification code
    const mailOptions = {
      from: process.env.EMAIL_FROM || '"Botli Team" <verification@botli.io>',
      to: email,
      subject: 'Your Botli 2FA Verification Code',
      text: `Your Botli verification code is: ${code}\n\nThis code will expire after use.\n\nIf you did not request this code, please ignore this email.\n\nThanks,\nThe Botli Team`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Your Botli Verification Code</h2>
          <p>Hello,</p>
          <p>You requested a verification code for two-factor authentication. Here is your code:</p>
          
          <div style="text-align: center; margin: 30px 0; background-color: #f5f5f5; padding: 15px; border-radius: 4px; font-family: monospace; font-size: 24px; letter-spacing: 5px;">
            ${code}
          </div>
          
          <p>This code will expire after use.</p>
          <p>If you did not request this code, please ignore this email.</p>
          <p>Thanks,<br>The Botli Team</p>
        </div>
      `
    };
    
    // Send the email
    await transporter.sendMail(mailOptions);
    
    console.log(`[2FA] Verification code email sent successfully to ${email}`);
  } catch (error) {
    console.error(`[2FA] Error sending verification code email:`, error);
    // Don't throw, as this would break the authentication flow
  }
}

/**
 * Send verification code via SMS
 * For development purposes, just logs the code to console.
 * In production, this would use a service like Twilio
 * 
 * IMPORTANT: In a development/demo environment, the code is only logged to the console
 * and not actually sent via SMS. In production, this would use a real SMS service.
 */
export function sendVerificationCodeBySMS(phoneNumber: string, code: string): void {
  try {
    // In a real implementation, you would send an SMS here using Twilio or similar
    console.log(`===============================================`);
    console.log(`[DEVELOPMENT MODE] [2FA SMS to ${phoneNumber}]`);
    console.log(`YOUR VERIFICATION CODE IS: ${code}`);
    console.log(`===============================================`);
    
    // TODO: Implement actual SMS sending using Twilio or similar
    // For now, returning without error for testing
    
    // Twilio implementation would go here if API key was available
    /* 
    if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
      const client = require('twilio')(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
      return client.messages.create({
        body: `Your Botli verification code is: ${code}`,
        from: process.env.TWILIO_PHONE_NUMBER,
        to: phoneNumber
      });
    }
    */
  } catch (error) {
    console.error('Error sending SMS verification code:', error);
    // Don't throw error to prevent breaking the flow
  }
}

/**
 * Generate a random token
 * Used for email verification, password reset, etc.
 */
export function generateToken(): string {
  return randomBytes(32).toString('hex');
}