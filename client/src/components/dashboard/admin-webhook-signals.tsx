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

interface WebhookSignal {
  id: string;
  created_at: string;
  bot_id: number;
  user_id: number;
  source: string;
  pair: string;
  action: string;
  price: number;
  status: string;
  message: string;
  strategy: string;
  interval: string;
  webhook_received: boolean;
  webhook_received_at: string;
  bot_name?: string;
  error_message?: string | null;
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
  errorMessage?: string;
}

export function AdminWebhookSignalsComponent() {
  const queryClient = useQueryClient();
  const { subscribe } = useWebSocket();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const signalsPerPage = 10;

  // Get user timezone preference
  const { data: user } = useQuery({
    queryKey: ['/api/user'],
  });
  const userTimezone = (user as any)?.timezone || 'UTC';

  // Fetch historical webhook signals for admin view
  const { data: signalsData, isLoading, error } = useQuery({
    queryKey: ['/api/webhook-signals/historical'],
    refetchInterval: 10000, // Refresh every 10 seconds
    staleTime: 5000,
    retry: 2,
    queryFn: async () => {
      console.log('Fetching historical webhook signals for admin view');
      
      const authToken = sessionStorage.getItem('authToken') || localStorage.getItem('authToken');
      
      const headers: Record<string, string> = {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache'
      };
      
      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
      }
      
      const response = await fetch('/api/webhook-signals/historical?limit=100', {
        credentials: 'include',
        headers
      });
      
      if (!response.ok) {
        throw new Error(`Failed to fetch signals: ${response.status}`);
      }
      
      const data = await response.json();
      console.log('Historical signals loaded:', data.signals?.length || 0, 'signals');
      return data;
    }
  });

  const [liveSignals, setLiveSignals] = useState<SignalViewModel[]>([]);

  // Transform signals data for display
  useEffect(() => {
    if (signalsData?.signals) {
      const transformedSignals = signalsData.signals.map((signal: any) => ({
        id: signal.id,
        timestamp: signal.timestamp || signal.created_at,
        botId: signal.botId || signal.bot_id,
        botName: signal.botName || signal.bot_name || `Bot #${signal.botId || signal.bot_id}`,
        pair: signal.pair,
        direction: signal.direction || signal.action,
        status: signal.status,
        price: signal.price,
        strategy: signal.strategy,
        interval: signal.interval,
        source: signal.source,
        errorMessage: signal.errorMessage || signal.error_message,
      }));
      
      setLiveSignals(transformedSignals);
    }
  }, [signalsData]);

  // WebSocket subscription for real-time updates
  useEffect(() => {
    const unsubscribe = subscribe((message: any) => {
      if (message.type === 'signal' && message.signal) {
        const signal = message.signal;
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
          errorMessage: signal.errorMessage,
        };
        
        setLiveSignals(prev => [newSignal, ...prev.slice(0, 99)]);
        queryClient.invalidateQueries({ queryKey: ['/api/webhook-signals/historical'] });
      }
    });
    
    return unsubscribe;
  }, [queryClient, subscribe]);

  // Apply filters
  const filteredSignals = liveSignals.filter(signal => {
    const matchesSearch = !searchTerm || 
      signal.pair.toLowerCase().includes(searchTerm.toLowerCase()) ||
      signal.botName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      signal.direction.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === "all" || signal.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // Pagination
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
      <div className="flex items-center justify-center py-8">
        <LoadingSpinner />
        <span className="ml-2 text-sm text-muted-foreground">Loading marketplace signals...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-8">
        <AlertCircle className="w-8 h-8 text-red-500 mx-auto mb-2" />
        <p className="text-sm text-muted-foreground">Failed to load signals</p>
        <Button 
          variant="outline" 
          size="sm" 
          onClick={() => queryClient.invalidateQueries({ queryKey: ['/api/webhook-signals/historical'] })}
          className="mt-2"
        >
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
          <Input
            placeholder="Search by pair, bot, or action..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[150px]">
            <Filter className="w-4 h-4 mr-2" />
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="executed">Executed</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="failed">Failed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-4 gap-4 mb-4">
        <div className="text-center">
          <div className="text-sm text-muted-foreground">Total</div>
          <div className="text-lg font-semibold">{filteredSignals.length}</div>
        </div>
        <div className="text-center">
          <div className="text-sm text-muted-foreground">Executed</div>
          <div className="text-lg font-semibold text-green-600">
            {filteredSignals.filter(s => s.status === 'executed').length}
          </div>
        </div>
        <div className="text-center">
          <div className="text-sm text-muted-foreground">Pending</div>
          <div className="text-lg font-semibold text-yellow-600">
            {filteredSignals.filter(s => s.status === 'pending').length}
          </div>
        </div>
        <div className="text-center">
          <div className="text-sm text-muted-foreground">Failed</div>
          <div className="text-lg font-semibold text-red-600">
            {filteredSignals.filter(s => s.status === 'failed').length}
          </div>
        </div>
      </div>

      {/* Signals List */}
      {paginatedSignals.length === 0 ? (
        <div className="text-center py-8">
          <BellRing className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">
            {searchTerm || statusFilter !== "all" ? "No signals match your filters" : "No recent signals found"}
          </p>
          {(searchTerm || statusFilter !== "all") && (
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => {
                setSearchTerm("");
                setStatusFilter("all");
              }}
              className="mt-2"
            >
              Clear Filters
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {paginatedSignals.map((signal) => (
            <div key={signal.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors">
              <div className="flex items-center space-x-4 flex-1">
                <div className="flex items-center space-x-2">
                  {getDirectionIcon(signal.direction)}
                  <div>
                    <div className="font-medium text-sm">{signal.pair}</div>
                    <div className="text-xs text-muted-foreground capitalize">{signal.direction}</div>
                  </div>
                </div>
                
                <div className="flex-1">
                  <div className="font-medium text-sm">{signal.botName}</div>
                  <div className="text-xs text-muted-foreground">{signal.strategy} • {signal.interval}</div>
                </div>
                
                <div className="text-right">
                  <Badge variant={getStatusBadgeVariant(signal.status)} className="text-xs">
                    {signal.status}
                  </Badge>
                  <div className="text-xs text-muted-foreground mt-1">
                    {formatDistanceToNow(new Date(signal.timestamp), { addSuffix: true })}
                  </div>
                </div>
              </div>
              
              {signal.errorMessage && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger>
                      <AlertCircle className="w-4 h-4 text-red-500 ml-2" />
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="max-w-xs">{signal.errorMessage}</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {startIndex + 1}-{Math.min(startIndex + signalsPerPage, filteredSignals.length)} of {filteredSignals.length}
          </p>
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </Button>
            <span className="text-sm">
              Page {currentPage} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}