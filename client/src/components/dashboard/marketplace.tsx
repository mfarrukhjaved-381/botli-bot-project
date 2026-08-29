import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShoppingCart, ChartBar, Copy, Star, StarOff, Smile, BarChart3 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useState, useEffect } from 'react';
import { useLocation } from "wouter";
import { onBotStateChange, emitBotStateChange } from "./bot-list";
import { useToast } from "@/hooks/use-toast";
import { CopyBotDialog } from "./copy-bot-dialog";
import type { Bot } from "./types";
import { useBotManagement } from "@/hooks/use-bot-management";

// Convert MarketplaceBot to Bot type for training
const convertToBot = (marketplaceBot: MarketplaceBot, isActive: boolean): Bot => {
  const pair = marketplaceBot.name.split(' ')[0].replace('/', '');
  return {
    id: marketplaceBot.id,
    name: marketplaceBot.name,
    strategy: marketplaceBot.category,
    config: {
      pair: pair,
      interval: "1d"
    },
    active: isActive,
    profitLoss: marketplaceBot.netProfit,
    trades: 0,
    userId: 1,
    createdAt: new Date(),
    webhookKey: `webhook-${marketplaceBot.id}`,
    apiKey: `api-${marketplaceBot.id}`
  };
};

interface MarketplaceBot {
  id: number;
  name: string;
  description: string;
  price: number;
  netProfit: number;
  botBnHRatio: number;
  profitFactor: number;
  sortinoRatio: number;
  creator: string;
  category: 'long' | 'channel' | 'short' | 'popular';
  token: 'BTC' | 'ETH' | 'XRP' | 'SOL' | 'DOGE' | 'SUI' | 'APT';
  exchange?: string;
  active?: boolean;
  
  // All metrics (with real values from the bot's metrics data, no fallbacks)
  winRate: number;
  avgWin: number;
  avgLoss: number;
  maxDrawdown: number;
  sharpeRatio: number;
  recoveryFactor: number;
}

const timeFrames = [
  "5m", "15m", "30m", "1h", "2h", "4h", "12h", "1d", "2d", "4d", "1w", "2w", "1m"
];

const exchanges = [
  "Coinbase", "Kraken", "Bitstamp", "Gemini"
];

function SearchCriteria({
  onStrategyChange,
  onTimeFrameChange,
  onExchangeChange,
  onPairChange,
  onRefresh,
  isRefreshing
}: {
  onStrategyChange: (value: string) => void;
  onTimeFrameChange: (value: string) => void;
  onExchangeChange: (value: string) => void;
  onPairChange: (value: string) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
}) {
  return (
    <div className="w-full bg-background border-b border-border/50 pb-2 mb-2">
      <div className="container max-w-[85%] mx-auto">
        <Card className="shadow-none border-0">
          <CardContent className="p-2">
            <div className="flex justify-between items-center mb-2">
              <h3 className="text-sm font-medium">Marketplace Filters</h3>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={onRefresh} 
                disabled={isRefreshing}
                className="h-7 text-xs flex items-center gap-1"
              >
                {isRefreshing ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-3 w-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Refreshing...
                  </>
                ) : (
                  <>
                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-refresh-cw">
                      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
                      <path d="M21 3v5h-5" />
                      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
                      <path d="M3 21v-5h5" />
                    </svg>
                    Refresh Marketplace
                  </>
                )}
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
              <div>
                <div className="flex justify-between items-center mb-0.5">
                  <label className="text-xs font-medium">Strategy Type</label>
                  <span className="text-[10px] text-muted-foreground">Search Criteria</span>
                </div>
                <Select onValueChange={onStrategyChange}>
                  <SelectTrigger className="h-7">
                    <SelectValue placeholder="Select strategy" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Strategies</SelectItem>
                    <SelectItem value="long">Long</SelectItem>
                    <SelectItem value="short">Short</SelectItem>
                    <SelectItem value="channel">Channel</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-xs font-medium block mb-0.5">Token</label>
                <Select onValueChange={onPairChange}>
                  <SelectTrigger className="h-7">
                    <SelectValue placeholder="Select token" />
                  </SelectTrigger>
                  <SelectContent className="max-h-[400px]">
                    <SelectItem value="all">All Tokens</SelectItem>
                    <SelectItem value="AAVE">Aave (AAVE)</SelectItem>
                    <SelectItem value="ADA">Cardano (ADA)</SelectItem>
                    <SelectItem value="AERO">Aerodrome (AERO)</SelectItem>
                    <SelectItem value="ALGO">Algorand (ALGO)</SelectItem>
                    <SelectItem value="APE">ApeCoin (APE)</SelectItem>
                    <SelectItem value="APT">Aptos (APT)</SelectItem>
                    <SelectItem value="AR">Arweave (AR)</SelectItem>
                    <SelectItem value="ARKM">Arkham (ARKM)</SelectItem>
                    <SelectItem value="ATOM">Cosmos (ATOM)</SelectItem>
                    <SelectItem value="AVAX">Avalanche (AVAX)</SelectItem>
                    <SelectItem value="BCH">Bitcoin Cash (BCH)</SelectItem>
                    <SelectItem value="BNB">BNB (BNB)</SelectItem>
                    <SelectItem value="BTC">Bitcoin (BTC)</SelectItem>
                    <SelectItem value="COMP">Compound (COMP)</SelectItem>
                    <SelectItem value="CRV">Curve DAO (CRV)</SelectItem>
                    <SelectItem value="DEGEN">Degen (DEGEN)</SelectItem>
                    <SelectItem value="DOGE">Dogecoin (DOGE)</SelectItem>
                    <SelectItem value="DOT">Polkadot (DOT)</SelectItem>
                    <SelectItem value="ETC">Ethereum Classic (ETC)</SelectItem>
                    <SelectItem value="ETH">Ethereum (ETH)</SelectItem>
                    <SelectItem value="FIL">Filecoin (FIL)</SelectItem>
                    <SelectItem value="GIGA">Giga Protocol (GIGA)</SelectItem>
                    <SelectItem value="GRT">The Graph (GRT)</SelectItem>
                    <SelectItem value="HBAR">Hedera (HBAR)</SelectItem>
                    <SelectItem value="ICP">Internet Computer (ICP)</SelectItem>
                    <SelectItem value="IMX">Immutable X (IMX)</SelectItem>
                    <SelectItem value="INJ">Injective (INJ)</SelectItem>
                    <SelectItem value="LINK">Chainlink (LINK)</SelectItem>
                    <SelectItem value="LTC">Litecoin (LTC)</SelectItem>
                    <SelectItem value="MATIC">Polygon (MATIC)</SelectItem>
                    <SelectItem value="MKR">Maker (MKR)</SelectItem>
                    <SelectItem value="NEAR">NEAR Protocol (NEAR)</SelectItem>
                    <SelectItem value="OP">Optimism (OP)</SelectItem>
                    <SelectItem value="PEPE">Pepe (PEPE)</SelectItem>
                    <SelectItem value="POPCAT">Popcat (POPCAT)</SelectItem>
                    <SelectItem value="RUNE">THORChain (RUNE)</SelectItem>
                    <SelectItem value="SEI">Sei (SEI)</SelectItem>
                    <SelectItem value="SHIB">Shiba Inu (SHIB)</SelectItem>
                    <SelectItem value="SOL">Solana (SOL)</SelectItem>
                    <SelectItem value="SUI">Sui (SUI)</SelectItem>
                    <SelectItem value="TRX">TRON (TRX)</SelectItem>
                    <SelectItem value="UNI">Uniswap (UNI)</SelectItem>
                    <SelectItem value="USDC">USD Coin (USDC)</SelectItem>
                    <SelectItem value="USDT">Tether (USDT)</SelectItem>
                    <SelectItem value="WLD">Worldcoin (WLD)</SelectItem>
                    <SelectItem value="XLM">Stellar (XLM)</SelectItem>
                    <SelectItem value="XRP">Ripple (XRP)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-xs font-medium block mb-0.5">Exchange</label>
                <Select onValueChange={onExchangeChange}>
                  <SelectTrigger className="h-7">
                    <SelectValue placeholder="Select exchange" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Exchanges</SelectItem>
                    {exchanges.map(exchange => (
                      <SelectItem key={exchange} value={exchange}>{exchange}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-xs font-medium block mb-0.5">Time Frame</label>
                <Select onValueChange={onTimeFrameChange}>
                  <SelectTrigger className="h-7">
                    <SelectValue placeholder="Select time frame" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Time Frames</SelectItem>
                    {timeFrames.map(tf => (
                      <SelectItem key={tf} value={tf}>{tf}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            {/* Information notice about bot configuration settings */}
            <div className="mt-3 text-[10px] text-muted-foreground border-t border-border/30 pt-2">
              <p className="text-center">
                All bots are configured with the following settings for accuracy: Order size= 95% Equity, 
                Exchange Commission= 0.05%, Slippage= 2, Fill orders= Using Bar Magnifier and OHLC.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function BotCard({ bot, onToggleFavorite }: {
  bot: MarketplaceBot;
  onToggleFavorite: (bot: MarketplaceBot, isActive: boolean) => void;
}) {
  const [, navigate] = useLocation();
  const [isActive, setIsActive] = useState(bot.active || false);
  const [isCopyDialogOpen, setIsCopyDialogOpen] = useState(false);
  const [selectedBotForCopy, setSelectedBotForCopy] = useState<Bot | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    const unsubscribe = onBotStateChange((updatedBot) => {
      if (updatedBot.id === bot.id) {
        setIsActive(!!updatedBot.active);
      }
    });
    return () => unsubscribe();
  }, [bot.id]);

  const handleToggle = () => {
    const newActive = !isActive;
    setIsActive(newActive);

    // Update marketplace bot
    const updatedMarketplaceBot = {
      ...bot,
      active: newActive
    };

    // Convert and emit bot state change
    const updatedBot = convertToBot(updatedMarketplaceBot, newActive);
    onToggleFavorite(updatedMarketplaceBot, newActive);
    emitBotStateChange(updatedBot);

    toast({
      title: newActive ? "Bot Saved to Marketplace Favorites" : "Bot Removed from Favorites",
      description: `${bot.name} has been ${newActive ? 'added to your Saved Marketplace Bots section' : 'removed from your favorites'}.`
    });
  };

  const handleCopySuccess = (newBotId: number) => {
    // Update marketplace bot to be active when copied
    setIsActive(true);
    
    // Update marketplace bot
    const updatedMarketplaceBot = {
      ...bot,
      active: true
    };
    
    // Convert and emit bot state change
    const updatedBot = convertToBot(updatedMarketplaceBot, true);
    onToggleFavorite(updatedMarketplaceBot, true);
    emitBotStateChange(updatedBot);
    
    toast({
      title: "Bot copied successfully",
      description: "Your new bot has been saved and added to your favorites. Navigating to your dashboard."
    });
    
    setTimeout(() => {
      navigate("/dashboard");
    }, 1000);
  };

  // Set badge color based on strategy type
  const getBadgeColor = (category: string) => {
    switch (category) {
      case 'long':
        return 'bg-green-500/10 text-green-600 border-green-500/20';
      case 'short':
        return 'bg-red-500/10 text-red-600 border-red-500/20';
      case 'channel':
        return 'bg-blue-500/10 text-blue-600 border-blue-500/20';
      default:
        return 'bg-gray-500/10 text-gray-600 border-gray-500/20';
    }
  };

  const strategyText = bot.category.charAt(0).toUpperCase() + bot.category.slice(1);

  // Assume "binance" as the default exchange for demo purposes
  // In a real implementation, this would come from the bot's configuration
  const botExchange = bot.exchange || "binance";

  return (
    <>
      <Card className="hover:border-primary/50 transition-colors overflow-hidden">
        <CardContent className="p-3">
          {/* Mobile Layout */}
          <div className="lg:hidden">
            <div className="space-y-3">
              {/* Top Row - Bot Info and Actions */}
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <CardTitle className="text-sm">{bot.name}</CardTitle>
                    <div className={`text-xs px-1.5 py-0.5 rounded-full border ${getBadgeColor(bot.category)}`}>
                      {strategyText}
                    </div>
                    {isActive && (
                      <Badge variant="outline" className="text-xs px-1.5 py-0.5 border-green-500 text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-950">
                        Saved
                      </Badge>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground">{bot.token}/USDT</div>
                </div>
                
                <button 
                  onClick={handleToggle}
                  className={`p-1.5 rounded-full transition-colors shadow-sm ml-2 flex-shrink-0
                    ${isActive 
                      ? "bg-yellow-400 text-gray-900 hover:bg-yellow-500" 
                      : "bg-background hover:bg-primary/10 border border-muted"}`}
                  aria-label={isActive ? "Remove from favorites" : "Add to favorites"}
                  title={isActive ? "Remove from favorites" : "Add to favorites"}
                >
                  <Smile className={`h-4 w-4 ${isActive ? "text-gray-900" : "text-muted-foreground"}`} />
                </button>
              </div>

              {/* Bot/BnH Ratio - Prominent Display */}
              <div className="bg-green-50 dark:bg-green-950/30 rounded-lg p-3 border border-green-200 dark:border-green-800">
                <div className="text-center">
                  <div className="text-xs text-green-700 dark:text-green-400 font-medium">Bot/BnH Ratio</div>
                  <div className="text-xl font-bold text-green-600 dark:text-green-400">{bot.botBnHRatio.toFixed(2)}x</div>
                  <div className="text-xs">
                    <span className="inline-block px-2 py-0.5 rounded bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-400">
                      {bot.botBnHRatio > 3 ? "Excellent" : bot.botBnHRatio > 2.5 ? "Very Good" : bot.botBnHRatio > 2 ? "Good" : "Average"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Metrics Grid - 2x3 layout for mobile */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="text-center p-2 bg-muted/30 rounded">
                  <p className="text-xs text-muted-foreground mb-1">Net Profit</p>
                  <p className="font-semibold text-green-600">{typeof bot.netProfit === 'number' && !isNaN(bot.netProfit) ? 
                    `${bot.netProfit > 0 ? '+' : ''}${bot.netProfit.toFixed(1)}%` : 
                    `${bot.netProfit}`}
                  </p>
                </div>
                <div className="text-center p-2 bg-muted/30 rounded">
                  <p className="text-xs text-muted-foreground mb-1">Win Rate</p>
                  <p className="font-semibold">{(typeof bot.winRate === 'number' ? bot.winRate : 0).toFixed(1)}%</p>
                </div>
                <div className="text-center p-2 bg-muted/30 rounded">
                  <p className="text-xs text-muted-foreground mb-1">Avg Win</p>
                  <p className="font-semibold text-green-600">${(typeof bot.avgWin === 'number' ? bot.avgWin : 0).toFixed(2)}</p>
                </div>
                <div className="text-center p-2 bg-muted/30 rounded">
                  <p className="text-xs text-muted-foreground mb-1">Profit Factor</p>
                  <p className="font-semibold">{(typeof bot.profitFactor === 'number' ? bot.profitFactor : 0).toFixed(2)}</p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2 pt-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const convertedBot = convertToBot(bot, false);
                    setSelectedBotForCopy(convertedBot);
                    setIsCopyDialogOpen(true);
                  }}
                  className="flex-1 text-xs"
                >
                  <Copy className="h-3 w-3 mr-1" />
                  Copy Bot
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigate(`/bot/${bot.id}`)}
                  className="flex-1 text-xs"
                >
                  <BarChart3 className="h-3 w-3 mr-1" />
                  Details
                </Button>
              </div>
            </div>
          </div>

          {/* Desktop Layout */}
          <div className="hidden lg:flex items-center gap-3">
            {/* Left Section - Bot Info and Favorite Button */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-base">{bot.name}</CardTitle>
                    <div className={`text-xs px-1.5 py-0.5 rounded-full border ${getBadgeColor(bot.category)}`}>
                      {strategyText}
                    </div>
                    {isActive && (
                      <Badge variant="outline" className="text-xs px-1.5 py-0.5 border-green-500 text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-950">
                        Saved
                      </Badge>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground">{bot.token}/USDT</div>
                  <p className="text-xs text-muted-foreground line-clamp-1">{bot.description}</p>
                </div>
                
                {/* Favorite Button */}
                <button 
                  onClick={handleToggle}
                  className={`p-1.5 rounded-full transition-colors shadow-sm ml-2 
                    ${isActive 
                      ? "bg-yellow-400 text-gray-900 hover:bg-yellow-500" 
                      : "bg-background hover:bg-primary/10 border border-muted"}`}
                  aria-label={isActive ? "Remove from favorites" : "Add to favorites"}
                  title={isActive ? "Remove from favorites" : "Add to favorites"}
                >
                  <Smile className={`h-4 w-4 ${isActive ? "text-gray-900" : "text-muted-foreground"}`} />
                </button>
              </div>
            </div>

            {/* Center Section - Bot/BnH Ratio Highlight */}
            <div className="bg-green-50 dark:bg-green-950/30 rounded-lg p-2 border border-green-200 dark:border-green-800 min-w-[120px]">
              <div className="text-center">
                <div className="text-xs text-green-700 dark:text-green-400 font-medium">Bot/BnH</div>
                <div className="text-lg font-bold text-green-600 dark:text-green-400">{bot.botBnHRatio.toFixed(2)}x</div>
                <div className="text-xs">
                  <span className="inline-block px-1 py-0.5 rounded bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-400">
                    {bot.botBnHRatio > 3 ? "Excellent" : bot.botBnHRatio > 2.5 ? "Very Good" : bot.botBnHRatio > 2 ? "Good" : "Average"}
                  </span>
                </div>
              </div>
            </div>

            {/* Right Section - Metrics Grid */}
            <div className="grid grid-cols-3 gap-2 text-xs min-w-[180px]">
              <div className="text-center">
                <p className="text-xs text-muted-foreground">Net Profit</p>
                <p className="font-semibold text-green-600">{typeof bot.netProfit === 'number' && !isNaN(bot.netProfit) ? 
                  `${bot.netProfit > 0 ? '+' : ''}${bot.netProfit.toFixed(1)}%` : 
                  `${bot.netProfit}`}
                </p>
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground">Win Rate</p>
                <p className="font-semibold">{(typeof bot.winRate === 'number' ? bot.winRate : 0).toFixed(1)}%</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground">Avg Win</p>
                <p className="font-semibold text-green-600">${(typeof bot.avgWin === 'number' ? bot.avgWin : 0).toFixed(2)}</p>
              </div>
              
              <div className="text-center">
                <p className="text-xs text-muted-foreground">Profit Factor</p>
                <p className="font-semibold">{bot.profitFactor.toFixed(2)}x</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground">Max Drawdown</p>
                <p className="font-semibold text-red-500">{(typeof bot.maxDrawdown === 'number' ? bot.maxDrawdown : 0).toFixed(1)}%</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground">Avg Loss</p>
                <p className="font-semibold text-red-500">${(typeof bot.avgLoss === 'number' ? bot.avgLoss : 0).toFixed(2)}</p>
              </div>
              
              <div className="text-center">
                <p className="text-xs text-muted-foreground">Sortino</p>
                <p className="font-semibold">{bot.sortinoRatio.toFixed(2)}</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground">Sharpe</p>
                <p className="font-semibold">{(typeof bot.sharpeRatio === 'number' ? bot.sharpeRatio : 0).toFixed(2)}</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground">Recovery</p>
                <p className="font-semibold">{(typeof bot.recoveryFactor === 'number' ? bot.recoveryFactor : 0).toFixed(2)}</p>
              </div>
            </div>

            {/* Far Right Section - Actions and Price */}
            <div className="flex flex-col justify-between min-w-[80px]">
              <div className="space-y-1 text-right">
                <div className="text-sm font-semibold">{bot.price === 0 ? 'Free' : `$${bot.price}`}</div>
                <div className="text-xs text-muted-foreground">By {bot.creator}</div>
              </div>
              
              <div className="space-y-1 mt-2">
                <Button 
                  size="sm" 
                  className="w-full text-xs py-1" 
                  onClick={() => navigate(`/bot/${bot.id}`)}
                >
                  <ChartBar className="mr-1 h-3 w-3" />
                  Metrics
                </Button>
                
                <Button 
                  size="sm" 
                  variant="outline" 
                  className="w-full text-xs py-1" 
                  onClick={() => {
                    const convertedBot = convertToBot(bot, false);
                    setSelectedBotForCopy(convertedBot);
                    setIsCopyDialogOpen(true);
                  }}
                >
                  <Copy className="mr-1 h-3 w-3" />
                  Copy
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <CopyBotDialog
        open={isCopyDialogOpen}
        onOpenChange={setIsCopyDialogOpen}
        bot={selectedBotForCopy}
      />
    </>
  );
}

function BotSection({ title, bots, onToggleFavorite }: { title: string; bots: MarketplaceBot[]; onToggleFavorite: (bot: MarketplaceBot, isActive: boolean) => void }) {
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">{title}</h2>
      {bots.length > 0 ? (
        <div className="space-y-4">
          {bots.map((bot) => (
            <BotCard key={bot.id} bot={bot} onToggleFavorite={onToggleFavorite} />
          ))}
        </div>
      ) : (
        <Card className="p-6 text-center">
          <CardContent>
            <div className="py-8 space-y-4">
              <ShoppingCart className="mx-auto h-12 w-12 text-muted-foreground/50" />
              <h3 className="text-lg font-medium">No Strategies Available</h3>
              <p className="text-muted-foreground text-sm max-w-md mx-auto">
                There are currently no trading strategies available for this token. Check back later or create your own bot strategy.
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// Fetch real bots from API
import { useQueryClient } from '@tanstack/react-query';

export default function Marketplace() {
  const { toast } = useToast();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const queryClient = useQueryClient();
  
  // Function to manually refresh marketplace data
  const refreshMarketplace = () => {
    setIsRefreshing(true);
    queryClient.invalidateQueries({ queryKey: ['/api/bots/published'] })
      .then(() => {
        toast({
          title: "Refreshed",
          description: "Marketplace data has been refreshed",
        });
      })
      .finally(() => {
        setIsRefreshing(false);
      });
  };
  
  // Force clear marketplace bots and active bots from localStorage to ensure we see all new bots
  useEffect(() => {
    localStorage.removeItem('marketplaceBots');
    localStorage.removeItem('activeBots');
  }, []);

  // Add deployment performance optimization
  const [isDeployment, setIsDeployment] = useState(false);
  
  useEffect(() => {
    // Detect if we're on deployment URL vs preview window
    const isDeploymentURL = window.location.hostname.includes('replit.dev') && 
                           !window.location.href.includes('replit.com');
    setIsDeployment(isDeploymentURL);
  }, []);
  
  // Use unified hook for marketplace bots - fix endpoint issue
  const { marketplaceBots: apiBots, isLoading: marketplaceLoading, error } = useBotManagement();
  
  // If there's an error fetching published bots, log it
  useEffect(() => {
    if (error) {
      console.error('Error fetching marketplace bots:', error);
    }
  }, [error]);
  
  // Convert API bots to marketplace bots format
  const convertApiBotsToMarketplace = (botList: Bot[] | undefined): MarketplaceBot[] => {
    if (!botList) return [];
    
    // No need to filter by isPublished as the API endpoint already does that
    return botList.map(bot => {
      // Check if bot has metrics data
      const metrics = bot.metrics || {};
      
      // Improved helper function to safely parse numeric values with better logging
      const parseMetric = (value: any, defaultValue: number, metricName: string) => {
        // Log the raw value for debugging
        console.log(`Raw metric ${metricName}:`, value, typeof value);
        
        if (value === undefined || value === null) {
          console.log(`Metric ${metricName} is undefined or null, using default:`, defaultValue);
          return defaultValue;
        }
        
        if (typeof value === 'number') {
          console.log(`Metric ${metricName} is already a number:`, value);
          return value;
        }
        
        if (typeof value === 'string') {
          const parsed = parseFloat(value);
          if (isNaN(parsed)) {
            console.log(`Failed to parse metric ${metricName} as number, using default:`, defaultValue);
            return defaultValue;
          }
          console.log(`Parsed metric ${metricName} from string to number:`, parsed);
          return parsed;
        }
        
        if (typeof value === 'object') {
          console.log(`Metric ${metricName} is an object, cannot use directly:`, value);
          return defaultValue;
        }
        
        console.log(`Unknown type for metric ${metricName}, using default:`, defaultValue);
        return defaultValue;
      };
      
      // Log the entire metrics object for debugging
      console.log(`Full metrics object for bot ${bot.id}:`, metrics);
      
      // Parse all the metrics with zero defaults (no mock data), with better fallbacks
      const netProfit = parseMetric(
        metrics?.netProfit !== undefined ? metrics.netProfit : bot.profitLoss, 
        0,
        'netProfit'
      );
      
      const botBnHRatio = parseMetric(
        metrics?.botBnhRatio !== undefined ? metrics.botBnhRatio : 
        metrics?.botBnHRatio !== undefined ? metrics.botBnHRatio : 
        metrics?.bnhRatio !== undefined ? metrics.bnhRatio : 0,
        0,
        'botBnHRatio'
      );
      
      const profitFactor = parseMetric(metrics?.profitFactor, 0, 'profitFactor');
      const sortinoRatio = parseMetric(metrics?.sortinoRatio, 0, 'sortinoRatio');
      const maxDrawdown = parseMetric(metrics?.maxDrawdown, 0, 'maxDrawdown');
      
      const avgWin = parseMetric(
        metrics?.averageWin !== undefined ? metrics.averageWin :
        metrics?.avgWinningTrade !== undefined ? metrics.avgWinningTrade : 0,
        0,
        'avgWin'
      );
      
      const avgLoss = parseMetric(
        metrics?.averageLoss !== undefined ? metrics.averageLoss :
        metrics?.avgLosingTrade !== undefined ? metrics.avgLosingTrade : 0,
        0,
        'avgLoss'
      );
      
      const winRate = parseMetric(
        metrics?.winRate !== undefined ? metrics.winRate :
        metrics?.successRate !== undefined ? metrics.successRate : 0,
        0,
        'winRate'
      );
      
      const sharpeRatio = parseMetric(metrics?.sharpeRatio, 0, 'sharpeRatio');
      const recoveryFactor = parseMetric(metrics?.recoveryFactor, 0, 'recoveryFactor');
      
      console.log(`Bot ${bot.id} metrics:`, { 
        netProfit, 
        botBnHRatio, 
        profitFactor, 
        sortinoRatio, 
        rawMetrics: metrics 
      });
      
      // Create the marketplace bot with actual values and all required metrics
      return {
        id: bot.id,
        name: bot.name,
        description: bot.description || 
                   `${bot.strategy || 'Trading'} strategy for ${bot.config?.pair || 'BTC/USDT'} on ${bot.config?.interval || '1h'} timeframe`,
        price: bot.subscriptionPrice || 0,
        netProfit: netProfit,
        botBnHRatio: botBnHRatio,
        profitFactor: profitFactor,
        sortinoRatio: sortinoRatio,
        maxDrawdown: maxDrawdown,
        avgWin: avgWin, 
        avgLoss: avgLoss,
        winRate: winRate,
        sharpeRatio: sharpeRatio,
        recoveryFactor: recoveryFactor,
        creator: `Creator #${bot.userId || 1}`,
        category: bot.strategy as any || 'trend',
        token: (() => {
          // Extract token from bot name (e.g., "NEAR/USDC 2D" -> "NEAR")
          if (bot.name && bot.name.includes('/')) {
            return bot.name.split('/')[0].trim();
          }
          // Fallback to config pair if available
          if (bot.config?.pair) {
            return bot.config.pair.split('/')[0];
          }
          // Last resort fallback
          return 'BTC';
        })() as any,
        active: bot.active || false
      };
    });
  };
  
  const [bots, setBots] = useState<MarketplaceBot[]>([]);
  
  // Update bots when API data changes
  useEffect(() => {
    const marketplaceBots = convertApiBotsToMarketplace(apiBots);
    console.log('Marketplace bots:', marketplaceBots);
    console.log('Marketplace bots count:', marketplaceBots.length);
    
    // Debug: log each bot's token extraction
    marketplaceBots.forEach(bot => {
      console.log(`Bot ${bot.id} "${bot.name}" -> token: ${bot.token}`);
    });
    
    // Load active bots from localStorage
    const activeBotsStr = localStorage.getItem('activeBots');
    const activeBots = activeBotsStr ? JSON.parse(activeBotsStr) : [];

    // Mark bots as active if they exist in activeBots
    const botsWithActiveStatus = marketplaceBots.map((botItem: MarketplaceBot) => ({
      ...botItem,
      active: activeBots.some((activeBot: Bot) => activeBot.id === botItem.id) || botItem.active
    }));
    
    setBots(botsWithActiveStatus);
  }, [apiBots]);
  const [strategyFilter, setStrategyFilter] = useState('all');
  const [timeFrameFilter, setTimeFrameFilter] = useState('all');
  const [exchangeFilter, setExchangeFilter] = useState('all');
  const [pairFilter, setPairFilter] = useState('all');

  useEffect(() => {
    localStorage.setItem('marketplaceBots', JSON.stringify(bots));
  }, [bots]);

  const handleToggleFavorite = (updatedBot: MarketplaceBot, isActive: boolean) => {
    setBots(currentBots =>
      currentBots.map(bot =>
        bot.id === updatedBot.id ? { ...updatedBot, active: isActive } : bot
      )
    );

    // Update activeBots in localStorage
    const activeBotsStr = localStorage.getItem('activeBots');
    const currentActiveBots = activeBotsStr ? JSON.parse(activeBotsStr) : [];

    let newActiveBots;
    if (isActive) {
      const convertedBot = convertToBot(updatedBot, true);
      newActiveBots = [...currentActiveBots, convertedBot];
    } else {
      newActiveBots = currentActiveBots.filter((bot: Bot) => bot.id !== updatedBot.id);
    }

    localStorage.setItem('activeBots', JSON.stringify(newActiveBots));
  };

  // Filter bots by token (organized alphabetically by full name)
  const aaveBots = bots.filter(bot => bot.token === 'AAVE');
  const adaBots = bots.filter(bot => bot.token === 'ADA');
  const aeroBots = bots.filter(bot => bot.token === 'AERO');
  const algoBots = bots.filter(bot => bot.token === 'ALGO');
  const apeBots = bots.filter(bot => bot.token === 'APE');
  const aptBots = bots.filter(bot => bot.token === 'APT');
  const arBots = bots.filter(bot => bot.token === 'AR');
  const arkmBots = bots.filter(bot => bot.token === 'ARKM');
  const atomBots = bots.filter(bot => bot.token === 'ATOM');
  const avaxBots = bots.filter(bot => bot.token === 'AVAX');
  const bchBots = bots.filter(bot => bot.token === 'BCH');
  const bnbBots = bots.filter(bot => bot.token === 'BNB');
  const btcBots = bots.filter(bot => bot.token === 'BTC');
  const compBots = bots.filter(bot => bot.token === 'COMP');
  const crvBots = bots.filter(bot => bot.token === 'CRV');
  const degenBots = bots.filter(bot => bot.token === 'DEGEN');
  const dogeBots = bots.filter(bot => bot.token === 'DOGE');
  const dotBots = bots.filter(bot => bot.token === 'DOT');
  const etcBots = bots.filter(bot => bot.token === 'ETC');
  const ethBots = bots.filter(bot => bot.token === 'ETH');
  const filBots = bots.filter(bot => bot.token === 'FIL');
  const gigaBots = bots.filter(bot => bot.token === 'GIGA');
  const grtBots = bots.filter(bot => bot.token === 'GRT');
  const hbarBots = bots.filter(bot => bot.token === 'HBAR');
  const icpBots = bots.filter(bot => bot.token === 'ICP');
  const imxBots = bots.filter(bot => bot.token === 'IMX');
  const injBots = bots.filter(bot => bot.token === 'INJ');
  const linkBots = bots.filter(bot => bot.token === 'LINK');
  const ltcBots = bots.filter(bot => bot.token === 'LTC');
  const maticBots = bots.filter(bot => bot.token === 'MATIC');
  const mkrBots = bots.filter(bot => bot.token === 'MKR');
  const nearBots = bots.filter(bot => bot.token === 'NEAR');
  const opBots = bots.filter(bot => bot.token === 'OP');
  const pepeBots = bots.filter(bot => bot.token === 'PEPE');
  const popcatBots = bots.filter(bot => bot.token === 'POPCAT');
  const runeBots = bots.filter(bot => bot.token === 'RUNE');
  const seiBots = bots.filter(bot => bot.token === 'SEI');
  const shibBots = bots.filter(bot => bot.token === 'SHIB');
  const solBots = bots.filter(bot => bot.token === 'SOL');
  const suiBots = bots.filter(bot => bot.token === 'SUI');
  const trxBots = bots.filter(bot => bot.token === 'TRX');
  const uniBots = bots.filter(bot => bot.token === 'UNI');
  const usdcBots = bots.filter(bot => bot.token === 'USDC');
  const usdtBots = bots.filter(bot => bot.token === 'USDT');
  const wldBots = bots.filter(bot => bot.token === 'WLD');
  const xlmBots = bots.filter(bot => bot.token === 'XLM');
  const xrpBots = bots.filter(bot => bot.token === 'XRP');

  const allBotsCount = bots.length;

  return (
    <div className="min-h-screen">
      {/* Filters at the very top */}
      <div className="sticky top-0 z-50">
        <SearchCriteria
          onStrategyChange={setStrategyFilter}
          onTimeFrameChange={setTimeFrameFilter}
          onExchangeChange={setExchangeFilter}
          onPairChange={setPairFilter}
          onRefresh={refreshMarketplace}
          isRefreshing={isRefreshing}
        />
      </div>
      
      {/* Main content */}
      <div className="space-y-8 pt-4 px-8">
      
      {allBotsCount === 0 && (
        <div className="max-w-[85%] mx-auto mb-8">
          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="p-6">
              <div className="flex items-start space-x-4">
                <div className="p-2 bg-primary/10 rounded-full">
                  <ShoppingCart className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h3 className="text-lg font-medium mb-1">Bots may take a few moments to load</h3>
                  <p className="text-muted-foreground">
                    Loading marketplace strategies. If you don't see any bots, check back in a moment as the marketplace may still be loading.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
      
      <div className="max-w-[95%] mx-auto space-y-12">
        {/* Tokens WITH bots - shown first in alphabetical order */}
        {aeroBots.length > 0 && <BotSection title="Aerodrome (AERO) Strategies" bots={aeroBots} onToggleFavorite={handleToggleFavorite} />}
        {btcBots.length > 0 && <BotSection title="Bitcoin (BTC) Strategies" bots={btcBots} onToggleFavorite={handleToggleFavorite} />}
        {dogeBots.length > 0 && <BotSection title="Dogecoin (DOGE) Strategies" bots={dogeBots} onToggleFavorite={handleToggleFavorite} />}
        {ethBots.length > 0 && <BotSection title="Ethereum (ETH) Strategies" bots={ethBots} onToggleFavorite={handleToggleFavorite} />}
        {gigaBots.length > 0 && <BotSection title="Giga Protocol (GIGA) Strategies" bots={gigaBots} onToggleFavorite={handleToggleFavorite} />}
        {grtBots.length > 0 && <BotSection title="The Graph (GRT) Strategies" bots={grtBots} onToggleFavorite={handleToggleFavorite} />}
        {nearBots.length > 0 && <BotSection title="NEAR Protocol (NEAR) Strategies" bots={nearBots} onToggleFavorite={handleToggleFavorite} />}
        {solBots.length > 0 && <BotSection title="Solana (SOL) Strategies" bots={solBots} onToggleFavorite={handleToggleFavorite} />}
        {suiBots.length > 0 && <BotSection title="Sui (SUI) Strategies" bots={suiBots} onToggleFavorite={handleToggleFavorite} />}
        {xrpBots.length > 0 && <BotSection title="Ripple (XRP) Strategies" bots={xrpBots} onToggleFavorite={handleToggleFavorite} />}
        {aaveBots.length > 0 && <BotSection title="Aave (AAVE) Strategies" bots={aaveBots} onToggleFavorite={handleToggleFavorite} />}
        {adaBots.length > 0 && <BotSection title="Cardano (ADA) Strategies" bots={adaBots} onToggleFavorite={handleToggleFavorite} />}
        {algoBots.length > 0 && <BotSection title="Algorand (ALGO) Strategies" bots={algoBots} onToggleFavorite={handleToggleFavorite} />}
        {apeBots.length > 0 && <BotSection title="ApeCoin (APE) Strategies" bots={apeBots} onToggleFavorite={handleToggleFavorite} />}
        {arBots.length > 0 && <BotSection title="Arweave (AR) Strategies" bots={arBots} onToggleFavorite={handleToggleFavorite} />}
        {arkmBots.length > 0 && <BotSection title="Arkham (ARKM) Strategies" bots={arkmBots} onToggleFavorite={handleToggleFavorite} />}
        {atomBots.length > 0 && <BotSection title="Cosmos (ATOM) Strategies" bots={atomBots} onToggleFavorite={handleToggleFavorite} />}
        {avaxBots.length > 0 && <BotSection title="Avalanche (AVAX) Strategies" bots={avaxBots} onToggleFavorite={handleToggleFavorite} />}
        {bchBots.length > 0 && <BotSection title="Bitcoin Cash (BCH) Strategies" bots={bchBots} onToggleFavorite={handleToggleFavorite} />}
        {bnbBots.length > 0 && <BotSection title="BNB (BNB) Strategies" bots={bnbBots} onToggleFavorite={handleToggleFavorite} />}
        {compBots.length > 0 && <BotSection title="Compound (COMP) Strategies" bots={compBots} onToggleFavorite={handleToggleFavorite} />}
        {crvBots.length > 0 && <BotSection title="Curve DAO (CRV) Strategies" bots={crvBots} onToggleFavorite={handleToggleFavorite} />}
        {degenBots.length > 0 && <BotSection title="Degen (DEGEN) Strategies" bots={degenBots} onToggleFavorite={handleToggleFavorite} />}
        {dotBots.length > 0 && <BotSection title="Polkadot (DOT) Strategies" bots={dotBots} onToggleFavorite={handleToggleFavorite} />}
        {etcBots.length > 0 && <BotSection title="Ethereum Classic (ETC) Strategies" bots={etcBots} onToggleFavorite={handleToggleFavorite} />}
        {filBots.length > 0 && <BotSection title="Filecoin (FIL) Strategies" bots={filBots} onToggleFavorite={handleToggleFavorite} />}
        {hbarBots.length > 0 && <BotSection title="Hedera (HBAR) Strategies" bots={hbarBots} onToggleFavorite={handleToggleFavorite} />}
        {icpBots.length > 0 && <BotSection title="Internet Computer (ICP) Strategies" bots={icpBots} onToggleFavorite={handleToggleFavorite} />}
        {imxBots.length > 0 && <BotSection title="Immutable X (IMX) Strategies" bots={imxBots} onToggleFavorite={handleToggleFavorite} />}
        {injBots.length > 0 && <BotSection title="Injective (INJ) Strategies" bots={injBots} onToggleFavorite={handleToggleFavorite} />}
        {linkBots.length > 0 && <BotSection title="Chainlink (LINK) Strategies" bots={linkBots} onToggleFavorite={handleToggleFavorite} />}
        {ltcBots.length > 0 && <BotSection title="Litecoin (LTC) Strategies" bots={ltcBots} onToggleFavorite={handleToggleFavorite} />}
        {maticBots.length > 0 && <BotSection title="Polygon (MATIC) Strategies" bots={maticBots} onToggleFavorite={handleToggleFavorite} />}
        {mkrBots.length > 0 && <BotSection title="Maker (MKR) Strategies" bots={mkrBots} onToggleFavorite={handleToggleFavorite} />}
        {opBots.length > 0 && <BotSection title="Optimism (OP) Strategies" bots={opBots} onToggleFavorite={handleToggleFavorite} />}
        {pepeBots.length > 0 && <BotSection title="Pepe (PEPE) Strategies" bots={pepeBots} onToggleFavorite={handleToggleFavorite} />}
        {popcatBots.length > 0 && <BotSection title="Popcat (POPCAT) Strategies" bots={popcatBots} onToggleFavorite={handleToggleFavorite} />}
        {runeBots.length > 0 && <BotSection title="THORChain (RUNE) Strategies" bots={runeBots} onToggleFavorite={handleToggleFavorite} />}
        {seiBots.length > 0 && <BotSection title="Sei (SEI) Strategies" bots={seiBots} onToggleFavorite={handleToggleFavorite} />}
        {shibBots.length > 0 && <BotSection title="Shiba Inu (SHIB) Strategies" bots={shibBots} onToggleFavorite={handleToggleFavorite} />}
        {trxBots.length > 0 && <BotSection title="TRON (TRX) Strategies" bots={trxBots} onToggleFavorite={handleToggleFavorite} />}
        {uniBots.length > 0 && <BotSection title="Uniswap (UNI) Strategies" bots={uniBots} onToggleFavorite={handleToggleFavorite} />}
        {usdcBots.length > 0 && <BotSection title="USD Coin (USDC) Strategies" bots={usdcBots} onToggleFavorite={handleToggleFavorite} />}
        {usdtBots.length > 0 && <BotSection title="Tether (USDT) Strategies" bots={usdtBots} onToggleFavorite={handleToggleFavorite} />}
        {wldBots.length > 0 && <BotSection title="Worldcoin (WLD) Strategies" bots={wldBots} onToggleFavorite={handleToggleFavorite} />}
        {xlmBots.length > 0 && <BotSection title="Stellar (XLM) Strategies" bots={xlmBots} onToggleFavorite={handleToggleFavorite} />}

        {/* Tokens WITHOUT bots - shown after, only if they have no bots */}
        {aaveBots.length === 0 && <BotSection title="Aave (AAVE) Strategies" bots={aaveBots} onToggleFavorite={handleToggleFavorite} />}
        {adaBots.length === 0 && <BotSection title="Cardano (ADA) Strategies" bots={adaBots} onToggleFavorite={handleToggleFavorite} />}
        {aeroBots.length === 0 && <BotSection title="Aerodrome (AERO) Strategies" bots={aeroBots} onToggleFavorite={handleToggleFavorite} />}
        {algoBots.length === 0 && <BotSection title="Algorand (ALGO) Strategies" bots={algoBots} onToggleFavorite={handleToggleFavorite} />}
        {apeBots.length === 0 && <BotSection title="ApeCoin (APE) Strategies" bots={apeBots} onToggleFavorite={handleToggleFavorite} />}
        {aptBots.length === 0 && <BotSection title="Aptos (APT) Strategies" bots={aptBots} onToggleFavorite={handleToggleFavorite} />}
        {arBots.length === 0 && <BotSection title="Arweave (AR) Strategies" bots={arBots} onToggleFavorite={handleToggleFavorite} />}
        {arkmBots.length === 0 && <BotSection title="Arkham (ARKM) Strategies" bots={arkmBots} onToggleFavorite={handleToggleFavorite} />}
        {atomBots.length === 0 && <BotSection title="Cosmos (ATOM) Strategies" bots={atomBots} onToggleFavorite={handleToggleFavorite} />}
        {avaxBots.length === 0 && <BotSection title="Avalanche (AVAX) Strategies" bots={avaxBots} onToggleFavorite={handleToggleFavorite} />}
        {bchBots.length === 0 && <BotSection title="Bitcoin Cash (BCH) Strategies" bots={bchBots} onToggleFavorite={handleToggleFavorite} />}
        {bnbBots.length === 0 && <BotSection title="BNB (BNB) Strategies" bots={bnbBots} onToggleFavorite={handleToggleFavorite} />}
        {btcBots.length === 0 && <BotSection title="Bitcoin (BTC) Strategies" bots={btcBots} onToggleFavorite={handleToggleFavorite} />}
        {compBots.length === 0 && <BotSection title="Compound (COMP) Strategies" bots={compBots} onToggleFavorite={handleToggleFavorite} />}
        {crvBots.length === 0 && <BotSection title="Curve DAO (CRV) Strategies" bots={crvBots} onToggleFavorite={handleToggleFavorite} />}
        {degenBots.length === 0 && <BotSection title="Degen (DEGEN) Strategies" bots={degenBots} onToggleFavorite={handleToggleFavorite} />}
        {dogeBots.length === 0 && <BotSection title="Dogecoin (DOGE) Strategies" bots={dogeBots} onToggleFavorite={handleToggleFavorite} />}
        {dotBots.length === 0 && <BotSection title="Polkadot (DOT) Strategies" bots={dotBots} onToggleFavorite={handleToggleFavorite} />}
        {etcBots.length === 0 && <BotSection title="Ethereum Classic (ETC) Strategies" bots={etcBots} onToggleFavorite={handleToggleFavorite} />}
        {ethBots.length === 0 && <BotSection title="Ethereum (ETH) Strategies" bots={ethBots} onToggleFavorite={handleToggleFavorite} />}
        {filBots.length === 0 && <BotSection title="Filecoin (FIL) Strategies" bots={filBots} onToggleFavorite={handleToggleFavorite} />}
        {gigaBots.length === 0 && <BotSection title="Giga Protocol (GIGA) Strategies" bots={gigaBots} onToggleFavorite={handleToggleFavorite} />}
        {grtBots.length === 0 && <BotSection title="The Graph (GRT) Strategies" bots={grtBots} onToggleFavorite={handleToggleFavorite} />}
        {hbarBots.length === 0 && <BotSection title="Hedera (HBAR) Strategies" bots={hbarBots} onToggleFavorite={handleToggleFavorite} />}
        {icpBots.length === 0 && <BotSection title="Internet Computer (ICP) Strategies" bots={icpBots} onToggleFavorite={handleToggleFavorite} />}
        {imxBots.length === 0 && <BotSection title="Immutable X (IMX) Strategies" bots={imxBots} onToggleFavorite={handleToggleFavorite} />}
        {injBots.length === 0 && <BotSection title="Injective (INJ) Strategies" bots={injBots} onToggleFavorite={handleToggleFavorite} />}
        {linkBots.length === 0 && <BotSection title="Chainlink (LINK) Strategies" bots={linkBots} onToggleFavorite={handleToggleFavorite} />}
        {ltcBots.length === 0 && <BotSection title="Litecoin (LTC) Strategies" bots={ltcBots} onToggleFavorite={handleToggleFavorite} />}
        {maticBots.length === 0 && <BotSection title="Polygon (MATIC) Strategies" bots={maticBots} onToggleFavorite={handleToggleFavorite} />}
        {mkrBots.length === 0 && <BotSection title="Maker (MKR) Strategies" bots={mkrBots} onToggleFavorite={handleToggleFavorite} />}
        {nearBots.length === 0 && <BotSection title="NEAR Protocol (NEAR) Strategies" bots={nearBots} onToggleFavorite={handleToggleFavorite} />}
        {opBots.length === 0 && <BotSection title="Optimism (OP) Strategies" bots={opBots} onToggleFavorite={handleToggleFavorite} />}
        {pepeBots.length === 0 && <BotSection title="Pepe (PEPE) Strategies" bots={pepeBots} onToggleFavorite={handleToggleFavorite} />}
        {popcatBots.length === 0 && <BotSection title="Popcat (POPCAT) Strategies" bots={popcatBots} onToggleFavorite={handleToggleFavorite} />}
        {runeBots.length === 0 && <BotSection title="THORChain (RUNE) Strategies" bots={runeBots} onToggleFavorite={handleToggleFavorite} />}
        {seiBots.length === 0 && <BotSection title="Sei (SEI) Strategies" bots={seiBots} onToggleFavorite={handleToggleFavorite} />}
        {shibBots.length === 0 && <BotSection title="Shiba Inu (SHIB) Strategies" bots={shibBots} onToggleFavorite={handleToggleFavorite} />}
        {solBots.length === 0 && <BotSection title="Solana (SOL) Strategies" bots={solBots} onToggleFavorite={handleToggleFavorite} />}
        {suiBots.length === 0 && <BotSection title="Sui (SUI) Strategies" bots={suiBots} onToggleFavorite={handleToggleFavorite} />}
        {trxBots.length === 0 && <BotSection title="TRON (TRX) Strategies" bots={trxBots} onToggleFavorite={handleToggleFavorite} />}
        {uniBots.length === 0 && <BotSection title="Uniswap (UNI) Strategies" bots={uniBots} onToggleFavorite={handleToggleFavorite} />}
        {usdcBots.length === 0 && <BotSection title="USD Coin (USDC) Strategies" bots={usdcBots} onToggleFavorite={handleToggleFavorite} />}
        {usdtBots.length === 0 && <BotSection title="Tether (USDT) Strategies" bots={usdtBots} onToggleFavorite={handleToggleFavorite} />}
        {wldBots.length === 0 && <BotSection title="Worldcoin (WLD) Strategies" bots={wldBots} onToggleFavorite={handleToggleFavorite} />}
        {xlmBots.length === 0 && <BotSection title="Stellar (XLM) Strategies" bots={xlmBots} onToggleFavorite={handleToggleFavorite} />}
        {xrpBots.length === 0 && <BotSection title="Ripple (XRP) Strategies" bots={xrpBots} onToggleFavorite={handleToggleFavorite} />}
      </div>
      </div>
    </div>
  );
}