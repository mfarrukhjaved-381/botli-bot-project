import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bot, Activity, AlertCircle, Settings, ExternalLink, DollarSign, TrendingUp, Eye, Edit, Trash2, MoreVertical } from "lucide-react";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { useLocation } from "wouter";
import type { Bot as BotType } from "./types";
import { useBotManagement } from "@/hooks/use-bot-management";
import { useAuth } from "@/hooks/use-auth";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

export function MyActiveBotsCard() {
  const { bots: allBots, botsLoading, botsError, deactivateBot } = useBotManagement();
  const { user } = useAuth();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  // Filter for live trading bots (have API credentials and exchange AND are active)
  const liveTradingBots = (allBots as any[] || []).filter((bot: any) => 
    bot.active && bot.config?.apiKey && bot.config?.exchange
  );

  // Enhanced debugging
  React.useEffect(() => {
    console.log('MyActiveBotsCard - Debug State:', {
      user: !!user,
      userId: user?.id,
      botsLoading,
      botsError: botsError?.message,
      allBotsCount: allBots?.length || 0,
      liveTradingBotsCount: liveTradingBots.length,
      allBotsDetails: (allBots as any[] || []).map(bot => ({
        id: bot.id,
        name: bot.name,
        active: bot.active,
        hasApiKey: !!bot.config?.apiKey,
        hasExchange: !!bot.config?.exchange,
        isLiveTrading: bot.active && bot.config?.apiKey && bot.config?.exchange
      }))
    });
  }, [user, botsLoading, botsError, allBots, liveTradingBots]);

  // Log for debugging
  if (botsError) {
    console.error('Bots query error:', botsError);
  }

  if (botsLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-green-500" />
            Active Bots
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-20">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-green-500" />
          Live Trading Bots
          <Badge variant="secondary">{liveTradingBots.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {liveTradingBots.length === 0 ? (
          <div className="text-center py-8">
            <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No Live Trading Bots</h3>
            <p className="text-muted-foreground">
              Connect API credentials to your copied bots to start live trading.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {liveTradingBots.map((bot) => (
              <div key={bot.id} className="border rounded-lg p-4 hover:shadow-sm transition-shadow">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="font-medium">
                        {bot.name}
                        <span className="text-xs text-muted-foreground ml-2 font-normal">(ID: {bot.id})</span>
                      </h4>
                      {bot.isPublished ? (
                        <Badge variant="outline" className="text-xs">
                          <ExternalLink className="h-3 w-3 mr-1" />
                          Marketplace
                        </Badge>
                      ) : (
                        <Badge variant="default" className="text-xs">
                          Personal
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground mb-3">
                      Strategy: {bot.strategy} | Pair: {bot.config?.pair || 'Not set'}
                    </p>
                    
                    {/* Live Performance Metrics - Enhanced Display */}
                    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 p-4 rounded-lg mb-4">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <TrendingUp className="h-4 w-4 text-blue-600" />
                          <span className="font-medium text-blue-700 dark:text-blue-400">Live Performance</span>
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-medium text-blue-600 dark:text-blue-400">Your Live P&L</p>
                          <p className={`text-lg font-bold ${(bot.profitLoss || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                            ${(bot.profitLoss || 0) >= 0 ? '+' : ''}${(bot.profitLoss || 0).toFixed(2)}
                          </p>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-5 gap-2 text-xs">
                        <div>
                          <p className="text-muted-foreground">Win Rate</p>
                          <p className="font-semibold text-green-600">
                            {bot.metrics?.winRate ? `${bot.metrics.winRate.toFixed(1)}%` : '0.0%'}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Live Trades</p>
                          <p className="font-semibold">{bot.trades || 0}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Avg Win</p>
                          <p className="font-semibold text-green-600">
                            ${bot.metrics?.averageWin ? bot.metrics.averageWin.toFixed(2) : '0.00'}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Profit Factor</p>
                          <p className="font-semibold">
                            {bot.metrics?.profitFactor ? bot.metrics.profitFactor.toFixed(2) + 'x' : '0.00x'}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Drawdown</p>
                          <p className="font-semibold text-red-500">
                            {bot.metrics?.maxDrawdown ? `${bot.metrics.maxDrawdown.toFixed(1)}%` : '0.0%'}
                          </p>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-5 gap-2 text-xs mt-3">
                        <div>
                          <p className="text-muted-foreground">Avg Loss</p>
                          <p className="font-semibold text-red-500">
                            ${bot.metrics?.averageLoss ? Math.abs(bot.metrics.averageLoss).toFixed(2) : '0.00'}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Balance</p>
                          <p className="font-semibold text-green-600">$0.00</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Position</p>
                          <p className="font-semibold">$0.00</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Last Trade</p>
                          <p className="font-semibold text-muted-foreground">
                            {bot.updatedAt ? new Date(bot.updatedAt).toLocaleDateString() : 'No trades'}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Daily P&L</p>
                          <p className="font-semibold">$0.00</p>
                        </div>
                      </div>
                      
                      {/* Trading Status Indicator */}
                      <div className="mt-3 pt-3 border-t border-blue-200 dark:border-blue-800">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-xs font-medium text-blue-700 dark:text-blue-400">Trading Connection</p>
                            <p className="text-xs text-muted-foreground">Live performance since launch</p>
                          </div>
                          <div className="text-right">
                            <div className="flex items-center gap-2 mb-1">
                              <div className="h-2 w-2 bg-green-400 rounded-full animate-pulse"></div>
                              <span className="text-xs text-muted-foreground">
                                {bot.createdAt ? new Date(bot.createdAt).toLocaleDateString() + ' - Present' : 'Active'}
                              </span>
                            </div>
                            <p className="text-xs text-green-600">Live Trading</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* View Details Button */}
                    <div className="flex justify-center mb-3">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setLocation(`/bot/${bot.id}/metrics`)}
                        className="text-purple-600 border-purple-200"
                      >
                        <TrendingUp className="h-4 w-4 mr-2" />
                        View Detailed Metrics
                      </Button>
                    </div>

                    <div className="flex gap-2 mb-2">
                      <Badge variant="outline" className="text-green-600 border-green-200">
                        <Activity className="h-3 w-3 mr-1" />
                        Live Trading
                      </Badge>
                      <Badge variant="secondary">
                        {bot.config?.exchange || 'Exchange'} API
                      </Badge>
                    </div>

                    {/* Account Information - Always Visible */}
                    <AccountInfoSection botId={bot.id} />
                  </div>
                  <div className="flex gap-2">
                    <BotManageDropdown 
                      bot={bot} 
                      onView={() => setLocation(`/bot/${bot.id}`)}
                      onEdit={() => setLocation(`/bot/${bot.id}?edit=true`)}
                      onDisconnect={async () => {
                        try {
                          console.log(`🔄 [DISCONNECT] Starting disconnect for Bot ID: ${bot.id} - "${bot.name}"`);
                          console.log(`🔄 [DISCONNECT] Bot current state:`, {
                            active: bot.active,
                            hasApiKey: !!bot.config?.apiKey,
                            exchange: bot.config?.exchange
                          });
                          
                          // Call the mutation directly
                          console.log(`🔄 [DISCONNECT] Calling deactivateBot API for Bot ID: ${bot.id}`);
                          const result = await deactivateBot(bot.id);
                          console.log(`✅ [DISCONNECT] API response:`, result);
                          
                          // Force manual query invalidation
                          console.log(`🔄 [DISCONNECT] Force refreshing bot data...`);
                          if (queryClient) {
                            await queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
                            await queryClient.refetchQueries({ queryKey: ['/api/bots'] });
                            console.log(`✅ [DISCONNECT] Cache invalidated and refetched`);
                          }
                          
                          console.log(`✅ [DISCONNECT] Bot ID ${bot.id} disconnected successfully`);
                          
                          // Show success message
                          toast({
                            title: "Bot Disconnected",
                            description: `${bot.name} has been disconnected from live trading. It remains available in the marketplace.`,
                          });
                        } catch (error) {
                          console.error('[COMPONENT] Failed to disconnect bot:', error);
                          toast({
                            title: "Error",
                            description: "Failed to disconnect bot. Please try again.",
                            variant: "destructive",
                          });
                        }
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// Account Info Component - always visible
function AccountInfoSection({ botId }: { botId: number }) {
  const { data: accountInfo, isLoading } = useQuery({
    queryKey: [`/api/bots/${botId}/account-info`],
    refetchInterval: 1000 * 60 * 15, // Refresh every 15 minutes
  });

  if (isLoading) {
    return (
      <div className="mt-2 pt-2 border-t border-border">
        <div className="flex items-center justify-center py-2">
          <div className="animate-spin w-4 h-4 border-2 border-primary border-t-transparent rounded-full mr-2"></div>
          <span className="text-sm text-muted-foreground">Loading account info...</span>
        </div>
      </div>
    );
  }

  if (!accountInfo) {
    return (
      <div className="mt-2 pt-2 border-t border-border">
        <div className="text-center py-2 text-muted-foreground text-sm">
          Account data not yet fetched
        </div>
        <div className="text-center text-xs text-muted-foreground">
          Connect API keys or send a signal to update
        </div>
      </div>
    );
  }

  if ((accountInfo as any)?.error) {
    return (
      <div className="mt-2 pt-2 border-t border-border">
        <div className="text-center py-2 text-muted-foreground text-sm">
          {(accountInfo as any).error}
        </div>
      </div>
    );
  }

  return (
    <div className="mt-2 pt-2 border-t border-border space-y-2">
      {/* Account Balance - 4 column layout */}
      <div className="grid grid-cols-4 gap-3">
        <div className="space-y-1">
          <h4 className="text-sm font-medium flex items-center gap-1 text-muted-foreground">
            <DollarSign className="h-4 w-4" />
            USD Balance
          </h4>
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Available:</span>
              <span className="font-semibold text-base">${(accountInfo as any)?.balance?.available?.toFixed(2) || '0.00'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total:</span>
              <span className="font-semibold text-base">${(accountInfo as any)?.balance?.total?.toFixed(2) || '0.00'}</span>
            </div>
          </div>
        </div>

        <div className="space-y-1">
          <h4 className="text-sm font-medium text-muted-foreground">USDC Balance</h4>
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Available:</span>
              <span className="font-semibold text-base">{(accountInfo as any)?.usdcBalance?.available?.toFixed(6) || '0.000000'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total:</span>
              <span className="font-semibold text-base">{(accountInfo as any)?.usdcBalance?.total?.toFixed(6) || '0.000000'}</span>
            </div>
          </div>
        </div>

        {/* Trading Pair Balance - Show the base asset balance */}
        {(accountInfo as any)?.tradingPairBalance && (
          <div className="space-y-1">
            <h4 className="text-sm font-medium text-muted-foreground">{(accountInfo as any)?.tradingPairBalance?.asset} Balance</h4>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Available:</span>
                <span className="font-semibold text-base">{(accountInfo as any)?.tradingPairBalance?.available?.toFixed(6) || '0.000000'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total:</span>
                <span className="font-semibold text-base">{(accountInfo as any)?.tradingPairBalance?.total?.toFixed(6) || '0.000000'}</span>
              </div>
            </div>
          </div>
        )}
        
        <div className="space-y-1">
          <h4 className="text-sm font-medium text-muted-foreground">Trading Info</h4>
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Open Orders:</span>
              <span className="font-semibold text-base">{(accountInfo as any)?.openOrders || 0}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Trading Fee:</span>
              <span className="font-semibold text-base">
                {(accountInfo as any)?.tradingFees?.taker ? `${((accountInfo as any).tradingFees.taker * 100).toFixed(2)}%` : 'N/A'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Portfolio Allocation - Show only if there are meaningful holdings */}
      {(accountInfo as any)?.portfolioAllocation && Object.keys((accountInfo as any).portfolioAllocation).length > 1 && (
        <div className="space-y-1">
          <h4 className="text-sm font-medium text-muted-foreground">Portfolio Allocation</h4>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {Object.entries((accountInfo as any).portfolioAllocation)
              .filter(([asset, percentage]) => (percentage as number) >= 0.1) // Only show assets with >0.1%
              .slice(0, 6) // Limit to top 6 holdings
              .map(([asset, percentage]) => (
                <div key={asset} className="flex justify-between">
                  <span className="text-muted-foreground">{asset}:</span>
                  <span className="font-semibold text-base">{(percentage as number).toFixed(1)}%</span>
                </div>
              ))}
          </div>
        </div>
      )}
      
      <div className="text-xs text-muted-foreground">
        Updated: {(accountInfo as any)?.lastUpdate ? new Date((accountInfo as any).lastUpdate).toLocaleTimeString() : 'Unknown'}
      </div>
    </div>
  );
}

// Bot management dropdown component
function BotManageDropdown({ 
  bot, 
  onView, 
  onEdit, 
  onDisconnect 
}: { 
  bot: BotType, 
  onView: () => void, 
  onEdit: () => void, 
  onDisconnect: () => void 
}) {
  const [showDisconnectConfirm, setShowDisconnectConfirm] = useState(false);
  const [open, setOpen] = useState(false);
  
  const handleDisconnect = () => {
    console.log('[DROPDOWN] handleDisconnect called, showDisconnectConfirm:', showDisconnectConfirm);
    if (showDisconnectConfirm) {
      console.log('[DROPDOWN] Confirmed - calling onDisconnect for bot:', bot.id);
      onDisconnect();
      setShowDisconnectConfirm(false);
      setOpen(false); // Close dropdown after disconnect
    } else {
      console.log('[DROPDOWN] First click - setting disconnect confirmation for bot:', bot.id);
      setShowDisconnectConfirm(true);
      // Reset after 5 seconds if no confirmation
      setTimeout(() => {
        setShowDisconnectConfirm(false);
      }, 5000);
    }
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          size="sm"
          variant="outline"
          className="flex items-center gap-1"
        >
          <Settings className="h-3 w-3" />
          Manage
          <MoreVertical className="h-3 w-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={onView} className="cursor-pointer">
          <Eye className="h-4 w-4 mr-2" />
          View Details
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onEdit} className="cursor-pointer">
          <Edit className="h-4 w-4 mr-2" />
          Edit Bot
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem 
          onClick={handleDisconnect} 
          className={`cursor-pointer hover:bg-orange-50 ${showDisconnectConfirm ? 'bg-orange-100 text-orange-800 font-medium' : 'text-orange-600'}`}
        >
          <Trash2 className="h-4 w-4 mr-2" />
          {showDisconnectConfirm ? '⚠️ Click Again to Confirm' : 'Disconnect API'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}