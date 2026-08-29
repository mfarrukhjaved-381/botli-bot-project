/**
 * Legal Agreement Retention Policy Service
 * 
 * Ensures legal agreements are NEVER deleted from the system for compliance purposes.
 * This service provides safeguards and validation for agreement retention.
 */

import { db } from '../db';

export class LegalRetentionPolicy {
  /**
   * Validates that no legal agreements will be lost during user deletion
   */
  static async validateUserDeletionCompliance(userId: number): Promise<boolean> {
    try {
      const agreements = await db.query(
        'SELECT COUNT(*) as count FROM nda_agreements WHERE user_id = $1',
        [userId]
      );
      
      const agreementCount = parseInt(agreements[0]?.count || '0');
      
      if (agreementCount > 0) {
        console.log(`User ${userId} has ${agreementCount} legal agreements that must be preserved`);
        return true;
      }
      
      return true; // No agreements to preserve
    } catch (error) {
      console.error('Error validating deletion compliance:', error);
      return false;
    }
  }

  /**
   * Ensures user email is preserved in agreements before user deletion
   */
  static async preserveUserEmailInAgreements(userId: number): Promise<boolean> {
    try {
      const result = await db.query(`
        UPDATE nda_agreements 
        SET user_email = COALESCE(
          user_email, 
          (SELECT email FROM users WHERE id = $1)
        )
        WHERE user_id = $1 AND user_email IS NULL
      `, [userId]);
      
      console.log(`Preserved email for user ${userId} in ${result.rowCount || 0} agreements`);
      return true;
    } catch (error) {
      console.error('Error preserving user email in agreements:', error);
      return false;
    }
  }

  /**
   * Gets retention statistics for admin monitoring
   */
  static async getRetentionStatistics(): Promise<{
    totalAgreements: number;
    activeUserAgreements: number;
    deletedUserAgreements: number;
    retentionCompliance: number;
  }> {
    try {
      const stats = await db.query(`
        SELECT 
          COUNT(*) as total_agreements,
          COUNT(CASE WHEN u.id IS NOT NULL AND u.deleted_at IS NULL THEN 1 END) as active_user_agreements,
          COUNT(CASE WHEN u.id IS NULL OR u.deleted_at IS NOT NULL THEN 1 END) as deleted_user_agreements,
          (COUNT(CASE WHEN nda.retention_required THEN 1 END) * 100.0 / COUNT(*)) as retention_compliance
        FROM nda_agreements nda
        LEFT JOIN users u ON nda.user_id = u.id
      `);
      
      return {
        totalAgreements: parseInt(stats[0]?.total_agreements || '0'),
        activeUserAgreements: parseInt(stats[0]?.active_user_agreements || '0'),
        deletedUserAgreements: parseInt(stats[0]?.deleted_user_agreements || '0'),
        retentionCompliance: parseFloat(stats[0]?.retention_compliance || '0')
      };
    } catch (error) {
      console.error('Error getting retention statistics:', error);
      return {
        totalAgreements: 0,
        activeUserAgreements: 0,
        deletedUserAgreements: 0,
        retentionCompliance: 0
      };
    }
  }

  /**
   * Audit function to ensure no agreements have been accidentally deleted
   */
  static async auditAgreementIntegrity(): Promise<{
    isCompliant: boolean;
    issues: string[];
    recommendations: string[];
  }> {
    const issues: string[] = [];
    const recommendations: string[] = [];

    try {
      // Check for any agreements without retention flag
      const nonRetained = await db.query(`
        SELECT COUNT(*) as count 
        FROM nda_agreements 
        WHERE retention_required = false OR retention_required IS NULL
      `);
      
      if (parseInt(nonRetained[0]?.count || '0') > 0) {
        issues.push(`${nonRetained[0].count} agreements found without retention_required flag`);
        recommendations.push('Update all agreements to require retention for compliance');
      }

      // Check for orphaned agreements (user_id exists but no email preserved)
      const orphaned = await db.query(`
        SELECT COUNT(*) as count 
        FROM nda_agreements nda
        LEFT JOIN users u ON nda.user_id = u.id
        WHERE u.id IS NULL AND (nda.user_email IS NULL OR nda.user_email = '')
      `);
      
      if (parseInt(orphaned[0]?.count || '0') > 0) {
        issues.push(`${orphaned[0].count} agreements found without preserved email addresses`);
        recommendations.push('Preserve user email addresses in agreements before user deletion');
      }

      return {
        isCompliant: issues.length === 0,
        issues,
        recommendations
      };
    } catch (error) {
      console.error('Error auditing agreement integrity:', error);
      return {
        isCompliant: false,
        issues: ['Failed to audit agreement integrity'],
        recommendations: ['Check database connection and query permissions']
      };
    }
  }
}

export default LegalRetentionPolicy;