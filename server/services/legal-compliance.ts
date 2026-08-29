/**
 * Legal Compliance Service
 * Handles agreement tracking and audit trails for legal protection
 */

import { eq, and, desc } from 'drizzle-orm';
import { db } from '../db';
import { users } from '@shared/schema';
import { createHash } from 'crypto';

export interface AgreementRecord {
  userId: number;
  agreementType: 'terms_of_service' | 'privacy_policy' | 'age_verification' | 'software_understanding';
  agreementVersion: string;
  agreementText: string;
  ipAddress: string;
  userAgent?: string;
  sessionId?: string;
  browserFingerprint?: string;
  referrerUrl?: string;
}

export interface ComplianceMetadata {
  ipAddress: string;
  userAgent: string;
  sessionId?: string;
  browserFingerprint?: string;
  referrerUrl?: string;
}

/**
 * Records a legal agreement with full audit trail
 */
export async function recordLegalAgreement(agreement: AgreementRecord): Promise<void> {
  // Generate checksum for agreement text integrity
  const agreementChecksum = createHash('sha256')
    .update(agreement.agreementText)
    .digest('hex');

  // Use existing nda_agreements table for legal compliance tracking
  const result = await db.query(`
    INSERT INTO nda_agreements (
      user_id, nda_version, agreement_date, agreement_text, user_email, 
      ip_address, user_agent, browser_fingerprint, session_id, 
      agreement_hash, status, retention_required
    ) VALUES ($1, $2, $3, $4, (SELECT email FROM users WHERE id = $1), $5, $6, $7, $8, $9, $10, $11)
    RETURNING id
  `, [
    agreement.userId,
    `${agreement.agreementType}_v${agreement.agreementVersion}`,
    new Date(),
    agreement.agreementText,
    agreement.ipAddress,
    agreement.userAgent,
    agreement.browserFingerprint,
    agreement.sessionId,
    agreementChecksum,
    'active',
    true // Always require retention for legal compliance
  ]);

  // Update user record with agreement flags
  const updateData: any = {};
  
  switch (agreement.agreementType) {
    case 'terms_of_service':
      updateData.agreedToTerms = true;
      updateData.termsAgreedAt = new Date();
      updateData.termsVersion = agreement.agreementVersion;
      break;
    case 'privacy_policy':
      updateData.privacyPolicyAgreed = true;
      updateData.privacyPolicyAgreedAt = new Date();
      break;
    case 'age_verification':
      updateData.ageVerified = true;
      updateData.ageVerifiedAt = new Date();
      break;
    case 'software_understanding':
      updateData.softwareUnderstandingAgreed = true;
      updateData.softwareUnderstandingAgreedAt = new Date();
      break;
  }

  if (Object.keys(updateData).length > 0) {
    await db.update(users)
      .set(updateData)
      .where(eq(users.id, agreement.userId));
  }
}

/**
 * Records multiple agreements during registration
 */
export async function recordRegistrationAgreements(
  userId: number,
  agreements: {
    ageVerification: boolean;
    softwareUnderstanding: boolean;
    termsAgreement: boolean;
  },
  metadata: ComplianceMetadata
): Promise<void> {
  const agreementTexts = {
    age_verification: "I am at least 18 years old and legally able to enter into binding agreements",
    software_understanding: "I understand this is signal generation software only and I will make all trading decisions independently",
    terms_of_service: "I agree to the Terms of Service and Privacy Policy"
  };

  const currentVersion = "2.0";
  const agreementPromises: Promise<void>[] = [];

  if (agreements.ageVerification) {
    agreementPromises.push(recordLegalAgreement({
      userId,
      agreementType: 'age_verification',
      agreementVersion: currentVersion,
      agreementText: agreementTexts.age_verification,
      ...metadata
    }));
  }

  if (agreements.softwareUnderstanding) {
    agreementPromises.push(recordLegalAgreement({
      userId,
      agreementType: 'software_understanding',
      agreementVersion: currentVersion,
      agreementText: agreementTexts.software_understanding,
      ...metadata
    }));
  }

  if (agreements.termsAgreement) {
    agreementPromises.push(recordLegalAgreement({
      userId,
      agreementType: 'terms_of_service',
      agreementVersion: currentVersion,
      agreementText: agreementTexts.terms_of_service,
      ...metadata
    }));
  }

  // Update user record with compliance metadata (use existing fields)
  await db.query(`
    UPDATE users SET 
      agreed_to_terms = $1,
      terms_agreed_at = $2,
      terms_version = $3
    WHERE id = $4
  `, [true, new Date(), currentVersion, userId]);

  await Promise.all(agreementPromises);
}

/**
 * Gets agreement history for a user
 */
export async function getUserAgreementHistory(userId: number) {
  const result = await db.query(`
    SELECT * FROM nda_agreements 
    WHERE user_id = $1 
    ORDER BY agreement_date DESC
  `, [userId]);
  return result.rows;
}

/**
 * Verifies agreement integrity using checksum
 */
export async function verifyAgreementIntegrity(agreementId: number): Promise<boolean> {
  const result = await db.query(`
    SELECT agreement_text, agreement_hash FROM nda_agreements WHERE id = $1
  `, [agreementId]);

  if (!result.rows.length) return false;

  const record = result.rows[0];
  if (!record.agreement_text || !record.agreement_hash) return false;

  const calculatedChecksum = createHash('sha256')
    .update(record.agreement_text)
    .digest('hex');

  return calculatedChecksum === record.agreement_hash;
}

/**
 * Generates legal compliance report for user
 */
export async function generateComplianceReport(userId: number) {
  const user = await db.select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user.length) throw new Error('User not found');

  const agreements = await getUserAgreementHistory(userId);
  
  return {
    user: user[0],
    agreements,
    summary: {
      totalAgreements: agreements.length,
      hasValidTermsAgreement: agreements.some(a => 
        a.agreementType === 'terms_of_service' && !a.revokedAt
      ),
      hasValidAgeVerification: agreements.some(a => 
        a.agreementType === 'age_verification' && !a.revokedAt
      ),
      hasValidSoftwareUnderstanding: agreements.some(a => 
        a.agreementType === 'software_understanding' && !a.revokedAt
      ),
      registrationCompliant: user[0].ageVerified && 
                           user[0].softwareUnderstandingAgreed && 
                           user[0].agreedToTerms
    }
  };
}

/**
 * Gets browser fingerprint for enhanced tracking
 */
export function generateBrowserFingerprint(userAgent: string, ipAddress: string): string {
  return createHash('md5')
    .update(`${userAgent}:${ipAddress}:${Date.now()}`)
    .digest('hex');
}