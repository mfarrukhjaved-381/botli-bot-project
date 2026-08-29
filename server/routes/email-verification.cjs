/**
 * Email Verification Routes (CommonJS)
 * 
 * This module provides routes for email verification functionality,
 * implementing both a standard verification flow and an enhanced one-click flow.
 */

const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const pg = require('pg');
const { Pool } = pg;

// Initialize database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

// Secret for JWT tokens - must match the one in email.ts
const JWT_SECRET = process.env.JWT_SECRET || process.env.EMAIL_SECRET_KEY || 'mwrf mddb djul tidm';

// Import the email service (also CommonJS format)
const emailService = require('../services/email-service.cjs');

// ==========================================
// Routes for email verification functionality
// ==========================================

/**
 * Request a new verification email
 * POST /api/email-verification/request
 */
router.post('/request', async (req, res) => {
  try {
    const { email } = req.body;
    
    if (!email) {
      return res.status(400).json({ 
        success: false, 
        error: 'Email is required' 
      });
    }
    
    // Check if user exists
    const userResult = await pool.query(
      'SELECT id, email, "emailVerified" FROM users WHERE email = $1',
      [email]
    );
    
    const user = userResult.rows[0];
    
    if (!user) {
      return res.status(404).json({ 
        success: false, 
        error: 'User not found' 
      });
    }
    
    if (user.emailVerified) {
      return res.status(400).json({ 
        success: false, 
        error: 'Email is already verified' 
      });
    }
    
    // Get the base URL for creating verification links
    const baseUrl = process.env.REPLIT_URL || req.headers.origin || 'https://42976982-86e3-4f97-8e25-1d9d2ff5253f-00-swqsaugdv8hf.spock.replit.dev';
    
    // Generate verification token
    const token = jwt.sign(
      { userId: user.id, purpose: 'email_verification' },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    // Create verification URL
    const verificationUrl = `${baseUrl}/verify-email?token=${token}`;
    
    // Send verification email
    const result = await emailService.sendVerificationEmail(email, token);
    
    if (result.success) {
      res.json({ 
        success: true, 
        message: 'Verification email sent successfully',
        previewUrl: result.previewUrl
      });
    } else {
      res.status(500).json({ 
        success: false, 
        error: result.error || 'Failed to send verification email' 
      });
    }
  } catch (error) {
    console.error('Error requesting verification email:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message || 'Internal server error' 
    });
  }
});

/**
 * Verify email with token
 * POST /api/email-verification/verify
 */
router.post('/verify', async (req, res) => {
  try {
    const { token } = req.body;
    
    if (!token) {
      return res.status(400).json({ 
        success: false, 
        error: 'Token is required' 
      });
    }
    
    // Verify token
    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (err) {
      console.error('Token verification error:', err);
      return res.status(400).json({ 
        success: false, 
        error: 'Invalid or expired token' 
      });
    }
    
    // Check token purpose
    if (decoded.purpose !== 'email_verification') {
      return res.status(400).json({ 
        success: false, 
        error: 'Invalid token purpose' 
      });
    }
    
    const userId = decoded.userId;
    
    // Update user as verified
    await pool.query(
      'UPDATE users SET "emailVerified" = true, "emailVerifiedAt" = NOW() WHERE id = $1',
      [userId]
    );
    
    // Check if user has a session and update it
    if (req.session && req.session.passport && req.session.passport.user === userId) {
      // User is logged in, update their session data
      req.session.emailVerified = true;
      await new Promise(resolve => req.session.save(resolve));
    }
    
    res.json({ 
      success: true, 
      message: 'Email verified successfully' 
    });
  } catch (error) {
    console.error('Error verifying email:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message || 'Internal server error' 
    });
  }
});

/**
 * One-click verification endpoint - GET for direct browser access
 * GET /api/email-verification/one-click
 */
router.get('/one-click', async (req, res) => {
  try {
    const { token } = req.query;
    
    if (!token) {
      return res.status(400).send(`
        <html>
          <body>
            <h1>Verification Failed</h1>
            <p>Missing verification token.</p>
            <p><a href="/">Return to homepage</a></p>
          </body>
        </html>
      `);
    }
    
    // Verify token
    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (err) {
      console.error('Token verification error:', err);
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
    
    // Update user as verified
    await pool.query(
      'UPDATE users SET "emailVerified" = true, "emailVerifiedAt" = NOW() WHERE id = $1',
      [userId]
    );
    
    // Return success HTML page with login link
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
            <p>You can now access all features of BINGBOT.</p>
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
          <p>Error details: ${error.message}</p>
          <p><a href="/">Return to homepage</a></p>
        </body>
      </html>
    `);
  }
});

/**
 * Check verification status
 * GET /api/email-verification/status
 */
router.get('/status', async (req, res) => {
  try {
    // Check if user is authenticated
    if (!req.isAuthenticated || !req.isAuthenticated()) {
      return res.status(401).json({ 
        success: false, 
        error: 'Unauthorized' 
      });
    }
    
    // Get user from session
    const userId = req.user.id;
    
    // Get user verification status
    const userResult = await pool.query(
      'SELECT "emailVerified", "emailVerifiedAt" FROM users WHERE id = $1',
      [userId]
    );
    
    const user = userResult.rows[0];
    
    if (!user) {
      return res.status(404).json({ 
        success: false, 
        error: 'User not found' 
      });
    }
    
    res.json({ 
      success: true, 
      emailVerified: user.emailVerified,
      emailVerifiedAt: user.emailVerifiedAt
    });
  } catch (error) {
    console.error('Error checking verification status:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message || 'Internal server error' 
    });
  }
});

// Export the router
module.exports = router;