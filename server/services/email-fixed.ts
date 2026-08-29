import nodemailer from 'nodemailer';
import jwt from 'jsonwebtoken';
import { User } from '../../shared/schema';
import crypto from 'crypto';
import { secureConfig } from './secure-config';
import { getJWTSecretSync } from './secure-jwt-config';

// Email verification token expires in 7 days
export const EMAIL_TOKEN_EXPIRY = '7d';

/**
 * Send email function for California billing notices
 */
export async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  try {
    const transporter = await createTransporter();
    
    const mailOptions = {
      from: process.env.EMAIL_USER || '',
      to,
      subject,
      html
    };
    
    await transporter.sendMail(mailOptions);
    console.log(`Email sent successfully to ${to}: ${subject}`);
    return true;
  } catch (error) {
    console.error('Failed to send email:', error);
    return false;
  }
}

/**
 * Create email transporter using encrypted credentials
 */
export async function createTransporter() {
  try {
    const emailConfig = await secureConfig.getEmailConfig();
    
    console.log('DEBUG - Using encrypted email credentials from AWS Secrets Manager');
    console.log('- User domain:', emailConfig.user?.split('@')[1] || 'unknown');
    
    return nodemailer.createTransport({
      host: emailConfig.host,
      port: emailConfig.port,
      secure: emailConfig.secure,
      auth: {
        user: emailConfig.user,
        pass: emailConfig.pass
      }
    });
  } catch (error) {
    console.error('Failed to create transporter with AWS credentials, using environment fallback');
    return nodemailer.createTransport({
      host: process.env.EMAIL_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.EMAIL_PORT || '587'),
      secure: process.env.EMAIL_SECURE === 'true',
      auth: {
        user: process.env.EMAIL_USER || '',
        pass: process.env.EMAIL_PASS || ''
      }
    });
  }
}

/**
 * Generate email verification token
 */
export function generateEmailVerificationToken(userId: number): string {
  return jwt.sign(
    { userId, purpose: 'email_verification' },
    getJWTSecretSync(),
    { expiresIn: EMAIL_TOKEN_EXPIRY }
  );
}

/**
 * Verify email verification token
 */
export function verifyEmailToken(token: string): any {
  try {
    const decoded = jwt.verify(token, getJWTSecretSync()) as any;
    if (decoded.purpose !== 'email_verification') {
      throw new Error('Invalid token purpose');
    }
    return decoded;
  } catch (error) {
    throw new Error('Invalid or expired token');
  }
}

/**
 * Send email verification
 */
export async function sendEmailVerification(user: User, verificationUrl: string): Promise<boolean> {
  try {
    const transporter = await createTransporter();
    const token = generateEmailVerificationToken(user.id);
    const fullUrl = `${verificationUrl}?token=${token}`;

    await transporter.sendMail({
      from: `"Botli Support" <support@botli.io>`,
      to: user.email,
      subject: 'Botli - Verify Your Email Address',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Welcome to Botli!</h2>
          <p>Please verify your email address to complete your registration.</p>
          <p><a href="${fullUrl}" style="background-color: #007bff; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Verify Email Address</a></p>
          <p>This verification link will expire in 7 days.</p>
        </div>
      `
    });

    return true;
  } catch (error) {
    console.error('Failed to send verification email:', error);
    return false;
  }
}

/**
 * Send password reset email
 */
export async function sendPasswordResetEmail(email: string, resetUrl: string): Promise<boolean> {
  try {
    const transporter = await createTransporter();
    const token = jwt.sign({ email, purpose: 'password_reset' }, JWT_SECRET, { expiresIn: '1h' });
    const fullUrl = `${resetUrl}?token=${token}`;

    await transporter.sendMail({
      from: `"Botli Support" <support@botli.io>`,
      to: email,
      subject: 'Botli - Password Reset Request',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Password Reset Request</h2>
          <p>You requested a password reset for your Botli account.</p>
          <p><a href="${fullUrl}" style="background-color: #dc3545; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Reset Password</a></p>
          <p>This reset link will expire in 1 hour.</p>
        </div>
      `
    });

    return true;
  } catch (error) {
    console.error('Failed to send password reset email:', error);
    return false;
  }
}

/**
 * Send verification email (alias for backward compatibility)
 */
export async function sendVerificationEmail(user: any, baseUrl: string) {
  const verificationUrl = `${baseUrl}/verify-email`;
  const result = await sendEmailVerification(user, verificationUrl);
  return { success: result };
}

/**
 * Send incident notification email
 */
export async function sendIncidentNotification(to: string, incident: any): Promise<boolean> {
  return sendEmail(to, `Security Incident Alert: ${incident.type}`, `
    <h2>Security Incident Detected</h2>
    <p><strong>Type:</strong> ${incident.type}</p>
    <p><strong>Severity:</strong> ${incident.severity}</p>
    <p><strong>Time:</strong> ${incident.timestamp}</p>
    <p><strong>Details:</strong> ${incident.details}</p>
  `);
}

/**
 * Send escalation notification email
 */
export async function sendEscalationNotification(to: string, incident: any): Promise<boolean> {
  return sendEmail(to, `Escalated Security Incident: ${incident.type}`, `
    <h2>Security Incident Escalated</h2>
    <p><strong>Type:</strong> ${incident.type}</p>
    <p><strong>Severity:</strong> ${incident.severity}</p>
    <p><strong>Time:</strong> ${incident.timestamp}</p>
    <p><strong>Details:</strong> ${incident.details}</p>
    <p><strong>Escalated by:</strong> ${incident.escalatedBy}</p>
  `);
}

/**
 * Send resolution notification email
 */
export async function sendResolutionNotification(to: string, incident: any): Promise<boolean> {
  return sendEmail(to, `Security Incident Resolved: ${incident.type}`, `
    <h2>Security Incident Resolved</h2>
    <p><strong>Type:</strong> ${incident.type}</p>
    <p><strong>Resolved at:</strong> ${incident.resolvedAt}</p>
    <p><strong>Resolution:</strong> ${incident.resolution}</p>
    <p><strong>Resolved by:</strong> ${incident.resolvedBy}</p>
  `);
}