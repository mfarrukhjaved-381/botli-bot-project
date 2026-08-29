/**
 * Direct Password Reset Router
 * 
 * This is a simplified version of the password reset functionality
 * that directly uses nodemailer with Gmail credentials.
 */
import { Router } from 'express';
import nodemailer from 'nodemailer';
import jwt from 'jsonwebtoken';
import { db } from '../db';
import { users } from '@shared/schema';
import { eq } from 'drizzle-orm';
import { z } from 'zod';

const router = Router();

// Import secure JWT configuration
import { getJWTSecretSync } from '../services/secure-jwt-config';

// Request schema for email validation
const requestSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
});

// Request schema for password reset
const resetSchema = z.object({
  token: z.string().min(10, 'Invalid token'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

/**
 * Request a password reset
 */
router.post('/request', async (req, res) => {
  try {
    // Validate request
    const validatedData = requestSchema.safeParse(req.body);
    if (!validatedData.success) {
      return res.status(400).json({ 
        message: validatedData.error.errors[0].message
      });
    }

    const { email } = validatedData.data;
    
    // Find user by email
    const user = await db.query.users.findFirst({
      where: eq(users.email, email),
    });

    // If user not found, still return success for security
    if (!user) {
      console.log(`[Password Reset] No user found with email: ${email}`);
      return res.json({
        message: "If your email is registered, you will receive a password reset link shortly."
      });
    }

    const baseUrl = req.headers.origin || process.env.FRONTEND_URL || `https://${req.headers.host}`;
    console.log(`Attempting to send password reset email to ${email} with base URL: ${baseUrl}`);

    // Generate reset token
    const token = jwt.sign(
      { userId: user.id, purpose: 'password_reset' },
      getJWTSecretSync(),
      { expiresIn: '1h' }
    );

    // Create reset URL using the baseUrl from above
    const resetUrl = `${baseUrl}/reset-password?token=${token}`;

    // Get email credentials
    const emailUser = process.env.EMAIL_USER;
    const emailPass = process.env.EMAIL_PASS;

    if (!emailUser || !emailPass) {
      return res.status(500).json({
        message: "Unable to send password reset email due to missing email configuration."
      });
    }

    // Create a transporter with Gmail
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 587,
      secure: false,
      auth: {
        user: emailUser,
        pass: emailPass
      }
    });

    // Prepare email
    const mailOptions = {
      from: `"Botli Password Reset" <${emailUser}>`,
      to: email,
      subject: 'Reset Your Botli Password',
      text: `Hello,\n\nYou recently requested to reset your password for your Botli account. Click the link below to reset it:\n\n${resetUrl}\n\nThis link will expire in 1 hour.\n\nIf you did not request a password reset, please ignore this email or contact support if you have concerns.\n\nThanks,\nThe Botli Team`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Reset Your Botli Password</h2>
          <p>Hello,</p>
          <p>You recently requested to reset your password for your Botli account. Click the button below to reset it:</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${resetUrl}" style="background-color: #4CAF50; color: white; padding: 12px 20px; text-decoration: none; border-radius: 4px; font-weight: bold;">Reset Password</a>
          </div>
          <p>Alternatively, you can copy and paste the following link into your browser:</p>
          <p style="word-break: break-all; color: #666;">${resetUrl}</p>
          <p>This link will expire in 1 hour.</p>
          <p>If you did not request a password reset, please ignore this email or contact support if you have concerns.</p>
          <p>Thanks,<br>The Botli Team</p>
        </div>
      `
    };

    // Send email
    const info = await transporter.sendMail(mailOptions);
    console.log("Password reset email sent successfully to", email);
    
    // For development, provide reset link and preview URL
    let resetLink = null;
    let previewUrl = null;
    
    if (process.env.NODE_ENV !== 'production') {
      resetLink = resetUrl;
      console.log("==== PASSWORD RESET INFORMATION ====");
      console.log("Email:", email);
      console.log("Reset link:", resetUrl);
      console.log("====================================");
    }

    return res.status(200).json({
      message: "If your email is registered, you will receive a password reset link shortly.",
      ...(resetLink ? { resetLink } : {}),
      ...(previewUrl ? { previewUrl } : {})
    });
  } catch (error) {
    console.error("[Password Reset] Error:", error);
    return res.status(500).json({
      message: "Error sending password reset email. Please try again later."
    });
  }
});

/**
 * Reset password with token
 */
router.post('/reset', async (req, res) => {
  try {
    // Validate request
    const validatedData = resetSchema.safeParse(req.body);
    if (!validatedData.success) {
      return res.status(400).json({
        message: validatedData.error.errors[0].message
      });
    }

    const { token, password } = validatedData.data;

    // Verify token
    let decoded;
    try {
      decoded = jwt.verify(token, getJWTSecretSync()) as { userId: number, purpose: string };
    } catch (error) {
      return res.status(400).json({
        message: "Invalid or expired token. Please request a new password reset link."
      });
    }

    // Check token purpose
    if (decoded.purpose !== 'password_reset') {
      return res.status(400).json({
        message: "Invalid token type. Please request a new password reset link."
      });
    }

    // Find user
    const user = await db.query.users.findFirst({
      where: eq(users.id, decoded.userId),
    });

    if (!user) {
      return res.status(404).json({
        message: "User not found. Please request a new password reset link."
      });
    }

    // Import bcrypt for password hashing
    const bcrypt = require('bcryptjs');
    
    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Update user password
    await db.update(users).set({
      password: hashedPassword
    }).where(eq(users.id, decoded.userId));

    return res.status(200).json({
      message: "Password updated successfully. You can now log in with your new password."
    });
  } catch (error) {
    console.error("[Password Reset] Error resetting password:", error);
    return res.status(500).json({
      message: "Error resetting password. Please try again later."
    });
  }
});

export default router;