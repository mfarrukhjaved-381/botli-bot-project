import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Express } from "express";
import session from "express-session";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import cors from "cors";
import express from "express";
import jwt from "jsonwebtoken";
import { storage } from "./storage";
import { User, insertUserSchema } from "@shared/schema";
import { db } from "./db";
import { sql } from "drizzle-orm";
import { enhancedSecurityHeaders } from './middleware/security-headers';
import { getSessionConfig } from './services/session-config';

// Define extended session interface for TypeScript
declare module 'express-session' {
  interface SessionData {
    passport?: {
      user?: number;
    };
    lastActivity?: number;
    userRole?: string;
    intentionalLogout?: boolean;
  }
}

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

// Export the User type as SelectUser for backwards compatibility
export type SelectUser = User;

// Import the secure JWT configuration
import { getJWTSecretSync } from "./services/secure-jwt-config";

// Define interface for authenticated requests to use with type predicate
interface AuthenticatedRequest extends Express.Request {
  user: any; // Use any to avoid type conflicts with Express User type
}

// JWT utility functions for email verification tokens
export function createJWT(payload: object | string | Buffer, expiresIn: string = '7d'): string {
  // Get JWT secret dynamically to ensure it's properly initialized
  const JWT_SECRET = getJWTSecretSync();
  return jwt.sign(payload, JWT_SECRET, { expiresIn } as jwt.SignOptions);
}

export function verifyJWT(token: string): any {
  try {
    // Get JWT secret dynamically to ensure it's properly initialized
    const JWT_SECRET = getJWTSecretSync();
    const decoded = jwt.verify(token, JWT_SECRET);
    return decoded;
  } catch (verifyError) {
    console.error("JWT verification error:", verifyError);
    return null;
  }
}

// Extend Express Session with our User properties
// Using a different name to avoid recursive type issues
declare global {
  namespace Express {
    // Define our Express User type with needed properties 
    // Make nullable fields match the database schema
    interface User {
      id: number;
      username: string | null;
      email: string;
      membershipTier: string | null;
      isAdmin: boolean; // Must be boolean, not nullable
      signalsUsedToday: number | null;
      forcedLogout: boolean;
      twoFactorEnabled: boolean;
      twoFactorMethod: string | null;
      twoFactorSecret: string | null;
      twoFASetupCode: string | null;
      emailVerified: boolean;
      phone?: string | null;
      password: string;
      membershipExpiry?: Date | null;
      membershipStatus?: string | null;
      stripeCustomerId?: string | null;
      stripeSubscriptionId?: string | null;
      // Terms agreement fields
      agreedToTerms: boolean;
      termsVersion: string | null;
      termsAgreedAt: Date | null;
      // NDA agreement fields
      ndaAccepted: boolean;
      ndaAcceptedAt: Date | null;
      ndaVersion: string | null;
    }
  }
}

import { 
  generateVerificationCode, 
  verifyAuthenticatorCode, 
  sendVerificationCodeByEmail,
  sendVerificationCodeBySMS,
  storeVerificationToken,
  verifyDatabaseToken,
  cleanupExpiredTokens
} from "./utils/two-factor";
// Import the email verification from our adapter instead of the email service
import { 
  sendVerificationEmail 
} from "./services/email-fixed";
import { 
  verifyEmailToken 
} from "./services/email-fixed";

const scryptAsync = promisify(scrypt);

// Session durations based on roles and security level
export const SESSION_DURATION = {
  // Admin users get shorter session timeout for enhanced security (4 hours)
  ADMIN: 4 * 60 * 60 * 1000,
  
  // Support users get medium length session (8 hours)
  SUPPORT: 8 * 60 * 60 * 1000,
  
  // Standard users get longer session (24 hours)
  STANDARD: 24 * 60 * 60 * 1000,
  
  // Extend default session to reduce WebSocket flickering (4 hours)
  DEFAULT: 4 * 60 * 60 * 1000, // 4 hours default session for better UX
  
  // Remember me extends session but with security limits
  REMEMBER_ME: {
    ADMIN: 8 * 60 * 60 * 1000,     // 8 hours max for admins even with remember me
    SUPPORT: 12 * 60 * 60 * 1000,  // 12 hours for support with remember me
    STANDARD: 7 * 24 * 60 * 60 * 1000  // 7 days for regular users with remember me
  },
  
  // Maximum idle time before requiring re-authentication
  IDLE_TIMEOUT: {
    ADMIN: 4 * 60 * 60 * 1000,    // 4 hours idle timeout for admins
    SUPPORT: 8 * 60 * 60 * 1000,  // 8 hours idle timeout for support
    STANDARD: 12 * 60 * 60 * 1000 // 12 hours idle timeout for regular users
  }
};

// Export these functions so they can be used in routes.ts
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

export async function comparePasswords(supplied: string, stored: string) {
  try {
    // Check if we have a valid stored password format
    if (!stored || typeof stored !== 'string' || !stored.includes('.')) {
      console.error('Invalid stored password format:', stored ? stored.substring(0, 10) + '...' : 'undefined');
      return false;
    }
    
    const [hashed, salt] = stored.split(".");
    
    // Validate both parts exist
    if (!hashed || !salt) {
      console.error('Missing hash or salt in stored password');
      return false;
    }
    
    const hashedBuf = Buffer.from(hashed, "hex");
    const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
    return timingSafeEqual(hashedBuf, suppliedBuf);
  } catch (error) {
    console.error('Error comparing passwords:', error);
    return false; // Return false on error for security
  }
}

export function setupAuth(app: Express) {
  // Configure CORS with specific options for auth routes
  // Note: We're only applying CORS to specific auth routes to avoid conflicts
  const authCorsOptions = {
    origin: true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Cookie', 'Accept', 'Cache-Control', 'Pragma'],
    exposedHeaders: ['Set-Cookie'],
  };

  // Use the consolidated session configuration from session-config.ts
  const sessionConfig = getSessionConfig(storage.sessionStore);
  
  console.log('[AUTH] Using consolidated session configuration');
  console.log('[AUTH] Session cookie name:', sessionConfig.name);
  console.log('[AUTH] Session settings - secure:', sessionConfig.cookie?.secure, 
    'sameSite:', sessionConfig.cookie?.sameSite, 
    'maxAge:', sessionConfig.cookie?.maxAge);
  
  app.set('trust proxy', 1); // Trust first proxy, needed for secure cookies in AWS
  app.use(session(sessionConfig));

  // Initialize passport after session
  app.use(passport.initialize());
  app.use(passport.session());
  
  // Authentication monitoring middleware (reduced verbosity for production)
  app.use(async (req, res, next) => {
    // Only log authentication events for API routes to reduce noise
    if (req.url.startsWith('/api/') && process.env.NODE_ENV === 'development') {
      console.log(`Auth check: ${req.method} ${req.url} - ${req.isAuthenticated() ? 'Authenticated' : 'Anonymous'}`);
    }
    next();
  });
  
  // Apply CSRF protection after session is configured
  // We'll apply this in the routes setup instead to avoid async issues

  // Session timeout functionality moved to consolidated middleware

  // Request logging for debugging (production ready)
  if (process.env.NODE_ENV === 'development') {
    app.use((req, res, next) => {
      if (req.url.startsWith('/api/') || req.url.startsWith('/auth')) {
        console.log(`${req.method} ${req.url} - ${req.isAuthenticated() ? 'Auth' : 'Anon'}`);
      }
      next();
    });
  }

  // Passport configuration
  passport.use(new LocalStrategy(
    { usernameField: 'email' }, // Configure to use email field instead of username
    async (email, password, done) => {
      try {
        // Always authenticate by email
        const user = await storage.getUserByEmail(email);

      if (!user || !(await comparePasswords(password, user.password))) {
        return done(null, false, { message: 'Invalid credentials' });
      }

      // Handle possible missing database columns with defaults
      // For users with role='admin', set admin properties regardless of database columns
      const isAdmin = user.role === 'admin' || user.isAdmin === true;
      
      // Explicitly ensure isAdmin is a boolean before handing to passport
      const userWithExplicitBoolean = {
        ...user,
        isAdmin: isAdmin, // Derive from role if isAdmin doesn't exist
        emailVerified: isAdmin ? true : (user.emailVerified !== undefined ? user.emailVerified : true),
        forcedLogout: user.forcedLogout !== undefined ? user.forcedLogout : false
      };

      // Cast the user to Express.User type to ensure compatibility
      return done(null, userWithExplicitBoolean as Express.User);
    } catch (error) {
      console.error('Authentication error:', error);
      return done(error);
    }
  }));

  passport.serializeUser((user, done) => {
    done(null, user.id);
  });

  passport.deserializeUser(async (id: number, done) => {
    try {
      const user = await storage.getUser(id);
      
      if (user) {
        // Handle possible missing database columns with defaults
        // For users with role='admin', set admin properties regardless of database columns
        // Secure admin check - no hardcoded email bypasses
        const isAdmin = user.role === 'admin' || user.isAdmin === true;
        
        // Create a user object with default values for potentially missing fields
        const userWithProperFields = {
          ...user,
          // Set isAdmin based on role if the isAdmin field doesn't exist
          isAdmin: isAdmin,
          // Set emailVerified to true for admins, or use the value if it exists, otherwise default to true
          emailVerified: isAdmin ? true : (user.emailVerified !== undefined ? user.emailVerified : true),
          // If forcedLogout field doesn't exist, default to false to allow login
          forcedLogout: user.forcedLogout !== undefined ? user.forcedLogout : false,
          // Include terms agreement fields with defaults for backwards compatibility
          agreedToTerms: user.agreedToTerms !== undefined ? user.agreedToTerms : false,
          termsVersion: user.termsVersion || null,
          termsAgreedAt: user.termsAgreedAt || null
        };
        
        // Check if forced logout is enabled for this user, but exempt admins
        if (userWithProperFields.forcedLogout && !userWithProperFields.isAdmin) {
          return done(null, false);
        }
        
        // For admin users, always reset the forcedLogout flag to false if it exists
        if (userWithProperFields.isAdmin && userWithProperFields.forcedLogout) {
          try {
            await storage.updateUser(userWithProperFields.id, { forcedLogout: false });
          } catch (error) {
            // If the field doesn't exist, just log and continue
            console.log('Debug - Could not update forcedLogout (probably missing in schema), ignoring');
          }
        }
        
        // Cast to Express.User to ensure compatibility with type system
        done(null, userWithProperFields as Express.User);
      } else {
        console.log('Debug - User not found during deserialization:', id);
        done(null, false);
      }
    } catch (error) {
      console.error('Debug - Deserialization error:', error);
      done(error);
    }
  });

  // Auth endpoints
  app.post("/api/login", enhancedSecurityHeaders, cors(authCorsOptions), async (req, res, next) => {
    try {
      console.log('Debug - Login request:', { 
        body: req.body,
        cookies: req.headers.cookie,
        session: req.session
      });

      // Ensure session is available
      if (!req.session) {
        console.error('Debug - No session available for login');
        return res.status(500).json({ message: "Session initialization failed" });
      }

      passport.authenticate("local", async (err: any, user: any, info: any) => {
      if (err) {
        console.error('Debug - Login error:', err);
        return next(err);
      }
      if (!user) {
        console.log('Debug - Login failed:', info);
        return res.status(401).json({ message: info.message || "Invalid credentials" });
      }
      
      // Check if email is verified
      if (!user.emailVerified && !user.isAdmin) {
        console.log('Debug - Login failed: Email not verified for user', user.email);
        
        // Return a specialized error with a flag to indicate the email needs verification
        return res.status(403).json({
          message: "Your email address has not been verified. Please check your email for a verification link or request a new one.",
          emailVerification: true,
          userEmail: user.email
        });
      }
      
      // Set session expiry based on user role for enhanced security
      // Convert isAdmin to boolean explicitly
      const isAdmin = user.isAdmin === true || user.membershipTier === 'admin';
      
      // Determine user role
      const userRole = isAdmin ? 'admin' : (user.role === 'support' ? 'support' : 'standard');
      
      // Set the session timeout based on role and remember me preference
      let timeout;
      let timeoutDescription;
      
      if (req.body.rememberMe) {
        // Apply role-specific "remember me" durations
        if (isAdmin) {
          timeout = SESSION_DURATION.REMEMBER_ME.ADMIN;
          timeoutDescription = `${timeout / (60 * 60 * 1000)} hours (admin + remember me)`;
        } else if (user.role === 'support') {
          timeout = SESSION_DURATION.REMEMBER_ME.SUPPORT;
          timeoutDescription = `${timeout / (60 * 60 * 1000)} hours (support + remember me)`;
        } else {
          timeout = SESSION_DURATION.REMEMBER_ME.STANDARD;
          timeoutDescription = `${timeout / (24 * 60 * 60 * 1000)} days (standard + remember me)`;
        }
      } else {
        // Apply standard role-based timeouts
        if (isAdmin) {
          timeout = SESSION_DURATION.ADMIN;
          timeoutDescription = `${timeout / (60 * 60 * 1000)} hours (admin)`;
        } else if (user.role === 'support') {
          timeout = SESSION_DURATION.SUPPORT;
          timeoutDescription = `${timeout / (60 * 60 * 1000)} hours (support)`;
        } else {
          timeout = SESSION_DURATION.STANDARD;
          timeoutDescription = `${timeout / (60 * 60 * 1000)} hours (standard)`;
        }
      }
      
      // Apply the calculated timeout
      req.session.cookie.maxAge = timeout;
      console.log(`Setting session timeout: ${timeoutDescription}`);
      
      // Store last activity timestamp for idle timeout tracking
      req.session.lastActivity = Date.now();
      
      // Store user role for middleware checks
      req.session.userRole = userRole;
      
      // Check if email verification is required (skip for admin accounts)
      
      // Check if email is not verified (but continue login process)
      if (!user.emailVerified && !isAdmin) {
        console.log('Debug - User logged in with unverified email:', user.email);
        
        // Send a new verification email if they're trying to login without verification
        const verificationToken = createJWT({ userId: user.id, email: user.email });
        
        // Send the verification email
        sendVerificationEmail(user.email, verificationToken)
          .then(emailInfo => {
            console.log('Debug - Verification email sent during login attempt:', emailInfo);
          })
          .catch(err => {
            console.error('Debug - Failed to send verification email during login:', err);
          });
          
        // Set this flag to indicate the user needs verification
        // This will be used by the requireEmailVerification middleware for protected routes
        // and sent to the client in the login response
        user.needsEmailVerification = true;
      }

      // Check for 2FA requirement
      if (user.twoFactorEnabled && !req.body.twoFactorCode) {
        console.log('Debug - 2FA required for user:', user.id);
        
        // The user needs to provide a 2FA code, but hasn't yet
        // We'll send a new verification code via their preferred method
        const method = user.twoFactorMethod;
        
        // Send a verification code via the user's preferred method
        // For security, we don't return detailed info about the user here
        if (method === 'email' && user.email) {
          try {
            // Generate a 6-digit verification code
            const verificationCode = generateVerificationCode();
            
            // Store the code in database (modern approach) with proper expiration
            await storeVerificationToken(user.id, verificationCode, 10); // Expire in 10 minutes
            
            // For backward compatibility, also store in user record
            await storage.updateUser(user.id, { 
              twoFASetupCode: verificationCode 
            });
            
            // Send the code via email
            await sendVerificationCodeByEmail(user.email, verificationCode);
            
            console.log('Debug - Sent 2FA email verification code to:', user.email);
            
            // Run cleanup of old tokens in background
            try {
              cleanupExpiredTokens().catch(err => {
                console.error('Debug - Error cleaning up expired tokens:', err);
              });
            } catch (cleanupError) {
              console.error('Debug - Error initiating token cleanup:', cleanupError);
            }
            
            // Return a response indicating 2FA is required AND BLOCK login
            return res.status(200).json({ 
              requiresTwoFactor: true,
              method: 'email'
            });
          } catch (error) {
            console.error('Debug - Error sending email verification code:', error);
            return res.status(500).json({ message: "Error sending verification code" });
          }
        } 
        else if ((method === 'sms' || method === 'phone') && user.phone) {
          try {
            // Generate a 6-digit verification code
            const verificationCode = generateVerificationCode();
            
            // Store the code in database with proper expiration
            await storeVerificationToken(user.id, verificationCode, 10); // Expire in 10 minutes
            
            // For backward compatibility, also store in user record
            await storage.updateUser(user.id, { 
              twoFASetupCode: verificationCode 
            });
            
            // Send the code via SMS (simulated for development)
            sendVerificationCodeBySMS(user.phone, verificationCode);
            
            console.log('Debug - Sent 2FA SMS verification code to:', user.phone);
            
            // Run cleanup of old tokens in background
            try {
              cleanupExpiredTokens().catch(err => {
                console.error('Debug - Error cleaning up expired tokens:', err);
              });
            } catch (cleanupError) {
              console.error('Debug - Error initiating token cleanup:', cleanupError);
            }
            
            // Return a response indicating 2FA is required AND BLOCK login
            return res.status(200).json({ 
              requiresTwoFactor: true,
              method: method
            });
          } catch (error) {
            console.error('Debug - Error sending SMS verification code:', error);
            return res.status(500).json({ message: "Error sending verification code" });
          }
        }
        else if (method === 'authenticator') {
          // For authenticator apps, no code needs to be sent
          // The user will generate it in their app
          // Return a response indicating 2FA is required AND BLOCK login
          return res.status(200).json({ 
            requiresTwoFactor: true,
            method: 'authenticator'
          });
        }
        
        // If we reach here, 2FA is enabled but we don't recognize the method
        // For safety, block the login and request 2FA generic type
        return res.status(200).json({ 
          requiresTwoFactor: true,
          method: 'unknown'
        });
      } 
      // Verify 2FA if provided
      else if (user.twoFactorEnabled && req.body.twoFactorCode) {
        try {
          console.log('Debug - Verifying 2FA code for user:', user.id);
          // Get the verification code from the request
          const code = req.body.twoFactorCode;
          let twoFAVerified = false;
          
          // Check if using email/sms method
          if (user.twoFactorMethod === 'email' || user.twoFactorMethod === 'sms' || user.twoFactorMethod === 'phone') {
            // Use the database verification approach first
            const dbVerified = await verifyDatabaseToken(user.id, code);
            
            // If database token is valid, we're good
            if (dbVerified) {
              console.log('Debug - 2FA verification successful with database token:', user.id);
              twoFAVerified = true;
            }
            // Otherwise try the legacy approach for compatibility
            else if (user.twoFASetupCode && user.twoFASetupCode === code) {
              console.log('Debug - 2FA verification successful with legacy method:', user.id);
              // After verification, clear the stored code
              await storage.updateUser(user.id, { twoFASetupCode: null });
              twoFAVerified = true;
            }
            // If neither method worked, the code is invalid
            else {
              console.log('Debug - Invalid 2FA code:', user.id);
              return res.status(401).json({ message: "Invalid verification code" });
            }
          }
          // Check if using authenticator method
          else if (user.twoFactorMethod === 'authenticator' && user.twoFactorSecret) {
            const isValid = verifyAuthenticatorCode(user.twoFactorSecret, code);
            if (isValid) {
              console.log('Debug - Valid authenticator 2FA code:', user.id);
              twoFAVerified = true;
            } else {
              console.log('Debug - Invalid authenticator 2FA code:', user.id);
              return res.status(401).json({ message: "Invalid verification code" });
            }
          }
          else {
            // Unknown 2FA method
            console.log('Debug - Unknown 2FA method:', user.twoFactorMethod);
            return res.status(401).json({ message: "Unknown verification method" });
          }
          
          // Crucial check - if 2FA verification failed, block login
          if (!twoFAVerified) {
            console.log('Debug - 2FA verification failed for user:', user.id);
            return res.status(401).json({ message: "Two-factor verification failed" });
          }
          
          // If we get here, 2FA is valid
          console.log('Debug - 2FA verification successful:', user.id);
        } catch (error) {
          console.error('Debug - Error during 2FA verification:', error);
          return res.status(500).json({ message: "Error verifying two-factor code" });
        }
      }
      // Check that we don't allow login if 2FA is enabled but code is not provided
      else if (user.twoFactorEnabled && !req.body.twoFactorCode) {
        console.log('Debug - 2FA is enabled but no code provided, blocking login for user:', user.id);
        
        // The user needs to provide a 2FA code, but hasn't yet
        // Return the same 2FA required response as above
        const method = user.twoFactorMethod;
        return res.status(200).json({ 
          requiresTwoFactor: true,
          method: method || 'unknown'
        });
      }
      
      // Reset the forcedLogout flag when user logs in
      // Ensure isAdmin is a boolean when making updates
      storage.updateUser(user.id, { 
        forcedLogout: false,
        // Clear any temporary 2FA code
        twoFASetupCode: null,
        isAdmin: user.isAdmin === true // Force boolean conversion on update
      })
        .then(updatedUser => {
          // Ensure session is saved before login
          req.session.save((saveErr) => {
            if (saveErr) {
              console.error('Debug - Error saving session before login:', saveErr);
              return next(saveErr);
            }
            
            // Clear intentional logout flag to prevent logout loops
            if (req.session) {
              req.session.intentionalLogout = false;
              req.session.lastActivity = Date.now();
              req.session.userRole = updatedUser.role || 'user';
            }
            
            // Force login to establish passport authentication
            req.login(updatedUser as Express.User, (err) => {
              if (err) {
                console.error('Debug - Login session error:', err);
                return next(err);
              }
              
              // Force session save with callback to ensure completion
              req.session.save((loginSaveErr) => {
                if (loginSaveErr) {
                  console.error('Debug - Error saving session after login:', loginSaveErr);
                  return next(loginSaveErr);
                }
                
                // Generate secure auth token for fallback
                const authToken = createJWT({ userId: updatedUser.id, email: updatedUser.email }, '4h');
                
                // Set auth token with deployment-compatible settings
                res.cookie('auth_token', authToken, {
                  httpOnly: false, // Must be false for iframe access in Replit preview window
                  secure: false,
                  sameSite: 'lax', // Changed from 'none' to 'lax' for deployment compatibility
                  maxAge: 4 * 60 * 60 * 1000,
                  path: '/'
                });
                
                console.log('✅ AUTH.TS - Auth cookie set during login for user:', updatedUser.id);
                
                // Force session cookie with deployment compatibility
                res.cookie('botli.sid', req.sessionID, {
                  httpOnly: false, // Allow client access for iframe
                  secure: false,
                  sameSite: 'lax',
                  maxAge: 4 * 60 * 60 * 1000,
                  path: '/'
                });
                
                // Also set session cookie manually for immediate access
                req.session.cookie.sameSite = 'lax';
                req.session.cookie.secure = false;
                
                console.log('🔐 Login successful with forced session persistence:', {
                  userId: updatedUser.id,
                  sessionID: req.sessionID,
                  isAuthenticated: req.isAuthenticated(),
                  passportUser: req.session.passport?.user
                });
                
                return res.json({ 
                  id: updatedUser.id, 
                  username: updatedUser.username,
                  email: updatedUser.email,
                  membershipTier: updatedUser.membershipTier,
                  signalsUsedToday: updatedUser.signalsUsedToday,
                  twoFactorEnabled: updatedUser.twoFactorEnabled,
                  twoFactorMethod: updatedUser.twoFactorMethod,
                  emailVerified: updatedUser.emailVerified,
                  needsEmailVerification: !updatedUser.emailVerified && !isAdmin,
                  authToken: authToken, // Include JWT token in response for frontend storage
                  role: updatedUser.role,
                  isAdmin: isAdmin,
                  sessionId: req.sessionID
                });
              });
            });
          });
        })
        .catch(err => {
          console.error('Debug - Error updating user forcedLogout flag:', err);
          next(err);
        });
    })(req, res, next);
    } catch (error) {
      console.error('Debug - Unhandled login error:', error);
      return res.status(500).json({ message: "Authentication service error" });
    }
  });

  // Add /api/auth/login route for frontend compatibility
  app.post("/api/auth/login", enhancedSecurityHeaders, cors(authCorsOptions), (req, res, next) => {
    // Forward to the main login handler
    req.url = '/api/login';
    app.handle(req, res, next);
  });
  
  // Helper function to verify 2FA codes based on method
  async function verifyTwoFactorCodeInternal(user: SelectUser, code: string): Promise<boolean> {
    try {
      // For text/email 2FA via database-stored tokens
      if ((user.twoFactorMethod === 'email' || user.twoFactorMethod === 'sms' || user.twoFactorMethod === 'phone')) {
        // First, try to verify using the database token
        const dbVerified = await verifyDatabaseToken(user.id, code);
        if (dbVerified) {
          return true;
        }
        
        // Fallback to the old method for backward compatibility
        // This will be phased out once all users are on the new system
        if (user.twoFASetupCode && user.twoFASetupCode === code) {
          console.log('Debug - Verifying with legacy 2FA method for user:', user.id);
          // After successful verification, clear the stored code
          await storage.updateUser(user.id, { twoFASetupCode: null });
          return true;
        }
        
        return false;
      }
      
      // For authenticator app 2FA
      if (user.twoFactorMethod === 'authenticator' && user.twoFactorSecret) {
        return verifyAuthenticatorCode(user.twoFactorSecret, code);
      }
      
      return false;
    } catch (error) {
      console.error('Error verifying 2FA code:', error);
      return false;
    }
  }

  app.get("/api/user", cors(authCorsOptions), async (req, res) => {
    const sessionExists = req.session && typeof req.session === 'object';
    const passportExists = sessionExists && req.session.passport;
    const userIdInSession = passportExists && req.session.passport?.user;
    
    console.log('🔐 AUTH.TS USER ENDPOINT - TOKEN AUTH CHECK:', {
      isAuthenticated: req.isAuthenticated(),
      sessionID: req.sessionID,
      userObject: req.user ? { id: req.user.id, email: req.user.email } : null,
      sessionExists,
      passportExists,
      userIdInSession,
      sessionKeys: sessionExists ? Object.keys(req.session) : [],
      cookieHeader: req.headers.cookie ? 'present' : 'missing',
      authTokenCookie: req.cookies?.auth_token ? 'present' : 'missing',
      fullCookieDebug: req.headers.cookie || 'none',
      parsedCookies: req.cookies ? Object.keys(req.cookies) : 'none'
    });

    // Enhanced token authentication for iframe contexts
    if (!req.user && !req.isAuthenticated()) {
      // Check both cookie and Authorization header for iframe compatibility
      const cookieToken = req.cookies?.auth_token;
      const headerToken = req.headers.authorization?.startsWith('Bearer ') ? 
        req.headers.authorization.replace('Bearer ', '') : null;
      const authToken = cookieToken || headerToken;
      
      console.log('🔍 AUTH.TS - Token check:', {
        hasCookieToken: !!cookieToken,
        hasHeaderToken: !!headerToken,
        authHeaderPresent: !!req.headers.authorization,
        authHeaderValue: req.headers.authorization?.substring(0, 30) + '...',
        finalTokenFound: !!authToken,
        tokenLength: authToken?.length,
        jwtSecretLength: getJWTSecretSync()?.length,
        jwtSecretPrefix: getJWTSecretSync()?.substring(0, 10) + '...'
      });
      
      if (authToken) {
        console.log('🔄 AUTH.TS - Attempting token authentication...');
        try {
          const decoded = verifyJWT(authToken);
          console.log('🔍 AUTH.TS - Token verification:', !!decoded, decoded?.userId);
          console.log('🔍 AUTH.TS - Token details:', decoded);
          
          if (decoded && decoded.userId) {
            const user = await storage.getUser(decoded.userId);
            console.log('🔍 AUTH.TS - User lookup:', !!user, user?.id);
            
            if (user) {
              // Use stateless authentication for iframe contexts
              req.user = user;
              req.isAuthenticated = () => true;
              console.log('✅ AUTH.TS - Stateless token authentication successful:', user.id);
            }
          }
        } catch (error) {
          console.error('❌ AUTH.TS - Token auth error:', error);
        }
      }
    }
    
    // Check for client-side session control header
    const forceRefreshHeader = req.headers['x-force-session-refresh'];
    if (forceRefreshHeader === 'true') {
      console.log('Debug - Forced session refresh requested by client');
      if (req.isAuthenticated()) {
        req.logout(function(err) {
          if (err) {
            console.error('Debug - Error in forced logout:', err);
          }
          console.log('Debug - Forced session refresh completed');
          return res.status(401).json({ message: "Session forcibly refreshed" });
        });
        return;
      }
    }
    
    // Add a check for fresh page load signal from client
    const freshPageLoad = req.headers['x-fresh-page-load'];
    if (freshPageLoad === 'true') {
      console.log('Debug - Fresh page load detected, performing additional session validation');
      
      // If there's a timestamp header, validate session freshness
      const clientTimestamp = req.headers['x-client-timestamp'];
      if (clientTimestamp) {
        const timestamp = parseInt(clientTimestamp as string, 10);
        const now = Date.now();
        const timeDiff = now - timestamp;
        
        // If timestamp is more than 5 seconds old, invalidate the session
        if (timeDiff > 5000) {
          console.log(`Debug - Stale timestamp detected (${timeDiff}ms old), invalidating session`);
          if (req.isAuthenticated()) {
            req.logout(function(err) {
              if (err) {
                console.error('Debug - Error in timestamp-based logout:', err);
              }
              return res.status(401).json({ message: "Session expired due to stale timestamp" });
            });
            return;
          }
        }
      }
    }

    if (!req.user) {
      return res.status(401).json({ message: "Not authenticated" });
    }
    
    // Add explicit CORS headers to ensure proper response
    res.header('Access-Control-Allow-Credentials', 'true');
    res.header('Access-Control-Allow-Origin', req.headers.origin || '*');
    
    // Return a more complete user object including admin status
    // Make sure the user has a role populated, even if the DB doesn't have it
    const userRole = req.user.role || (req.user.isAdmin ? 'admin' : 'user');
    
    // Detailed logging to help debug role-based access issues
    console.log('Debug - User info - Role details:', {
      userId: req.user.id,
      rawRole: req.user.role,
      isAdmin: req.user.isAdmin === true,
      computedRole: userRole,
      email: req.user.email,
      timezone: req.user.timezone
    });
    
    res.json({ 
      id: req.user.id, 
      username: req.user.username,
      email: req.user.email,
      timezone: req.user.timezone || 'America/Los_Angeles', // Default to Pacific Time
      membershipTier: req.user.membershipTier,
      isAdmin: req.user.isAdmin === true, // Explicitly convert to boolean
      signalsUsedToday: req.user.signalsUsedToday,
      twoFactorEnabled: req.user.twoFactorEnabled,
      twoFactorMethod: req.user.twoFactorMethod,
      // Add role information - critical for role-based access control
      role: userRole,
      // Additional fields that might be needed by the admin portal
      forcedLogout: req.user.forcedLogout,
      emailVerified: req.user.emailVerified,
      membershipExpiry: req.user.membershipExpiry,
      // NDA status fields
      ndaAccepted: req.user.ndaAccepted || false,
      ndaAcceptedAt: req.user.ndaAcceptedAt,
      ndaVersion: req.user.ndaVersion,
      membershipStatus: req.user.membershipStatus,
      phone: req.user.phone || null,
      // Terms agreement fields - needed for terms agreement modal
      agreedToTerms: req.user.agreedToTerms || false,
      termsVersion: req.user.termsVersion || null,
      termsAgreedAt: req.user.termsAgreedAt || null,
      // Notification preferences - needed for settings toggle switches
      emailNotifications: req.user.emailNotifications || false,
      tradeSignalNotifications: req.user.tradeSignalNotifications || false,
      securityAlerts: req.user.securityAlerts || false
    });
  });

  app.post("/api/register", enhancedSecurityHeaders, cors(authCorsOptions), async (req, res) => {
    try {
      console.log('Debug - Registration request:', { 
        body: req.body,
        session: req.session
      });

      // Define validatedData at this scope level to access it later
      let validatedData;
      
      // Security validation complete - proceed with registration
      
      try {
        validatedData = insertUserSchema.parse(req.body);
        console.log('Debug - Validated registration data:', validatedData);
        
        // Normalize email to lowercase for consistent storage
        if (validatedData.email) {
          validatedData.email = validatedData.email.trim().toLowerCase();
          validatedData.username = validatedData.email; // Always set username to email
          console.log('Debug - Normalized email and set username:', validatedData.email);
        }
        
        // Email is required
        if (!validatedData.email) {
          console.log('Debug - Registration failed: Email is required');
          return res.status(400).json({ message: "Email is required" });
        }
        
        // Check for existing email (getUserByEmail is now case-insensitive)
        const existingEmail = await storage.getUserByEmail(validatedData.email);
        if (existingEmail) {
          console.log('Debug - Registration failed: Email address already exists', validatedData.email);
          return res.status(400).json({ message: "Email address already exists" });
        }
        
        // Since username is now email, we don't need to check for existing username separately
      } catch (validationError: any) {
        console.error('Debug - Registration validation error:', validationError);
        console.error('Error type:', typeof validationError);
        console.error('Error message:', validationError.message || 'No message available');
        
        if (validationError.issues) {
          console.error('Validation issues:', JSON.stringify(validationError.issues, null, 2));
        }
        
        return res.status(400).json({ 
          message: `Validation error: ${validationError.message || 'Invalid input'}`,
          details: validationError.issues || []
        });
      }

      const hashedPassword = await hashPassword(validatedData.password);
      
      // Check if NDA was accepted (if included in the request)
      const ndaAccepted = req.body.ndaAccepted === true;
      const now = new Date();
      
      // Ensure isAdmin is explicitly a boolean and set emailVerified to false by default
      const userToCreate = {
        ...validatedData,
        password: hashedPassword,
        isAdmin: validatedData.isAdmin === true, // Explicitly convert to boolean
        emailVerified: false, // All new users start with unverified email
        role: validatedData.role || (validatedData.isAdmin ? 'admin' : 'user'), // Set role based on admin status
        // Set NDA fields if accepted during registration
        ndaAccepted: ndaAccepted,
        ndaAcceptedAt: ndaAccepted ? now : null,
        ndaVersion: ndaAccepted ? "1.0" : null
      };
      
      const user = await storage.createUser(userToCreate);

      // Create permanent NDA signature audit record if accepted
      if (ndaAccepted) {
        const crypto = require('crypto');
        const signatureId = crypto.randomUUID();
        
        // Create tamper-proof audit record
        const auditRecord = {
          signatureId,
          userId: user.id,
          userEmail: user.email.toLowerCase(),
          username: user.username || user.email,
          ndaVersion: "1.0",
          acceptanceTimestamp: now,
          ipAddress: req.ip || req.connection.remoteAddress || req.socket.remoteAddress,
          userAgent: req.get('User-Agent') || 'Unknown',
          sessionId: req.sessionID,
          signatureHash: crypto.createHash('sha256').update(
            `${signatureId}${user.id}${user.email}${now.toISOString()}1.0`
          ).digest('hex')
        };

        // Store permanent audit record
        await storage.createNdaSignatureAudit(auditRecord);
        
        console.log(`[AUDIT] NDA_ACCEPTANCE_REGISTRATION - User ${user.id} (${user.email}) accepted NDA version 1.0 during registration at ${now.toISOString()}`);
        console.log(`[AUDIT] PERMANENT_NDA_RECORD - Signature ID ${signatureId} created for user ${user.id} with hash ${auditRecord.signatureHash}`);
      }

      // Set the remember me cookie for new registrations - default to standard user remember me duration
      req.session.cookie.maxAge = SESSION_DURATION.REMEMBER_ME.STANDARD;
      
      // Generate email verification token and send verification email
      const baseUrl = process.env.BASE_URL || `${req.protocol}://${req.get('host')}`;
      
      // Handle email verification after user creation
      const handleEmailVerification = async () => {
        try {
          const { 
            generateEmailVerificationCode, 
            storeEmailVerificationToken, 
            sendEmailVerificationCode 
          } = await import('./utils/email-verification');
          
          // Generate a 6-digit verification code
          const verificationCode = generateEmailVerificationCode();
          
          // Store the code in database with 30-minute expiration
          await storeEmailVerificationToken(user.id, verificationCode, 30);
          
          // Send the code via email
          const emailSent = await sendEmailVerificationCode(user.email, verificationCode);
          
          if (emailSent) {
            console.log('Debug - Email verification code sent successfully to:', user.email);
            
            return res.status(201).json({ 
              id: user.id, 
              username: user.username,
              email: user.email,
              membershipTier: user.membershipTier,
              signalsUsedToday: user.signalsUsedToday,
              emailVerified: false,
              verificationRequired: true,
              verificationCodeSent: true,
              redirect: `/email-verification?email=${encodeURIComponent(user.email)}`,
              message: "Registration successful! Please check your email for a 6-digit verification code."
            });
          } else {
            return res.status(201).json({ 
              id: user.id, 
              username: user.username,
              email: user.email,
              emailVerified: false,
              verificationRequired: true,
              verificationCodeSent: false,
              redirect: `/email-verification?email=${encodeURIComponent(user.email)}&resend=true`,
              message: "Registration successful but we couldn't send the verification code. Please try requesting a new code."
            });
          }
        } catch (emailErr) {
          console.error('Debug - Error sending verification code:', emailErr);
          
          return res.status(201).json({ 
            id: user.id, 
            username: user.username,
            email: user.email,
            emailVerified: false,
            verificationRequired: true,
            verificationCodeSent: false,
            redirect: `/email-verification?email=${encodeURIComponent(user.email)}&resend=true`,
            message: "Registration successful but we couldn't send the verification code. Please try requesting a new code."
          });
        }
      };

      // Ensure session is saved before completing registration
      req.session.save((saveErr) => {
        if (saveErr) {
          console.error('Debug - Error saving session before login:', saveErr);
          return res.status(500).json({ message: "Error saving session" });
        }
        
        console.log('Debug - Registration successful before email verification:', { 
          userId: user.id,
          email: user.email
        });
        
        // Handle email verification asynchronously
        handleEmailVerification().catch(err => {
          console.error('Debug - Async email verification error:', err);
        });
      });
    } catch (error: any) {
      console.error('Debug - Registration error:', error);
      res.status(400).json({ message: error.message });
    }
  });
  
  // Password reset request
  app.post("/api/forgot-password", enhancedSecurityHeaders, cors(authCorsOptions), async (req, res) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({ message: "Email is required" });
      }
      
      const resetToken = await storage.generateResetToken(email);
      
      if (!resetToken) {
        // Don't reveal that email doesn't exist
        return res.status(200).json({ message: "If an account with that email exists, a reset link has been sent" });
      }
      
      // In a real app, you would send an email with the reset token
      // For development, we'll just return the token directly
      return res.status(200).json({ 
        message: "Password reset email sent",
        // This would not be returned in production, just for development
        resetToken: resetToken,
        resetUrl: `/reset-password?token=${resetToken}`
      });
    } catch (error: any) {
      console.error('Debug - Password reset request error:', error);
      res.status(500).json({ message: "Server error" });
    }
  });
  
  // Password reset
  app.post("/api/reset-password", enhancedSecurityHeaders, cors(authCorsOptions), async (req, res) => {
    try {
      const { token, newPassword } = req.body;
      
      if (!token || !newPassword) {
        return res.status(400).json({ message: "Token and new password are required" });
      }
      
      const hashedPassword = await hashPassword(newPassword);
      const success = await storage.resetPassword(token, hashedPassword);
      
      if (!success) {
        return res.status(400).json({ message: "Invalid or expired token" });
      }
      
      return res.status(200).json({ message: "Password reset successful" });
    } catch (error: any) {
      console.error('Debug - Password reset error:', error);
      res.status(500).json({ message: "Server error" });
    }
  });
  
  // Email verification request - to send or resend a verification email
  app.post("/api/send-verification-email", cors(authCorsOptions), async (req, res) => {
    try {
      let user;
      
      // Check if the request includes an email (for non-authenticated users)
      if (req.body && req.body.email) {
        console.log("Requesting verification email for:", req.body.email);
        user = await storage.getUserByEmail(req.body.email);
        
        if (!user) {
          return res.status(404).json({ message: "User not found with this email address" });
        }
      } 
      // Otherwise, try to use the authenticated user
      else if (req.isAuthenticated()) {
        console.log("Using authenticated user for verification email");
        user = await storage.getUser(req.user.id);
        
        if (!user) {
          return res.status(404).json({ message: "User not found" });
        }
      } 
      // If neither email nor authentication is provided
      else {
        console.log("No email or authentication provided for verification email");
        return res.status(400).json({ 
          message: "Email address is required when not authenticated",
          emailRequired: true 
        });
      }
      
      // Check if email already verified
      if (user.emailVerified) {
        console.log("Email already verified:", user.email);
        return res.status(400).json({ message: "Your email is already verified" });
      }
      
      // Generate a verification token
      console.log("Generating verification token for:", user.email);
      const token = await storage.generateEmailVerificationToken(user.email);
      
      if (!token) {
        console.error("Failed to generate verification token for:", user.email);
        return res.status(500).json({ message: "Failed to generate verification token" });
      }
      
      // Get the base URL for the verification link
      const baseUrl = process.env.BASE_URL || `${req.protocol}://${req.get('host')}`;
      
      console.log("Sending verification email for:", user.email, "with baseUrl:", baseUrl);
      // Send the verification email
      const { success, previewUrl } = await sendVerificationEmail(user, baseUrl);
      
      if (!success) {
        return res.status(500).json({ message: "Failed to send verification email" });
      }
      
      // In development, return the previewUrl for easy testing
      if (process.env.NODE_ENV !== 'production' && previewUrl) {
        return res.status(200).json({ 
          message: "Verification email sent, please check your inbox",
          previewUrl
        });
      }
      
      return res.status(200).json({ message: "Verification email sent, please check your inbox" });
    } catch (error: any) {
      console.error('Debug - Email verification request error:', error);
      res.status(500).json({ message: "Server error" });
    }
  });
  
  // Verify email with token - Endpoint moved to routes.ts
  // This comment is kept to note that the endpoint was moved to prevent future duplication
  
  // Apply discount code
  app.post("/api/apply-discount", cors(authCorsOptions), async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Not authenticated" });
      }
      
      const { code } = req.body;
      
      if (!code) {
        return res.status(400).json({ message: "Discount code is required" });
      }
      
      const success = await storage.applyDiscountCode(req.user.id, code);
      
      if (!success) {
        return res.status(400).json({ message: "Invalid discount code" });
      }
      
      const user = await storage.getUser(req.user.id);
      
      return res.status(200).json({ 
        message: "Discount code applied successfully",
        user: {
          id: user?.id,
          username: user?.username,
          membershipTier: user?.membershipTier,
          membershipExpiry: user?.membershipExpiry
        }
      });
    } catch (error: any) {
      console.error('Debug - Apply discount code error:', error);
      res.status(500).json({ message: "Server error" });
    }
  });

  app.post("/api/logout", cors(authCorsOptions), (req, res) => {
    console.log('Debug - Logout attempt:', { 
      userId: req.user?.id,
      sessionId: req.sessionID,
      hasSession: !!req.session
    });

    // Set logout flag to prevent session repair
    if (req.session) {
      req.session.intentionalLogout = true;
    }

    // If not logged in, still proceed with clearing cookies
    // This ensures that even if server-side session is lost, client still gets cleaned up
    if (!req.user) {
      console.log('Debug - Logout requested while not logged in, still clearing cookies');
      
      // Define common cookie clearing options
      const secureCookieOptions = {
        path: '/',
        httpOnly: true,
        secure: true
      };
      
      // Clear with both lax and none settings to handle all possible scenarios
      res.clearCookie('connect.sid', { ...secureCookieOptions, sameSite: 'lax' });
      res.clearCookie('connect.sid', { ...secureCookieOptions, sameSite: 'lax' });
      
      res.clearCookie('botli_sid', { ...secureCookieOptions, sameSite: 'lax' });
      res.clearCookie('botli_sid', { ...secureCookieOptions, sameSite: 'lax' });
      
      // Clear any legacy cookie names
      res.clearCookie('sid', { ...secureCookieOptions, sameSite: 'lax' });
      res.clearCookie('sid', { ...secureCookieOptions, sameSite: 'lax' });
      
      // Set cache control and security headers
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      
      // Add CORS headers explicitly
      res.header('Access-Control-Allow-Credentials', 'true');
      res.header('Access-Control-Allow-Origin', req.headers.origin || '*');
      
      return res.status(200).json({ message: "Session cleared" });
    }
    
    // Set forcedLogout to true for this user
    const userId = req.user.id;
    storage.updateUser(userId, { forcedLogout: true })
      .then(() => {
        req.logout((err) => {
          if (err) {
            console.error('Debug - Logout error:', err);
            // Still attempt to destroy session even if logout fails
            if (req.session) {
              req.session.destroy((sessionErr) => {
                if (sessionErr) {
                  console.error('Debug - Session destruction error after logout error:', sessionErr);
                }
                // Define common cookie clearing options for security
                const secureCookieOptions = {
                  path: '/',
                  httpOnly: true,
                  secure: true
                };
                
                // Clear with both lax and none settings to handle all possible scenarios
                res.clearCookie('connect.sid', { ...secureCookieOptions, sameSite: 'lax' });
                res.clearCookie('connect.sid', { ...secureCookieOptions, sameSite: 'lax' });
                
                res.clearCookie('botli_sid', { ...secureCookieOptions, sameSite: 'lax' });
                res.clearCookie('botli_sid', { ...secureCookieOptions, sameSite: 'lax' });
                
                // Clear any legacy cookie names as well
                res.clearCookie('sid', { ...secureCookieOptions, sameSite: 'lax' });
                res.clearCookie('sid', { ...secureCookieOptions, sameSite: 'lax' });
                
                return res.status(200).json({ message: "Partial logout successful" });
              });
            } else {
              // Define common cookie clearing options for security
              const secureCookieOptions = {
                path: '/',
                httpOnly: true,
                secure: true
              };
              
              // Clear with both lax and none settings to handle all possible scenarios
              res.clearCookie('connect.sid', { ...secureCookieOptions, sameSite: 'lax' });
              res.clearCookie('connect.sid', { ...secureCookieOptions, sameSite: 'lax' });
              
              res.clearCookie('botli_sid', { ...secureCookieOptions, sameSite: 'lax' });
              res.clearCookie('botli_sid', { ...secureCookieOptions, sameSite: 'lax' });
              
              // Clear any legacy cookie names as well
              res.clearCookie('sid', { ...secureCookieOptions, sameSite: 'lax' });
              res.clearCookie('sid', { ...secureCookieOptions, sameSite: 'lax' });
              
              return res.status(200).json({ message: "Partial logout successful" });
            }
          } else {
            // Successful logout, now destroy session
            if (req.session) {
              req.session.destroy((err) => {
                if (err) {
                  console.error('Debug - Session destruction error:', err);
                  // Define common cookie clearing options for security
                  const secureCookieOptions = {
                    path: '/',
                    httpOnly: true,
                    secure: true
                  };
                  
                  // Clear with both lax and none settings to handle all possible scenarios
                  res.clearCookie('connect.sid', { ...secureCookieOptions, sameSite: 'lax' });
                  res.clearCookie('connect.sid', { ...secureCookieOptions, sameSite: 'lax' });
                  
                  res.clearCookie('botli_sid', { ...secureCookieOptions, sameSite: 'lax' });
                  res.clearCookie('botli_sid', { ...secureCookieOptions, sameSite: 'lax' });
                  
                  // Clear any legacy cookie names as well
                  res.clearCookie('sid', { ...secureCookieOptions, sameSite: 'lax' });
                  res.clearCookie('sid', { ...secureCookieOptions, sameSite: 'lax' });
                  
                  return res.status(200).json({ message: "Partial logout successful" });
                }
                console.log('Debug - Logout successful');
                
                // Define common cookie clearing options for security
                const secureCookieOptions = {
                  path: '/',
                  httpOnly: true,
                  secure: true
                };
                
                // Clear with both lax and none settings to handle all possible scenarios
                res.clearCookie('connect.sid', { ...secureCookieOptions, sameSite: 'lax' });
                res.clearCookie('connect.sid', { ...secureCookieOptions, sameSite: 'lax' });
                
                res.clearCookie('botli_sid', { ...secureCookieOptions, sameSite: 'lax' });
                res.clearCookie('botli_sid', { ...secureCookieOptions, sameSite: 'lax' });
                
                // Clear any legacy cookie names as well
                res.clearCookie('sid', { ...secureCookieOptions, sameSite: 'lax' });
                res.clearCookie('sid', { ...secureCookieOptions, sameSite: 'lax' });
                
                // Set cache control and security headers
                res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
                res.setHeader('Pragma', 'no-cache');
                res.setHeader('Expires', '0');
                
                res.status(200).json({ success: true, message: "Logout successful" });
              });
            } else {
              console.log('Debug - Logout successful but no session to destroy');
              
              // Define common cookie clearing options for security
              const secureCookieOptions = {
                path: '/',
                httpOnly: true,
                secure: true
              };
              
              // Clear with both lax and none settings to handle all possible scenarios
              res.clearCookie('connect.sid', { ...secureCookieOptions, sameSite: 'lax' });
              res.clearCookie('connect.sid', { ...secureCookieOptions, sameSite: 'lax' });
              
              res.clearCookie('botli_sid', { ...secureCookieOptions, sameSite: 'lax' });
              res.clearCookie('botli_sid', { ...secureCookieOptions, sameSite: 'lax' });
              
              // Clear any legacy cookie names as well
              res.clearCookie('sid', { ...secureCookieOptions, sameSite: 'lax' });
              res.clearCookie('sid', { ...secureCookieOptions, sameSite: 'lax' });
              
              res.status(200).json({ success: true, message: "Logout successful" });
            }
          }
        });
      })
      .catch(err => {
        console.error('Debug - Error updating forcedLogout flag:', err);
        // Still attempt to logout and destroy session even if updating user fails
        if (req.user) {
          req.logout((logoutErr) => {
            if (logoutErr) {
              console.error('Debug - Logout error after user update error:', logoutErr);
            }
            if (req.session) {
              req.session.destroy((sessionErr) => {
                if (sessionErr) {
                  console.error('Debug - Session destruction error after user update error:', sessionErr);
                }
              });
            }
          });
        }
        // Always clear cookies with secure settings
        // Define common cookie clearing options for security
        const secureCookieOptions = {
          path: '/',
          httpOnly: true,
          secure: true
        };
        
        // Clear with both lax and none settings to handle all possible scenarios
        res.clearCookie('connect.sid', { ...secureCookieOptions, sameSite: 'lax' });
        res.clearCookie('connect.sid', { ...secureCookieOptions, sameSite: 'lax' });
        
        res.clearCookie('botli_sid', { ...secureCookieOptions, sameSite: 'lax' });
        res.clearCookie('botli_sid', { ...secureCookieOptions, sameSite: 'lax' });
        
        // Clear any legacy cookie names as well
        res.clearCookie('sid', { ...secureCookieOptions, sameSite: 'lax' });
        res.clearCookie('sid', { ...secureCookieOptions, sameSite: 'lax' });
        
        res.status(200).json({ message: "Partial logout successful" });
      });
  });
}

// Create a standalone export function for 2FA verification
export async function verifyTwoFactorCode(user: SelectUser, code: string): Promise<boolean> {
  try {
    // For text/email 2FA via database-stored tokens
    if ((user.twoFactorMethod === 'email' || user.twoFactorMethod === 'sms' || user.twoFactorMethod === 'phone')) {
      // First, try to verify using the database token
      const { verifyDatabaseToken } = await import('./utils/two-factor');
      const dbVerified = await verifyDatabaseToken(user.id, code);
      if (dbVerified) {
        return true;
      }
      
      // Fallback to the old method for backward compatibility
      // This will be phased out once all users are on the new system
      if (user.twoFASetupCode && user.twoFASetupCode === code) {
        console.log('Debug - Verifying with legacy 2FA method for user:', user.id);
        // After successful verification, clear the stored code
        await storage.updateUser(user.id, { twoFASetupCode: null });
        return true;
      }
      
      return false;
    }
    
    // For authenticator app 2FA
    if (user.twoFactorMethod === 'authenticator' && user.twoFactorSecret) {
      const { verifyAuthenticatorCode } = await import('./utils/two-factor');
      return verifyAuthenticatorCode(user.twoFactorSecret, code);
    }
    
    return false;
  } catch (error) {
    console.error('Error verifying 2FA code:', error);
    return false;
  }
}