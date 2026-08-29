/**
 * Revenue Calculator Service
 * Handles fee-adjusted revenue sharing calculations for creator payouts
 */

interface RevenueCalculation {
  grossRevenue: number;
  collectionFee: number;
  netRevenue: number;
  creatorShare: number;
  platformShare: number;
  payoutFee: number;
  creatorNetPayout: number;
  platformNetRevenue: number;
  effectiveCreatorShare: number;
  effectivePlatformShare: number;
}

export class RevenueCalculator {
  private static readonly STRIPE_RATE = 0.029; // 2.9%
  private static readonly STRIPE_FIXED_FEE = 0.30; // $0.30
  private static readonly CREATOR_SHARE_RATE = 0.70; // 70%
  private static readonly PLATFORM_SHARE_RATE = 0.30; // 30%

  /**
   * Calculate fee-adjusted revenue sharing
   * @param grossRevenue - Total subscription revenue before fees
   * @returns Complete revenue breakdown
   */
  static calculateRevenue(grossRevenue: number): RevenueCalculation {
    // Collection fee (when user pays subscription)
    const collectionFee = (grossRevenue * this.STRIPE_RATE) + this.STRIPE_FIXED_FEE;
    const netRevenue = grossRevenue - collectionFee;

    // Initial split before payout fees
    const creatorShare = netRevenue * this.CREATOR_SHARE_RATE;
    const platformShare = netRevenue * this.PLATFORM_SHARE_RATE;

    // Payout fee (when paying creator)
    const payoutFee = (creatorShare * this.STRIPE_RATE) + this.STRIPE_FIXED_FEE;
    const creatorNetPayout = creatorShare - payoutFee;

    // Platform absorbs payout fees, gets remaining revenue
    const platformNetRevenue = platformShare + payoutFee;

    // Calculate effective shares after all fees
    const effectiveCreatorShare = creatorNetPayout / grossRevenue;
    const effectivePlatformShare = platformNetRevenue / grossRevenue;

    return {
      grossRevenue,
      collectionFee,
      netRevenue,
      creatorShare,
      platformShare,
      payoutFee,
      creatorNetPayout,
      platformNetRevenue,
      effectiveCreatorShare,
      effectivePlatformShare
    };
  }

  /**
   * Calculate what creator receives after all fees
   * @param subscriptionAmount - Monthly subscription amount
   * @returns Net amount creator receives
   */
  static getCreatorNetAmount(subscriptionAmount: number): number {
    const calculation = this.calculateRevenue(subscriptionAmount);
    return calculation.creatorNetPayout;
  }

  /**
   * Calculate what platform retains after all fees
   * @param subscriptionAmount - Monthly subscription amount
   * @returns Net amount platform retains
   */
  static getPlatformNetAmount(subscriptionAmount: number): number {
    const calculation = this.calculateRevenue(subscriptionAmount);
    return calculation.platformNetRevenue;
  }

  /**
   * Generate revenue breakdown for display
   * @param subscriptionAmount - Monthly subscription amount
   * @returns Formatted breakdown for UI
   */
  static getRevenueBreakdown(subscriptionAmount: number) {
    const calc = this.calculateRevenue(subscriptionAmount);
    
    return {
      gross: {
        amount: calc.grossRevenue,
        percentage: 100
      },
      fees: {
        collection: {
          amount: calc.collectionFee,
          percentage: (calc.collectionFee / calc.grossRevenue) * 100
        },
        payout: {
          amount: calc.payoutFee,
          percentage: (calc.payoutFee / calc.grossRevenue) * 100
        },
        total: {
          amount: calc.collectionFee + calc.payoutFee,
          percentage: ((calc.collectionFee + calc.payoutFee) / calc.grossRevenue) * 100
        }
      },
      creator: {
        beforeFees: {
          amount: calc.creatorShare,
          percentage: (calc.creatorShare / calc.grossRevenue) * 100
        },
        afterFees: {
          amount: calc.creatorNetPayout,
          percentage: calc.effectiveCreatorShare * 100
        }
      },
      platform: {
        beforeFees: {
          amount: calc.platformShare,
          percentage: (calc.platformShare / calc.grossRevenue) * 100
        },
        afterFees: {
          amount: calc.platformNetRevenue,
          percentage: calc.effectivePlatformShare * 100
        }
      }
    };
  }

  /**
   * Calculate monthly earnings for a creator
   * @param subscriptions - Array of subscription amounts
   * @returns Total monthly net earnings
   */
  static calculateMonthlyEarnings(subscriptions: number[]): number {
    return subscriptions.reduce((total, amount) => {
      return total + this.getCreatorNetAmount(amount);
    }, 0);
  }

  /**
   * Calculate annual earnings projection
   * @param monthlySubscriptions - Array of monthly subscription amounts
   * @returns Projected annual earnings after all fees
   */
  static calculateAnnualProjection(monthlySubscriptions: number[]): number {
    const monthlyEarnings = this.calculateMonthlyEarnings(monthlySubscriptions);
    return monthlyEarnings * 12;
  }

  /**
   * Get fee summary for admin dashboard
   * @param totalRevenue - Total platform revenue
   * @returns Fee breakdown summary
   */
  static getFeeSummary(totalRevenue: number) {
    const calc = this.calculateRevenue(totalRevenue);
    
    return {
      totalRevenue: calc.grossRevenue,
      totalFees: calc.collectionFee + calc.payoutFee,
      creatorPayouts: calc.creatorNetPayout,
      platformRevenue: calc.platformNetRevenue,
      feePercentage: ((calc.collectionFee + calc.payoutFee) / calc.grossRevenue) * 100,
      effectiveCreatorRate: calc.effectiveCreatorShare * 100,
      effectivePlatformRate: calc.effectivePlatformShare * 100
    };
  }
}

export default RevenueCalculator;