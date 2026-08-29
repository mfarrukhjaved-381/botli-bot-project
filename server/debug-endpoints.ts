import { Request, Response, Router } from 'express';
import { IStorage } from './storage';
import { User } from '@shared/schema';
import jwt from 'jsonwebtoken';

// Define a custom session interface to use throughout this file
declare module 'express-session' {
  interface Session {
    user?: {
      id: number;
      username?: string | null;
      email: string;
      isAdmin: boolean;
    };
  }
}

// Import secure JWT configuration - deferred to avoid module-level execution
let getJWTSecretSync: (() => string) | null = null;

// Lazy-load JWT secret function to avoid module-level execution
const getJWTSecret = () => {
  if (!getJWTSecretSync) {
    // Import only when first needed, not at module level
    const { getJWTSecretSync: jwtFn } = require('./services/secure-jwt-config');
    getJWTSecretSync = jwtFn;
  }
  if (!getJWTSecretSync) {
    throw new Error('JWT secret function is not initialized');
  }
  return getJWTSecretSync();
};

function setupDebugEndpoints(app: Router, storage: IStorage) {
  
  // Debug endpoint to get the latest verification code for debugging
  app.get('/api/debug/latest-code', async (req: Request, res: Response) => {
    // Only allow this in development
    if (process.env.NODE_ENV === 'production') {
      return res.status(404).send('Not found in production mode');
    }
    
    try {
      // Get the most recent code from storage
      const latestCode = app.get('latestVerificationCode');
      
      if (!latestCode) {
        return res.status(404).send('No verification code found');
      }
      
      return res.send(latestCode);
    } catch (error) {
      console.error('Error getting latest verification code:', error);
      return res.status(500).send('Internal server error');
    }
  });
  
  // Debug endpoint to force user verification status
  app.post('/api/debug/verify-email', async (req: Request, res: Response) => {
    // Only allow this in development
    if (process.env.NODE_ENV === 'production') {
      return res.status(404).send('Not found in production mode');
    }
    
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).send('Email required');
      }
      
      const user = await storage.getUserByEmail(email);
      
      if (!user) {
        return res.status(404).send('User not found');
      }
      
      // Set email as verified
      await storage.updateUser(user.id, { emailVerified: true });
      
      return res.send({ success: true, message: 'Email marked as verified' });
    } catch (error) {
      console.error('Error verifying email:', error);
      return res.status(500).send('Internal server error');
    }
  });
  
  // Debug endpoint to make a user an admin
  app.post('/api/admin/make-admin', async (req: Request, res: Response) => {
    try {
      const { email, password, admin_secret } = req.body;
      
      if (!email || !password || !admin_secret) {
        return res.status(400).send('Email, password, and admin_secret required');
      }
      
      // Simple validation - in a real app, would use a stronger verification
      if (password !== admin_secret) {
        return res.status(403).send('Invalid admin secret');
      }
      
      const user = await storage.getUserByEmail(email);
      
      if (!user) {
        return res.status(404).send('User not found');
      }
      
      // Set user as admin
      await storage.updateUser(user.id, { isAdmin: true });
      
      return res.send({ success: true, message: 'User is now an admin' });
    } catch (error) {
      console.error('Error making user admin:', error);
      return res.status(500).send('Internal server error');
    }
  });
  
  // Admin direct login endpoint
  app.post('/api/admin-direct-login', async (req: Request, res: Response) => {
    try {
      const { email, password, bypass_2fa, ui_integration } = req.body;
      
      if (!email || !password) {
        return res.status(400).send('Email and password required');
      }
      
      // Get user from storage
      const user = await storage.getUserByEmail(email);
      
      if (!user) {
        return res.status(404).send('User not found');
      }
      
      // Validate password
      const passwordValid = await storage.validateUserPassword(email, password);
      
      if (!passwordValid) {
        return res.status(401).send('Invalid credentials');
      }
      
      // Check if user is an admin
      if (!user.isAdmin) {
        return res.status(403).send('User is not an admin');
      }
      
      // Log successful login attempt
      console.log(`Admin direct login successful for ${email}`);

      // Set user in session (custom authentication approach)
      if (req.session) {
        // Create a user object in the session directly
        req.session.user = {
          id: user.id,
          username: user.username,
          email: user.email,
          isAdmin: user.isAdmin
        };
      
        // Save the session to ensure it's persisted
        req.session.save((err) => {
          if (err) {
            console.error('Session save error during admin login:', err);
          }
        });
      }

      // Handle special UI integration mode - generate JWT token
      if (ui_integration) {
        const token = jwt.sign({ 
          id: user.id,
          email: user.email,
          isAdmin: true,
          bypass2FA: true
        }, getJWTSecret(), { expiresIn: '4h' });
        
        // Return with additional data for UI integration
        return res.status(200).json({
          success: true,
          message: 'Admin login successful (UI integration mode)',
          user: {
            id: user.id,
            email: user.email,
            isAdmin: true
          },
          token
        });
      }
      
      // Return success response
      return res.status(200).json({
        success: true,
        message: 'Admin direct login successful',
        user: {
          id: user.id,
          email: user.email,
          isAdmin: true
        }
      });
    } catch (error) {
      console.error('Error during admin direct login:', error);
      return res.status(500).send('Internal server error');
    }
  });
  
  // Backward compatibility - alias to admin-direct-login
  app.post('/api/direct-admin-login', async (req: Request, res: Response) => {
    try {
      // Simply redirect to the main admin-direct-login endpoint with same parameters
      req.body.bypass_2fa = true;
      
      // Get user credentials from request
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ success: false, message: 'Email and password are required' });
      }
      
      // Validate user credentials
      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(401).json({ success: false, message: 'Invalid credentials' });
      }
      
      const isValid = await storage.validateUserPassword(email, password);
      if (!isValid) {
        return res.status(401).json({ success: false, message: 'Invalid credentials' });
      }
      
      // Check if user is admin
      if (!user.isAdmin) {
        return res.status(403).json({ success: false, message: 'Admin access required' });
      }
      
      // Set user in session with custom approach
      if (req.session) {
        req.session.user = {
          id: user.id,
          username: user.username,
          email: user.email,
          isAdmin: user.isAdmin
        };
        
        req.session.save((err) => {
          if (err) {
            console.error('Session save error during direct admin login:', err);
          }
        });
      }
      
      // Return success response
      return res.status(200).json({
        success: true,
        message: 'Admin direct login successful',
        user: {
          id: user.id,
          email: user.email,
          isAdmin: true
        }
      });
    } catch (error) {
      console.error('Error during direct admin login:', error);
      return res.status(500).send('Internal server error');
    }
  });
  
  // Debug endpoint to check authentication status
  app.get('/api/debug/auth-status', (req: Request, res: Response) => {
    // Only allow this in development
    if (process.env.NODE_ENV === 'production') {
      return res.status(404).send('Not found in production mode');
    }
    
    // No need to redefine session interface - already in module declarations
    const session = req.session;
    
    res.json({
      isAuthenticated: req.isAuthenticated(),
      sessionID: req.sessionID,
      user: req.user ? { id: (req.user as User).id } : null,
      session: session ? {
        cookie: session.cookie,
        user: session.user
      } : null
    });
  });
  
  // Debug endpoint to get an email verification token
  app.post('/api/debug/get-email-token', async (req: Request, res: Response) => {
    // Only allow this in development
    if (process.env.NODE_ENV === 'production') {
      return res.status(404).json({ 
        success: false, 
        message: 'This endpoint is not available in production mode' 
      });
    }
    
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({ 
          success: false, 
          message: 'Email is required' 
        });
      }
      
      // Get the user
      const user = await storage.getUserByEmail(email);
      
      if (!user) {
        return res.status(404).json({ 
          success: false, 
          message: 'User not found' 
        });
      }
      
      // Generate a verification token
      const token = await storage.generateEmailVerificationToken(email);
      
      if (!token) {
        return res.status(500).json({ 
          success: false, 
          message: 'Failed to generate verification token' 
        });
      }
      
      return res.status(200).json({
        success: true,
        token,
        message: 'Verification token generated successfully. FOR DEVELOPMENT USE ONLY'
      });
    } catch (error) {
      console.error('Error generating email verification token:', error);
      return res.status(500).json({ 
        success: false, 
        message: 'Internal server error' 
      });
    }
  });
  
  // Debug endpoint to verify user session
  app.post('/api/debug/verify-session', async (req: Request, res: Response) => {
    // Only allow this in development
    if (process.env.NODE_ENV === 'production') {
      return res.status(404).send('Not found in production mode');
    }
    
    const { token } = req.body;
    
    if (!token) {
      return res.status(400).send('Token required');
    }
    
    try {
      // Verify JWT token
      const decoded = jwt.verify(token, getJWTSecret()) as any;
      
      if (!decoded || !decoded.id) {
        return res.status(401).send('Invalid token');
      }
      
      // Get user from storage
      const user = await storage.getUser(decoded.id);
      
      if (!user) {
        return res.status(404).send('User not found');
      }
      
      // Use our module-level session interface declaration for type safety
      
      // Set user in session with custom approach
      const session = req.session;
      if (session) {
        session.user = {
          id: user.id,
          username: user.username,
          email: user.email,
          isAdmin: user.isAdmin === true // Force boolean conversion
        };
        
        session.save((err: Error | null) => {
          if (err) {
            console.error('Session save error during token verification:', err);
          }
        });
      }
      
      return res.json({
        success: true,
        message: 'Session verified and authenticated',
        user: {
          id: user.id,
          email: user.email,
          isAdmin: user.isAdmin
        }
      });
    } catch (error) {
      console.error('Error verifying token:', error);
      return res.status(401).send('Invalid or expired token');
    }
  });
}

export { setupDebugEndpoints };