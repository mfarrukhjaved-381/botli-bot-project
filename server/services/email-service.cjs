/**
 * Email Service (CommonJS)
 * 
 * This module provides email functionality using nodemailer,
 * specifically designed for email verification.
 */

const nodemailer = require('nodemailer');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// Secret for signing JWT tokens
// Use JWT_SECRET if available, then EMAIL_SECRET_KEY, with fallback for development
const JWT_SECRET = process.env.JWT_SECRET || process.env.EMAIL_SECRET_KEY || 'mwrf mddb djul tidm';
console.log(`[EMAIL SERVICE CJS] Using JWT_SECRET: ${JWT_SECRET.substring(0, 3)}...`);
console.log(`[EMAIL SERVICE CJS] JWT_SECRET hash: ${crypto.createHash('sha256').update(JWT_SECRET).digest('hex').substring(0, 8)}`);

/**
 * Get the appropriate email configuration based on environment variables
 */
function getEmailConfig() {
  // Use Gmail configuration if available (preferred for production)
  if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
    // For Gmail, we need to use specific settings
    return {
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      },
      from: `"BINGBOT Team" <${process.env.EMAIL_USER}>`,
      isValid: true
    };
  }
  
  // If no valid email configuration, return invalid state
  return {
    isValid: false
  };
}

/**
 * Create a transporter based on available email configuration
 */
async function createTransporter() {
  try {
    // Log all available email config for debugging
    console.log('DEBUG - Email environment variables (CJS):', {
      user: process.env.EMAIL_USER ? `${process.env.EMAIL_USER.substring(0, 3)}...` : 'not set',
      pass: process.env.EMAIL_PASS ? 'is set (hidden)' : 'not set'
    });
    
    // Check for placeholder email credentials
    const hasPlaceholderCredentials = 
      process.env.EMAIL_USER === 'your-gmail-account@gmail.com' || 
      process.env.EMAIL_PASS === 'your-app-password';
    
    if (hasPlaceholderCredentials) {
      console.log('WARNING - Detected placeholder email credentials in configuration');
      console.log('WARNING - Email sending will be disabled until valid credentials are provided');
      
      // Create a dummy transport for development that logs messages but doesn't send
      return {
        sendMail: async (options) => {
          console.log('DISABLED EMAIL - Would have sent email:');
          console.log('DISABLED EMAIL - To:', options.to);
          console.log('DISABLED EMAIL - Subject:', options.subject);
          console.log('DISABLED EMAIL - Text content:', options.text?.substring(0, 100) + '...');
          
          // Return a mock response for the disabled email
          return {
            messageId: 'disabled-email-' + Date.now(),
            placeholderCredentials: true,
            envelope: { from: options.from, to: options.to }
          };
        }
      };
    }
    
    // Get the resolved email configuration
    const emailConfig = getEmailConfig();
    
    // Check if valid email config exists
    if (emailConfig.isValid) {
      console.log('DEBUG - Using Gmail SMTP service with actual credentials');
      
      // Create transporter with the resolved settings
      return nodemailer.createTransport({
        host: emailConfig.host,
        port: emailConfig.port,
        secure: emailConfig.secure,
        auth: emailConfig.auth,
        // Add debug logging for troubleshooting
        logger: true,
        debug: true
      });
    }
    
    // If no valid configuration is found, fall back to a simple JSON transport
    console.log('DEBUG - No valid email configuration found. Using JSON transport (emails will be logged but not sent)');
    return nodemailer.createTransport({
      jsonTransport: true
    });
  } catch (error) {
    console.error('Error creating email transporter:', error);
    throw error;
  }
}

/**
 * Send an email verification to a user
 */
async function sendVerificationEmail(email, token) {
  try {
    console.log('DEBUG - sendVerificationEmail called with email:', email);
    
    const transporter = await createTransporter();
    console.log('DEBUG - Transporter created successfully');
    
    // Get the base URL for creating verification links
    const currentReplitUrl = process.env.REPLIT_URL;
    console.log('DEBUG - Current Replit URL for verification:', currentReplitUrl);
    
    // Get the current domain from various sources
    const baseUrl = currentReplitUrl || process.env.BASE_URL || 'https://4398865c-498b-44f6-9553-504cec1cb7a4-00-10g9szfq8kf2l.janeway.replit.dev';
    console.log('DEBUG - Using base URL for verification:', baseUrl);
    
    // Create the verification URL using one-click endpoint (with properly formatted URL)
    // We need to use the direct route that's registered in routes.ts
    const verificationUrl = `${baseUrl}/api/email-verification/one-click?token=${encodeURIComponent(token)}`;
    console.log('DEBUG - Created verification URL:', verificationUrl);
    
    // Log verification instructions for debugging
    console.log('VERIFICATION INSTRUCTIONS:');
    console.log('1. Click the link in the email OR');
    console.log(`2. Manually go to ${baseUrl}/api/email-verification/one-click and enter token:`, token);
    
    // Get the email configuration
    const emailConfig = getEmailConfig();
    
    // Prepare email options
    const mailOptions = {
      from: emailConfig.isValid ? emailConfig.from : '"BINGBOT Team" <noreply@bingbot.com>',
      to: email,
      subject: 'Verify Your BINGBOT Account',
      text: `Hello,\n\nThank you for registering with BINGBOT!\n\nClick the link below to verify your email:\n\n${verificationUrl}\n\nOr use this verification token: ${token}\n\nThis link and token will expire in 7 days.\n\nIf you did not create an account, please ignore this email.\n\nThanks,\nThe BINGBOT Team`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Verify Your BINGBOT Account</h2>
          <p>Hello,</p>
          <p>Thank you for registering with BINGBOT! Click the button below to verify your email:</p>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${verificationUrl}" 
               style="background-color: #4CAF50; color: white; padding: 14px 28px; text-decoration: none; border-radius: 4px; font-weight: bold; font-size: 16px; display: inline-block;">
              Verify My Email
            </a>
          </div>
          
          <p>If the button doesn't work, you can copy and paste this link into your browser:</p>
          <div style="text-align: center; margin: 20px 0; background-color: #f5f5f5; padding: 15px; border-radius: 4px; font-family: monospace; font-size: 14px; word-break: break-all;">
            <a href="${verificationUrl}" style="color: #0066cc; text-decoration: underline;">
              ${verificationUrl}
            </a>
          </div>
          
          <p>This verification link will expire in 7 days.</p>
          <p>If you did not create an account, please ignore this email.</p>
          <p>Thanks,<br>The BINGBOT Team</p>
        </div>
      `
    };
    
    console.log('DEBUG - Mail options prepared:', {
      from: mailOptions.from,
      to: mailOptions.to,
      subject: mailOptions.subject
    });
    
    // Send email
    console.log('DEBUG - Sending email...');
    const info = await transporter.sendMail(mailOptions);
    console.log('DEBUG - Email sent successfully:', info.messageId);
    
    // Check if we're using placeholder credentials by looking for this property in the response
    const hasPlaceholderCredentials = 'placeholderCredentials' in info;
    
    // If placeholder credentials detected, return a special response
    if (hasPlaceholderCredentials) {
      console.log('WARNING - Using placeholder credentials - email not actually sent');
      return {
        success: true,
        previewUrl: 'EMAIL_DISABLED_PLACEHOLDER_CREDENTIALS',
        verificationRequired: true,
        placeholderCredentialsUsed: true,
        token: token, // Include token for testing without email
        message: "Email sending is disabled because placeholder credentials are being used. To complete email verification, setup real credentials."
      };
    }
    
    let previewUrl;
    // Check which mode we're running in
    if (process.env.NODE_ENV === 'production') {
      // In production mode - no preview URL, just send the actual email
      console.log('PRODUCTION MODE - Verification email sent to real inbox:', email);
      console.log('PRODUCTION MODE - Message ID:', info.messageId);
      // Don't set a preview URL in production mode
    } else {
      // In development mode
      console.log('DEVELOPMENT MODE - Verification email sent to:', email);
      
      // Check if we have a test URL from Ethereal (only if we're using Ethereal)
      if (typeof nodemailer.getTestMessageUrl === 'function') {
        const testUrl = nodemailer.getTestMessageUrl(info);
        
        if (typeof testUrl === 'string') {
          // We're using Ethereal
          previewUrl = testUrl;
          console.log('DEBUG - Verification email preview URL (Ethereal):', previewUrl);
        }
      } else if (process.env.EMAIL_HOST === 'smtp.gmail.com') {
        // For Gmail, we can't get a preview URL, so we'll create a fake one for development
        console.log('DEBUG - Using Gmail SMTP, no preview URL available.');
        console.log('DEBUG - Verification email has been sent to:', email);
        console.log('DEBUG - Message ID:', info.messageId);
        
        // Set a development mode message
        previewUrl = 'GMAIL_EMAIL_SENT';
      }
    }
    
    return { 
      success: true, 
      previewUrl,
      verificationRequired: true
    };
  } catch (error) {
    console.error('Failed to send verification email:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('ERROR DETAILS:', errorMessage);
    return { 
      success: false,
      error: errorMessage
    };
  }
}

/**
 * Send a password reset email to a user
 */
async function sendPasswordResetEmail(email, token) {
  try {
    console.log('DEBUG - sendPasswordResetEmail called with email:', email);
    
    const transporter = await createTransporter();
    console.log('DEBUG - Transporter created successfully');
    
    // Get the base URL for creating reset links
    const baseUrl = process.env.REPLIT_URL || 'https://42976982-86e3-4f97-8e25-1d9d2ff5253f-00-swqsaugdv8hf.spock.replit.dev';
    
    // Create the reset password URL
    const resetUrl = `${baseUrl}/reset-password?token=${token}`;
    console.log('DEBUG - Created reset URL:', resetUrl);
    
    // Get the email configuration
    const emailConfig = getEmailConfig();
    
    // Prepare email options
    const mailOptions = {
      from: emailConfig.isValid ? emailConfig.from : '"BINGBOT Team" <noreply@bingbot.com>',
      to: email,
      subject: 'Reset Your BINGBOT Password',
      text: `Hello,\n\nYou requested to reset your BINGBOT password.\n\nClick the link below to reset your password:\n\n${resetUrl}\n\nThis link will expire in 1 hour.\n\nIf you did not request a password reset, please ignore this email.\n\nThanks,\nThe BINGBOT Team`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Reset Your BINGBOT Password</h2>
          <p>Hello,</p>
          <p>You requested to reset your BINGBOT password. Click the button below to reset your password:</p>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${resetUrl}" 
               style="background-color: #4CAF50; color: white; padding: 14px 28px; text-decoration: none; border-radius: 4px; font-weight: bold; font-size: 16px; display: inline-block;">
              Reset My Password
            </a>
          </div>
          
          <p>If the button doesn't work, you can copy and paste this link into your browser:</p>
          <div style="text-align: center; margin: 20px 0; background-color: #f5f5f5; padding: 15px; border-radius: 4px; font-family: monospace; font-size: 14px; word-break: break-all;">
            <a href="${resetUrl}" style="color: #0066cc; text-decoration: underline;">
              ${resetUrl}
            </a>
          </div>
          
          <p>This reset link will expire in 1 hour.</p>
          <p>If you did not request a password reset, please ignore this email.</p>
          <p>Thanks,<br>The BINGBOT Team</p>
        </div>
      `
    };
    
    // Send email
    console.log('DEBUG - Sending password reset email...');
    const info = await transporter.sendMail(mailOptions);
    console.log('DEBUG - Password reset email sent successfully:', info.messageId);
    
    // Check if we're using placeholder credentials
    const hasPlaceholderCredentials = 'placeholderCredentials' in info;
    
    if (hasPlaceholderCredentials) {
      console.log('WARNING - Using placeholder credentials - password reset email not actually sent');
      return {
        success: true,
        previewUrl: 'EMAIL_DISABLED_PLACEHOLDER_CREDENTIALS',
        placeholderCredentialsUsed: true,
        token: token, // Include token for testing without email
        message: "Email sending is disabled because placeholder credentials are being used."
      };
    }
    
    let previewUrl;
    // Check which mode we're running in
    if (process.env.NODE_ENV === 'production') {
      console.log('PRODUCTION MODE - Password reset email sent to real inbox:', email);
    } else {
      // Try to get preview URL for development testing
      if (typeof nodemailer.getTestMessageUrl === 'function') {
        const testUrl = nodemailer.getTestMessageUrl(info);
        if (typeof testUrl === 'string') {
          previewUrl = testUrl;
        }
      } else if (emailConfig.host === 'smtp.gmail.com') {
        previewUrl = 'GMAIL_EMAIL_SENT';
      }
    }
    
    return {
      success: true,
      previewUrl
    };
  } catch (error) {
    console.error('Failed to send password reset email:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Send a test email (for verifying email configuration)
 */
async function sendTestEmail(recipient) {
  try {
    console.log('DEBUG - sendTestEmail called with recipient:', recipient);
    
    const transporter = await createTransporter();
    console.log('DEBUG - Transporter created successfully');
    
    // Get the email configuration
    const emailConfig = getEmailConfig();
    
    // Prepare email options
    const mailOptions = {
      from: emailConfig.isValid ? emailConfig.from : '"BINGBOT Team" <noreply@bingbot.com>',
      to: recipient,
      subject: 'BINGBOT Email Test',
      text: `Hello,\n\nThis is a test email from BINGBOT.\n\nIf you received this email, it means your email configuration is working correctly.\n\nThanks,\nThe BINGBOT Team`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">BINGBOT Email Test</h2>
          <p>Hello,</p>
          <p>This is a test email from BINGBOT.</p>
          <p>If you received this email, it means your email configuration is working correctly.</p>
          <p>Thanks,<br>The BINGBOT Team</p>
        </div>
      `
    };
    
    // Send email
    console.log('DEBUG - Sending test email...');
    const info = await transporter.sendMail(mailOptions);
    console.log('DEBUG - Test email sent successfully:', info.messageId);
    
    // Check if we're using placeholder credentials
    const hasPlaceholderCredentials = 'placeholderCredentials' in info;
    
    if (hasPlaceholderCredentials) {
      return {
        success: true,
        previewUrl: 'EMAIL_DISABLED_PLACEHOLDER_CREDENTIALS',
        placeholderCredentialsUsed: true,
        message: "Email sending is disabled because placeholder credentials are being used."
      };
    }
    
    let previewUrl;
    // Try to get preview URL for development testing
    if (typeof nodemailer.getTestMessageUrl === 'function') {
      const testUrl = nodemailer.getTestMessageUrl(info);
      if (typeof testUrl === 'string') {
        previewUrl = testUrl;
      }
    } else if (emailConfig.host === 'smtp.gmail.com') {
      previewUrl = 'GMAIL_EMAIL_SENT';
    }
    
    return {
      success: true,
      previewUrl
    };
  } catch (error) {
    console.error('Failed to send test email:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// Export all the email-related functions
module.exports = {
  getEmailConfig,
  createTransporter,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendTestEmail,
  JWT_SECRET
};