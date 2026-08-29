/**
 * Audit API Routes
 * 
 * Provides secure API endpoints for viewing and managing audit logs
 * Accessible only to admin and support users with proper authentication
 */

import express from 'express';
// Fix path for middleware import
import { requireAdmin, requireSupport } from '../middleware/unified-auth';
import { 
  getRecentAuditLogs, 
  verifyAuditLogIntegrity,
  AuditCategory, 
  AuditSeverity,
  auditAdminAction
} from '../services/audit';

const router = express.Router();

/**
 * GET /api/audit/logs
 * 
 * Returns recent audit logs with optional filtering
 * Restricted to admin and support users
 */
router.get('/logs', requireSupport, async (req, res) => {
  try {
    // Parse query parameters with validation
    const limit = req.query.limit ? Math.min(parseInt(req.query.limit as string), 1000) : 100;
    
    // Parse filter options
    const filterOptions: any = {};
    
    // Add category filter if provided and valid
    if (req.query.category && Object.values(AuditCategory).includes(req.query.category as AuditCategory)) {
      filterOptions.category = req.query.category;
    }
    
    // Add severity filter if provided and valid
    if (req.query.severity && Object.values(AuditSeverity).includes(req.query.severity as AuditSeverity)) {
      filterOptions.severity = req.query.severity;
    }
    
    // Add user filter if provided
    if (req.query.userId && !isNaN(parseInt(req.query.userId as string))) {
      filterOptions.userId = parseInt(req.query.userId as string);
    }
    
    // Add date range filters if provided
    if (req.query.startDate) {
      filterOptions.startDate = new Date(req.query.startDate as string);
    }
    
    if (req.query.endDate) {
      filterOptions.endDate = new Date(req.query.endDate as string);
    }
    
    // Get the logs with filtering
    const logs = await getRecentAuditLogs(limit, filterOptions);
    
    // Record this access in the audit log
    auditAdminAction(
      'VIEW_AUDIT_LOGS',
      'SUCCESS',
      {
        user: req.user,
        req,
        details: {
          limit,
          filters: filterOptions,
          resultCount: logs.length
        }
      }
    );
    
    // Return the logs
    res.json({
      count: logs.length,
      logs
    });
  } catch (error) {
    console.error('Error retrieving audit logs:', error);
    
    // Record the error
    auditAdminAction(
      'VIEW_AUDIT_LOGS',
      'FAILURE',
      {
        user: req.user,
        req,
        details: {
          error: error instanceof Error ? error.message : String(error)
        }
      }
    );
    
    res.status(500).json({ message: 'Failed to retrieve audit logs' });
  }
});

/**
 * GET /api/audit/categories
 * 
 * Returns available audit log categories
 * Restricted to admin and support users
 */
router.get('/categories', requireSupport, (req, res) => {
  res.json({
    categories: Object.values(AuditCategory)
  });
});

/**
 * GET /api/audit/severities
 * 
 * Returns available audit log severity levels
 * Restricted to admin and support users
 */
router.get('/severities', requireSupport, (req, res) => {
  res.json({
    severities: Object.values(AuditSeverity)
  });
});

/**
 * GET /api/audit/verify-integrity
 * 
 * Verifies the integrity of the audit log chain
 * Restricted to admin users only
 */
router.get('/verify-integrity', requireAdmin, async (req, res) => {
  try {
    // Record this verification attempt
    auditAdminAction(
      'VERIFY_AUDIT_INTEGRITY',
      'SUCCESS',
      {
        user: req.user,
        req,
        details: {
          requestedBy: req.user?.username || 'unknown'
        }
      }
    );

    const verificationResult = await verifyAuditLogIntegrity();
    
    res.json({
      success: true,
      integrity: verificationResult
    });
  } catch (error) {
    // Record the failure
    auditAdminAction(
      'VERIFY_AUDIT_INTEGRITY',
      'FAILURE',
      {
        user: req.user,
        req,
        details: {
          error: error instanceof Error ? error.message : String(error)
        }
      }
    );
    
    res.status(500).json({
      success: false,
      message: 'Failed to verify audit log integrity',
      error: error instanceof Error ? error.message : String(error)
    });
  }
});

export default router;