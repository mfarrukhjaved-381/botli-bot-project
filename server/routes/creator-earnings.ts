import { Router } from "express";
import { db } from "../db";
import { sql } from "drizzle-orm";

const router = Router();

// Admin route to get creator earnings data
router.get('/api/admin/creator-earnings', async (req, res) => {
  try {
    // Check admin permissions - secure role-based authentication
    const user = req.user || req.session?.passport?.user;
    if (!user?.isAdmin && user?.role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }

    // Mock data for now - will be replaced with actual database queries
    const mockEarnings = [
      {
        id: 1,
        creatorId: 2,
        creatorEmail: 'creator1@example.com',
        botId: 5,
        botName: 'Advanced BTC Strategy',
        monthYear: '2025-06',
        totalRevenue: '290.00',
        creatorShare: '232.00',
        platformFee: '58.00',
        subscriberCount: 10,
        status: 'pending',
        createdAt: new Date().toISOString()
      },
      {
        id: 2,
        creatorId: 3,
        creatorEmail: 'creator2@example.com',
        botId: 8,
        botName: 'ETH Momentum Bot',
        monthYear: '2025-06',
        totalRevenue: '580.00',
        creatorShare: '464.00',
        platformFee: '116.00',
        subscriberCount: 20,
        status: 'processed',
        createdAt: new Date().toISOString()
      }
    ];

    res.json(mockEarnings);
  } catch (error) {
    console.error('Error fetching creator earnings:', error);
    res.status(500).json({ message: 'Failed to fetch creator earnings' });
  }
});

// Admin route to get payout records
router.get('/api/admin/payout-records', async (req, res) => {
  try {
    // Check admin permissions - secure role-based authentication
    const user = req.user || req.session?.passport?.user;
    if (!user?.isAdmin && user?.role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const mockPayouts = [
      {
        id: 1,
        creatorId: 2,
        creatorEmail: 'creator1@example.com',
        monthYear: '2025-05',
        totalEarnings: '232.00',
        processingFee: '6.73',
        payoutAmount: '225.27',
        paymentMethod: 'paypal',
        status: 'completed',
        payoutDate: '2025-06-15T00:00:00Z'
      },
      {
        id: 2,
        creatorId: 3,
        creatorEmail: 'creator2@example.com',
        monthYear: '2025-05',
        totalEarnings: '464.00',
        processingFee: '5.00',
        payoutAmount: '459.00',
        paymentMethod: 'bank_transfer',
        status: 'completed',
        payoutDate: '2025-06-15T00:00:00Z'
      }
    ];

    res.json(mockPayouts);
  } catch (error) {
    console.error('Error fetching payout records:', error);
    res.status(500).json({ message: 'Failed to fetch payout records' });
  }
});

// Admin route to get bot subscriptions
router.get('/api/admin/bot-subscriptions', async (req, res) => {
  try {
    // Check admin permissions - secure role-based authentication
    const user = req.user || req.session?.passport?.user;
    if (!user?.isAdmin && user?.role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const mockSubscriptions = [
      {
        id: 1,
        userId: 10,
        userEmail: 'subscriber1@example.com',
        botId: 5,
        botName: 'Advanced BTC Strategy',
        creatorId: 2,
        creatorEmail: 'creator1@example.com',
        monthlyAmount: '29.00',
        creatorShare: '23.20',
        status: 'active',
        startDate: '2025-06-01T00:00:00Z',
        nextBillingDate: '2025-07-01T00:00:00Z'
      },
      {
        id: 2,
        userId: 11,
        userEmail: 'subscriber2@example.com',
        botId: 8,
        botName: 'ETH Momentum Bot',
        creatorId: 3,
        creatorEmail: 'creator2@example.com',
        monthlyAmount: '59.00',
        creatorShare: '47.20',
        status: 'active',
        startDate: '2025-05-15T00:00:00Z',
        nextBillingDate: '2025-06-15T00:00:00Z'
      }
    ];

    res.json(mockSubscriptions);
  } catch (error) {
    console.error('Error fetching bot subscriptions:', error);
    res.status(500).json({ message: 'Failed to fetch bot subscriptions' });
  }
});

// Admin route to process monthly payouts
router.post('/api/admin/process-payouts', async (req, res) => {
  try {
    // Check admin permissions - secure role-based authentication
    const user = req.user || req.session?.passport?.user;
    if (!user?.isAdmin && user?.role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const { monthYear } = req.body;
    
    if (!monthYear) {
      return res.status(400).json({ message: 'Month/year is required' });
    }

    // Mock payout processing logic
    console.log(`Processing payouts for ${monthYear}...`);
    
    // In production, this would:
    // 1. Calculate earnings for the specified month
    // 2. Apply $25 minimum threshold
    // 3. Calculate processing fees
    // 4. Submit payments via Stripe/PayPal APIs
    // 5. Update payout records with status
    
    res.json({ 
      message: `Payouts for ${monthYear} processed successfully`,
      processedCount: 2,
      totalAmount: '684.27'
    });
  } catch (error) {
    console.error('Error processing payouts:', error);
    res.status(500).json({ message: 'Failed to process payouts' });
  }
});

export default router;