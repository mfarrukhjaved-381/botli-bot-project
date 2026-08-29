/**
 * Audit Logging Service
 * 
 * This service provides comprehensive security audit logging capabilities for the BINGBOT platform.
 * It records critical security events with detailed context information for incident response,
 * compliance, and forensic analysis.
 */

import fs from 'fs';
import path from 'path';
import util from 'util';
import * as crypto from 'crypto';

// Constants for audit config
const AUDIT_LOG_FILE = process.env.AUDIT_LOG_FILE || 'security-audit.log';
const AUDIT_LOG_PATH = path.resolve('.', AUDIT_LOG_FILE);
const AUDIT_INTEGRITY_FILE = process.env.AUDIT_INTEGRITY_FILE || 'audit-integrity.json';
const AUDIT_INTEGRITY_PATH = path.resolve('.', AUDIT_INTEGRITY_FILE);
const SENSITIVE_FIELDS = ['password', 'secret', 'token', 'creditCard', 'ssn', 'apiKey'];
const MAX_LOG_SIZE = 10 * 1024 * 1024; // 10 MB

// Tamper-proofing constants
import { randomBytes } from 'crypto';
const AUDIT_SECRET_KEY = process.env.AUDIT_SECRET_KEY || randomBytes(32).toString('hex');
const ALGORITHM = 'sha256';
const MAX_BACKUP_FILES = 5;

// Define audit severity levels
export enum AuditSeverity {
  INFO = 'INFO',
  WARNING = 'WARNING',
  ERROR = 'ERROR',
  CRITICAL = 'CRITICAL'
}

// Define audit event categories
export enum AuditCategory {
  AUTHENTICATION = 'AUTHENTICATION',
  AUTHORIZATION = 'AUTHORIZATION',
  USER_MANAGEMENT = 'USER_MANAGEMENT',
  DATA_ACCESS = 'DATA_ACCESS',
  CONFIGURATION = 'CONFIGURATION',
  API_ACCESS = 'API_ACCESS',
  SYSTEM = 'SYSTEM',
  BOT_MANAGEMENT = 'BOT_MANAGEMENT',
  PAYMENT = 'PAYMENT',
  PAYMENTS = 'PAYMENTS',  // Additional alias for payment-related events
  SECURITY = 'SECURITY',  // Added for security-specific events
  COMPLIANCE = 'COMPLIANCE',
  TRADING = 'TRADING'  // Trading operations and multi-exchange activities
}

// Audit entry interface
export interface AuditEntry {
  timestamp: string;
  category: AuditCategory;
  severity: AuditSeverity;
  userId?: number;
  username?: string;
  email?: string;
  role?: string;
  action: string;
  resource?: string;
  ipAddress?: string;
  userAgent?: string;
  details?: Record<string, any>;
  outcome: 'SUCCESS' | 'FAILURE';
  sessionId?: string;
  requestId?: string;
  // Tamper-proofing fields
  sequenceNumber?: number;
  previousHash?: string;
  entryHash?: string;
  signature?: string;
}

// Integrity tracking interface
interface IntegrityState {
  lastSequenceNumber: number;
  lastHash: string;
  totalEntries: number;
  createdAt: string;
  lastUpdated: string;
}

/**
 * Checks if the audit log file needs rotation based on size
 */
function checkLogRotation() {
  try {
    // Check if file exists
    if (!fs.existsSync(AUDIT_LOG_PATH)) {
      return false;
    }

    // Check file size
    const stats = fs.statSync(AUDIT_LOG_PATH);
    return stats.size >= MAX_LOG_SIZE;
  } catch (error) {
    console.error('Error checking log file size:', error);
    return false;
  }
}

/**
 * Rotates audit log files when they reach the maximum size
 */
function rotateLogFiles() {
  try {
    // If file doesn't exist yet, no need to rotate
    if (!fs.existsSync(AUDIT_LOG_PATH)) {
      return;
    }

    // Rename existing backup files
    for (let i = MAX_BACKUP_FILES - 1; i >= 1; i--) {
      const currentFile = `${AUDIT_LOG_FILE}.${i}`;
      const nextFile = `${AUDIT_LOG_FILE}.${i + 1}`;
      if (fs.existsSync(currentFile) && i < MAX_BACKUP_FILES) {
        fs.renameSync(currentFile, nextFile);
      }
    }

    // Rename current log file to .1
    fs.renameSync(AUDIT_LOG_PATH, `${AUDIT_LOG_FILE}.1`);
    
    // Create a fresh log file
    fs.writeFileSync(AUDIT_LOG_PATH, '', { flag: 'w' });
    
    console.log(`Rotated audit log file: ${AUDIT_LOG_PATH}`);
  } catch (error) {
    console.error('Error rotating log files:', error);
  }
}

/**
 * Redacts sensitive information from audit logs
 */
function redactSensitiveInfo(obj: Record<string, any>): Record<string, any> {
  if (!obj || typeof obj !== 'object') {
    return obj;
  }

  const redacted = { ...obj };
  
  for (const key in redacted) {
    // Check if this is a sensitive field
    const isSensitive = SENSITIVE_FIELDS.some(field => 
      key.toLowerCase().includes(field.toLowerCase())
    );
    
    if (isSensitive && redacted[key]) {
      if (typeof redacted[key] === 'string') {
        // For strings, show only first and last characters
        const value = redacted[key] as string;
        if (value.length > 6) {
          redacted[key] = `${value.substring(0, 2)}***${value.substring(value.length - 2)}`;
        } else {
          redacted[key] = '******';
        }
      } else {
        // For other types, completely redact
        redacted[key] = '[REDACTED]';
      }
    } else if (typeof redacted[key] === 'object' && redacted[key] !== null) {
      // Recursively redact nested objects
      redacted[key] = redactSensitiveInfo(redacted[key]);
    }
  }
  
  return redacted;
}

/**
 * Extracts user information for audit logs
 */
function extractUserInfo(user: any | undefined): { userId?: number, username?: string, email?: string, role?: string } {
  if (!user) {
    return {};
  }
  
  return {
    userId: user.id,
    username: user.username || undefined,
    email: user.email || undefined,
    role: user.role || (user.isAdmin ? 'admin' : undefined)
  };
}

/**
 * Extracts request information for audit logs
 */
function extractRequestInfo(req: any | undefined): { ipAddress?: string, userAgent?: string, sessionId?: string } {
  if (!req) {
    return {};
  }
  
  return {
    ipAddress: req.ip || req.headers?.['x-forwarded-for'] || undefined,
    userAgent: req.headers?.['user-agent'] || undefined,
    sessionId: req.sessionID || undefined
  };
}

/**
 * Generates a unique request ID for tracking request flows
 */
function generateRequestId(): string {
  return crypto.randomBytes(8).toString('hex');
}

/**
 * Gets the current integrity state from file or creates initial state
 */
function getIntegrityState(): IntegrityState {
  try {
    if (fs.existsSync(AUDIT_INTEGRITY_PATH)) {
      const data = fs.readFileSync(AUDIT_INTEGRITY_PATH, 'utf8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.warn('Could not read integrity state, creating new one:', error instanceof Error ? error.message : String(error));
  }
  
  // Return initial state
  const initialState: IntegrityState = {
    lastSequenceNumber: 0,
    lastHash: crypto.createHash(ALGORITHM).update('AUDIT_LOG_INIT').digest('hex'),
    totalEntries: 0,
    createdAt: new Date().toISOString(),
    lastUpdated: new Date().toISOString()
  };
  
  saveIntegrityState(initialState);
  return initialState;
}

/**
 * Saves the integrity state to file
 */
function saveIntegrityState(state: IntegrityState): void {
  try {
    fs.writeFileSync(AUDIT_INTEGRITY_PATH, JSON.stringify(state, null, 2));
  } catch (error) {
    console.error('Failed to save integrity state:', error instanceof Error ? error.message : String(error));
  }
}

/**
 * Generates a cryptographic hash for an audit entry
 */
function generateEntryHash(entry: Omit<AuditEntry, 'entryHash' | 'signature'>): string {
  // Create a deterministic string representation
  const dataToHash = JSON.stringify({
    timestamp: entry.timestamp,
    category: entry.category,
    severity: entry.severity,
    action: entry.action,
    outcome: entry.outcome,
    sequenceNumber: entry.sequenceNumber,
    previousHash: entry.previousHash,
    requestId: entry.requestId,
    userId: entry.userId,
    resource: entry.resource,
    // Include other relevant fields but exclude sensitive details
    ipAddress: entry.ipAddress,
    userAgent: entry.userAgent?.substring(0, 50) // Limit user agent for consistency
  });
  
  return crypto.createHash(ALGORITHM).update(dataToHash).digest('hex');
}

/**
 * Generates a digital signature for an audit entry
 */
function generateSignature(entryHash: string, sequenceNumber: number): string {
  const dataToSign = `${entryHash}:${sequenceNumber}:${AUDIT_SECRET_KEY}`;
  return crypto.createHash(ALGORITHM).update(dataToSign).digest('hex');
}

/**
 * Verifies the integrity of an audit entry
 */
function verifyEntry(entry: AuditEntry): boolean {
  try {
    // Recreate the entry without hash and signature
    const entryForHashing = { ...entry };
    delete entryForHashing.entryHash;
    delete entryForHashing.signature;
    
    // Verify hash
    const expectedHash = generateEntryHash(entryForHashing);
    if (entry.entryHash !== expectedHash) {
      return false;
    }
    
    // Verify signature
    const expectedSignature = generateSignature(entry.entryHash!, entry.sequenceNumber!);
    return entry.signature === expectedSignature;
  } catch (error) {
    console.error('Error verifying entry:', error instanceof Error ? error.message : String(error));
    return false;
  }
}

/**
 * Logs an audit event to the file system with tamper-proofing
 */
export function logAuditEvent(
  category: AuditCategory,
  severity: AuditSeverity,
  action: string,
  outcome: 'SUCCESS' | 'FAILURE',
  options: {
    user?: any,
    req?: any,
    resource?: string,
    details?: Record<string, any>,
    requestId?: string
  } = {}
): void {
  try {
    // Check if log rotation is needed
    if (checkLogRotation()) {
      rotateLogFiles();
    }

    // Get current integrity state
    const integrityState = getIntegrityState();
    
    // Parse user data
    const userInfo = extractUserInfo(options.user);
    
    // Parse request data
    const requestInfo = extractRequestInfo(options.req);
    
    // Redact sensitive information
    const safeDetails = options.details ? redactSensitiveInfo(options.details) : undefined;
    
    // Create the audit entry with tamper-proofing fields
    const entryWithoutHash: Omit<AuditEntry, 'entryHash' | 'signature'> = {
      timestamp: new Date().toISOString(),
      category,
      severity,
      action,
      outcome,
      resource: options.resource,
      requestId: options.requestId || generateRequestId(),
      sequenceNumber: integrityState.lastSequenceNumber + 1,
      previousHash: integrityState.lastHash,
      ...userInfo,
      ...requestInfo,
      details: safeDetails
    };
    
    // Generate hash and signature
    const entryHash = generateEntryHash(entryWithoutHash);
    const signature = generateSignature(entryHash, entryWithoutHash.sequenceNumber!);
    
    // Complete the entry
    const entry: AuditEntry = {
      ...entryWithoutHash,
      entryHash,
      signature
    };
    
    // Update integrity state
    const newIntegrityState: IntegrityState = {
      lastSequenceNumber: entry.sequenceNumber!,
      lastHash: entryHash,
      totalEntries: integrityState.totalEntries + 1,
      createdAt: integrityState.createdAt,
      lastUpdated: new Date().toISOString()
    };
    
    // Save both the log entry and integrity state
    const logEntry = JSON.stringify(entry);
    fs.appendFileSync(AUDIT_LOG_PATH, `${logEntry}\n`);
    saveIntegrityState(newIntegrityState);
    
    // For critical events, also output to console
    if (severity === AuditSeverity.CRITICAL || severity === AuditSeverity.ERROR) {
      console.error(`[AUDIT] ${severity} - ${category} - ${action} - ${outcome}`);
    }
  } catch (error) {
    // Fallback to console if there's an error with the audit logging
    console.error('Failed to write audit log:', error);
    console.error('Audit event data:', { category, severity, action, outcome, ...options });
  }
}

/**
 * Verifies the integrity of the entire audit log chain
 */
export async function verifyAuditLogIntegrity(): Promise<{
  isValid: boolean;
  totalEntries: number;
  verifiedEntries: number;
  invalidEntries: number;
  errors: string[];
}> {
  const result = {
    isValid: true,
    totalEntries: 0,
    verifiedEntries: 0,
    invalidEntries: 0,
    errors: [] as string[]
  };

  try {
    if (!fs.existsSync(AUDIT_LOG_PATH)) {
      result.errors.push('Audit log file does not exist');
      result.isValid = false;
      return result;
    }

    const fileContent = await fs.promises.readFile(AUDIT_LOG_PATH, 'utf8');
    const lines = fileContent.split('\n').filter(line => line.trim() !== '');
    result.totalEntries = lines.length;

    let previousHash: string | undefined;
    let expectedSequence = 1;

    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      try {
        const entry: AuditEntry = JSON.parse(line);
        
        // Check if entry has tamper-proofing fields
        if (!entry.sequenceNumber || !entry.entryHash || !entry.signature) {
          // Skip entries without tamper-proofing (legacy entries)
          continue;
        }

        // Verify sequence number
        if (entry.sequenceNumber !== expectedSequence) {
          result.errors.push(`Entry ${index + 1}: Invalid sequence number. Expected ${expectedSequence}, got ${entry.sequenceNumber}`);
          result.invalidEntries++;
          continue;
        }

        // Verify previous hash chain
        if (previousHash && entry.previousHash !== previousHash) {
          result.errors.push(`Entry ${index + 1}: Broken hash chain. Expected previous hash ${previousHash}, got ${entry.previousHash}`);
          result.invalidEntries++;
          continue;
        }

        // Verify entry integrity
        if (!verifyEntry(entry)) {
          result.errors.push(`Entry ${index + 1}: Failed integrity verification`);
          result.invalidEntries++;
          continue;
        }

        result.verifiedEntries++;
        previousHash = entry.entryHash;
        expectedSequence++;

      } catch (error) {
        result.errors.push(`Entry ${index + 1}: Failed to parse JSON - ${error instanceof Error ? error.message : String(error)}`);
        result.invalidEntries++;
      }
    }

    if (result.invalidEntries > 0) {
      result.isValid = false;
    }

  } catch (error) {
    result.errors.push(`Failed to verify audit log: ${error instanceof Error ? error.message : String(error)}`);
    result.isValid = false;
  }

  return result;
}

/**
 * Gets the recent audit logs (for admin dashboard)
 */
export async function getRecentAuditLogs(
  limit: number = 100, 
  filterOptions: {
    category?: AuditCategory,
    severity?: AuditSeverity,
    userId?: number,
    startDate?: Date,
    endDate?: Date
  } = {}
): Promise<AuditEntry[]> {
  try {
    // Check if the log file exists
    if (!fs.existsSync(AUDIT_LOG_PATH)) {
      return [];
    }

    // Read the file
    const fileContent = await fs.promises.readFile(AUDIT_LOG_PATH, 'utf8');
    
    // Split by newlines and parse each line as JSON
    const allLogs = fileContent
      .split('\n')
      .filter(line => line.trim() !== '')
      .map(line => JSON.parse(line) as AuditEntry)
      .filter(entry => {
        // Apply filters
        if (filterOptions.category && entry.category !== filterOptions.category) {
          return false;
        }
        if (filterOptions.severity && entry.severity !== filterOptions.severity) {
          return false;
        }
        if (filterOptions.userId && entry.userId !== filterOptions.userId) {
          return false;
        }
        if (filterOptions.startDate && new Date(entry.timestamp) < filterOptions.startDate) {
          return false;
        }
        if (filterOptions.endDate && new Date(entry.timestamp) > filterOptions.endDate) {
          return false;
        }
        return true;
      })
      // Sort by timestamp descending (most recent first)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    
    // Return only the requested number of logs
    return allLogs.slice(0, limit);
  } catch (error) {
    console.error('Error reading audit logs:', error);
    return [];
  }
}

// Create middleware for HTTP request auditing
export function createAuditMiddleware() {
  return (req: any, res: any, next: any) => {
    // Generate a request ID to track the entire request cycle
    const requestId = generateRequestId();
    req.requestId = requestId;
    
    // Store original end method to intercept it
    const originalEnd = res.end;
    
    // Track when the request started
    const startTime = Date.now();
    
    // Override end method
    res.end = function(...args: any[]) {
      // Calculate request duration
      const duration = Date.now() - startTime;
      
      // Only audit API requests to reduce noise
      if (req.path.startsWith('/api/')) {
        // Determine the appropriate category based on the path
        let category = AuditCategory.API_ACCESS;
        if (req.path.includes('auth') || req.path.includes('login') || req.path.includes('logout')) {
          category = AuditCategory.AUTHENTICATION;
        } else if (req.path.includes('user') || req.path.includes('admin')) {
          category = AuditCategory.USER_MANAGEMENT;
        } else if (req.path.includes('bot')) {
          category = AuditCategory.BOT_MANAGEMENT;
        } else if (req.path.includes('payment') || req.path.includes('stripe')) {
          category = AuditCategory.PAYMENT;
        }
        
        // Determine severity based on status code
        let severity = AuditSeverity.INFO;
        if (res.statusCode >= 400 && res.statusCode < 500) {
          severity = AuditSeverity.WARNING;
        } else if (res.statusCode >= 500) {
          severity = AuditSeverity.ERROR;
        }
        
        // Create audit entry
        logAuditEvent(
          category,
          severity,
          `HTTP ${req.method} ${req.path}`,
          res.statusCode < 400 ? 'SUCCESS' : 'FAILURE',
          {
            user: req.user,
            req,
            resource: req.path,
            requestId,
            details: {
              method: req.method,
              statusCode: res.statusCode,
              query: req.query,
              // Don't log full request body to avoid capturing sensitive data
              // especially for authentication endpoints
              hasBody: !!req.body,
              contentType: req.headers?.['content-type'],
              duration: `${duration}ms`,
              userAuthenticated: req.isAuthenticated ? req.isAuthenticated() : false
            }
          }
        );
      }
      
      // Call the original end method
      return originalEnd.apply(res, args);
    };
    
    next();
  };
}

// Initialize the audit log service
export function initializeAuditService() {
  console.log(`Audit logging initialized. Logs will be written to: ${AUDIT_LOG_PATH}`);
  
  // Log system startup
  logAuditEvent(
    AuditCategory.SYSTEM,
    AuditSeverity.INFO,
    'SYSTEM_STARTUP',
    'SUCCESS',
    {
      details: {
        version: process.env.npm_package_version || 'unknown',
        nodeEnv: process.env.NODE_ENV || 'development',
        timestamp: new Date().toISOString()
      }
    }
  );
  
  // Set up error handler for uncaught exceptions to audit them
  process.on('uncaughtException', (error) => {
    logAuditEvent(
      AuditCategory.SYSTEM,
      AuditSeverity.CRITICAL,
      'UNCAUGHT_EXCEPTION',
      'FAILURE',
      {
        details: {
          error: error.message,
          stack: error.stack,
          name: error.name
        }
      }
    );
    
    // Re-throw after logging (this will crash the process)
    throw error;
  });
  
  // Set up handler for unhandled promise rejections
  process.on('unhandledRejection', (reason, promise) => {
    logAuditEvent(
      AuditCategory.SYSTEM,
      AuditSeverity.ERROR,
      'UNHANDLED_REJECTION',
      'FAILURE',
      {
        details: {
          reason: reason instanceof Error ? reason.message : String(reason),
          stack: reason instanceof Error ? reason.stack : undefined
        }
      }
    );
  });
}

// Export a convenience function for common authentication auditing
export function auditAuthEvent(
  action: string,
  outcome: 'SUCCESS' | 'FAILURE',
  options: {
    user?: any,
    req?: any,
    details?: Record<string, any>
  }
) {
  const severity = outcome === 'SUCCESS' ? AuditSeverity.INFO : AuditSeverity.WARNING;
  
  logAuditEvent(
    AuditCategory.AUTHENTICATION,
    severity,
    action,
    outcome,
    options
  );
}

// Export a convenience function for critical security events
export function auditSecurityEvent(
  action: string,
  outcome: 'SUCCESS' | 'FAILURE',
  options: {
    user?: any,
    req?: any,
    details?: Record<string, any>
  }
) {
  const severity = outcome === 'SUCCESS' ? AuditSeverity.WARNING : AuditSeverity.CRITICAL;
  
  logAuditEvent(
    AuditCategory.AUTHORIZATION,
    severity,
    action,
    outcome,
    options
  );
}

// Export a convenience function for admin actions
export function auditAdminAction(
  action: string,
  outcome: 'SUCCESS' | 'FAILURE',
  options: {
    user?: any,
    req?: any,
    targetUser?: any,
    details?: Record<string, any>
  }
) {
  const severity = outcome === 'SUCCESS' ? AuditSeverity.INFO : AuditSeverity.WARNING;
  
  // Add the target user to the details
  const details = { ...options.details };
  if (options.targetUser) {
    details.targetUser = {
      id: options.targetUser.id,
      email: options.targetUser.email,
      username: options.targetUser.username
    };
  }
  
  logAuditEvent(
    AuditCategory.USER_MANAGEMENT,
    severity,
    action,
    outcome,
    {
      user: options.user,
      req: options.req,
      details
    }
  );
}