import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { BellRing, Activity, Search, Filter, ExternalLink, TrendingUp, TrendingDown, Clock, Bot, AlertCircle, ChevronLeft, ChevronRight } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { useWebSocket } from '../websocket-provider';

import { formatDistanceToNow } from 'date-fns';
import { formatTimestampInTimezone } from "@shared/timezone-utils";
import { useBotManagement } from "@/hooks/use-bot-management";

interface WebhookSignal {
  id: string;
  createdAt: string;
  botId: number;
  userId: number;
  source: string;
  pair: string;
  formattedPair?: string;
  action: string;
  price: number;
  status: string;
  message: string;
  strategy: string;
  interval: string;
  webhookReceived: boolean;
  webhookReceivedAt: string;
  webhookProcessingTime?: number;
  apiSignalSent: boolean;
  apiSignalSentAt: string | null;
  apiSignalTime?: number | null;
  exchangeConfirmed: boolean;
  exchangeConfirmedAt: string | null;
  exchangeResponseTime?: number | null;
  timeToSend?: number;
  timeToExecute?: number | null;
  timeToComplete?: number | null;
  accountBalance: string | null;
  botName?: string;
  detectionMethod?: string;
  confidence?: number;
  signalProcessed?: boolean;
  signalProcessedAt?: string | null;
  signalProcessingTime?: number | null;
  errorMessage?: string | null;
}

interface SignalViewModel {
  id: string;
  timestamp: string;
  botId: number;
  botName: string;
  pair: string;
  direction: string;
  status: string;
  price?: number;
  strategy?: string;
  interval?: string;
  source?: string;
  processingTime?: number;
  errorMessage?: string;
  accountBalance?: string;
}

export function WebhookSignalsCard() {
  const queryClient = useQueryClient();
  const { subscribe } = useWebSocket();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const signalsPerPage = 3; // Further reduced for faster rendering

  // Get user timezone preference
  const { data: user } = useQuery({
    queryKey: ['/api/user'],
  });
  const userTimezone = (user as any)?.timezone || 'UTC';
  
  console.log('WebhookSignalsCard - User timezone:', userTimezone, 'User object:', user);
  
  // Fetch user's bots using unified hook
  const { bots: userBots = [] } = useBotManagement();

  const { data: signalsData, isLoading } = useQuery({
    queryKey: ['/api/webhook-signals'],
    refetchInterval: 3000, // Refresh every 3 seconds for real-time updates
    staleTime: 0, // Always consider data stale to force fresh fetches
    gcTime: 1000 * 60 * 5, // Keep in cache for 5 minutes
    retry: (failureCount, error: any) => {
      // Don't retry on authentication errors
      if (error?.message?.includes('Authentication required')) {
        console.log('Webhook signals authentication error, not retrying');
        return false;
      }
      return failureCount < 2;
    },
    queryFn: async () => {
      console.log('Fetching webhook signals with authenticated request');
      
      // Get auth token for API authentication (same pattern as auth hook)
      const authToken = sessionStorage.getItem('authToken') || localStorage.getItem('authToken');
      
      const headers: Record<string, string> = {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache'
      };
      
      // Add Authorization header if token is available
      if (authToken) {
        console.log('Using auth token for webhook signals request');
        headers['Authorization'] = `Bearer ${authToken}`;
      } else {
        console.log('No auth token found for webhook signals request');
      }
      
      const response = await fetch('/api/webhook-signals', {
        credentials: 'include',
        headers
      });
      
      console.log('Webhook signals API response:', response.status, response.statusText);
      
      if (!response.ok) {
        if (response.status === 401) {
          console.log('Webhook signals query: Authentication failed');
          throw new Error('Authentication required');
        }
        throw new Error(`Failed to fetch webhook signals: ${response.status}`);
      }
      
      const data = await response.json();
      console.log('Webhook signals data loaded:', data.signals?.length || 0, 'signals');
      return data;
    }
  });

  const [liveSignals, setLiveSignals] = useState<SignalViewModel[]>([]);

  // Debug webhook signal processing
  console.log('WebhookSignalsCard Debug:', {
    userBots: userBots?.map((bot: any) => ({ id: bot.id, name: bot.name })),
    signalsData: signalsData?.signals?.slice(0, 3),
    liveSignalsCount: liveSignals.length
  });

  // Transform and filter signals for user's bots only
  useEffect(() => {
    if (signalsData?.signals && userBots && userBots.length > 0) {
      const userBotIds = userBots.map((bot: any) => bot.id);
      
      console.log('WebhookSignalsCard - Processing signals:', {
        totalSignals: signalsData.signals.length,
        userBotIds,
        latestSignalId: signalsData.signals[0]?.id,
        latestSignalBotId: signalsData.signals[0]?.botId
      });
      
      const transformedSignals = signalsData.signals
        .filter((signal: WebhookSignal) => userBotIds.includes(signal.botId))
        .map((signal: WebhookSignal) => ({
          id: signal.id,
          timestamp: signal.timestamp || signal.createdAt,
          botId: signal.botId,
          botName: signal.botName || `Bot ${signal.botId}`,
          pair: signal.pair || signal.formattedPair,
          direction: signal.direction || signal.action,
          status: signal.status,
          price: signal.price,
          strategy: signal.strategy,
          interval: signal.interval,
          source: signal.source,
          processingTime: signal.signalProcessingTime,
          errorMessage: signal.errorMessage,
          accountBalance: signal.accountBalance,
        }));
      
      console.log('WebhookSignalsCard - Filtered signals:', transformedSignals.slice(0, 3));
      setLiveSignals(transformedSignals.slice(0, 20)); // Reduced to 20 for faster loading
    } else {
      console.log('WebhookSignalsCard - No signals or bots:', { 
        hasSignals: !!signalsData?.signals, 
        hasBots: userBots?.length > 0 
      });
      setLiveSignals([]);
    }
  }, [signalsData, userBots]);

  // Use unified WebSocket connection for real-time signals
  
  useEffect(() => {
    if (!userBots || userBots.length === 0) {
      return; // Don't subscribe if no bots
    }

    const userBotIds = userBots.map((bot: any) => bot.id);
    
    const unsubscribe = subscribe((message: any) => {
      if (message.type === 'signal' && message.signal) {
        const signal = message.signal;
        
        // Check if this signal belongs to user's bots
        if (userBotIds.includes(signal.botId)) {
          const newSignal: SignalViewModel = {
            id: signal.id,
            timestamp: signal.timestamp,
            botId: signal.botId,
            botName: signal.botName,
            pair: signal.pair,
            direction: signal.direction,
            status: signal.status,
            price: signal.price,
            strategy: signal.strategy,
            interval: signal.interval,
            source: signal.source,
            processingTime: signal.processingTime,
            errorMessage: signal.errorMessage,
            accountBalance: signal.accountBalance,
          };
          
          // Add to the beginning of the signals list
          setLiveSignals(prev => [newSignal, ...prev.slice(0, 19)]);
          
          // Also refresh the query data to ensure consistency
          queryClient.invalidateQueries({ queryKey: ['/api/webhook-signals'] });
        }
      }
    });
    
    return unsubscribe;
  }, [userBots, queryClient, subscribe]);

  // Apply filters
  const filteredSignals = liveSignals.filter(signal => {
    const matchesSearch = !searchTerm || 
      signal.pair.toLowerCase().includes(searchTerm.toLowerCase()) ||
      signal.botName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      signal.direction.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === "all" || signal.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // Pagination for dashboard view
  const totalPages = Math.ceil(filteredSignals.length / signalsPerPage);
  const startIndex = (currentPage - 1) * signalsPerPage;
  const paginatedSignals = filteredSignals.slice(startIndex, startIndex + signalsPerPage);

  const getStatusBadgeVariant = (status: string) => {
    switch (status.toLowerCase()) {
      case 'executed':
      case 'confirmed':
      case 'completed':
        return 'default';
      case 'pending':
      case 'processing':
        return 'secondary';
      case 'failed':
      case 'error':
      case 'expired':
        return 'destructive';
      case 'superseded':
        return 'outline';
      default:
        return 'secondary';
    }
  };

  const getDirectionIcon = (direction: string) => {
    return direction?.toLowerCase() === 'buy' ? 
      <TrendingUp className="w-4 h-4 text-green-600" /> : 
      <TrendingDown className="w-4 h-4 text-red-600" />;
  };

  if (isLoading) {
    return (
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BellRing className="w-5 h-5" />
            Recent Webhook Signals
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <LoadingSpinner />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <BellRing className="w-5 h-5" />
              Recent Webhook Signals
            </CardTitle>
            <CardDescription>
              Live trading signals from your active bots ({filteredSignals.length} total)
            </CardDescription>
          </div>
          <Link href="/historical-signals">
            <Button variant="outline" size="sm" className="flex items-center gap-2">
              <ExternalLink className="w-4 h-4" />
              View All
            </Button>
          </Link>
        </div>

        {/* Compact Search and Filter */}
        <div className="flex gap-2 pt-4">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input
                placeholder="Search signals..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 h-9"
              />
            </div>
          </div>
          
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[120px] h-9">
              <Filter className="w-4 h-4 mr-2" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="executed">Executed</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
              <SelectItem value="superseded">Superseded</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {filteredSignals.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground px-6">
            <Activity className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p className="text-lg font-medium">No signals found</p>
            <p className="text-sm">
              {searchTerm || statusFilter !== "all" 
                ? "Try adjusting your filters" 
                : "Waiting for trading signals from your bots"}
            </p>
          </div>
        ) : (
          <>
            {/* Compact Signal List */}
            <div className="px-6 space-y-3">
              {paginatedSignals.map((signal) => (
                <div key={signal.id} className="p-3 border rounded-lg hover:shadow-sm transition-shadow">
                  <div className="flex items-center justify-between">
                  {/* Left: Action & Pair */}
                  <div className="flex items-center gap-3">
                    {getDirectionIcon(signal.direction)}
                    <div>
                      <div className="font-medium text-sm">
                        {signal.direction?.toUpperCase()} {signal.pair}
                      </div>
                      <div className="text-xs text-muted-foreground flex items-center gap-2">
                        <Bot className="w-3 h-3" />
                        {signal.botName}
                        {signal.price && (
                          <>
                            <span>•</span>
                            <span className="font-mono">${signal.price.toFixed(4)}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Center: Status & Time */}
                  <div className="flex items-center gap-3">
                    {signal.errorMessage ? (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger>
                            <div>
                              <Badge variant="destructive" className="text-xs cursor-help">
                                error
                              </Badge>
                            </div>
                          </TooltipTrigger>
                          <TooltipContent className="max-w-sm">
                            <div>
                              <p className="font-semibold">Error Details:</p>
                              <p className="text-sm">{signal.errorMessage}</p>
                              <p className="text-xs opacity-70 mt-1">Signal ID: {signal.id}</p>
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    ) : (
                      <Badge variant={getStatusBadgeVariant(signal.status)} className="text-xs">
                        {signal.status}
                      </Badge>
                    )}
                    <div className="text-xs text-muted-foreground flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {(() => {
                        if (!signal.timestamp) return 'No timestamp';
                        const date = new Date(signal.timestamp);
                        if (isNaN(date.getTime())) return 'Invalid date';
                        return formatDistanceToNow(date, { addSuffix: true });
                      })()}
                      <span className="ml-2 opacity-70">
                        {(() => {
                          if (!signal.timestamp) return 'N/A';
                          const date = new Date(signal.timestamp);
                          if (isNaN(date.getTime())) return 'Invalid date';
                          return date.toLocaleString('en-US', {
                            timeZone: 'America/Los_Angeles',
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                            hour12: true,
                            timeZoneName: 'short'
                          });
                        })()}
                      </span>
                    </div>
                  </div>

                  {/* Right: Error/Success Indicator */}
                  <div className="flex items-center">
                    {signal.errorMessage ? (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger>
                            <div>
                              <AlertCircle className="w-4 h-4 text-red-500 cursor-help" />
                            </div>
                          </TooltipTrigger>
                          <TooltipContent className="max-w-sm">
                            <div>
                              <p className="font-semibold">Error Details:</p>
                              <p className="text-sm">{signal.errorMessage}</p>
                              <p className="text-xs opacity-70 mt-1">Signal ID: {signal.id}</p>
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    ) : signal.status === 'executed' ? (
                      <div className="w-2 h-2 bg-green-500 rounded-full" />
                    ) : signal.status === 'pending' ? (
                      <div className="w-2 h-2 bg-orange-500 rounded-full animate-pulse" />
                    ) : (
                      <div className="w-2 h-2 bg-gray-400 rounded-full" />
                    )}
                  </div>
                  </div>
                  
                  {/* Error Message Display */}
                  {signal.errorMessage && (
                    <div className="mt-2 p-2 bg-muted/50 border border-muted rounded text-xs text-muted-foreground">
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-3 h-3 flex-shrink-0 mt-0.5 text-red-500" />
                        <div className="flex-1 min-w-0">
                          <p className="text-foreground font-medium">Error:</p>
                          <p className="break-words">{signal.errorMessage}</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Compact Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-6 pt-4 border-t">
                <div className="text-sm text-muted-foreground">
                  {startIndex + 1}-{Math.min(startIndex + signalsPerPage, filteredSignals.length)} of {filteredSignals.length}
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                    disabled={currentPage === 1}
                    className="h-8 w-8 p-0"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="text-sm px-2">
                    {currentPage} / {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                    disabled={currentPage === totalPages}
                    className="h-8 w-8 p-0"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}