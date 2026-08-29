/**
 * California Billing Notice Service
 * 
 * Implements California Automatic Renewal Law (ARL) requirements
 * for recurring subscription billing notifications.
 */

import { db } from '../db';
import { users } from '@shared/schema';
import { eq, and, gte, lte } from 'drizzle-orm';
import { sendEmail } from './email-fixed';

interface CaliforniaBillingNotice {
  type: 'billing_reminder' | 'renewal_notice' | 'cancellation_reminder';
  userId: number;
  email: string;
  membershipTier: string;
  amount: number;
  nextBillingDate: Date;
  subscriptionId?: string;
}

export class CaliforniaBillingService {
  /**
   * Send monthly billing reminder (3 days before charge)
   * Required by California ARL for recurring subscriptions
   */
  async sendBillingReminders(): Promise<void> {
    const threeDaysFromNow = new Date();
    threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);
    
    const fourDaysFromNow = new Date();
    fourDaysFromNow.setDate(fourDaysFromNow.getDate() + 4);

    try {
      // Find users with recurring subscriptions billing in 3 days
      const upcomingBilling = await db.select()
        .from(users)
        .where(and(
          gte(users.membershipExpiry, threeDaysFromNow),
          lte(users.membershipExpiry, fourDaysFromNow)
        ));

      console.log(`Found ${upcomingBilling.length} users with upcoming billing`);

      for (const user of upcomingBilling) {
        if (user.membershipTier !== 'free' && user.stripeSubscriptionId && user.membershipExpiry) {
          await this.sendCaliforniaBillingReminder({
            type: 'billing_reminder',
            userId: user.id,
            email: user.email,
            membershipTier: user.membershipTier,
            amount: this.getTierPrice(user.membershipTier),
            nextBillingDate: user.membershipExpiry,
            subscriptionId: user.stripeSubscriptionId
          });
        }
      }
    } catch (error) {
      console.error('Error sending California billing reminders:', error);
    }
  }

  /**
   * Send renewal notice (7 days before first billing)
   * Required for new subscriptions under California ARL
   */
  async sendRenewalNotices(): Promise<void> {
    const sevenDaysFromNow = new Date();
    sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);
    
    const eightDaysFromNow = new Date();
    eightDaysFromNow.setDate(eightDaysFromNow.getDate() + 8);

    try {
      // Find users with first renewal coming up
      const upcomingRenewals = await db.select()
        .from(users)
        .where(and(
          gte(users.membershipExpiry, sevenDaysFromNow),
          lte(users.membershipExpiry, eightDaysFromNow)
        ));

      for (const user of upcomingRenewals) {
        if (user.membershipTier !== 'free' && user.stripeSubscriptionId && user.membershipExpiry) {
          await this.sendCaliforniaBillingReminder({
            type: 'renewal_notice',
            userId: user.id,
            email: user.email,
            membershipTier: user.membershipTier,
            amount: this.getTierPrice(user.membershipTier),
            nextBillingDate: user.membershipExpiry,
            subscriptionId: user.stripeSubscriptionId
          });
        }
      }
    } catch (error) {
      console.error('Error sending California renewal notices:', error);
    }
  }

  /**
   * Send individual billing notice
   */
  private async sendCaliforniaBillingReminder(notice: CaliforniaBillingNotice): Promise<boolean> {
    const { type, email, membershipTier, amount, nextBillingDate } = notice;
    
    const subject = type === 'billing_reminder' 
      ? `Botli Billing Reminder - $${amount} charge in 3 days`
      : `Botli Subscription Renewal - First billing in 7 days`;

    const billingDateFormatted = nextBillingDate.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    const html = this.generateCaliforniaNoticeHTML({
      type,
      membershipTier,
      amount,
      billingDate: billingDateFormatted,
      email
    });

    const text = this.generateCaliforniaNoticeText({
      type,
      membershipTier,
      amount,
      billingDate: billingDateFormatted,
      email
    });

    try {
      const success = await sendEmail({
        to: email,
        from: '"Botli Support" <support@botli.io>',
        subject,
        html,
        text
      });

      if (success) {
        console.log(`California ${type} sent to ${email}`);
      }

      return success;
    } catch (error) {
      console.error(`Error sending California ${type} to ${email}:`, error);
      return false;
    }
  }

  /**
   * Generate HTML email template for California billing notices
   */
  private generateCaliforniaNoticeHTML(params: {
    type: string;
    membershipTier: string;
    amount: number;
    billingDate: string;
    email: string;
  }): string {
    const { type, membershipTier, amount, billingDate, email } = params;
    
    const isRenewal = type === 'renewal_notice';
    const daysText = isRenewal ? '7 days' : '3 days';
    const actionText = isRenewal ? 'Your first monthly billing' : 'Your monthly billing';

    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Botli Billing Notice</title>
    <style>
        body { font-family: Arial, sans-serif; color: #333; line-height: 1.6; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #8B5CF6; color: white; padding: 20px; text-align: center; }
        .content { padding: 30px; background: #f9f9f9; }
        .notice { background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 5px; margin: 20px 0; }
        .button { display: inline-block; background: #8B5CF6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; margin: 10px 0; }
        .footer { font-size: 12px; color: #666; text-align: center; padding: 20px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>Botli Billing Notice</h1>
            <p>California Automatic Renewal Law Notice</p>
        </div>
        
        <div class="content">
            <h2>${actionText} is scheduled for ${daysText}</h2>
            
            <div class="notice">
                <strong>Important Notice:</strong> This is a required notification under California law for recurring subscription services.
            </div>
            
            <p><strong>Subscription Details:</strong></p>
            <ul>
                <li>Plan: ${membershipTier.toUpperCase()} Membership</li>
                <li>Amount: $${amount.toFixed(2)} USD</li>
                <li>Billing Date: ${billingDate}</li>
                <li>Billing Cycle: Monthly</li>
            </ul>
            
            <p><strong>How to Cancel:</strong></p>
            <p>You may cancel your subscription at any time before the billing date by:</p>
            <ul>
                <li>Logging into your Botli account and visiting Settings → Membership</li>
                <li>Clicking "Cancel Subscription" in your dashboard</li>
                <li>Contacting support at support@botli.io</li>
            </ul>
            
            <p><strong>No Action Required:</strong></p>
            <p>If you wish to continue your subscription, no action is required on your part. Your payment method will be automatically charged on the billing date.</p>
            
            <a href="https://botli.io/dashboard/membership" class="button">Manage Subscription</a>
            
            <p>This notice is provided in compliance with California's Automatic Renewal Law (Business and Professions Code § 17602).</p>
        </div>
        
        <div class="footer">
            <p>Botli | support@botli.io | This email was sent to ${email}</p>
            <p>You are receiving this email because you have an active Botli subscription.</p>
        </div>
    </div>
</body>
</html>`;
  }

  /**
   * Generate plain text version for California billing notices
   */
  private generateCaliforniaNoticeText(params: {
    type: string;
    membershipTier: string;
    amount: number;
    billingDate: string;
    email: string;
  }): string {
    const { type, membershipTier, amount, billingDate, email } = params;
    
    const isRenewal = type === 'renewal_notice';
    const daysText = isRenewal ? '7 days' : '3 days';
    const actionText = isRenewal ? 'Your first monthly billing' : 'Your monthly billing';

    return `
BOTLI BILLING NOTICE - California Automatic Renewal Law Notice

${actionText} is scheduled for ${daysText}

IMPORTANT NOTICE: This is a required notification under California law for recurring subscription services.

SUBSCRIPTION DETAILS:
- Plan: ${membershipTier.toUpperCase()} Membership
- Amount: $${amount.toFixed(2)} USD
- Billing Date: ${billingDate}
- Billing Cycle: Monthly

HOW TO CANCEL:
You may cancel your subscription at any time before the billing date by:
- Logging into your Botli account and visiting Settings → Membership
- Clicking "Cancel Subscription" in your dashboard
- Contacting support at support@botli.io

NO ACTION REQUIRED:
If you wish to continue your subscription, no action is required on your part. Your payment method will be automatically charged on the billing date.

Manage your subscription: https://botli.io/dashboard/membership

This notice is provided in compliance with California's Automatic Renewal Law (Business and Professions Code § 17602).

Botli | support@botli.io | This email was sent to ${email}
You are receiving this email because you have an active Botli subscription.
`;
  }

  /**
   * Get pricing for membership tier
   */
  private getTierPrice(tier: string): number {
    const pricing = {
      'simple': 29,
      'badass': 59,
      'legend': 129
    };
    
    return pricing[tier as keyof typeof pricing] || 0;
  }
}

export const californiaBillingService = new CaliforniaBillingService();