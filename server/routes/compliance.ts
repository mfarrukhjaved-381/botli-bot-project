/**
 * Legal Compliance API Routes
 * Handles agreement tracking and compliance reporting
 */

import { Router } from 'express';
import { recordRegistrationAgreements, generateComplianceReport, generateBrowserFingerprint } from '../services/legal-compliance';
import { requireAuth } from '../middleware/unified-auth';

const router = Router();

// Record registration agreements
router.post('/registration-agreements', async (req, res) => {
  try {
    const { userId, agreements } = req.body;
    
    if (!userId || !agreements) {
      return res.status(400).json({
        success: false,
        message: 'User ID and agreements are required'
      });
    }

    const ipAddress = req.ip || req.connection.remoteAddress || 'unknown';
    const userAgent = req.headers['user-agent'] || '';
    const sessionId = req.session?.id || '';

    await recordRegistrationAgreements(
      userId,
      agreements,
      {
        ipAddress,
        userAgent,
        sessionId,
        browserFingerprint: generateBrowserFingerprint(userAgent, ipAddress),
        referrerUrl: req.headers.referer
      }
    );

    res.json({
      success: true,
      message: 'Registration agreements recorded successfully'
    });
  } catch (error) {
    console.error('Error recording registration agreements:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to record registration agreements'
    });
  }
});

// Get compliance report for user
router.get('/compliance-report/:userId', requireAuth, async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    
    // Only allow users to access their own compliance report, or admins
    if (req.user!.id !== userId && req.user!.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    const report = await generateComplianceReport(userId);
    
    res.json({
      success: true,
      data: report
    });
  } catch (error) {
    console.error('Error generating compliance report:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate compliance report'
    });
  }
});

export default router;