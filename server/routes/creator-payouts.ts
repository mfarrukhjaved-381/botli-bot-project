import { Router } from "express";
import { requireAuth } from "../middleware/unified-auth";
import Stripe from "stripe";

const router = Router();

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('Missing required Stripe secret: STRIPE_SECRET_KEY');
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2023-10-16",
});

// Get creator earnings summary
router.get('/api/creator/earnings', requireAuth, async (req, res) => {
  try {
    const userId = req.user!.id;
    
    // Mock data with fee-adjusted calculations
    const grossSubscriptionRevenue = 290.00; // Example gross subscription revenue
    const collectionFees = grossSubscriptionRevenue * 0.029 + 0.30; // 2.9% + $0.30
    const netRevenue = grossSubscriptionRevenue - collectionFees;
    const creatorShare = netRevenue * 0.70; // 70% of net
    const payoutFees = creatorShare * 0.029 + 0.30; // 2.9% + $0.30 
    const actualPayout = creatorShare - payoutFees; // ~64% of gross
    
    const earnings = {
      currentBalance: Math.round(actualPayout * 100) / 100,
      pendingPayouts: 0,
      lastPayoutDate: '2025-05-15',
      nextPayoutDate: '2025-06-15',
      totalEarnings: Math.round(actualPayout * 8 * 100) / 100, // 8 months
      minimumPayout: 25,
      feeBreakdown: {
        grossRevenue: grossSubscriptionRevenue,
        collectionFees: Math.round(collectionFees * 100) / 100,
        payoutFees: Math.round(payoutFees * 100) / 100,
        effectiveRate: Math.round((actualPayout / grossSubscriptionRevenue) * 10000) / 100
      }
    };

    res.json(earnings);
  } catch (error) {
    console.error('Error fetching creator earnings:', error);
    res.status(500).json({ message: 'Failed to fetch earnings' });
  }
});

// Get Stripe Connect account status
router.get('/api/creator/stripe-connect/status', requireAuth, async (req, res) => {
  try {
    const userId = req.user!.id;
    
    // In production, this would fetch the stored Stripe account ID from database
    // and check its status with Stripe API
    
    // Mock connected account
    const account = {
      id: 'acct_1234567890',
      type: 'stripe_express',
      stripeAccountId: 'acct_1234567890',
      email: req.user!.email,
      status: 'verified',
      chargesEnabled: true,
      payoutsEnabled: true,
      detailsSubmitted: true,
      connected: true
    };

    res.json(account);
  } catch (error) {
    console.error('Error fetching Stripe status:', error);
    res.status(500).json({ message: 'Failed to fetch Stripe status' });
  }
});

// Setup Stripe Connect account
router.post('/api/creator/stripe-connect/setup', requireAuth, async (req, res) => {
  try {
    const userId = req.user!.id;
    const userEmail = req.user!.email;

    // Create Stripe Connect Express account
    const account = await stripe.accounts.create({
      type: 'express',
      email: userEmail,
      capabilities: {
        transfers: { requested: true }
      },
      settings: {
        payouts: {
          schedule: {
            interval: 'monthly',
            monthly_anchor: 15
          }
        }
      }
    });

    // Create account link for onboarding
    const accountLink = await stripe.accountLinks.create({
      account: account.id,
      refresh_url: `${process.env.FRONTEND_URL || `https://${process.env.REPLIT_DEV_DOMAIN}`}/creator/payout-settings?refresh=true`,
      return_url: `${process.env.FRONTEND_URL || `https://${process.env.REPLIT_DEV_DOMAIN}`}/creator/payout-settings?setup=complete`,
      type: 'account_onboarding',
    });

    // In production, store the account ID in database
    console.log(`Created Stripe Connect account ${account.id} for user ${userId}`);

    res.json({ 
      setupUrl: accountLink.url,
      accountId: account.id
    });
  } catch (error) {
    console.error('Error setting up Stripe Connect account:', error);
    res.status(500).json({ message: 'Failed to setup Stripe Connect account' });
  }
});

// Create Stripe Express dashboard link
router.post('/api/creator/stripe-connect/express-link', requireAuth, async (req, res) => {
  try {
    const userId = req.user!.id;
    
    // In production, fetch the stored Stripe account ID from database
    const stripeAccountId = 'acct_1234567890'; // Mock account ID

    const link = await stripe.accounts.createLoginLink(stripeAccountId);

    res.json({ url: link.url });
  } catch (error) {
    console.error('Error creating Stripe Express link:', error);
    res.status(500).json({ message: 'Failed to create express dashboard link' });
  }
});

// Process creator payouts via Stripe transfers
router.post('/api/admin/process-stripe-payouts', requireAuth, async (req, res) => {
  try {
    // Check admin permissions - secure role-based authentication
    const user = req.user!;
    if (!user.isAdmin && user.role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const { monthYear, payouts } = req.body;

    // Process each payout via Stripe transfers
    const processedPayouts = [];
    
    for (const payout of payouts) {
      try {
        const transfer = await stripe.transfers.create({
          amount: Math.round(payout.amount * 100), // Convert to cents
          currency: 'usd',
          destination: payout.stripeAccountId,
          metadata: {
            creator_id: payout.creatorId.toString(),
            month_year: monthYear,
            payout_type: 'creator_earnings'
          }
        });

        processedPayouts.push({
          ...payout,
          transferId: transfer.id,
          status: 'completed',
          processedAt: new Date().toISOString()
        });
      } catch (error) {
        processedPayouts.push({
          ...payout,
          status: 'failed',
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    res.json({
      success: true,
      message: `Processed ${processedPayouts.length} Stripe payouts for ${monthYear}`,
      payouts: processedPayouts,
      totalAmount: processedPayouts.reduce((sum, p) => sum + (p.status === 'completed' ? p.amount : 0), 0)
    });
  } catch (error) {
    console.error('Error processing Stripe payouts:', error);
    res.status(500).json({ message: 'Failed to process Stripe payouts' });
  }
});

// Process monthly payouts (admin function)
router.post('/api/admin/process-creator-payouts', requireAuth, async (req, res) => {
  try {
    // Check admin permissions - secure role-based authentication
    const user = req.user!;
    if (!user.isAdmin && user.role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const { monthYear, creatorIds } = req.body;

    // In production, this would:
    // 1. Calculate earnings for each creator for the specified month
    // 2. Check minimum payout thresholds ($25)
    // 3. Process payments via:
    //    - PayPal Payouts API
    //    - Stripe Express transfers
    //    - ACH bank transfers
    // 4. Update payout records with transaction IDs
    // 5. Send confirmation emails to creators
    // 6. Generate tax documents if required

    console.log(`Processing payouts for ${monthYear}...`);
    
    // Mock payout processing
    const mockPayouts = [
      {
        creatorId: 2,
        amount: 232.00,
        method: 'paypal',
        status: 'completed',
        transactionId: 'pp_1234567890',
        fee: 6.73
      },
      {
        creatorId: 3,
        amount: 464.00,
        method: 'bank_transfer',
        status: 'completed',
        transactionId: 'ach_9876543210',
        fee: 5.00
      }
    ];

    res.json({
      success: true,
      message: `Processed ${mockPayouts.length} payouts for ${monthYear}`,
      payouts: mockPayouts,
      totalAmount: mockPayouts.reduce((sum, p) => sum + p.amount, 0),
      totalFees: mockPayouts.reduce((sum, p) => sum + p.fee, 0)
    });
  } catch (error) {
    console.error('Error processing creator payouts:', error);
    res.status(500).json({ message: 'Failed to process creator payouts' });
  }
});

// Get payout history for creator
router.get('/api/creator/payout-history', requireAuth, async (req, res) => {
  try {
    const userId = req.user!.id;
    
    // Mock payout history
    const history = [
      {
        id: 1,
        monthYear: '2025-05',
        amount: 185.50,
        fee: 5.38,
        netAmount: 180.12,
        method: 'paypal',
        status: 'completed',
        processedDate: '2025-06-15T00:00:00Z',
        transactionId: 'pp_1234567890'
      },
      {
        id: 2,
        monthYear: '2025-04',
        amount: 124.80,
        fee: 5.00,
        netAmount: 119.80,
        method: 'bank_transfer',
        status: 'completed',
        processedDate: '2025-05-15T00:00:00Z',
        transactionId: 'ach_0987654321'
      }
    ];

    res.json(history);
  } catch (error) {
    console.error('Error fetching payout history:', error);
    res.status(500).json({ message: 'Failed to fetch payout history' });
  }
});

export default router;