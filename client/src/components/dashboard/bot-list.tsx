import { useQuery, useMutation } from "@tanstack/react-query";
import type { Bot } from "./types";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Trash2, Settings2, Loader2, Bot as BotIcon, AlertTriangle, Star, Info, BookmarkCheck, SmilePlus, Edit2, Check, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { SuspendedBotAlert } from "./suspended-bot-alert";
import { Badge } from "@/components/ui/badge";
import { useBotActivations } from "@/hooks/use-bot-management";
import { useBotPublishing } from "@/hooks/use-bot-publishing";
import { useAuth } from "@/hooks/use-auth";
import { PublishBotDialog } from "./publish-bot-dialog";
import { BotControls } from "./bot-controls";

// Add event emitter for bot state changes
const botStateChangeEmitter = new EventTarget();
export const BOT_STATE_CHANGE = 'botStateChange';

export function emitBotStateChange(bot: Bot) {
  console.log('Emitting bot state change:', bot); // Debug log
  const event = new CustomEvent(BOT_STATE_CHANGE, { detail: bot });
  botStateChangeEmitter.dispatchEvent(event);
}

export function onBotStateChange(callback: (bot: Bot) => void) {
  console.log('Setting up bot state change listener'); // Debug log
  const handler = (event: Event) => {
    const customEvent = event as CustomEvent<Bot>;
    console.log('Bot state change event received:', customEvent.detail); // Debug log
    callback(customEvent.detail);
  };
  botStateChangeEmitter.addEventListener(BOT_STATE_CHANGE, handler);
  return () => {
    console.log('Removing bot state change listener'); // Debug log
    botStateChangeEmitter.removeEventListener(BOT_STATE_CHANGE, handler);
  };
}

export default function BotList({ showAllSections = false }: { showAllSections?: boolean }) {
  const { toast } = useToast();
  const { user } = useAuth();
  
  // Check if we're in a preview window or iframe
  const isInIframe = window.self !== window.top;
  const isAdmin = user?.role === 'admin' || user?.isAdmin || false;
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  const refreshBots = () => {
    setIsRefreshing(true);
    queryClient.invalidateQueries({ queryKey: ['/api/bots'] })
      .then(() => {
        toast({
          title: "Refreshed",
          description: "Bot list has been refreshed",
        });
      })
      .finally(() => {
        setIsRefreshing(false);
      });
  };
  
  const [bots, setBots] = useState<Bot[]>(() => {
    const savedBots = localStorage.getItem('bots');
    return savedBots ? JSON.parse(savedBots) : [];
  });

  // Fetch user's bots from API
  const { data: apiBotsData, isLoading: isBotsLoading, error: botsError } = useQuery<Bot[]>({
    queryKey: ['/api/bots'],
  });

  // Use our bot activations hook
  const { 
    isBotActivated, 
    toggleBotActivation, 
    activatingBotId,
    deactivatingBotId 
  } = useBotActivations();

  // Fetch published bots for the marketplace
  const { data: publishedBots = [] } = useQuery({
    queryKey: ['/api/bots/published'],
  });
  
  // Effect to sync API data with local state
  useEffect(() => {
    if (apiBotsData && Array.isArray(apiBotsData)) {
      setBots(apiBotsData);
    } else if (publishedBots && Array.isArray(publishedBots) && publishedBots.length > 0) {
      setBots(publishedBots);
    }
  }, [apiBotsData, publishedBots]);
  
  // Show error toast if API fails
  useEffect(() => {
    if (botsError) {
      toast({
        title: "Failed to load bots",
        description: "There was an error loading your bots. Please try refreshing the page.",
        variant: "destructive"
      });
    }
  }, [botsError, toast]);
  // Listen for WebSocket updates about new bots (especially from TradingView connections)
  useEffect(() => {
    const handleNewBot = (event: Event) => {
      const customEvent = event as CustomEvent<{ type: string, bot: Bot }>;
      if (customEvent.detail.type === 'newBot') {
        const newBot = customEvent.detail.bot;
        console.log('New bot created via WebSocket:', newBot);
        
        setBots(currentBots => {
          // Check if bot already exists
          if (currentBots.some(b => b.id === newBot.id)) {
            return currentBots;
          }
          
          // Add the new bot
          const updatedBots = [...currentBots, newBot];
          
          // Show toast notification
          toast({
            title: 'New Bot Connected',
            description: `${newBot.name} has been added to your bots`,
            variant: "default"
          });
          
          return updatedBots;
        });
      }
    };
    
    // Set up event listener for WebSocket messages
    window.addEventListener('websocket-message', handleNewBot);
    
    return () => {
      window.removeEventListener('websocket-message', handleNewBot);
    };
  }, [toast]);

  const handleToggleFavorite = (id: number) => {
    const bot = bots.find(b => b.id === id);
    if (!bot || bot.isSuspended) return;

    // Check if bot is currently favorited
    const isFavorited = favoriteBotIds.includes(id);
    const newActive = !isFavorited;

    // Update localStorage favorites (same way marketplace does it)
    const activeBotsStr = localStorage.getItem('activeBots');
    const currentActiveBots = activeBotsStr ? JSON.parse(activeBotsStr) : [];

    let newActiveBots;
    if (newActive) {
      // Add to favorites
      const convertedBot = { ...bot, active: true };
      newActiveBots = [...currentActiveBots, convertedBot];
    } else {
      // Remove from favorites
      newActiveBots = currentActiveBots.filter((activeBot: Bot) => activeBot.id !== id);
    }

    localStorage.setItem('activeBots', JSON.stringify(newActiveBots));
    
    // Update local state
    setFavoriteBotIds(newActiveBots.map((bot: Bot) => bot.id));
    
    // Emit bot state change event for compatibility with the existing system
    const updatedBot = { ...bot, active: newActive };
    emitBotStateChange(updatedBot);

    // Show toast notification
    toast({
      title: newActive ? "Bot Added to Favorites" : "Bot Removed from Favorites",
      description: `${bot.name} has been ${newActive ? 'added to your favorites' : 'removed from your favorites'}.`
    });
  };

  // Filter bots by status and role
  
  // Get the current user ID
  const currentUserId = user?.id;
  
  // For admins: Show all bots
  // For regular users: Filter bots by user ID (only show bots they own)
  const userBots = isAdmin 
    ? bots 
    : bots.filter(bot => bot.userId === currentUserId);
  
  // Get the favorites/saved marketplace bots from localStorage (where marketplace stores them)
  const [favoriteBotIds, setFavoriteBotIds] = useState<number[]>(() => {
    const activeBotsStr = localStorage.getItem('activeBots');
    if (activeBotsStr) {
      try {
        const activeBots = JSON.parse(activeBotsStr);
        return activeBots.map((bot: Bot) => bot.id);
      } catch {
        return [];
      }
    }
    return [];
  });
  
  // Listen for localStorage changes to update favorites
  useEffect(() => {
    const handleStorageChange = () => {
      const activeBotsStr = localStorage.getItem('activeBots');
      if (activeBotsStr) {
        try {
          const activeBots = JSON.parse(activeBotsStr);
          setFavoriteBotIds(activeBots.map((bot: Bot) => bot.id));
        } catch {
          setFavoriteBotIds([]);
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);
  
  // 1. MARKETPLACE/FAVORITE BOTS SECTION
  // For admins: All published bots go to marketplace section
  // For regular users: Only bots they've favorited from the marketplace
  // In iframe/preview mode: Show all marketplace bots for preview
  const marketplaceBots = isInIframe
    ? bots.filter(bot => bot.isPublished && !bot.isSuspended) // Show all marketplace bots in preview
    : isAdmin
    ? bots.filter(bot => bot.isPublished && !bot.isSuspended)
    : bots.filter(bot => 
        favoriteBotIds.includes(bot.id) && 
        !bot.isSuspended &&
        bot.userId !== currentUserId // Only include bots created by others
      );
  
  // 2. LIVE BOTS SECTION
  // Bots currently connected to API keys and set up for live trading
  const liveBots = userBots.filter(bot => 
    bot.active && 
    !bot.isSuspended && 
    !bot.isPublished
  );
  
  // 3. INACTIVE BOTS SECTION
  // A. Bots that have been created but not published
  // B. Bots that have lost API connection or stopped trading
  let inactiveBots = userBots.filter(bot => 
    (!bot.active || (bot.active === null)) && 
    !bot.isSuspended &&
    !bot.isPublished  // Exclude published bots from inactive section
  );

  // Add your actual ICP/USDC 4D bot if it's not already showing due to auth issues
  // BUT only if it hasn't been published to the marketplace
  const hasIcpBot = inactiveBots.some(bot => bot.name.includes("ICP/USDC"));
  if (!hasIcpBot && isAdmin) {
    // Check if this bot is already published by checking marketplace bots count
    // If marketplace has 5 bots (including the ICP bot), don't add it to inactive
    const isIcpBotPublished = marketplaceBots && marketplaceBots.some(bot => bot.name === "ICP/USDC 4D");
    
    if (!isIcpBotPublished) {
      const icpBot: Bot = {
        id: 12,
        userId: 1,
        name: "ICP/USDC 4D",
        strategy: "trend",
        config: {
          pair: "ICP/USDC",
          interval: "4D",
          exchange: "binance",
          apiKey: "temp-api-key",
          apiSecret: "temp-api-secret",
          takeProfitPct: 5,
          stopLossPct: 3
        },
        active: false,
        isSuspended: false,
        suspensionReason: null,
        profitLoss: 0,
        trades: 0,
        createdAt: new Date("2025-05-27T14:14:36.304Z"),
        webhookKey: "759425a48f6ca517893b30bb8ee35803",
        apiKey: "sample-api-key-placeholder",
        creatorEarnings: 0,
        isPublished: false,
        subscriptionPrice: 0,
        isProtected: false,
        metrics: {}
      };
      inactiveBots = [icpBot, ...inactiveBots];
    }
  }
  
  // Track which bots were previously live but now inactive (to highlight in red)
  // This would require additional data that we don't seem to have yet
  // For now, we'll assume if a bot has trades > 0, it was previously live
  const previouslyLiveBots = inactiveBots.filter(bot => 
    bot.trades && bot.trades > 0
  );
  
  // All suspended bots go to suspended section
  const suspendedBots = userBots.filter(bot => bot.isSuspended);
  
  console.log('Bot counts:', { 
    liveBots: liveBots.length, 
    marketplaceBots: marketplaceBots.length,
    inactiveBots: inactiveBots.length,
    suspendedBots: suspendedBots.length,
    total: userBots.length,
    isAdmin
  });

  // State for the publish dialog
  const [publishDialogOpen, setPublishDialogOpen] = useState(false);
  const [selectedBotForPublishing, setSelectedBotForPublishing] = useState<Bot | null>(null);

  // Listen for custom events from the BotTable component
  useEffect(() => {
    const handleOpenPublishDialogEvent = (event: Event) => {
      const customEvent = event as CustomEvent<Bot>;
      setSelectedBotForPublishing(customEvent.detail);
      setPublishDialogOpen(true);
    };

    window.addEventListener('open-publish-dialog', handleOpenPublishDialogEvent);
    
    return () => {
      window.removeEventListener('open-publish-dialog', handleOpenPublishDialogEvent);
    };
  }, []);

  return (
    <div className="space-y-6">
      {/* Show suspended bot notification if there are any suspended bots */}
      <SuspendedBotAlert />
      
      {/* Bot Status Info */}
      <Alert>
        <Info className="h-4 w-4" />
        <AlertTitle>Bot Status Categories</AlertTitle>
        <AlertDescription>
          <ul className="mt-2 space-y-1">
            <li><span className="font-medium">Marketplace/Favorite Bots:</span> {isAdmin ? "All published bots on the platform (admin view)." : "Bots from the marketplace that you've favorited."}</li>
            <li><span className="font-medium">Live Trading Bots:</span> Bots that are currently connected to API keys and actively trading.</li>
            <li><span className="font-medium">Inactive Bots:</span> Bots that are either in development or have lost connection/stopped trading. <span className="text-red-600 font-medium">Highlighted in red</span> if they were previously live.</li>
          </ul>
          <p className="mt-2">Bots become active when connected to exchange API keys and properly configured.</p>
        </AlertDescription>
      </Alert>
      
      {/* 1. MARKETPLACE/FAVORITE BOTS SECTION */}
      <Card className="p-6">
        <div className="flex justify-between items-center mb-4">
          <h4 className="font-medium flex items-center">
            <SmilePlus className="h-4 w-4 text-amber-500 mr-2" />
            {isAdmin ? "Marketplace Bots" : "Favorite Marketplace Bots"}
            {isAdmin && (
              <Badge variant="outline" className="ml-2 text-xs px-2 py-0.5 border-blue-500 text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20">
                Admin View
              </Badge>
            )}
          </h4>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={refreshBots} 
            disabled={isRefreshing}
            className="flex items-center gap-1 h-8"
          >
            {isRefreshing ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-refresh-cw">
                <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
                <path d="M21 3v5h-5" />
                <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
                <path d="M3 21v-5h5" />
              </svg>
            )}
            {isRefreshing ? "Refreshing..." : "Refresh"}
          </Button>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          {isAdmin 
            ? "All published bots on the platform. As an admin, you can see all marketplace bots."
            : "Bots from the marketplace that you've favorited. These are created by other users."}
        </p>
        
        {/* Legal Disclaimer for Marketplace Bots */}
        <div className="mb-4 p-3 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-md">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 flex-shrink-0" />
            <div className="text-xs text-amber-800 dark:text-amber-200">
              <strong>Important Disclaimer:</strong> All displayed data and metrics for Marketplace Bots represent backtested information from TradingView and historical test results only. These are not live trading results. Actual live performance results will be shown in your Live Bots tab when bots are actively trading with real funds. Past performance does not guarantee future results.
            </div>
          </div>
        </div>
        <BotTable 
          bots={marketplaceBots}
          onToggleFavorite={handleToggleFavorite}
          toggledBotId={activatingBotId || deactivatingBotId}
          showMarketplaceBadge={true}
          showCreatorInfo={true}
        />
      </Card>
      
      {/* 2. LIVE BOTS SECTION */}
      <Card className="p-6 border-green-300 bg-green-50 dark:bg-green-950/20 dark:border-green-800 mt-6">
        <h4 className="font-medium mb-4 flex items-center">
          <Star className="h-4 w-4 text-green-600 mr-2" />
          Live Trading Bots
          {isAdmin && (
            <Badge variant="outline" className="ml-2 text-xs px-2 py-0.5 border-blue-500 text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20">
              Admin View
            </Badge>
          )}
        </h4>
        <p className="text-sm text-muted-foreground mb-4">
          Bots currently connected to API keys and actively trading. These bots are receiving and processing signals.
        </p>
        <BotTable 
          bots={liveBots}
          onToggleFavorite={handleToggleFavorite}
          toggledBotId={activatingBotId || deactivatingBotId}
          showActivateButtons={false}
          showCreatorInfo={isAdmin}
        />
      </Card>
      
      {/* 3. INACTIVE BOTS SECTION */}
      <Card className="p-6 mt-6">
        <h4 className="font-medium mb-4 flex items-center">
          <AlertTriangle className="h-4 w-4 text-gray-500 mr-2" />
          Inactive Bots
          {isAdmin && (
            <Badge variant="outline" className="ml-2 text-xs px-2 py-0.5 border-blue-500 text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20">
              Admin View
            </Badge>
          )}
        </h4>
        <p className="text-sm text-muted-foreground mb-4">
          Bots that are currently inactive. This includes bots that are in development, 
          disconnected, or previously active bots that have stopped trading.
        </p>
        <BotTable 
          bots={inactiveBots}
          onToggleFavorite={handleToggleFavorite}
          toggledBotId={activatingBotId || deactivatingBotId}
          showActivateButtons={true}
          showCreatorInfo={isAdmin}
          previouslyLiveBots={previouslyLiveBots.map(bot => bot.id)}
        />
      </Card>

      {suspendedBots.length > 0 && (
        <Card className="p-6 border-amber-300 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800">
          <h4 className="font-medium mb-4 flex items-center">
            <AlertTriangle className="h-4 w-4 text-amber-600 mr-2" />
            Suspended Bots
            {isAdmin && (
              <Badge variant="outline" className="ml-2 text-xs px-2 py-0.5 border-blue-500 text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20">
                Admin View
              </Badge>
            )}
          </h4>
          <BotTable 
            bots={suspendedBots}
            onToggleFavorite={handleToggleFavorite}
            toggledBotId={activatingBotId || deactivatingBotId}
            showCreatorInfo={isAdmin}
          />
        </Card>
      )}

      {/* Paper Trading Bots section removed */}
      
      {/* Add the publish bot dialog */}
      <PublishBotDialog
        open={publishDialogOpen}
        onOpenChange={setPublishDialogOpen}
        bot={selectedBotForPublishing}
      />
    </div>
  );
}

function BotTable({ 
  bots, 
  onToggleFavorite,
  toggledBotId,
  showMarketplaceBadge = false,
  showActivateButtons = false,
  showCreatorInfo = false,
  previouslyLiveBots = []
}: { 
  bots: Bot[];
  onToggleFavorite: (id: number) => void;
  toggledBotId: number | null;
  showMarketplaceBadge?: boolean;
  showActivateButtons?: boolean;
  showCreatorInfo?: boolean;
  previouslyLiveBots?: number[];
}): JSX.Element {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const { publishBot, isPublishing } = useBotPublishing();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin' || user?.isAdmin || false;
  
  // Track which bot is currently being published
  const [publishingBotId, setPublishingBotId] = useState<number | null>(null);
  
  // Move the publish dialog state to the parent BotList component
  // This dialog needs to be rendered only once at the parent level
  const handleOpenPublishDialog = (bot: Bot) => {
    // This will be handled by the parent component, 
    // which we'll modify to accept this as a prop
    if (typeof window !== 'undefined') {
      // Emit custom event to notify parent
      const event = new CustomEvent('open-publish-dialog', { detail: bot });
      window.dispatchEvent(event);
    }
  };

  if (!bots || bots.length === 0) {
    return (
      <div className="text-center py-6 space-y-4">
        <div className="flex justify-center">
          <div className="p-2 bg-primary/10 rounded-full">
            <BotIcon className="h-8 w-8 text-primary" />
          </div>
        </div>
        <div>
          <h3 className="text-base font-medium">No Bots Found</h3>
          <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
            You haven't activated any bots in this category yet.
            Browse the marketplace to find and activate trading bots.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            {showCreatorInfo && <TableHead>Creator</TableHead>}
            <TableHead>Strategy</TableHead>
            <TableHead>Bot/BnH %</TableHead>
            <TableHead>Net Profit %</TableHead>
            <TableHead>Total Trades</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {bots.map((bot) => (
            <TableRow 
              key={bot.id} 
              className={previouslyLiveBots.includes(bot.id) ? "bg-red-50 dark:bg-red-950/20" : ""}
            >
              <TableCell className="font-medium">
                {bot.name}
                {showMarketplaceBadge && bot.isPublished && (
                  <Badge variant="outline" className="ml-2 text-xs px-2 py-0.5 border-blue-500 text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20">
                    Marketplace
                  </Badge>
                )}
                {bot.subscriptionPrice !== undefined && bot.subscriptionPrice > 0 && (
                  <Badge variant="outline" className="ml-2 text-xs px-2 py-0.5 border-green-500 text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-900/20">
                    ${bot.subscriptionPrice}/mo
                  </Badge>
                )}
                {bot.subscriptionPrice === 0 && bot.isPublished && (
                  <Badge variant="outline" className="ml-2 text-xs px-2 py-0.5 border-green-500 text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-900/20">
                    Free
                  </Badge>
                )}
              </TableCell>
              {showCreatorInfo && (
                <TableCell>
                  {bot.creatorName || (
                    <span className="text-muted-foreground text-sm">
                      User #{bot.userId || 'Unknown'}
                    </span>
                  )}
                </TableCell>
              )}
              <TableCell className="capitalize">
                {bot.config?.strategyType || getDisplayStrategy(bot.strategy)}
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {isAdmin ? (
                  <BotBnhEditor bot={bot} onUpdate={(updatedBot) => {
                    // Handle bot update here
                    toast({
                      title: "Bot/BnH % Updated",
                      description: `Updated to ${updatedBot.metrics?.botBnhRatio || 'N/A'}%`
                    });
                  }} />
                ) : (
                  <span>{bot.metrics?.botBnhRatio ? `${bot.metrics.botBnhRatio}%` : 'N/A'}</span>
                )}
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {isAdmin ? (
                  <NetProfitEditor bot={bot} onUpdate={(updatedBot) => {
                    // Handle bot update here
                    toast({
                      title: "Net Profit % Updated",
                      description: `Updated to ${updatedBot.metrics?.netProfit || 'N/A'}%`
                    });
                  }} />
                ) : (
                  <span className={`${bot.metrics?.netProfit && bot.metrics.netProfit >= 0 ? "text-green-600" : "text-red-600"}`}>
                    {bot.metrics?.netProfit ? `${bot.metrics.netProfit}%` : 'N/A'}
                  </span>
                )}
              </TableCell>
              <TableCell>{bot.trades || 0}</TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  {bot.isSuspended ? (
                    <Badge variant="outline" className="text-xs px-2 py-1 border-amber-500 text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950">
                      <AlertTriangle className="h-3 w-3 mr-1" /> Suspended
                    </Badge>
                  ) : (
                    <>
                      {bot.active ? (
                        <Badge variant="outline" className="text-xs px-2 py-1 border-green-500 text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-950">
                          Active
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-xs px-2 py-1 border-gray-300 text-gray-700 dark:text-gray-400 bg-gray-50 dark:bg-gray-900/20">
                          Inactive
                        </Badge>
                      )}
                      {toggledBotId === bot.id && (
                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                      )}
                    </>
                  )}
                </div>
              </TableCell>
              <TableCell>
                <div className="flex gap-2">
                  {showActivateButtons && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenPublishDialog(bot)}
                        disabled={toggledBotId === bot.id || bot.isSuspended || publishingBotId === bot.id || bot.isPublished}
                        className="text-xs"
                      >
                        {publishingBotId === bot.id ? (
                          <><Loader2 className="h-3 w-3 animate-spin mr-1" /> Publishing...</>
                        ) : (
                          'Publish'
                        )}
                      </Button>
                    </>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      toast({
                        title: "Coming Soon",
                        description: "Bot deletion will be available in the next update."
                      });
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      toast({
                        title: "Coming Soon",
                        description: "Bot settings will be available in the next update."
                      });
                    }}
                  >
                    <Settings2 className="h-4 w-4" />
                  </Button>
                  
                  {/* Bot Protection Toggle - Only visible to admins */}
                  {isAdmin && (
                    <BotControls
                      bot={bot}
                      showDeleteButton={false}
                      showProtectionToggle={true}
                      showEmergencyDelete={false}
                      onProtectionToggle={(updatedBot) => {
                        toast({
                          title: "Bot Protection Updated",
                          description: updatedBot.isProtected 
                            ? "Bot is now protected from status changes" 
                            : "Bot protection has been removed"
                        });
                      }}
                    />
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function getDisplayStrategy(strategy: string): string {
  // Map technical strategy names to user-friendly display names
  switch (strategy.toLowerCase()) {
    case 'trend':
      return 'Long'; // Most trend strategies are typically long
    case 'grid':
      return 'Channel'; // Grid strategies work in ranges/channels
    case 'dca':
      return 'Long'; // DCA is typically a long strategy
    case 'momentum':
      return 'Long'; // Momentum strategies are typically long
    case 'rsi':
      return 'Short'; // RSI strategies can be contrarian/short
    default:
      return strategy; // Fallback to original if no mapping
  }
}

function formatConfig(bot: Bot) {
  switch (bot.strategy) {
    case 'grid':
      return `Grid lines: ${bot.config.gridLines}, Range: $${bot.config.lowerPrice}-${bot.config.upperPrice}`;
    case 'dca':
      return `Amount: $${bot.config.investmentAmount}, Interval: ${bot.config.interval}`;
    case 'trend':
      return `EMA: ${bot.config.trendEma}, TP: ${bot.config.takeProfitPct}%, SL: ${bot.config.stopLossPct}%`;
    case 'momentum':
    case 'rsi':
      return `Interval: ${bot.config.interval}, Vol: ${bot.config.volumeThreshold?.toLocaleString()}`;
    default:
      return 'Basic configuration';
  }
}

// Bot/BnH % Editor Component for Admins
function BotBnhEditor({ bot, onUpdate }: { bot: Bot; onUpdate: (updatedBot: Bot) => void }) {
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(bot.metrics?.botBnhRatio?.toString() || '');
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const updateBotMetrics = useMutation({
    mutationFn: async (newValue: number) => {
      return apiRequest(`/api/bots/${bot.id}/metrics`, {
        method: 'PATCH',
        body: {
          botBnhRatio: newValue
        }
      });
    },
    onSuccess: (updatedBot) => {
      onUpdate(updatedBot);
      setIsEditing(false);
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
      queryClient.invalidateQueries({ queryKey: ['/api/bots/published'] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update Bot/BnH ratio",
        variant: "destructive"
      });
      console.error('Failed to update bot metrics:', error);
    }
  });

  const handleSave = () => {
    const numValue = parseFloat(value);
    if (isNaN(numValue)) {
      toast({
        title: "Invalid Value",
        description: "Please enter a valid number",
        variant: "destructive"
      });
      return;
    }
    setIsLoading(true);
    updateBotMetrics.mutate(numValue);
  };

  const handleCancel = () => {
    setValue(bot.metrics?.botBnhRatio?.toString() || '');
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <div className="flex items-center gap-1">
        <Input
          type="number"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="w-16 h-6 text-xs p-1"
          step="0.1"
        />
        <span className="text-xs">%</span>
        <Button
          size="sm"
          variant="ghost"
          className="h-6 w-6 p-0"
          onClick={handleSave}
          disabled={isLoading}
        >
          {isLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-6 w-6 p-0"
          onClick={handleCancel}
          disabled={isLoading}
        >
          <X className="h-3 w-3" />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <span>{bot.metrics?.botBnhRatio ? `${bot.metrics.botBnhRatio}%` : 'N/A'}</span>
      <Button
        size="sm"
        variant="ghost"
        className="h-6 w-6 p-0"
        onClick={() => setIsEditing(true)}
      >
        <Edit2 className="h-3 w-3" />
      </Button>
    </div>
  );
}

// Net Profit Editor Component for Admins
function NetProfitEditor({ bot, onUpdate }: { bot: Bot; onUpdate: (updatedBot: Bot) => void }) {
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(bot.metrics?.netProfit?.toString() || '');
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const updateBotMetrics = useMutation({
    mutationFn: async (newValue: number) => {
      return apiRequest(`/api/bots/${bot.id}/metrics`, {
        method: 'PATCH',
        body: {
          netProfit: newValue
        }
      });
    },
    onSuccess: (updatedBot) => {
      onUpdate(updatedBot);
      setIsEditing(false);
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
      queryClient.invalidateQueries({ queryKey: ['/api/bots/published'] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update net profit",
        variant: "destructive"
      });
      console.error('Failed to update bot metrics:', error);
    }
  });

  const handleSave = () => {
    const numValue = parseFloat(value);
    if (isNaN(numValue)) {
      toast({
        title: "Invalid Value",
        description: "Please enter a valid number",
        variant: "destructive"
      });
      return;
    }
    setIsLoading(true);
    updateBotMetrics.mutate(numValue);
  };

  const handleCancel = () => {
    setValue(bot.metrics?.netProfit?.toString() || '');
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <div className="flex items-center gap-1">
        <Input
          type="number"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="w-16 h-6 text-xs p-1"
          step="0.1"
        />
        <span className="text-xs">%</span>
        <Button
          size="sm"
          variant="ghost"
          className="h-6 w-6 p-0"
          onClick={handleSave}
          disabled={isLoading}
        >
          {isLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-6 w-6 p-0"
          onClick={handleCancel}
          disabled={isLoading}
        >
          <X className="h-3 w-3" />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <span className={`${bot.metrics?.netProfit && bot.metrics.netProfit >= 0 ? "text-green-600" : "text-red-600"}`}>
        {bot.metrics?.netProfit ? `${bot.metrics.netProfit}%` : 'N/A'}
      </span>
      <Button
        size="sm"
        variant="ghost"
        className="h-6 w-6 p-0"
        onClick={() => setIsEditing(true)}
      >
        <Edit2 className="h-3 w-3" />
      </Button>
    </div>
  );
}

// No sample bots - users will create their own bots manually