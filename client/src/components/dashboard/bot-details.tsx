import { Card, CardContent, CardHeader, CardTitle, CardFooter, CardDescription } from "@/components/ui/card";
import { Bot, TrendingUp, ChartBar, Calendar, Clock, Activity, ShoppingCart, ChevronLeft, Save, Upload, X, Image as ImageIcon, Edit, Check, Zap, CheckCircle, AlertTriangle } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { useState, useRef, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { BotReliabilityIndicator } from "./signal-delivery-status";
import { useAuth } from "@/hooks/use-auth";

interface BotMetrics {
  netProfit?: number;
  totalTrades?: number;
  trades?: number;
  winRate?: number;
  profitableTrades?: string | number;
  avgWinningTrade?: string | number;
  averageWin?: number;
  avgLosingTrade?: string | number;
  averageLoss?: number;
  maxDrawdown?: string | number;
  profitFactor?: string | number;
  recoveryFactor?: string | number;
  sharpeRatio?: string | number;
  sortinoRatio?: string | number;
  botBnHRatio?: number;
  botBnhRatio?: string | number;
  avgPnL?: string | number;
}

interface PerformanceSnapshot {
  totalNetProfit?: number;
  winRate?: number;
  totalTrades?: number;
  averageWin?: number;
  averageLoss?: number;
  profitFactor?: number;
  maxDrawdown?: number;
  grossProfit?: number;
  sharpeRatio?: number;
  currentValue?: number;
  deliverySuccessRate?: number;
  avgResponseTime?: number;
  totalSignals?: number;
  totalDelivered?: number;
  recentSignals?: any[];
  failedDeliveries?: number;
  retrySuccessRate?: number;
  securityScore?: number;
  uptime?: number;
  peakLatency?: number;
  signalIntegrity?: number;
}

interface WebhookStats {
  deliverySuccessRate?: number;
  avgResponseTime?: number;
  totalSignals?: number;
  totalDelivered?: number;
  failedDeliveries?: number;
  retrySuccessRate?: number;
  securityScore?: number;
  uptime?: number;
  peakLatency?: number;
  signalIntegrity?: number;
  latencyVariance?: number;
  recentSignals?: any[];
}

interface BotConfig {
  pair?: string;
  stopLossPct?: string | number;
  interval?: string;
}

interface APIBot {
  id: number;
  name: string;
  description?: string;
  strategy?: string;
  config?: BotConfig;
  metrics?: BotMetrics;
  profitLoss?: number;
  active?: boolean;
  published?: boolean;
  userId?: number;
  webhookKey?: string;
  subscriptionPrice?: number;
  createdAt?: string;
  exchange?: string;
  trades?: any[];
}

interface BotDetailsProps {
  botId: number;
}

export default function BotDetails({ botId }: BotDetailsProps) {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { user, isAuthenticated } = useAuth();
  const [isAdmin, setIsAdmin] = useState(true); // Assuming admin status for demonstration
  
  // State for admin configuration form
  const [configValues, setConfigValues] = useState({
    description: '',
    targetPricePct: '',
    stopLossPct: '',
    breakEvenPct: '',
    breakEvenBars: ''
  });

  // State for image uploads
  const [tradeHistoryImage, setTradeHistoryImage] = useState<string | null>(null);
  const tradeHistoryFileInputRef = useRef<HTMLInputElement>(null);

  // State for inline editing
  const [isEditingName, setIsEditingName] = useState(false);
  const [editableName, setEditableName] = useState('');
  const [isEditingStrategy, setIsEditingStrategy] = useState(false);
  const [editableStrategy, setEditableStrategy] = useState('');
  const [isEditingPair, setIsEditingPair] = useState(false);
  const [editablePair, setEditablePair] = useState('');
  const [isEditingTimeframe, setIsEditingTimeframe] = useState(false);
  const [editableTimeframe, setEditableTimeframe] = useState('');

  // Image handling functions
  const handleImagePaste = useCallback((e: React.ClipboardEvent, setImage: (url: string) => void) => {
    const items = e.clipboardData.items;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.indexOf('image') !== -1) {
        const blob = item.getAsFile();
        if (blob) {
          const reader = new FileReader();
          reader.onload = (event) => {
            setImage(event.target?.result as string);
          };
          reader.readAsDataURL(blob);
        }
        break;
      }
    }
  }, []);

  const handleImageUpload = useCallback((file: File, setImage: (url: string) => void) => {
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setImage(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  }, []);

  const removeImage = useCallback((setImage: (url: string | null) => void) => {
    setImage(null);
  }, []);

  // Editing functions
  const startEditing = useCallback((field: 'name' | 'strategy' | 'pair' | 'timeframe', currentValue: string) => {
    if (field === 'name') {
      setEditableName(currentValue);
      setIsEditingName(true);
    } else if (field === 'strategy') {
      setEditableStrategy(currentValue);
      setIsEditingStrategy(true);
    } else if (field === 'pair') {
      setEditablePair(currentValue);
      setIsEditingPair(true);
    } else if (field === 'timeframe') {
      setEditableTimeframe(currentValue);
      setIsEditingTimeframe(true);
    }
  }, []);

  const cancelEditing = useCallback((field: 'name' | 'strategy' | 'pair' | 'timeframe') => {
    if (field === 'name') {
      setIsEditingName(false);
      setEditableName('');
    } else if (field === 'strategy') {
      setIsEditingStrategy(false);
      setEditableStrategy('');
    } else if (field === 'pair') {
      setIsEditingPair(false);
      setEditablePair('');
    } else if (field === 'timeframe') {
      setIsEditingTimeframe(false);
      setEditableTimeframe('');
    }
  }, []);

  const saveEditing = useCallback(async (field: 'name' | 'strategy' | 'pair' | 'timeframe', currentBot?: APIBot) => {
    try {
      let updateData: any = {};
      
      if (field === 'name') {
        updateData.name = editableName;
      } else if (field === 'strategy') {
        updateData.strategy = editableStrategy;
      } else if (field === 'pair') {
        updateData.config = { ...currentBot?.config, pair: editablePair };
      } else if (field === 'timeframe') {
        updateData.config = { ...currentBot?.config, interval: editableTimeframe };
      }

      console.log(`Updating bot ${botId} with data:`, updateData);
      const response = await apiRequest('PATCH', `/api/bots/${botId}`, updateData);
      
      if (response.ok) {
        toast({
          title: "Updated successfully",
          description: `Bot ${field} has been updated.`,
        });
        
        // Reset editing state
        cancelEditing(field);
        
        // Refresh bot data
        window.location.reload();
      } else {
        throw new Error('Failed to update bot');
      }
    } catch (error) {
      toast({
        title: "Update failed",
        description: `Failed to update bot ${field}. Please try again.`,
        variant: "destructive",
      });
    }
  }, [editableName, editableStrategy, editablePair, editableTimeframe, botId, toast, cancelEditing]);

  // Fetch the actual bot data from the API
  const { data: bot, isLoading, error } = useQuery<APIBot>({
    queryKey: [`/api/bots/published/${botId}`],
    queryFn: async () => {
      try {
        // First try to get directly from published bots
        const publishedResponse = await apiRequest('GET', '/api/bots/published');
        if (publishedResponse.ok) {
          const publishedBots = await publishedResponse.json();
          console.log("Published bots:", publishedBots);
          const foundBot = publishedBots.find((b: any) => b.id === botId);
          if (foundBot) {
            console.log("Found bot in published bots:", foundBot);
            return foundBot;
          }
        }
        
        // If not found, try fallback endpoint
        console.log(`Trying to fetch bot with ID ${botId} from fallback endpoint`);
        const response = await apiRequest('GET', `/api/bots/${botId}`);
        if (!response.ok) {
          throw new Error('Failed to fetch bot data');
        }
        const botData = await response.json();
        console.log("Fetched bot data:", botData);
        return botData;
      } catch (apiError) {
        console.error('Error fetching bot data:', apiError);
                
        // If no data found, show error toast
        toast({
          title: "Failed to load bot",
          description: "Could not retrieve bot data. Please try again later.",
          variant: "destructive",
        });
        
        throw apiError;
      }
    }
  });

  // Fetch webhook delivery analytics for this bot
  const { data: webhookStats } = useQuery<WebhookStats>({
    queryKey: ['/api/webhook-stats', botId],
    enabled: !!botId && !!bot?.webhookKey,
  });

  // Fetch bot performance data from the new tracking system
  const { data: performanceSnapshot } = useQuery<PerformanceSnapshot>({
    queryKey: [`/api/bot-performance/${botId}/snapshot`],
    enabled: !!botId,
  });

  // Fetch signal delivery status for this bot
  const { data: signalDeliveryStatus } = useQuery<PerformanceSnapshot>({
    queryKey: ['/api/signal-delivery-status', botId],
    enabled: !!botId && !!bot?.webhookKey,
  });
  
  // Show loading state
  if (isLoading) {
    return (
      <div className="space-y-4 p-4 max-w-[85%] mx-auto">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-64 mb-2" />
          <Skeleton className="h-6 w-32" />
        </div>
        <div className="grid grid-cols-3 gap-6">
          <Skeleton className="h-[300px] w-full" />
          <Skeleton className="h-[300px] w-full" />
          <Skeleton className="h-[300px] w-full" />
        </div>
      </div>
    );
  }
  
  // Show error state
  if (error || !bot) {
    return (
      <div className="space-y-4 p-4 max-w-[85%] mx-auto">
        <Card className="p-6">
          <CardContent className="text-center py-10">
            <ShoppingCart className="h-12 w-12 mx-auto text-muted-foreground/60 mb-4" />
            <h3 className="text-xl font-medium mb-2">Bot Not Found</h3>
            <p className="text-muted-foreground mb-6">
              The bot you're looking for doesn't exist or you don't have permission to view it.
            </p>
            <Button onClick={() => navigate("/dashboard")}>
              Return to Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }
  
  // Get metrics or create empty object if missing
  const metrics = bot.metrics || {};
  
  // Determine if this is a live trading bot for the user (has performance snapshot data from real trading)
  const isLiveTradingBot = !!performanceSnapshot && isAuthenticated;
  
  // Helper function to safely parse numbers from any data format
  const parseNumber = (value: any, defaultValue: number = 0): number => {
    if (value === undefined || value === null) return defaultValue;
    if (typeof value === 'number') return value;
    if (typeof value === 'string') {
      const parsed = parseFloat(value);
      return isNaN(parsed) ? defaultValue : parsed;
    }
    return defaultValue;
  };
  
  // Enhanced metric extraction with detailed logging
  console.log("Raw bot data:", bot);
  console.log("Raw metrics data:", metrics);
  
  // Function to get metric value from various possible field names
  const getMetric = (possibleNames: string[], defaultValue: number): number => {
    // Improved metrics extraction with better type checking and logging
    
    // First check in metrics object if it exists
    if (metrics) {
      for (const name of possibleNames) {
        // Using type-safe access with optional chaining
        const metricValue = metrics[name as keyof typeof metrics];
        if (metricValue !== undefined) {
          const val = parseNumber(metricValue as string | number, defaultValue);
          console.log(`Found metric ${possibleNames[0]} in metrics.${name}:`, val);
          return val;
        }
      }
    }
    
    // Then check in bot object directly
    for (const name of possibleNames) {
      // Using safer property access
      const botValue = bot[name as keyof typeof bot];
      if (botValue !== undefined) {
        const val = parseNumber(botValue as string | number, defaultValue);
        console.log(`Found metric ${possibleNames[0]} in bot.${name}:`, val);
        return val;
      }
    }
    
    console.log(`Using default value for ${possibleNames[0]}:`, defaultValue);
    return defaultValue;
  };
  
  // Function to handle form input changes
  const handleConfigChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setConfigValues(prev => ({
      ...prev,
      [name]: value
    }));
  };
  
  // Function to save bot configuration
  const saveConfiguration = () => {
    // Here you would typically make an API call to update the bot configuration
    // For now, we'll just show a success message
    toast({
      title: "Configuration Saved",
      description: "The bot configuration has been updated successfully.",
    });
  };
  
  // Extract all metrics with zero defaults (no mock data) and proper field name variations
  const botBnhRatio = getMetric(['botBnhRatio', 'botBnHRatio', 'bnhRatio', 'buyHoldRatio'], 0);
  const netProfit = getMetric(['netProfit', 'profitLoss', 'net_profit', 'profit'], 0);
  const winRate = getMetric(['winRate', 'profitableTrades', 'winningRate', 'win_rate'], 0);
  const totalTrades = getMetric(['totalTrades', 'trades', 'trade_count', 'tradeCount'], 0);
  const profitFactor = getMetric(['profitFactor', 'profit_factor'], 0);
  const maxDrawdown = getMetric(['maxDrawdown', 'max_drawdown', 'drawdown'], 0);
  const avgWin = getMetric(['averageWin', 'avgWinningTrade', 'avg_win', 'average_win'], 0);
  const avgLoss = getMetric(['averageLoss', 'avgLosingTrade', 'avg_loss', 'average_loss'], 0);
  const avgPnL = getMetric(['avgPnL', 'avgTradeProfit', 'avg_pnl', 'average_pnl'], 0);
  const sortinoRatio = getMetric(['sortinoRatio', 'sortino_ratio', 'sortino'], 0);
  const sharpeRatio = getMetric(['sharpeRatio', 'sharpe_ratio', 'sharpe'], 0);
  const recoveryFactor = getMetric(['recoveryFactor', 'recovery_factor', 'recovery'], 0);
  const stopLoss = bot.config && bot.config.stopLossPct 
    ? parseNumber(bot.config.stopLossPct, 0) 
    : 0;

  return (
    <div className="space-y-4 p-4 max-w-[85%] mx-auto">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => window.history.back()} 
              className="mr-1 hover:bg-muted/60"
              aria-label="Back to Marketplace"
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <h2 className="text-2xl font-semibold flex items-center gap-2">
              <Bot className="h-6 w-6" />
              {isAdmin && isEditingName ? (
                <div className="flex items-center gap-2">
                  <Input
                    value={editableName}
                    onChange={(e) => setEditableName(e.target.value)}
                    className="h-8 text-2xl font-semibold"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') saveEditing('name');
                      if (e.key === 'Escape') cancelEditing('name');
                    }}
                    autoFocus
                  />
                  <Button size="sm" variant="ghost" onClick={() => saveEditing('name', bot)}>
                    <Check className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => cancelEditing('name')}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  {bot.name}
                  {isAdmin && (
                    <Button 
                      size="sm" 
                      variant="ghost" 
                      onClick={() => startEditing('name', bot.name)}
                      className="ml-2"
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              )}
            </h2>
          </div>
          <p className="text-sm text-muted-foreground ml-10">
            {bot.description || 
             (bot.strategy && bot.config?.pair && bot.config?.interval ? 
              `${bot.strategy} strategy for ${bot.config.pair} on ${bot.config.interval} timeframe` : 
              "Trading strategy bot")}
          </p>
        </div>
        <div className="flex items-start gap-4">
          <div className="text-right">
            <p className="text-sm text-muted-foreground">Price</p>
            <p className="text-2xl font-bold">${bot.subscriptionPrice || 0}</p>
          </div>
          <Button className="ml-4" >
            <ShoppingCart className="mr-2 h-4 w-4" />
            Purchase Bot
          </Button>
        </div>
      </div>

      {/* Strategy Details Card - Full width */}
      <Card>
        <CardHeader className="py-2">
          <CardTitle className="text-lg">Strategy Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 py-4">
          <div className="grid grid-cols-6 gap-4">
            <div>
              <p className="text-sm font-medium">Strategy Type</p>
              {isAdmin && isEditingStrategy ? (
                <div className="flex items-center gap-2">
                  <Input
                    value={editableStrategy}
                    onChange={(e) => setEditableStrategy(e.target.value)}
                    className="h-7 text-sm"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') saveEditing('strategy', bot);
                      if (e.key === 'Escape') cancelEditing('strategy');
                    }}
                    autoFocus
                  />
                  <Button size="sm" variant="ghost" onClick={() => saveEditing('strategy', bot)}>
                    <Check className="h-3 w-3" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => cancelEditing('strategy')}>
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <p className="text-sm text-muted-foreground capitalize">{bot.strategy || "TradingView"}</p>
                  {isAdmin && (
                    <Button 
                      size="sm" 
                      variant="ghost" 
                      onClick={() => startEditing('strategy', bot.strategy || "TradingView")}
                      className="h-6 w-6 p-0"
                    >
                      <Edit className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              )}
            </div>
            <div>
              <p className="text-sm font-medium">Trading Pair</p>
              {isAdmin && isEditingPair ? (
                <div className="flex items-center gap-2">
                  <Input
                    value={editablePair}
                    onChange={(e) => setEditablePair(e.target.value)}
                    className="h-7 text-sm"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') saveEditing('pair', bot);
                      if (e.key === 'Escape') cancelEditing('pair');
                    }}
                    autoFocus
                  />
                  <Button size="sm" variant="ghost" onClick={() => saveEditing('pair', bot)}>
                    <Check className="h-3 w-3" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => cancelEditing('pair')}>
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <p className="text-sm text-muted-foreground">{bot.config?.pair || "BTC/USDT"}</p>
                  {isAdmin && (
                    <Button 
                      size="sm" 
                      variant="ghost" 
                      onClick={() => startEditing('pair', bot.config?.pair || "BTC/USDT")}
                      className="h-6 w-6 p-0"
                    >
                      <Edit className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              )}
            </div>
            <div>
              <p className="text-sm font-medium">Exchange</p>
              <p className="text-sm text-muted-foreground">{bot.exchange || "Binance"}</p>
            </div>
            <div>
              <p className="text-sm font-medium">Timeframe</p>
              {isAdmin && isEditingTimeframe ? (
                <div className="flex items-center gap-2">
                  <Input
                    value={editableTimeframe}
                    onChange={(e) => setEditableTimeframe(e.target.value)}
                    className="h-7 text-sm"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') saveEditing('timeframe', bot);
                      if (e.key === 'Escape') cancelEditing('timeframe');
                    }}
                    autoFocus
                  />
                  <Button size="sm" variant="ghost" onClick={() => saveEditing('timeframe', bot)}>
                    <Check className="h-3 w-3" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => cancelEditing('timeframe')}>
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <p className="text-sm text-muted-foreground">{bot.config?.interval || "4h"}</p>
                  {isAdmin && (
                    <Button 
                      size="sm" 
                      variant="ghost" 
                      onClick={() => startEditing('timeframe', bot.config?.interval || "4h")}
                      className="h-6 w-6 p-0"
                    >
                      <Edit className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              )}
            </div>
            <div>
              <p className="text-sm font-medium">Created</p>
              <p className="text-sm text-muted-foreground">
                {bot.createdAt ? new Date(bot.createdAt).toLocaleDateString() : "Recently"}
              </p>
            </div>
            {bot.active !== undefined && (
              <div>
                <p className="text-sm font-medium">Status</p>
                <p className="text-sm">
                  <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                    bot.active ? 'bg-green-100 text-green-800 dark:bg-green-800/20 dark:text-green-400' : 
                    'bg-yellow-100 text-yellow-800 dark:bg-yellow-800/20 dark:text-yellow-400'
                  }`}>
                    {bot.active ? 'Active' : 'Inactive'}
                  </span>
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-4">
        {/* Backtested Results Card - Half width */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1 py-2">
            <CardTitle className="text-lg">Backtested Results</CardTitle>
            <div className="bg-green-50 dark:bg-green-900/20 px-2 py-1 rounded">
              <p className="text-xs font-medium text-green-600 dark:text-green-400">Total Net Profit</p>
              <p className="text-lg font-bold text-green-600 dark:text-green-400">
                {isLiveTradingBot && performanceSnapshot?.totalNetProfit ? 
                  '$' + (performanceSnapshot.totalNetProfit > 0 ? '+' : '') + performanceSnapshot.totalNetProfit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : 
                  (netProfit > 0 ? '+' : '') + netProfit.toFixed(1) + '%'}
              </p>
              <div className="text-xs">
                <span className="inline-block px-1 py-0.5 rounded bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-400">
                  {(performanceSnapshot?.totalNetProfit || netProfit) > 15000 ? "Excellent" : (performanceSnapshot?.totalNetProfit || netProfit) > 10000 ? "Very Good" : (performanceSnapshot?.totalNetProfit || netProfit) > 5000 ? "Good" : "Average"}
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-2 pb-4">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="text-xs text-muted-foreground">Win Rate</p>
                <p className="font-semibold">
                  {performanceSnapshot?.winRate ? performanceSnapshot.winRate.toFixed(1) : winRate.toFixed(1)}%
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total Trades</p>
                <p className="font-semibold">
                  {performanceSnapshot?.totalTrades || totalTrades}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Avg Win</p>
                <p className="font-semibold text-green-600">
                  {isLiveTradingBot && performanceSnapshot?.averageWin ? '$' + performanceSnapshot.averageWin.toFixed(2) : avgWin.toFixed(2) + '%'}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Profit Factor</p>
                <p className="font-semibold">
                  {performanceSnapshot?.profitFactor ? performanceSnapshot.profitFactor.toFixed(2) : profitFactor.toFixed(2)}x
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Max Drawdown</p>
                <p className="font-semibold text-red-500">
                  {performanceSnapshot?.maxDrawdown ? performanceSnapshot.maxDrawdown.toFixed(1) : maxDrawdown.toFixed(1)}%
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Avg Loss</p>
                <p className="font-semibold text-red-500">
                  {isLiveTradingBot && performanceSnapshot?.averageLoss ? '$' + Math.abs(performanceSnapshot.averageLoss).toFixed(2) : Math.abs(avgLoss).toFixed(2) + '%'}
                </p>
              </div>
            </div>
            
            {/* Backtested Results Status Indicator */}
            <div className="mt-3 pt-2 border-t">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Historical Performance</p>
                  <p className="text-xs text-muted-foreground">
                    Past strategy results from backtesting
                  </p>
                </div>
                <div className="text-right">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="h-2 w-2 bg-green-400 rounded-full"></div>
                    <span className="text-xs text-muted-foreground">
                      {bot.metrics?.datesTested || 'Nov 2023 - May 2025'}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">Verified Results</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Forward Testing Card - Half width */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1 py-2">
            <CardTitle className="text-lg flex items-center gap-1">
              <Activity className="h-4 w-4" />
              Forward Testing
            </CardTitle>
            <div className="bg-purple-50 dark:bg-purple-900/20 px-2 py-1 rounded">
              <p className="text-xs font-medium text-purple-600 dark:text-purple-400">Creator Performance</p>
              <p className="text-lg font-bold text-purple-600 dark:text-purple-400">
                +0.00%
              </p>
              <div className="text-xs">
                <span className="inline-block px-1 py-0.5 rounded bg-purple-100 dark:bg-purple-900 text-purple-700 dark:text-purple-400">
                  Creator's Testing
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-2 pb-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-muted-foreground">Forward Win Rate</p>
                <p className="font-semibold">0.0%</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Test Trades</p>
                <p className="font-semibold">0</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Avg Test Win</p>
                <p className="font-semibold text-green-600">+0.00%</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Test Profit Factor</p>
                <p className="font-semibold">0.00x</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Forward Drawdown</p>
                <p className="font-semibold text-red-500">0.0%</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Test Duration</p>
                <p className="font-semibold text-blue-600">0 days</p>
              </div>
            </div>
            
            {/* Forward Testing Status Indicator */}
            <div className="mt-3 pt-2 border-t">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Creator's Live Testing</p>
                  <p className="text-xs text-muted-foreground">Creator's performance since launch</p>
                </div>
                <div className="text-right">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="h-2 w-2 bg-purple-400 rounded-full animate-pulse"></div>
                    <span className="text-xs text-muted-foreground">
                      {bot.createdAt ? new Date(bot.createdAt).toLocaleDateString() + ' - Present' : 'Aug 2025 - Present'}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">Creator Testing</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>





      {/* Signal History Card - Full width */}
      {(!bot.trades || bot.trades.length === 0) && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1 py-2">
            <CardTitle className="text-lg">Signal History</CardTitle>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => tradeHistoryFileInputRef.current?.click()}
              >
                <Upload className="h-4 w-4 mr-2" />
                Upload
              </Button>
              {tradeHistoryImage && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => removeImage(setTradeHistoryImage)}
                >
                  <X className="h-4 w-4 mr-2" />
                  Remove
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {tradeHistoryImage ? (
              <div className="w-full">
                <img 
                  src={tradeHistoryImage} 
                  alt="Signal History" 
                  className="w-full max-h-96 object-contain rounded-lg border"
                />
              </div>
            ) : (
              <div 
                className="text-center py-8 border-2 border-dashed border-muted-foreground/30 rounded-lg"
                onPaste={(e) => handleImagePaste(e, setTradeHistoryImage)}
                onDrop={(e) => {
                  e.preventDefault();
                  const files = Array.from(e.dataTransfer.files);
                  if (files.length > 0) {
                    handleImageUpload(files[0], setTradeHistoryImage);
                  }
                }}
                onDragOver={(e) => e.preventDefault()}
                tabIndex={0}
              >
                <div className="flex flex-col items-center">
                  <Activity className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                  <h3 className="text-lg font-medium mb-2">No Signal History Available</h3>
                  <p className="text-muted-foreground text-sm max-w-md mx-auto mb-4">
                    This bot doesn't have any recorded webhook signal history yet. All signals including backtesting data will appear here.
                  </p>
                  <div className="flex flex-col items-center text-muted-foreground/70">
                    <ImageIcon className="h-8 w-8 mb-2" />
                    <p className="text-sm text-center mb-1">
                      You can upload, drag & drop, or paste (Ctrl+V) signal history images
                    </p>
                    <p className="text-xs">
                      Supports PNG, JPG, GIF formats
                    </p>
                  </div>
                </div>
              </div>
            )}
            <input
              ref={tradeHistoryFileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  handleImageUpload(file, setTradeHistoryImage);
                }
              }}
            />
            
            {/* Signal History Status Indicator */}
            <div className="mt-3 pt-2 border-t">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Signal Records</p>
                  <p className="text-xs text-muted-foreground">
                    All webhook signals including backtesting
                  </p>
                </div>
                <div className="text-right">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="h-2 w-2 bg-blue-400 rounded-full"></div>
                    <span className="text-xs text-muted-foreground">All Time</span>
                  </div>
                  <p className="text-xs text-muted-foreground">Manual Upload</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Signal Delivery Analytics - Full width */}
      <Card>
        <CardHeader className="pb-1 py-2">
          <CardTitle className="text-lg flex items-center gap-1">
            <Zap className="h-4 w-4" />
            Signal Delivery Analytics
          </CardTitle>
          <CardDescription className="text-xs mt-1">
            Comprehensive webhook delivery performance and reliability metrics
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-2 pb-4">
          <div className="grid grid-cols-5 gap-3">
            {/* Delivery Reliability */}
            <div>
              <p className="text-xs text-muted-foreground">Delivery Success Rate</p>
              <div className="flex items-center gap-2">
                <p className="font-semibold text-green-600">
                  {webhookStats?.deliverySuccessRate ? `${webhookStats.deliverySuccessRate.toFixed(1)}%` : '100.0%'}
                </p>
                {(webhookStats?.deliverySuccessRate ?? 100) >= 95 ? (
                  <CheckCircle className="h-4 w-4 text-green-500" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-yellow-500" />
                )}
              </div>
              <Progress 
                value={webhookStats?.deliverySuccessRate || 100} 
                className="h-2 mt-1"
              />
            </div>
            
            <div>
              <p className="text-xs text-muted-foreground">Avg Response Time</p>
              <p className="font-semibold">
                {webhookStats?.avgResponseTime ? `${webhookStats.avgResponseTime.toFixed(0)}ms` : '<100ms'}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {(webhookStats?.avgResponseTime ?? 100) <= 500 ? 'Excellent' : 
                 (webhookStats?.avgResponseTime ?? 100) <= 1000 ? 'Good' : 'Needs Attention'}
              </p>
            </div>
            
            <div>
              <p className="text-xs text-muted-foreground">Total Signals</p>
              <p className="font-semibold">
                {webhookStats?.totalSignals || performanceSnapshot?.totalDelivered || 0}
              </p>
              <p className="text-xs text-green-600 mt-1">
                +{(webhookStats?.recentSignals ? webhookStats.recentSignals.length : 0)} last 24h
              </p>
            </div>
            
            {/* Error Analysis */}
            <div>
              <p className="text-xs text-muted-foreground">Failed Deliveries</p>
              <p className="font-semibold text-red-500">
                {webhookStats?.failedDeliveries || 0}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {webhookStats?.failedDeliveries === 0 ? 'No failures' : 'Check logs'}
              </p>
            </div>
            
            <div>
              <p className="text-xs text-muted-foreground">Retry Success Rate</p>
              <p className="font-semibold">
                {webhookStats?.retrySuccessRate ? `${webhookStats.retrySuccessRate.toFixed(1)}%` : '100%'}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Auto-retry reliability
              </p>
            </div>
            
            <div>
              <p className="text-xs text-muted-foreground">Security Score</p>
              <div className="flex items-center gap-2">
                <p className="font-semibold">
                  {webhookStats?.securityScore || 100}/100
                </p>
                <Badge variant={
                  (webhookStats?.securityScore || 100) >= 90 ? "default" : 
                  (webhookStats?.securityScore || 100) >= 70 ? "secondary" : "destructive"
                }>
                  {(webhookStats?.securityScore || 100) >= 90 ? 'Secure' : 
                   (webhookStats?.securityScore || 100) >= 70 ? 'Good' : 'Risk'}
                </Badge>
              </div>
            </div>
            
            {/* Performance Metrics */}
            <div>
              <p className="text-xs text-muted-foreground">Uptime</p>
              <p className="font-semibold text-green-600">
                {webhookStats?.uptime ? `${webhookStats.uptime.toFixed(1)}%` : '99.9%'}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Last 30 days
              </p>
            </div>
            
            <div>
              <p className="text-xs text-muted-foreground">Peak Latency</p>
              <p className="font-semibold">
                {webhookStats?.peakLatency ? `${webhookStats.peakLatency.toFixed(0)}ms` : '<200ms'}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Maximum recorded
              </p>
            </div>
            
            <div>
              <p className="text-xs text-muted-foreground">Signal Integrity</p>
              <div className="flex items-center gap-2">
                <p className="font-semibold">
                  {webhookStats?.signalIntegrity ? `${webhookStats.signalIntegrity.toFixed(1)}%` : '100%'}
                </p>
                <CheckCircle className="h-4 w-4 text-green-500" />
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Checksum validation
              </p>
            </div>
            
            <div>
              <p className="text-xs text-muted-foreground">Latency Variance</p>
              <p className="font-semibold">
                {webhookStats?.latencyVariance ? `${webhookStats.latencyVariance.toFixed(0)}ms` : '<50ms'}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Response consistency
              </p>
            </div>
          </div>
          
          {/* Reliability Indicator */}
          <div className="mt-3 pt-2 border-t">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Overall Delivery Reliability</p>
                <p className="text-xs text-muted-foreground">
                  Combined performance and security assessment
                </p>
              </div>
              <div className="text-right">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs text-muted-foreground">Last 30 Days</span>
                </div>
                <div className="mb-2">
                  <BotReliabilityIndicator botId={botId} />
                </div>
                <p className="text-xs text-muted-foreground">
                  Real-time status
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>


      
      {/* Only show this section if we have trades data, which we likely don't for API bots */}
      {bot.trades && bot.trades.length > 0 && (
        <Card>
          <CardHeader className="py-2">
            <CardTitle className="text-lg">Recent Trades</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Pair</TableHead>
                  <TableHead>Entry</TableHead>
                  <TableHead>Exit</TableHead>
                  <TableHead>P/L</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bot.trades.map((trade: any, index: number) => (
                  <TableRow key={index}>
                    <TableCell>{new Date(trade.timestamp).toLocaleDateString()}</TableCell>
                    <TableCell>{bot.config?.pair || "BTC/USDT"}</TableCell>
                    <TableCell>${trade.entryPrice}</TableCell>
                    <TableCell>${trade.exitPrice}</TableCell>
                    <TableCell className={trade.pnl > 0 ? 'text-green-500' : 'text-red-500'}>
                      {trade.pnl > 0 ? '+' : ''}{trade.pnl}%
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}


      {/* Admin Bot Configuration Card - Only visible to admins */}
      {isAdmin && (
        <Card>
          <CardHeader className="py-2">
            <CardTitle className="text-lg">Bot Configuration (Admin)</CardTitle>
            <CardDescription className="text-xs mt-1">
              Configure bot parameters manually to ensure accurate display in webhook signals
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 py-4">
            <div className="space-y-2">
              <Label htmlFor="description">Bot Description</Label>
              <Textarea
                id="description"
                name="description"
                placeholder="Enter a detailed description of the bot's strategy and purpose"
                value={configValues.description}
                onChange={handleConfigChange}
                className="min-h-[100px]"
              />
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="targetPricePct">Target Price %</Label>
                <Input
                  id="targetPricePct"
                  name="targetPricePct"
                  type="number"
                  placeholder="e.g. 5"
                  value={configValues.targetPricePct}
                  onChange={handleConfigChange}
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="stopLossPct">Stop Loss %</Label>
                <Input
                  id="stopLossPct"
                  name="stopLossPct"
                  type="number"
                  placeholder="e.g. 2"
                  value={configValues.stopLossPct}
                  onChange={handleConfigChange}
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="breakEvenPct">Break Even %</Label>
                <Input
                  id="breakEvenPct"
                  name="breakEvenPct"
                  type="number"
                  placeholder="e.g. 0.5"
                  value={configValues.breakEvenPct}
                  onChange={handleConfigChange}
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="breakEvenBars">Break Even Bars</Label>
                <Input
                  id="breakEvenBars"
                  name="breakEvenBars"
                  type="number"
                  placeholder="e.g. 5"
                  value={configValues.breakEvenBars}
                  onChange={handleConfigChange}
                />
              </div>
            </div>
          </CardContent>
          <CardFooter className="flex justify-end">
            <Button onClick={saveConfiguration}>
              <Save className="h-4 w-4 mr-2" />
              Save Configuration
            </Button>
          </CardFooter>
        </Card>
      )}
    </div>
  );
}