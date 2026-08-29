/**
 * Email Verification System with 6-Digit Visual Code
 * Based on the successful admin 2FA email system
 */

import { randomBytes } from 'crypto';
import { db } from '../db';
import { emailVerificationTokens, InsertEmailVerificationToken } from '@shared/schema';
import { eq, and, gte, sql } from 'drizzle-orm';
import { sendVerificationCodeByEmail } from './two-factor';

/**
 * Generate a random 6-digit code for email verification
 */
export function generateEmailVerificationCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * Store email verification token in database
 */
export async function storeEmailVerificationToken(
  userId: number, 
  code: string, 
  expirationMinutes: number = 30
): Promise<void> {
  const expiresAt = new Date(Date.now() + expirationMinutes * 60 * 1000);
  
  await db.insert(emailVerificationTokens).values({
    userId,
    token: code,
    expiresAt,
    createdAt: new Date(),
    used: false
  });
}

/**
 * Verify email verification token from database
 */
export async function verifyEmailVerificationToken(userId: number, code: string): Promise<boolean> {
  try {
    const tokens = await db
      .select()
      .from(emailVerificationTokens)
      .where(
        and(
          eq(emailVerificationTokens.userId, userId),
          eq(emailVerificationTokens.token, code),
          gte(emailVerificationTokens.expiresAt, new Date()),
          eq(emailVerificationTokens.used, false)
        )
      );

    if (tokens.length === 0) {
      return false;
    }

    // Mark token as used
    await db
      .update(emailVerificationTokens)
      .set({ used: true })
      .where(eq(emailVerificationTokens.id, tokens[0].id));

    return true;
  } catch (error) {
    console.error('Error verifying email verification token:', error);
    return false;
  }
}

/**
 * Send email verification code to user (similar to 2FA but for new user verification)
 */
export async function sendEmailVerificationCode(email: string, code: string): Promise<boolean> {
  try {
    console.log(`===============================================`);
    console.log(`[EMAIL VERIFICATION] Sending verification code to ${email}`);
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
      subject: 'Welcome to Botli - Verify Your Email',
      text: `Welcome to Botli!\n\nYour email verification code is: ${code}\n\nEnter this code to complete your registration.\n\nThis code will expire in 30 minutes.\n\nThanks,\nThe Botli Team`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Welcome to Botli!</h2>
          <p>Hello,</p>
          <p>Thank you for registering with Botli. Please verify your email address by entering the code below:</p>
          
          <div style="text-align: center; margin: 30px 0; background-color: #f5f5f5; padding: 15px; border-radius: 4px; font-family: monospace; font-size: 24px; letter-spacing: 5px;">
            ${code}
          </div>
          
          <p>Enter this code in the verification form to complete your registration.</p>
          <p>This code will expire in 30 minutes.</p>
          <p>If you did not create a Botli account, please ignore this email.</p>
          <p>Thanks,<br>The Botli Team</p>
        </div>
      `
    };
    
    // Send the email
    await transporter.sendMail(mailOptions);
    
    console.log(`[EMAIL VERIFICATION] Verification code email sent successfully to ${email}`);
    return true;
  } catch (error) {
    console.error(`[EMAIL VERIFICATION] Error sending verification code email:`, error);
    return false;
  }
}

/**
 * Cleanup expired email verification tokens
 */
export async function cleanupExpiredEmailVerificationTokens(): Promise<void> {
  try {
    await db
      .delete(emailVerificationTokens)
      .where(
        sql`${emailVerificationTokens.expiresAt} < ${new Date()}`
      );
  } catch (error) {
    console.error('Error cleaning up expired email verification tokens:', error);
  }
}