export interface Bot {
  id: number;
  userId: number;
  name: string;
  strategy: string;
  config?: {
    pair?: string;
    interval?: string;
    exchange?: string;
    description?: string;
    [key: string]: any;
  };
  active: boolean;
  isPublished?: boolean;
  webhookKey?: string;
  metrics?: {
    winRate?: number;
    totalTrades?: number;
    profitFactor?: number;
    maxDrawdown?: number;
    averageWin?: number;
    averageLoss?: number;
    [key: string]: any;
  };
  createdAt?: string | Date;
  profitLoss?: number;
  trades?: number;
  subscriptionPrice?: number;
  creatorEarnings?: number;
  isProtected?: boolean;
  isSuspended?: boolean;
  suspensionReason?: string | null;
}