import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Marketplace from "@/components/dashboard/marketplace";
import Membership from "@/components/dashboard/membership";
import Exchanges from "@/components/dashboard/exchanges";
import SettingsComponent from "@/components/dashboard/settings";
// Removed TradingSignalsStable import - not needed
import { AdminPortal } from "@/components/dashboard/admin-portal";
import ContactUs from "@/components/dashboard/contact-us";
import Education from "@/components/dashboard/education";
import TradingViewConnect from "./tradingview-connect";
import OnboardingFlow from "@/components/onboarding/onboarding-flow";
import FirstTimeUser from "@/components/dashboard/first-time-user";
import { WebhookSignalsCard } from "@/components/dashboard/webhook-signals-card";
import { MyActiveBotsCard } from "@/components/dashboard/my-active-bots-card";
import { InactiveBotsCard } from "@/components/dashboard/inactive-bots-card";
import { AdminWebhookSignalsComponent } from "@/components/dashboard/admin-webhook-signals";
import { Loader2, TrendingUp, Bot, ChartBar, Moon, Sun, ShieldCheck, MessageCircle, Footprints, LogOut, BarChart3, Store, Target, BookOpen, Settings as SettingsIcon, ExternalLink } from "lucide-react";
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useState, useEffect } from "react";
import { useTheme } from "@/hooks/use-theme";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { useWebSocket } from "@/components/websocket-provider";

// Single, unified timestamp formatting function for all components
const formatTimestampToPacific = (timestamp: string): string => {
  if (!timestamp) return 'Invalid Date';
  
  try {
    // Fix: Database timestamps without timezone info need to be treated as UTC
    let utcTimestamp = timestamp;
    if (!timestamp.includes('Z') && !timestamp.includes('+') && !timestamp.includes('-')) {
      // Convert "2025-06-24 22:35:14.739" to "2025-06-24T22:35:14.739Z"
      utcTimestamp = timestamp.replace(' ', 'T') + 'Z';
    }
    
    const date = new Date(utcTimestamp);
    if (isNaN(date.getTime())) return 'Invalid Date';
    
    const result = date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZone: 'America/Los_Angeles',
      timeZoneName: 'short'
    });
    
    // Removed debug logging after fix
    
    return result;
  } catch (error) {
    console.warn('Timestamp formatting error:', error);
    return 'Invalid Date';
  }
};

// Define the bot statistics interface
interface BotStats {
  total_bots: number;
  active_bots: number;
  published_bots?: number;
  bot_creators?: number;
}

export default function HomePage() {
  const { user, logoutMutation, isLoading } = useAuth();
  const [selectedTab, setSelectedTab] = useState("dashboard");
  const { theme, setTheme } = useTheme();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(true);
  
  // Show loading while authentication is being checked
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading Botli...</p>
        </div>
      </div>
    );
  }

  // Check authentication status and redirect if needed
  if (!user) {
    navigate("/auth");
    return null;
  }
  
  // Fetch bot statistics with graceful error handling
  const { data: botStats, isLoading: isLoadingStats } = useQuery<BotStats>({
    queryKey: ['/api/stats/bots'],
    enabled: Boolean(user),
    retry: false,
    staleTime: 1000 * 60 * 2 // 2 minutes
  });

  // Fetch live bot data for portfolio information
  const { data: liveBotsData, isLoading: liveBotsLoading } = useQuery({
    queryKey: ['/api/bots'],
    enabled: Boolean(user),
    staleTime: 1000 * 60 * 2, // 2 minutes
    refetchInterval: 1000 * 60 * 5, // Refresh every 5 minutes
  });

  // Extract live bots with API credentials 
  const liveBots = (liveBotsData as any[])?.filter(bot => bot.config?.apiKey) || [];
  
  // Fetch account info for the first live bot to get portfolio balance
  const firstLiveBot = liveBots[0];
  const { data: accountInfo } = useQuery({
    queryKey: [`/api/bots/${firstLiveBot?.id}/account-info`],
    enabled: Boolean(firstLiveBot?.id),
    staleTime: 30000, // 30 seconds - updated after trades
    refetchInterval: false, // Only refresh on trades, not continuously
  });
  
  const totalPortfolioValue = (accountInfo as any)?.balance?.total || 0;

  // Fetch recent webhook signals with proper access control
  const { data: webhookSignalsData, isLoading: signalsLoading, error: signalsError } = useQuery({
    queryKey: ['/api/webhook-signals'],
    enabled: Boolean(user?.id),
    retry: 1, // Allow one retry for auth issues
    staleTime: 30000,
    throwOnError: false,
    refetchOnWindowFocus: false,
    refetchOnMount: true
  });

  // Extract signals from the authenticated endpoint response
  const recentSignals = (webhookSignalsData as any)?.signals || [];
  
  // Debug logging for signals
  useEffect(() => {
    if (signalsError) {
      console.error('Signals fetch error:', signalsError);
    }
    if (webhookSignalsData) {
      console.log('Webhook signals data:', webhookSignalsData);
      console.log('Recent signals count:', recentSignals.length);
    }
  }, [webhookSignalsData, signalsError, recentSignals]);

  // Ensure user object exists for the rest of the component
  const currentUser = user || { isAdmin: false, membershipTier: 'free', email: '', username: '' };

  // Check if user is admin - use ONLY server-provided data
  const isAdmin = currentUser.isAdmin === true && currentUser.role === 'admin';
  
  // Debug logging for admin status in preview window
  useEffect(() => {
    console.log('Admin Status Debug:', {
      isAdmin,
      currentUser: currentUser,
      isAdminValue: currentUser.isAdmin,
      roleValue: currentUser.role,
      conditions: {
        isAdminTrue: currentUser.isAdmin === true,
        roleAdmin: currentUser.role === 'admin'
      }
    });
  }, [isAdmin, currentUser]);
  
  // Immediate console log to debug admin status
  console.log('🔧 ADMIN DEBUG:', { 
    isAdmin, 
    userIsAdmin: currentUser.isAdmin, 
    userRole: currentUser.role 
  });

  // Fetch marketplace bots for admin users
  const { data: marketplaceBots = [], isLoading: marketplaceLoading } = useQuery({
    queryKey: ['/api/bots/published'],
    enabled: Boolean(user && isAdmin),
    retry: false,
    throwOnError: false,
    staleTime: 60000
  });

  // Create MarketplaceBots component for admin users
  const MarketplaceBotsCard = () => {
    if (marketplaceLoading) {
      return (
        <div className="flex items-center justify-center p-8">
          <Loader2 className="h-6 w-6 animate-spin mr-2" />
          <span className="text-muted-foreground">Loading marketplace bots...</span>
        </div>
      );
    }

    const typedBots = marketplaceBots as any[];

    return (
      <div className="space-y-4">
        {typedBots.length === 0 ? (
          <div className="text-center py-8">
            <Bot className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
            <p className="text-muted-foreground">No marketplace bots found</p>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {typedBots.slice(0, 6).map((bot: any) => (
              <div key={bot.id} className="border rounded-lg p-4 hover:bg-muted/50 transition-colors">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    <Bot className="h-4 w-4 text-primary" />
                    <div>
                      <div className="font-semibold text-sm">{bot.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {bot.strategy || 'Strategy'}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-medium text-green-600">
                      Published
                    </div>
                    <div className="text-xs text-muted-foreground">
                      ID: {bot.id}
                    </div>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-muted-foreground">Pair: </span>
                    <span className="font-medium">{bot.tradingPair || 'Multiple'}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">User: </span>
                    <span className="font-medium">{bot.userId}</span>
                  </div>
                </div>
                
                {bot.description && (
                  <div className="mt-2 text-xs text-muted-foreground line-clamp-2">
                    {bot.description}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        
        {typedBots.length > 6 && (
          <div className="text-center pt-4">
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => setSelectedTab("marketplace")}
            >
              View All {typedBots.length} Marketplace Bots
            </Button>
          </div>
        )}
      </div>
    );
  };

  // AdminWebhookSignalsComponent for displaying all historical webhook data
  const AdminWebhookSignalsComponent = () => {
    const [activeTab, setActiveTab] = useState("recent");
    const [signals, setSignals] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [page, setPage] = useState(1);

    // Fetch all webhook signals with pagination for admin
    const { data: adminSignalsData, isLoading: adminSignalsLoading } = useQuery({
      queryKey: ['/api/webhook-signals/historical'],
      enabled: Boolean(isAdmin),
      retry: false,
      throwOnError: false,
      staleTime: 10000
    });

    useEffect(() => {
      if (!adminSignalsLoading && adminSignalsData) {
        // Extract signals from API response - the endpoint returns {signals: [...], total: number}
        const responseData = adminSignalsData as any;
        const signalsArray = responseData?.signals || [];
        
        // Transform snake_case fields to camelCase for consistency
        const transformedSignals = signalsArray.map((signal: any) => ({
          ...signal,
          // Map snake_case to camelCase
          botId: signal.bot_id || signal.botId,
          createdAt: signal.created_at || signal.createdAt,
          errorMessage: signal.error_message || signal.errorMessage,
          webhookReceivedAt: signal.webhook_received_at || signal.webhookReceivedAt,
          processingStartedAt: signal.processing_started_at || signal.processingStartedAt,
          responseTimestamp: signal.response_timestamp || signal.responseTimestamp,
          webhookProcessingTime: signal.webhook_processing_time || signal.webhookProcessingTime,
          timeToComplete: signal.time_to_complete || signal.timeToComplete,
          timeToExecute: signal.time_to_execute || signal.timeToExecute,
          userId: signal.user_id || signal.userId,
          // Preserve all other fields
        }));
        
        setSignals(transformedSignals);
        setIsLoading(false);
      }
    }, [adminSignalsData, adminSignalsLoading]);

    // Add WebSocket subscription for real-time updates
    const { subscribe } = useWebSocket();
    const queryClient = useQueryClient();

    useEffect(() => {
      const unsubscribe = subscribe((message: any) => {
        if (message.type === 'signal' && message.signal) {
          const signal = message.signal;
          
          // Transform the WebSocket signal to match the component's data structure
          const newSignal = {
            id: signal.id,
            timestamp: signal.timestamp,
            bot_id: signal.botId,
            botId: signal.botId,
            botName: signal.botName,
            pair: signal.pair,
            action: signal.direction,
            direction: signal.direction,
            status: signal.status,
            price: signal.price,
            strategy: signal.strategy,
            interval: signal.interval,
            source: signal.source,
            processingTime: signal.processingTime,
            webhook_processing_time: signal.processingTime,
            webhookProcessingTime: signal.processingTime,
            errorMessage: signal.errorMessage,
            error_message: signal.errorMessage,
            accountBalance: signal.accountBalance,
            createdAt: signal.timestamp,
            created_at: signal.timestamp
          };
          
          // Add to the beginning of the signals list for real-time display
          setSignals(prev => [newSignal, ...prev.slice(0, 99)]);
          
          // Invalidate queries to keep data consistent
          queryClient.invalidateQueries({ queryKey: ['/api/webhook-signals/historical'] });
        }
      });
      
      return unsubscribe;
    }, [subscribe, queryClient]);

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <p className="text-sm text-muted-foreground">
              Historical marketplace signals (Admin View)
            </p>
            {signals.length > 0 && (
              <Badge variant="outline" className="text-xs">
                Showing: {signals.length}
              </Badge>
            )}
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              className="px-3 py-1 text-xs border rounded disabled:opacity-50 hover:bg-muted"
            >
              Previous
            </button>
            <span className="text-xs text-muted-foreground px-2">Page {page}</span>
            <button
              onClick={() => setPage(page + 1)}
              disabled={signals.length < 100}
              className="px-3 py-1 text-xs border rounded disabled:opacity-50 hover:bg-muted"
            >
              Next
            </button>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="recent">All Signals</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>

          <TabsContent value="recent" className="mt-4">
            {isLoading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="border rounded-lg p-4 animate-pulse">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center space-x-3">
                        <div className="h-6 w-16 bg-muted rounded"></div>
                        <div className="h-4 w-24 bg-muted rounded"></div>
                      </div>
                      <div className="h-4 w-20 bg-muted rounded"></div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="h-3 w-16 bg-muted rounded"></div>
                      <div className="h-3 w-20 bg-muted rounded"></div>
                    </div>
                  </div>
                ))}
              </div>
            ) : signals.length === 0 ? (
              <div className="bg-muted/20 rounded-lg p-8 text-center">
                <TrendingUp className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
                <p className="text-muted-foreground">No historical signals found</p>
                <p className="text-xs text-muted-foreground mt-1">All webhook signals will appear here</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Column Headers */}
                <div className="border-b pb-2 mb-4">
                  <div className="flex items-center text-sm font-semibold text-muted-foreground w-full min-w-0">
                    <div className="flex items-center space-x-4 flex-1 min-w-0 overflow-hidden">
                      <span className="w-16 flex-shrink-0">Action</span>
                      <span className="w-20 flex-shrink-0">Pair</span>
                      <span className="w-16 flex-shrink-0">Bot</span>
                      <span className="w-20 flex-shrink-0">Price</span>
                      <span className="w-16 flex-shrink-0">Time</span>
                      <span className="w-16 flex-shrink-0 hidden lg:block">Speed</span>
                      <span className="w-20 flex-shrink-0 hidden xl:block">Strategy</span>
                      <span className="w-20 flex-shrink-0">Type</span>
                    </div>
                    
                    <div className="flex items-center space-x-4 flex-shrink-0">
                      <span className="w-20 flex-shrink-0">Status</span>
                      <span className="w-24 flex-shrink-0 hidden md:block">Timestamp</span>
                      <span className="w-16 flex-shrink-0">Errors</span>
                    </div>
                  </div>
                </div>
                
                {/* Signals List */}
                <div className="space-y-3 max-h-80 overflow-y-auto overflow-x-hidden">
                  {signals.map((signal, index) => {
                    const msg = signal.message?.toLowerCase() || '';
                    const action = signal.action?.toLowerCase() || '';
                    const isEntry = msg.includes('entry') || msg.includes('enter') || action === 'buy';
                    const isExit = msg.includes('exit') || msg.includes('close') || action === 'sell';
                    
                    return (
                      <div key={signal.id || index} className="border rounded-lg p-4 hover:bg-muted/20 transition-colors">
                        <div className="flex items-center text-sm w-full min-w-0">
                          <div className="flex items-center space-x-4 flex-1 min-w-0 overflow-hidden">
                            <div className="w-16 flex-shrink-0">
                              <Badge variant={isEntry ? 'default' : 'secondary'} className={`px-2 py-1 text-xs ${
                                isEntry ? 'bg-green-600 text-white' : isExit ? 'bg-red-600 text-white' : ''
                              }`}>
                                {signal.action || 'SIGNAL'}
                              </Badge>
                            </div>
                            <span className="w-20 font-semibold flex-shrink-0">{signal.pair || 'Unknown'}</span>
                            <span className="w-16 text-muted-foreground flex-shrink-0">#{signal.botId || signal.bot_id}</span>
                            <span className="w-20 text-muted-foreground flex-shrink-0">
                              {signal.price ? `$${Number(signal.price).toLocaleString()}` : 'Market'}
                            </span>
                            <span className="w-16 text-muted-foreground uppercase font-medium flex-shrink-0">
                              {signal.interval || signal.timeframe || 'N/A'}
                            </span>
                            <span className="w-16 text-muted-foreground hidden lg:block flex-shrink-0">
                              {signal.timeToComplete ? `${signal.timeToComplete}ms` : 
                               signal.webhookProcessingTime ? `${signal.webhookProcessingTime}ms` : 
                               signal.timeToExecute ? `${signal.timeToExecute}ms` : 'N/A'}
                            </span>
                            <span className="w-20 text-muted-foreground capitalize hidden xl:block flex-shrink-0">
                              {signal.strategy || 'Unknown'}
                            </span>
                            <span className={`w-20 font-medium flex-shrink-0 ${
                              isEntry ? 'text-green-600' : isExit ? 'text-red-600' : 'text-gray-600'
                            }`}>
                              {(() => {
                                if (msg.includes('entry') || msg.includes('enter') || action === 'buy') {
                                  return 'Entry';
                                } else if (msg.includes('exit') || msg.includes('close') || action === 'sell') {
                                  return 'Exit';
                                } else if (msg.includes('stop') || msg.includes('sl')) {
                                  return 'SL';
                                } else if (msg.includes('take profit') || msg.includes('tp')) {
                                  return 'TP';
                                } else if (msg.includes('trigger')) {
                                  return action === 'buy' ? 'Entry Trigger' : 'Exit Trigger';
                                } else {
                                  return action === 'buy' ? 'Buy' : action === 'sell' ? 'Sell' : 'Unknown';
                                }
                              })()}
                            </span>
                          </div>
                          
                          <div className="flex items-center space-x-4 flex-shrink-0">
                            <span className={`w-20 font-medium text-xs flex-shrink-0 ${
                              signal.status === 'success' ? 'text-green-600' : 
                              signal.status === 'pending' ? 'text-yellow-600' : 
                              'text-blue-600'
                            }`}>
                              {signal.status === 'success' ? 'Executed' : 
                               signal.status === 'pending' ? 'Pending' : 'Received'}
                            </span>
                            <span className="w-24 text-muted-foreground text-xs hidden md:block flex-shrink-0">
                              {signal.createdAt || signal.created_at ? formatTimestampToPacific(signal.createdAt || signal.created_at) : 'Unknown time'}
                            </span>
                            <div className="w-16 text-right flex-shrink-0">
                              {signal.errorMessage || signal.error_message || signal.processingError || signal.executionError ? (
                                <span className="text-red-600 font-medium text-xs bg-red-50 px-1 py-0.5 rounded">
                                  Error
                                </span>
                              ) : (
                                <span className="text-muted-foreground text-xs">N/A</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="analytics" className="mt-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Card className="p-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-primary">{signals.length}</div>
                  <div className="text-xs text-muted-foreground">Total Signals</div>
                </div>
              </Card>
              <Card className="p-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {signals.filter(s => s.status === 'success').length}
                  </div>
                  <div className="text-xs text-muted-foreground">Executed</div>
                </div>
              </Card>
              <Card className="p-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-yellow-600">
                    {signals.filter(s => s.status === 'pending').length}
                  </div>
                  <div className="text-xs text-muted-foreground">Pending</div>
                </div>
              </Card>
              <Card className="p-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-red-600">
                    {signals.filter(s => s.errorMessage).length}
                  </div>
                  <div className="text-xs text-muted-foreground">Errors</div>
                </div>
              </Card>
            </div>
            
            <div className="mt-6">
              <h4 className="text-sm font-medium mb-3">Recent Activity Summary</h4>
              <div className="text-xs text-muted-foreground space-y-1">
                <p>• Most recent signal: {signals.length > 0 ? formatTimestampToPacific(signals[0]?.createdAt || signals[0]?.created_at) : 'None'}</p>
                <p>• Active trading pairs: {new Set(signals.map(s => s.pair)).size}</p>
                <p>• Unique bots: {new Set(signals.map(s => s.botId || s.bot_id)).size}</p>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    );
  };

  // Create WebhookSignalsDisplay component
  const WebhookSignalsDisplay = () => {
    const [activeTab, setActiveTab] = useState("recent");
    const [signals, setSignals] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
      if (!signalsLoading && recentSignals && Array.isArray(recentSignals)) {
        setSignals(recentSignals.slice(0, 10));
        setIsLoading(false);
      }
    }, [recentSignals, signalsLoading]);



    const getStatusColor = (signal: any) => {
      if (signal.exchangeConfirmed) return 'text-green-600';
      if (signal.apiSignalSent) return 'text-yellow-600';
      return 'text-blue-600';
    };

    const getStatusText = (signal: any) => {
      if (signal.exchangeConfirmed) return 'Executed';
      if (signal.apiSignalSent) return 'Pending';
      return 'Received';
    };

    if (isLoading) {
      return (
        <div className="flex items-center justify-center p-8">
          <Loader2 className="h-6 w-6 animate-spin mr-2" />
          <span className="text-muted-foreground">Loading signals...</span>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {/* Tab Navigation */}
        <div className="flex space-x-1 p-1 bg-muted rounded-lg">
          <button
            onClick={() => setActiveTab("recent")}
            className={`flex-1 py-2 px-3 rounded-md text-sm font-medium transition-colors ${
              activeTab === "recent"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Recent Signals
          </button>
          <button
            onClick={() => setActiveTab("performance")}
            className={`flex-1 py-2 px-3 rounded-md text-sm font-medium transition-colors ${
              activeTab === "performance"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Performance
          </button>
        </div>

        {/* Content Area */}
        {activeTab === "recent" && (
          <div className="space-y-3">
            {signals.length === 0 ? (
              <div className="text-center py-8">
                <ChartBar className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                <p className="text-muted-foreground">No recent signals found</p>
              </div>
            ) : (
              signals.map((signal: any) => (
                <div key={signal.id} className="border rounded-lg p-4 hover:bg-muted/50 transition-colors">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-3">
                      <Badge variant={signal.action === 'BUY' ? 'default' : 'secondary'} className="px-2 py-1">
                        {signal.action}
                      </Badge>
                      <div>
                        <div className="font-semibold text-sm">{signal.formattedPair || signal.pair}</div>
                        <div className="text-xs text-muted-foreground">
                          {signal.botName || `Bot ${signal.botId}`}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`text-xs font-medium ${getStatusColor(signal)}`}>
                        {getStatusText(signal)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {formatTimestampToPacific(signal.createdAt)}
                      </div>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <span className="text-muted-foreground">Price: </span>
                      <span className="font-medium">
                        {signal.price ? `$${Number(signal.price).toLocaleString()}` : 'Market'}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Source: </span>
                      <span className="font-medium capitalize">{signal.source || 'TradingView'}</span>
                    </div>
                  </div>
                  
                  {signal.strategy && (
                    <div className="mt-2 text-xs">
                      <span className="text-muted-foreground">Strategy: </span>
                      <span className="font-medium capitalize">{signal.strategy}</span>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === "performance" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-muted/50 rounded-lg p-4">
                <div className="text-sm text-muted-foreground">Total Signals</div>
                <div className="text-2xl font-bold">{signals.length}</div>
              </div>
              <div className="bg-muted/50 rounded-lg p-4">
                <div className="text-sm text-muted-foreground">Success Rate</div>
                <div className="text-2xl font-bold text-green-600">
                  {signals.length > 0 
                    ? Math.round((signals.filter(s => s.exchangeConfirmed).length / signals.length) * 100)
                    : 0}%
                </div>
              </div>
            </div>
            
            <div className="bg-muted/50 rounded-lg p-4">
              <div className="text-sm text-muted-foreground mb-2">Signal Distribution</div>
              <div className="space-y-2">
                {Object.entries(
                  signals.reduce((acc: any, signal: any) => {
                    const pair = signal.formattedPair || signal.pair || 'Unknown';
                    acc[pair] = (acc[pair] || 0) + 1;
                    return acc;
                  }, {})
                ).map(([pair, count]) => (
                  <div key={pair} className="flex justify-between text-sm">
                    <span>{pair}</span>
                    <span className="font-medium">{count as number}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  // Check onboarding status - Admin users should skip onboarding
  useEffect(() => {
    if (!user) return;
    
    const onboardingCompleted = localStorage.getItem("botli_onboarding_completed");
    const isUserAdmin = user.isAdmin || 
      user.membershipTier === 'admin' || 
      false; // No hardcoded admin bypasses
    
    // Admin users always have completed onboarding
    if (isUserAdmin) {
      setHasCompletedOnboarding(true);
      localStorage.setItem("botli_onboarding_completed", "true");
    } else {
      setHasCompletedOnboarding(!!onboardingCompleted);
    }
  }, [user]);

  const handleOnboardingComplete = () => {
    localStorage.setItem("botli_onboarding_completed", "true");
    setHasCompletedOnboarding(true);
  };

  const handleLogout = async () => {
    try {
      await logoutMutation.mutateAsync();
      window.location.href = "/auth";
    } catch (error) {
      console.error("Logout error:", error);
      window.location.href = "/auth";
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        {/* Mobile Header */}
        <div className="lg:hidden flex h-16 items-center px-4 justify-between">
          <div className="flex items-center space-x-2">
            <Bot className="h-6 w-6 text-primary" />
            <span className="text-lg font-bold bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">Botli</span>
          </div>
          
          <div className="flex items-center space-x-2">
            <div className="text-right mr-2">
              <div className="text-xs font-medium">
                {liveBots.length} live bots
              </div>
              <div className="text-xs text-muted-foreground">
                {currentUser?.membershipTier === 'premium' ? 'Premium' : 'Free'}
              </div>
            </div>
            
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
              className="h-8 w-8 p-0"
            >
              {theme === "light" ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </Button>
            
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              disabled={logoutMutation.isPending}
              className="text-red-600 hover:text-red-700"
            >
              {logoutMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogOut className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>

        {/* Desktop Header */}
        <div className="hidden lg:flex container h-16 items-center py-4">
          <div className="mr-6 flex flex-col justify-center">
            <div className="flex items-center space-x-3">
              <Bot className="h-8 w-8 text-primary" />
              <span className="text-2xl font-bold bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">Botli</span>
            </div>
            <span className="text-sm text-muted-foreground mt-1">
              Copy, build, and run advanced strategies—automatically, all day, every day.
            </span>
          </div>
          <div className="flex-1 flex items-center justify-center gap-6">
            <div className="flex flex-col">
              <span className="text-xs font-medium text-muted-foreground">Portfolio Value</span>
              <div className="flex items-baseline">
                <span className="text-lg font-bold">
                  {liveBotsLoading ? '...' : `$${totalPortfolioValue.toFixed(2)}`}
                </span>
              </div>
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-medium text-muted-foreground">24h Performance</span>
              <div className="flex items-baseline">
                <span className="text-lg font-bold text-muted-foreground">
                  {liveBots.length > 0 ? 'Live tracking' : 'No data yet'}
                </span>
              </div>
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-medium text-muted-foreground">Live Bots</span>
              <div className="flex items-baseline">
                <span className="text-lg font-bold">
                  {liveBotsLoading ? '...' : liveBots.length}
                </span>
                <span className="ml-1 text-xs">of {(liveBotsData as any[])?.length ?? 0}</span>
              </div>
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-medium text-muted-foreground">Total Net Profit</span>
              <div className="flex items-baseline">
                <span className="text-lg font-bold text-muted-foreground">
                  {liveBots.length > 0 ? 'Live tracking' : 'No data yet'}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            >
              {theme === "light" ? (
                <Moon className="h-5 w-5" />
              ) : (
                <Sun className="h-5 w-5" />
              )}
              <span className="sr-only">Toggle theme</span>
            </Button>
            <Button
              variant="ghost"
              onClick={handleLogout}
              disabled={logoutMutation.isPending}
            >
              {logoutMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Logout
            </Button>
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        <Tabs value={selectedTab} defaultValue="dashboard" className="flex flex-1" onValueChange={setSelectedTab}>
          {/* Desktop Sidebar */}
          <div className="hidden lg:flex fixed left-0 w-48 bg-card/30 backdrop-blur-sm border-r border-border/50 h-[calc(100vh-3.5rem)]">
            <TabsList className="flex flex-col h-full justify-start items-stretch p-4 pt-8 space-y-1 overflow-y-auto">
              {/* Dashboard Tab - Always first for all users */}
              <TabsTrigger value="dashboard" className="justify-start text-base">
                <BarChart3 className="mr-2 h-4 w-4" />
                Dashboard
              </TabsTrigger>

              <TabsTrigger value="marketplace" className="justify-start text-base">
                <Store className="mr-2 h-4 w-4" />
                Marketplace
              </TabsTrigger>

              <TabsTrigger value="tradingview-connect" className="justify-start text-base">
                <Target className="mr-2 h-4 w-4" />
                Strategy Creator
              </TabsTrigger>
              
              <TabsTrigger value="things-to-know" className="justify-start text-base">
                <BookOpen className="mr-2 h-4 w-4" />
                Learn
              </TabsTrigger>

              <TabsTrigger value="onboarding" className="justify-start text-base">
                <Footprints className="mr-2 h-4 w-4" />
                Onboarding Guide
              </TabsTrigger>

              {/* Admin Section - Only visible for admin users */}
              {(isAdmin || currentUser.membershipTier === 'support') && (
                <>
                  <div className="flex-1 min-h-[0.5rem] border-t border-border/50 my-3"></div>
                  <TabsTrigger value="marketplace-monitor" className="justify-start text-base">
                    <ShieldCheck className="mr-2 h-4 w-4" />
                    Marketplace Monitor
                  </TabsTrigger>
                  {isAdmin && (
                    <TabsTrigger value="admin" className="justify-start text-base">
                      <SettingsIcon className="mr-2 h-4 w-4" />
                      Admin Portal
                    </TabsTrigger>
                  )}
                </>
              )}

              <div className="flex-1 min-h-[0.5rem] border-t border-border/50 my-2"></div>

              <TabsTrigger value="settings" className="justify-start text-sm text-muted-foreground">
                Settings
              </TabsTrigger>
              <TabsTrigger value="referral" className="justify-start text-sm text-muted-foreground">
                Referral Bonus
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Mobile Bottom Navigation */}
          <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-card/95 backdrop-blur-sm border-t border-border/50 z-50">
            <TabsList className="flex w-full h-16 bg-transparent rounded-none p-1 justify-around">
              <TabsTrigger value="dashboard" className="flex-1 flex flex-col items-center justify-center h-full text-xs">
                <BarChart3 className="h-4 w-4 mb-1" />
                Dashboard
              </TabsTrigger>
              <TabsTrigger value="marketplace" className="flex-1 flex flex-col items-center justify-center h-full text-xs">
                <Bot className="h-4 w-4 mb-1" />
                Bots
              </TabsTrigger>
              <TabsTrigger value="tradingview-connect" className="flex-1 flex flex-col items-center justify-center h-full text-xs">
                <ChartBar className="h-4 w-4 mb-1" />
                Create
              </TabsTrigger>
              <TabsTrigger value="things-to-know" className="flex-1 flex flex-col items-center justify-center h-full text-xs">
                <BookOpen className="h-4 w-4 mb-1" />
                Learn
              </TabsTrigger>
              <TabsTrigger value="settings" className="flex-1 flex flex-col items-center justify-center h-full text-xs">
                <ShieldCheck className="h-4 w-4 mb-1" />
                Settings
              </TabsTrigger>
            </TabsList>
          </div>

          <div className="lg:ml-48 flex-1 overflow-y-auto pb-20 lg:pb-0">
            <TabsContent value="dashboard" className="m-0 pt-4 lg:pt-8 px-4 lg:px-8 min-h-full">
              <div className="space-y-8">

                  {/* Performance Overview Section */}
                  <Card className="hover:shadow-md transition-shadow">
                    <CardHeader className="pb-4">
                      <CardTitle className="text-lg flex items-center text-foreground">
                        <TrendingUp className="h-5 w-5 mr-2 text-primary" />
                        Total Performance Overview
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="grid gap-4 md:grid-cols-3">
                        <div className="flex justify-between items-center p-3 bg-muted/30 rounded-lg">
                          <div>
                            <p className="text-sm font-medium">24h P&L</p>
                            <p className="text-xs text-muted-foreground">All bots combined</p>
                          </div>
                          <div className="text-right">
                            <p className="text-lg font-bold text-muted-foreground">$0.00</p>
                            <p className="text-xs text-muted-foreground">0.00%</p>
                          </div>
                        </div>
                        
                        <div className="flex justify-between items-center p-3 bg-muted/30 rounded-lg">
                          <div>
                            <p className="text-sm font-medium">Total Trades</p>
                            <p className="text-xs text-muted-foreground">Across all bots</p>
                          </div>
                          <div className="text-right">
                            <p className="text-lg font-bold">0</p>
                            <p className="text-xs text-muted-foreground">No trades yet</p>
                          </div>
                        </div>

                        <div className="flex justify-between items-center p-3 bg-muted/30 rounded-lg">
                          <div>
                            <p className="text-sm font-medium">Win Rate</p>
                            <p className="text-xs text-muted-foreground">Portfolio average</p>
                          </div>
                          <div className="text-right">
                            <p className="text-lg font-bold">--</p>
                            <p className="text-xs text-muted-foreground">No data</p>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Bot Management Cards - Stacked Layout */}
                  <div className="space-y-6">
                    {/* Live Trading Bots Card */}
                    <MyActiveBotsCard />

                    {/* Inactive Strategies Card */}
                    <InactiveBotsCard />
                  </div>



                  {/* Recent Webhook Signals - Full Width at Bottom */}
                  <WebhookSignalsCard />
                </div>
            </TabsContent>

            <TabsContent value="marketplace" className="m-0 pt-4 lg:pt-8 px-4 lg:px-0 min-h-full">
              <Marketplace />
            </TabsContent>

            <TabsContent value="tradingview-connect" className="m-0 pt-4 lg:pt-8 px-4 lg:px-0 min-h-full">
              <TradingViewConnect />
            </TabsContent>

            <TabsContent value="things-to-know" className="m-0 pt-4 lg:pt-8 px-4 lg:px-0 min-h-full">
              <Education />
            </TabsContent>

            <TabsContent value="onboarding" className="m-0 pt-4 lg:pt-8 px-4 lg:px-0 min-h-full">
              <OnboardingFlow />
            </TabsContent>

            {/* Admin Portal Tab Content */}
            {isAdmin && (
              <TabsContent value="admin" className="m-0 pt-4 lg:pt-8 px-4 lg:px-0 min-h-full">
                <AdminPortal />
              </TabsContent>
            )}

            {(isAdmin || currentUser.membershipTier === 'support') && (
              <TabsContent value="marketplace-monitor" className="m-0 pt-4 lg:pt-8 px-4 lg:px-2 min-h-full">
                <div className="w-full lg:max-w-[85%] mx-auto space-y-6">
                  <div className="mb-6">
                    <h2 className="text-2xl font-bold text-foreground mb-2">Marketplace Monitor</h2>
                    <p className="text-muted-foreground">Monitor all marketplace bot activity and signals</p>
                  </div>
                  
                  <div className="grid gap-6">
                    {/* Marketplace Bots Section */}
                    <Card className="hover:shadow-md transition-shadow w-full max-w-none overflow-hidden">
                      <CardHeader className="pb-4">
                        <CardTitle className="text-xl flex items-center text-foreground">
                          <Bot className="h-6 w-6 mr-2 text-primary" />
                          All Marketplace Bots
                        </CardTitle>
                        <p className="text-sm text-muted-foreground">Monitor all published marketplace bots and their activity</p>
                      </CardHeader>
                      <CardContent className="pt-0 overflow-hidden">
                        <MarketplaceBotsCard />
                      </CardContent>
                    </Card>

                    {/* Marketplace Webhook Signals */}
                    <Card className="hover:shadow-md transition-shadow w-full max-w-none overflow-hidden">
                      <CardHeader className="pb-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <CardTitle className="text-xl flex items-center text-foreground">
                              <TrendingUp className="h-6 w-6 mr-2 text-primary" />
                              Marketplace Signal Activity
                            </CardTitle>
                            <p className="text-sm text-muted-foreground">Real-time monitoring of all marketplace bot signals</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge className="bg-blue-600">Live Data</Badge>
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="text-xs"
                              onClick={() => navigate("/historical-signals")}
                            >
                              <ExternalLink className="h-3 w-3 mr-1" />
                              View All Signals
                            </Button>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-0 overflow-hidden">
                        {/* Admin Webhook Signals with Historical Data */}
                        <AdminWebhookSignalsComponent />
                      </CardContent>
                    </Card>
                  </div>
                </div>
              </TabsContent>
            )}

            <TabsContent value="settings" className="m-0 pt-4 lg:pt-8 px-4 lg:px-0 min-h-full">
              <SettingsComponent />
            </TabsContent>

            <TabsContent value="referral" className="m-0 pt-4 lg:pt-8 px-4 lg:px-0 min-h-full">
              <div className="container mx-auto p-6">
                <h2 className="text-2xl font-bold mb-6">Referral Bonus Program</h2>
                <Card className="p-6">
                  <CardContent>
                    <p className="text-muted-foreground mb-4">
                      Earn rewards by referring new users to Botli. Coming soon!
                    </p>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </div>
        </Tabs>
      </div>
    </div>
  );
}