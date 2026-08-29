import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Bot as BotIcon, TrendingUp, BarChart3, Zap, Search, ArrowLeft, Info, Grid3x3, DollarSign, Activity, Settings, Clock } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

interface BotSelectionProps {
  onComplete: (botId: number) => void;
  onSkip: () => void;
}

interface BotType {
  id: number;
  name: string;
  strategy: string;
  config: {
    pair: string;
    interval: string;
  };
  active: boolean;
  trades?: number;
  metrics?: {
    netProfit?: number;
    winRate?: number;
    totalTrades?: number;
    profitFactor?: number;
    botBnhRatio?: number;
    maxDrawdown?: number;
    sharpeRatio?: number;
    sortinoRatio?: number;
    recoveryFactor?: number;
    calmarRatio?: number;
    winningTrades?: number;
    losingTrades?: number;
    averageWin?: number;
    averageLoss?: number;
    largestWin?: number;
    largestLoss?: number;
    avgTradesPerDay?: number;
    activeSince?: string;
    lastTradeAt?: string;
    avgHoldTime?: string;
    currentValue?: number;
    totalInvested?: number;
    grossProfit?: number;
    grossLoss?: number;
    maxDrawdownAmount?: number;
    currentDrawdown?: number;
    bnhReturn?: number;
    returnPercentage?: number;
    isValid?: boolean;
  };
}

export default function BotSelection({ onComplete, onSkip }: BotSelectionProps) {
  const [selectedBotId, setSelectedBotId] = useState<number | null>(null);
  const [searchFilter, setSearchFilter] = useState("");
  const [showMetrics, setShowMetrics] = useState<number | null>(null);

  // Fetch all available marketplace bots (public endpoint)
  const { data: bots = [], isLoading, error } = useQuery<BotType[]>({
    queryKey: ['/api/bots/published'],
    staleTime: 300000,
    retry: 1,
  });

  // Filter bots based on search input (trading pair filter) with error handling
  const filteredBots = Array.isArray(bots) ? bots
    .filter(bot => {
      try {
        return bot && typeof bot === 'object' && bot.active;
      } catch {
        return false;
      }
    })
    .filter(bot => {
      try {
        if (!searchFilter) return true;
        const searchTerm = searchFilter.toLowerCase();
        const pair = bot.config?.pair?.toLowerCase() || '';
        return pair.includes(searchTerm);
      } catch {
        return false;
      }
    })
    .sort((a, b) => {
      try {
        const aProfit = typeof a.metrics?.netProfit === 'number' ? a.metrics.netProfit : 0;
        const bProfit = typeof b.metrics?.netProfit === 'number' ? b.metrics.netProfit : 0;
        return bProfit - aProfit;
      } catch {
        return 0;
      }
    }) : [];

  const handleContinue = () => {
    if (selectedBotId) {
      onComplete(selectedBotId);
    }
  };

  const getStrategyIcon = (strategy: string) => {
    switch (strategy.toLowerCase()) {
      case 'trend':
        return <TrendingUp className="w-6 h-6 text-white" />;
      case 'grid':
        return <Grid3x3 className="w-6 h-6 text-white" />;
      case 'dca':
        return <DollarSign className="w-6 h-6 text-white" />;
      case 'momentum':
        return <Zap className="w-6 h-6 text-white" />;
      case 'scalping':
        return <Zap className="w-6 h-6 text-white" />;
      case 'rsi':
        return <BarChart3 className="w-6 h-6 text-white" />;
      default:
        return <BarChart3 className="w-6 h-6 text-white" />;
    }
  };

  const getStrategyColor = (strategy: string) => {
    switch (strategy.toLowerCase()) {
      case 'trend':
        return 'bg-gradient-to-br from-green-500 to-emerald-600';
      case 'grid':
        return 'bg-gradient-to-br from-blue-500 to-cyan-600';
      case 'dca':
        return 'bg-gradient-to-br from-purple-500 to-violet-600';
      case 'momentum':
        return 'bg-gradient-to-br from-orange-500 to-amber-600';
      case 'scalping':
        return 'bg-gradient-to-br from-yellow-500 to-orange-600';
      case 'rsi':
        return 'bg-gradient-to-br from-red-500 to-rose-600';
      default:
        return 'bg-gradient-to-br from-gray-500 to-slate-600';
    }
  };

  const getStrategyBadgeColor = (strategy: string) => {
    switch (strategy.toLowerCase()) {
      case 'trend':
        return 'bg-green-100 text-green-800 border-green-200 dark:bg-green-950 dark:text-green-300 dark:border-green-800';
      case 'grid':
        return 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-800';
      case 'dca':
        return 'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950 dark:text-purple-300 dark:border-purple-800';
      case 'momentum':
        return 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950 dark:text-orange-300 dark:border-orange-800';
      case 'scalping':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-950 dark:text-yellow-300 dark:border-yellow-800';
      case 'rsi':
        return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-950 dark:text-red-300 dark:border-red-800';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200 dark:bg-gray-950 dark:text-gray-300 dark:border-gray-800';
    }
  };

  // If showing metrics detail view
  if (showMetrics) {
    const selectedBot = bots.find((bot: BotType) => bot.id === showMetrics);
    if (!selectedBot) return null;

    return (
      <div className="min-h-screen bg-background p-4">
        <div className="max-w-4xl mx-auto">
          <div className="mb-6">
            <Button
              variant="ghost"
              onClick={() => setShowMetrics(null)}
              className="mb-4"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Bot Selection
            </Button>
            <div className="flex justify-center mb-4">
              {getStrategyIcon(selectedBot.strategy)}
            </div>
            <h1 className="text-3xl font-bold mb-2 text-center">{selectedBot.name}</h1>
            <p className="text-lg text-muted-foreground text-center">
              Detailed performance metrics and analysis
            </p>
            <p className="text-sm text-muted-foreground text-center italic mt-2">
              Metrics are backtested results for education and technical understanding
            </p>
            <p className="text-sm text-muted-foreground text-center italic">
              These bots are tools. Use at your own risk
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 mb-8">
            <Card className="p-6">
              <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-green-600" />
                Performance Overview
              </h3>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Net Profit (ROI)</span>
                  <span className={`font-semibold text-lg ${
                    (selectedBot.metrics?.netProfit || 0) >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {typeof selectedBot.metrics?.netProfit === 'number' ? 
                      (selectedBot.metrics.netProfit >= 0 ? '+' : '') + selectedBot.metrics.netProfit.toFixed(1) + '%' : 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">vs Buy & Hold</span>
                  <span className="font-semibold text-blue-600">
                    {typeof selectedBot.metrics?.botBnhRatio === 'number' ? selectedBot.metrics.botBnhRatio.toFixed(1) + '%' : 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Win Rate</span>
                  <span className="font-semibold">
                    {typeof selectedBot.metrics?.winRate === 'number' ? selectedBot.metrics.winRate.toFixed(1) + '%' : 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Total Trades</span>
                  <span className="font-semibold">{selectedBot.metrics?.totalTrades || selectedBot.trades || 0}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Profit Factor</span>
                  <span className="font-semibold">
                    {typeof selectedBot.metrics?.profitFactor === 'number' ? selectedBot.metrics.profitFactor.toFixed(2) : 'N/A'}
                  </span>
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-blue-600" />
                Risk Metrics
              </h3>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Max Drawdown</span>
                  <span className="font-semibold text-red-600">
                    {typeof selectedBot.metrics?.maxDrawdown === 'number' ? 
                      selectedBot.metrics.maxDrawdown.toFixed(1) + '%' : 
                      selectedBot.metrics?.maxDrawdown || 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Sharpe Ratio</span>
                  <span className="font-semibold">
                    {typeof selectedBot.metrics?.sharpeRatio === 'number' ? selectedBot.metrics.sharpeRatio.toFixed(2) : 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Sortino Ratio</span>
                  <span className="font-semibold">
                    {typeof selectedBot.metrics?.sortinoRatio === 'number' ? selectedBot.metrics.sortinoRatio.toFixed(2) : 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Recovery Factor</span>
                  <span className="font-semibold">
                    {typeof selectedBot.metrics?.recoveryFactor === 'number' ? selectedBot.metrics.recoveryFactor.toFixed(2) : 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Calmar Ratio</span>
                  <span className="font-semibold">
                    {typeof selectedBot.metrics?.calmarRatio === 'number' ? selectedBot.metrics.calmarRatio.toFixed(2) : 'N/A'}
                  </span>
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <Activity className="w-5 h-5 text-purple-600" />
                Trading Analysis
              </h3>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Winning Trades</span>
                  <span className="font-semibold text-green-600">
                    {selectedBot.metrics?.winningTrades || 0}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Losing Trades</span>
                  <span className="font-semibold text-red-600">
                    {selectedBot.metrics?.losingTrades || 0}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Average Win</span>
                  <span className="font-semibold text-green-600">
                    {typeof selectedBot.metrics?.averageWin === 'number' ? selectedBot.metrics.averageWin.toFixed(2) + '%' : 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Average Loss</span>
                  <span className="font-semibold text-red-600">
                    {typeof selectedBot.metrics?.averageLoss === 'number' ? selectedBot.metrics.averageLoss.toFixed(2) + '%' : 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Largest Win</span>
                  <span className="font-semibold text-green-600">
                    {typeof selectedBot.metrics?.largestWin === 'number' ? selectedBot.metrics.largestWin.toFixed(2) + '%' : 'N/A'}
                  </span>
                </div>
              </div>
            </Card>
          </div>

          <div className="grid gap-6 md:grid-cols-2 mb-8">
            <Card className="p-6">
              <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <Settings className="w-5 h-5 text-gray-600" />
                Strategy Details
              </h3>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Strategy Type</span>
                  <Badge variant="secondary">{selectedBot.strategy}</Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Trading Pair</span>
                  <Badge variant="outline">{selectedBot.config.pair}</Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Timeframe</span>
                  <span className="font-semibold">{selectedBot.config.interval}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Status</span>
                  <Badge variant={selectedBot.active ? "default" : "secondary"}>
                    {selectedBot.active ? "Active" : "Inactive"}
                  </Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Trades Per Day</span>
                  <span className="font-semibold">
                    {selectedBot.metrics?.avgTradesPerDay ? selectedBot.metrics.avgTradesPerDay.toFixed(1) : 'N/A'}
                  </span>
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <Clock className="w-5 h-5 text-orange-600" />
                Performance Timeline
              </h3>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Active Since</span>
                  <span className="font-semibold">
                    {selectedBot.metrics?.activeSince ? 
                      new Date(selectedBot.metrics.activeSince).toLocaleDateString() : 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Last Trade</span>
                  <span className="font-semibold">
                    {selectedBot.metrics?.lastTradeAt ? 
                      new Date(selectedBot.metrics.lastTradeAt).toLocaleDateString() : 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Avg Hold Time</span>
                  <span className="font-semibold">
                    {selectedBot.metrics?.avgHoldTime ? selectedBot.metrics.avgHoldTime : 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Current Value</span>
                  <span className="font-semibold text-blue-600">
                    {typeof selectedBot.metrics?.currentValue === 'number' ? 
                      '$' + selectedBot.metrics.currentValue.toFixed(2) : 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Total Invested</span>
                  <span className="font-semibold">
                    {typeof selectedBot.metrics?.totalInvested === 'number' ? 
                      '$' + selectedBot.metrics.totalInvested.toFixed(2) : 'N/A'}
                  </span>
                </div>
              </div>
            </Card>
          </div>

          <div className="flex justify-between items-center pt-6 border-t">
            <Button
              variant="outline"
              onClick={onSkip}
            >
              Skip - I'll choose later
            </Button>
            <Button
              onClick={() => {
                setSelectedBotId(selectedBot.id);
                handleContinue();
              }}
              className="min-w-[120px]"
            >
              Continue with This Bot
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <BotIcon className="h-16 w-16 text-primary" />
          </div>
          <h1 className="text-3xl font-bold mb-2">Choose Your Trading Bot</h1>
          <p className="text-muted-foreground text-lg mb-6">
            Browse all marketplace bots or filter by trading pair (e.g., BTC, SOL, ETH)
          </p>
          
          {/* Search/Filter Input */}
          <div className="max-w-md mx-auto mb-6">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                placeholder="Filter by trading pair (e.g., BTC, SOL, ETH)..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
            <p className="mt-2 text-muted-foreground">Loading available bots...</p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid gap-4">
              {filteredBots.map((bot) => (
                <Card
                  key={bot.id}
                  className={`relative overflow-hidden cursor-pointer transition-all duration-300 hover:shadow-xl hover:scale-[1.02] ${
                    selectedBotId === bot.id
                      ? "border-primary ring-2 ring-primary/20 bg-gradient-to-br from-primary/5 via-background to-primary/10 shadow-lg"
                      : "hover:border-primary/50 bg-gradient-to-br from-background to-gray-50/30 dark:to-gray-900/30"
                  }`}
                  onClick={() => setSelectedBotId(bot.id)}
                >
                  {/* Gradient overlay for selected state */}
                  {selectedBotId === bot.id && (
                    <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 pointer-events-none" />
                  )}
                  
                  <div className="relative p-6 space-y-5">
                    {/* Header Section with enhanced styling */}
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-4">
                        <div className={`p-3 rounded-xl ${getStrategyColor(bot.strategy)} shadow-sm`}>
                          {getStrategyIcon(bot.strategy)}
                        </div>
                        <div>
                          <h3 className="font-semibold text-xl bg-gradient-to-r from-gray-900 to-gray-700 dark:from-white dark:to-gray-300 bg-clip-text text-transparent">
                            {bot.name}
                          </h3>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-sm font-normal text-gray-600 dark:text-gray-400">
                              {bot.strategy} strategy
                            </span>
                            <span className="w-1 h-1 bg-gray-400 rounded-full"></span>
                            <span className="text-sm font-normal text-blue-600 dark:text-blue-400">
                              {bot.config.pair}
                            </span>
                            <span className="w-1 h-1 bg-gray-400 rounded-full"></span>
                            <span className="text-sm font-normal text-purple-600 dark:text-purple-400">
                              {bot.config.interval || '1h'}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col gap-3">
                        <Button
                          variant="default"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowMetrics(bot.id);
                          }}
                          className="self-end font-medium shadow-lg bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 transform hover:scale-105 transition-all duration-200"
                        >
                          <Info className="w-4 h-4 mr-2" />
                          View Details
                        </Button>
                      </div>
                    </div>

                    {/* Metrics Section - Simplified to 4 key metrics */}
                    {bot.metrics && (
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-gradient-to-r from-transparent via-border to-transparent">
                        <div className="text-center p-3 rounded-lg bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20 border border-green-100 dark:border-green-900/30">
                          <div className={`text-lg font-semibold ${
                            bot.metrics?.netProfit && bot.metrics.netProfit >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
                          }`}>
                            {typeof bot.metrics?.netProfit === 'number' ? (bot.metrics.netProfit >= 0 ? '+' : '') + bot.metrics.netProfit.toFixed(1) + '%' : 'N/A'}
                          </div>
                          <div className="text-xs font-medium text-green-700 dark:text-green-300 mt-1">Net Profit</div>
                        </div>
                        <div className="text-center p-3 rounded-lg bg-gradient-to-br from-purple-50 to-violet-50 dark:from-purple-950/20 dark:to-violet-950/20 border border-purple-100 dark:border-purple-900/30">
                          <div className="text-lg font-semibold text-purple-600 dark:text-purple-400">
                            {typeof bot.metrics?.botBnhRatio === 'number' ? bot.metrics.botBnhRatio.toFixed(1) + '%' : 'N/A'}
                          </div>
                          <div className="text-xs font-medium text-purple-700 dark:text-purple-300 mt-1">vs Buy & Hold</div>
                        </div>
                        <div className="text-center p-3 rounded-lg bg-gradient-to-br from-gray-50 to-slate-50 dark:from-gray-950/20 dark:to-slate-950/20 border border-gray-100 dark:border-gray-900/30">
                          <div className="text-lg font-semibold text-gray-700 dark:text-gray-300">
                            {bot.metrics?.totalTrades || bot.trades || 0}
                          </div>
                          <div className="text-xs font-medium text-gray-600 dark:text-gray-400 mt-1">Total Trades</div>
                        </div>
                        <div className="text-center p-3 rounded-lg bg-gradient-to-br from-gray-50 to-slate-50 dark:from-gray-950/20 dark:to-slate-950/20 border border-gray-100 dark:border-gray-900/30">
                          <div className="text-lg font-semibold text-white dark:text-white">
                            {typeof bot.metrics?.winRate === 'number' ? bot.metrics.winRate.toFixed(0) + '%' : 'N/A'}
                          </div>
                          <div className="text-xs font-medium text-gray-600 dark:text-gray-400 mt-1">Win Rate</div>
                        </div>
                        
                        {/* Disclaimer for metrics */}
                        <div className="text-center mt-3 space-y-1">
                          <p className="text-xs text-gray-500 dark:text-gray-400 italic">
                            Metrics are backtested results for education and technical understanding
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400 italic">
                            These bots are tools. Use at your own risk
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Enhanced Selection Indicator */}
                    {selectedBotId === bot.id && (
                      <div className="flex items-center justify-center pt-3">
                        <div className="flex items-center gap-3 px-4 py-2 bg-gradient-to-r from-primary/10 via-primary/5 to-primary/10 border border-primary/20 rounded-full">
                          <div className="w-3 h-3 bg-gradient-to-r from-primary to-primary/80 rounded-full animate-pulse shadow-lg"></div>
                          <span className="text-primary font-medium text-sm">Selected for activation</span>
                          <div className="w-3 h-3 bg-gradient-to-r from-primary to-primary/80 rounded-full animate-pulse shadow-lg"></div>
                        </div>
                      </div>
                    )}
                  </div>
                </Card>
              ))}
            </div>

            <div className="flex justify-between items-center pt-6 border-t">
              <Button
                variant="outline"
                onClick={onSkip}
              >
                Skip - I'll choose later
              </Button>
              <Button
                onClick={handleContinue}
                disabled={!selectedBotId}
                className="min-w-[120px]"
              >
                Continue with Selected Bot
              </Button>
            </div>
          </div>
        )}

        {filteredBots.length === 0 && !isLoading && (
          <div className="text-center py-8">
            <p className="text-muted-foreground mb-4">
              {searchFilter ? `No bots found matching "${searchFilter}"` : "No bots available at the moment."}
            </p>
            {searchFilter && (
              <Button
                variant="outline"
                onClick={() => setSearchFilter("")}
                className="mr-2"
              >
                Clear Filter
              </Button>
            )}
            <Button onClick={onSkip}>
              Continue to Marketplace
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}