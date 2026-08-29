import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link, useParams, useLocation } from "wouter";
import { TrendingUp, Bot, ChartBar, ArrowLeft } from "lucide-react";

interface MarketplaceBot {
  id: string;
  name: string;
  description: string;
  performance: {
    daily: number;
    weekly: number;
    monthly: number;
    yearly: number;
  };
  risk: 'Low' | 'Medium' | 'High';
  trades: number;
  winRate: number;
  profitFactor: number;
  botBnHRatio: number;
  timeInMarket: number; // percentage
  timeFrame: string;
  maxDrawdown: number; // percentage
}

// Sample trade data with strategy correlation
const sampleTrades: MarketplaceBot[] = [
  {
    id: "1",
    name: "TrendMaster Pro",
    description: "Long-term trend following strategy optimized for BTC and major altcoins",
    performance: {
      daily: 0.8,
      weekly: 5.2,
      monthly: 18.5,
      yearly: 124.3
    },
    risk: 'Medium',
    trades: 486,
    winRate: 68.5,
    profitFactor: 2.4,
    botBnHRatio: 138.7,
    timeInMarket: 85,
    timeFrame: "4h",
    maxDrawdown: 15.8
  },
  {
    id: "2",
    name: "DCA Master",
    description: "Smart grid DCA strategy with dynamic entry points",
    performance: {
      daily: 0.5,
      weekly: 3.8,
      monthly: 12.4,
      yearly: 89.7
    },
    risk: 'Low',
    trades: 1247,
    winRate: 72.3,
    profitFactor: 1.8,
    botBnHRatio: 112.5,
    timeInMarket: 95,
    timeFrame: "1h",
    maxDrawdown: 12.3
  },
  {
    id: "3",
    name: "Momentum Scalper",
    description: "High-frequency momentum trading with risk management",
    performance: {
      daily: 1.2,
      weekly: 7.5,
      monthly: 22.8,
      yearly: 156.4
    },
    risk: 'High',
    trades: 2453,
    winRate: 65.8,
    profitFactor: 2.8,
    botBnHRatio: 156.4,
    timeInMarket: 65,
    timeFrame: "15m",
    maxDrawdown: 22.5
  }
];

export default function MarketplaceResults() {
  const { strategy } = useParams<{ strategy: string }>();
  const [, navigate] = useLocation();

  return (
    <div className="min-h-screen bg-background">
      <div className="absolute top-4 right-4">
        <Link href="/dashboard">
          <Button variant="outline">Go to Dashboard</Button>
        </Link>
      </div>
      <div className="container mx-auto p-4 pt-8">
        <div className="flex items-center gap-4 mb-8">
          <Link href="/strategy-selection">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold mb-2">Available Trading Bots</h1>
            <p className="text-muted-foreground">
              Showing {strategy} Strategy bots available on your selected exchanges
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sampleTrades.map((bot) => {
            const netProfitPct = bot.performance.yearly;
            const initialInvestment = 10000; // Assuming $10k initial investment
            const dollarProfit = (initialInvestment * netProfitPct) / 100;
            const buyHoldProfit = (initialInvestment * (netProfitPct / bot.botBnHRatio)) / 100;

            return (
              <Card key={bot.id} className="hover:border-primary transition-colors">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h2 className="text-xl font-semibold mb-1">{bot.name}</h2>
                      <p className="text-sm text-muted-foreground">{bot.description}</p>
                    </div>
                    <div className={`px-2 py-1 rounded text-xs font-medium ${
                      bot.risk === 'Low' ? 'bg-green-500/10 text-green-500' :
                      bot.risk === 'Medium' ? 'bg-yellow-500/10 text-yellow-500' :
                      'bg-red-500/10 text-red-500'
                    }`}>
                      {bot.risk} Risk
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 mb-6">
                    <div className="space-y-2">
                      <div className="text-sm text-muted-foreground">Bot/BnH Ratio</div>
                      <div className="text-lg font-semibold text-green-500">
                        {bot.botBnHRatio}%
                      </div>
                      <p className="text-xs text-muted-foreground">Outperformance vs Buy & Hold strategy</p>
                    </div>
                    <div className="space-y-2">
                      <div className="text-sm text-muted-foreground">Profit Factor</div>
                      <div className="text-lg font-semibold">
                        {bot.profitFactor}
                      </div>
                      <p className="text-xs text-muted-foreground">Ratio of winning to losing trades</p>
                    </div>
                    <div className="space-y-2">
                      <div className="text-sm text-muted-foreground">Max Drawdown</div>
                      <div className="text-lg font-semibold text-red-500">
                        -{bot.maxDrawdown}%
                      </div>
                      <p className="text-xs text-muted-foreground">Largest historical peak-to-trough decline</p>
                    </div>
                    <div className="space-y-2">
                      <div className="text-sm text-muted-foreground">Win Rate</div>
                      <div className="text-lg font-semibold">
                        {bot.winRate}%
                      </div>
                      <p className="text-xs text-muted-foreground">Percentage of profitable trades</p>
                    </div>
                    <div className="space-y-2">
                      <div className="text-sm text-muted-foreground">Total Trades</div>
                      <div className="text-lg font-semibold">
                        {bot.trades}
                      </div>
                      <p className="text-xs text-muted-foreground">Number of completed trades</p>
                    </div>
                    <div className="space-y-2">
                      <div className="text-sm text-muted-foreground">Time Frame</div>
                      <div className="text-lg font-semibold">
                        {bot.timeFrame}
                      </div>
                      <p className="text-xs text-muted-foreground">Trading interval for analysis</p>
                    </div>
                    <div className="space-y-2">
                      <div className="text-sm text-muted-foreground">Market Time</div>
                      <div className="text-lg font-semibold">
                        {bot.timeInMarket}%
                      </div>
                      <p className="text-xs text-muted-foreground">Percentage of time with open positions</p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 text-sm text-muted-foreground mb-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        <ChartBar className="h-4 w-4" />
                        <span>Net Profit (12m):</span>
                      </div>
                      <span className="text-green-500">
                        +${dollarProfit.toLocaleString(undefined, { maximumFractionDigits: 0 })} ({netProfitPct}%)
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        <TrendingUp className="h-4 w-4" />
                        <span>Buy & Hold Profit:</span>
                      </div>
                      <span>
                        +${buyHoldProfit.toLocaleString(undefined, { maximumFractionDigits: 0 })} ({(netProfitPct / bot.botBnHRatio).toFixed(1)}%)
                      </span>
                    </div>
                  </div>

                  <Button className="w-full" onClick={() => navigate(`/bot/${bot.id}/parameters`)}>
                    Copy This Bot
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}