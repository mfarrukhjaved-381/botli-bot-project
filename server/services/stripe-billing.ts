import Stripe from 'stripe';
import { InsertBillingHistory, BillingHistory } from '@shared/schema';
import { storage } from '../storage';

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('STRIPE_SECRET_KEY environment variable is required');
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: '2023-10-16',
});

export class StripeBillingService {
  /**
   * Fetch and sync billing history from Stripe for a user
   */
  async syncUserBillingHistory(userId: number, stripeCustomerId?: string): Promise<BillingHistory[]> {
    const user = await storage.getUser(userId);
    if (!user) {
      throw new Error('User not found');
    }

    const customerId = stripeCustomerId || user.stripeCustomerId;
    if (!customerId) {
      console.log(`No Stripe customer ID found for user ${userId}`);
      return [];
    }

    try {
      // Fetch payment intents for this customer
      const paymentIntents = await stripe.paymentIntents.list({
        customer: customerId,
        limit: 100, // Stripe max limit
      });

      // Fetch invoices for this customer
      const invoices = await stripe.invoices.list({
        customer: customerId,
        limit: 100,
      });

      // Fetch charges for this customer
      const charges = await stripe.charges.list({
        customer: customerId,
        limit: 100,
      });

      const billingRecords: BillingHistory[] = [];

      // Process payment intents
      for (const pi of paymentIntents.data) {
        const existingRecord = await storage.getBillingRecordByStripePaymentIntent(pi.id);
        if (!existingRecord) {
          const billingData: InsertBillingHistory = {
            userId,
            stripePaymentIntentId: pi.id,
            stripeCustomerId: pi.customer as string,
            amount: pi.amount,
            currency: pi.currency,
            status: this.mapStripeStatusToBillingStatus(pi.status),
            type: this.determineTransactionType(pi),
            description: pi.description || 'Payment',
            paidAt: pi.status === 'succeeded' && pi.created ? new Date(pi.created * 1000) : undefined,
            failedAt: pi.status === 'payment_failed' && pi.created ? new Date(pi.created * 1000) : undefined,
            paymentMethod: this.extractPaymentMethod(pi),
            last4: this.extractLast4(pi),
            brand: this.extractBrand(pi),
            stripeMetadata: pi.metadata,
          };

          const record = await storage.createBillingRecord(billingData);
          billingRecords.push(record);
        } else {
          billingRecords.push(existingRecord);
        }
      }

      // Process invoices
      for (const invoice of invoices.data) {
        const existingRecord = await storage.getBillingRecordByStripeInvoice(invoice.id);
        if (!existingRecord) {
          const billingData: InsertBillingHistory = {
            userId,
            stripeInvoiceId: invoice.id,
            stripeCustomerId: invoice.customer as string,
            stripeSubscriptionId: invoice.subscription as string,
            amount: invoice.amount_paid,
            currency: invoice.currency,
            status: invoice.status === 'paid' ? 'succeeded' : invoice.status === 'open' ? 'pending' : 'failed',
            type: 'subscription',
            description: invoice.description || 'Subscription billing',
            billingPeriodStart: invoice.period_start ? new Date(invoice.period_start * 1000) : undefined,
            billingPeriodEnd: invoice.period_end ? new Date(invoice.period_end * 1000) : undefined,
            paidAt: invoice.status_transitions?.paid_at ? new Date(invoice.status_transitions.paid_at * 1000) : undefined,
            receipt_url: invoice.hosted_invoice_url,
            stripeMetadata: invoice.metadata,
          };

          const record = await storage.createBillingRecord(billingData);
          billingRecords.push(record);
        } else {
          billingRecords.push(existingRecord);
        }
      }

      console.log(`Synced ${billingRecords.length} billing records for user ${userId}`);
      return billingRecords;

    } catch (error) {
      console.error('Error syncing billing history from Stripe:', error);
      throw new Error('Failed to sync billing history from Stripe');
    }
  }

  /**
   * Create billing record from Stripe webhook event
   */
  async createBillingRecordFromWebhook(event: Stripe.Event): Promise<BillingHistory | null> {
    try {
      let billingData: InsertBillingHistory | null = null;

      switch (event.type) {
        case 'payment_intent.succeeded':
        case 'payment_intent.payment_failed':
          const paymentIntent = event.data.object as Stripe.PaymentIntent;
          const user = await storage.findUserByStripeCustomerId(paymentIntent.customer as string);
          if (!user) {
            console.log(`No user found for Stripe customer ${paymentIntent.customer}`);
            return null;
          }

          billingData = {
            userId: user.id,
            stripePaymentIntentId: paymentIntent.id,
            stripeCustomerId: paymentIntent.customer as string,
            amount: paymentIntent.amount,
            currency: paymentIntent.currency,
            status: this.mapStripeStatusToBillingStatus(paymentIntent.status),
            type: this.determineTransactionType(paymentIntent),
            description: paymentIntent.description || 'Payment',
            paidAt: paymentIntent.status === 'succeeded' ? new Date() : undefined,
            failedAt: paymentIntent.status === 'payment_failed' ? new Date() : undefined,
            paymentMethod: this.extractPaymentMethod(paymentIntent),
            last4: this.extractLast4(paymentIntent),
            brand: this.extractBrand(paymentIntent),
            stripeMetadata: paymentIntent.metadata,
          };
          break;

        case 'invoice.paid':
        case 'invoice.payment_failed':
          const invoice = event.data.object as Stripe.Invoice;
          const invoiceUser = await storage.findUserByStripeCustomerId(invoice.customer as string);
          if (!invoiceUser) {
            console.log(`No user found for Stripe customer ${invoice.customer}`);
            return null;
          }

          billingData = {
            userId: invoiceUser.id,
            stripeInvoiceId: invoice.id,
            stripeCustomerId: invoice.customer as string,
            stripeSubscriptionId: invoice.subscription as string,
            amount: invoice.amount_paid,
            currency: invoice.currency,
            status: invoice.status === 'paid' ? 'succeeded' : 'failed',
            type: 'subscription',
            description: invoice.description || 'Subscription billing',
            billingPeriodStart: invoice.period_start ? new Date(invoice.period_start * 1000) : undefined,
            billingPeriodEnd: invoice.period_end ? new Date(invoice.period_end * 1000) : undefined,
            paidAt: invoice.status === 'paid' ? new Date() : undefined,
            failedAt: invoice.status === 'payment_failed' ? new Date() : undefined,
            receipt_url: invoice.hosted_invoice_url,
            stripeMetadata: invoice.metadata,
          };
          break;

        default:
          console.log(`Unhandled Stripe event type: ${event.type}`);
          return null;
      }

      if (billingData) {
        return await storage.createBillingRecord(billingData);
      }

      return null;
    } catch (error) {
      console.error('Error creating billing record from webhook:', error);
      throw error;
    }
  }

  /**
   * Get comprehensive billing analytics for a user
   */
  async getUserBillingAnalytics(userId: number): Promise<{
    totalSpent: number;
    totalTransactions: number;
    successfulPayments: number;
    failedPayments: number;
    lastPayment?: Date;
    monthlySpending: { month: string; amount: number }[];
    paymentMethods: { method: string; count: number }[];
  }> {
    const billingHistory = await storage.getUserBillingHistory(userId, 1000);
    
    const analytics = {
      totalSpent: 0,
      totalTransactions: billingHistory.length,
      successfulPayments: 0,
      failedPayments: 0,
      lastPayment: undefined as Date | undefined,
      monthlySpending: [] as { month: string; amount: number }[],
      paymentMethods: [] as { method: string; count: number }[],
    };

    const monthlySpendingMap = new Map<string, number>();
    const paymentMethodMap = new Map<string, number>();

    for (const record of billingHistory) {
      if (record.status === 'succeeded') {
        analytics.totalSpent += record.amount;
        analytics.successfulPayments++;
        
        if (record.paidAt && (!analytics.lastPayment || record.paidAt > analytics.lastPayment)) {
          analytics.lastPayment = record.paidAt;
        }

        // Monthly spending
        if (record.paidAt) {
          const monthKey = record.paidAt.toISOString().slice(0, 7); // YYYY-MM
          monthlySpendingMap.set(monthKey, (monthlySpendingMap.get(monthKey) || 0) + record.amount);
        }

        // Payment methods
        if (record.paymentMethod) {
          paymentMethodMap.set(record.paymentMethod, (paymentMethodMap.get(record.paymentMethod) || 0) + 1);
        }
      } else if (record.status === 'failed') {
        analytics.failedPayments++;
      }
    }

    // Convert maps to arrays
    analytics.monthlySpending = [...monthlySpendingMap.entries()]
      .map(([month, amount]) => ({ month, amount }))
      .sort((a, b) => a.month.localeCompare(b.month));

    analytics.paymentMethods = [...paymentMethodMap.entries()]
      .map(([method, count]) => ({ method, count }))
      .sort((a, b) => b.count - a.count);

    return analytics;
  }

  private mapStripeStatusToBillingStatus(stripeStatus: string): string {
    switch (stripeStatus) {
      case 'succeeded':
        return 'succeeded';
      case 'payment_failed':
      case 'failed':
        return 'failed';
      case 'pending':
      case 'processing':
        return 'pending';
      case 'canceled':
        return 'refunded';
      default:
        return 'pending';
    }
  }

  private determineTransactionType(paymentIntent: Stripe.PaymentIntent): string {
    if (paymentIntent.metadata?.type) {
      return paymentIntent.metadata.type;
    }
    
    // Determine based on amount and description
    if (paymentIntent.description?.toLowerCase().includes('subscription')) {
      return 'subscription';
    }
    
    return 'one_time';
  }

  private extractPaymentMethod(paymentIntent: Stripe.PaymentIntent): string | undefined {
    const charges = paymentIntent.charges?.data;
    if (charges && charges.length > 0) {
      return charges[0].payment_method_details?.type;
    }
    return undefined;
  }

  private extractLast4(paymentIntent: Stripe.PaymentIntent): string | undefined {
    const charges = paymentIntent.charges?.data;
    if (charges && charges.length > 0) {
      const card = charges[0].payment_method_details?.card;
      return card?.last4;
    }
    return undefined;
  }

  private extractBrand(paymentIntent: Stripe.PaymentIntent): string | undefined {
    const charges = paymentIntent.charges?.data;
    if (charges && charges.length > 0) {
      const card = charges[0].payment_method_details?.card;
      return card?.brand;
    }
    return undefined;
  }
}

export const stripeBillingService = new StripeBillingService();