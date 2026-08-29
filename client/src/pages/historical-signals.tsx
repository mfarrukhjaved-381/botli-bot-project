import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { formatDistanceToNow } from 'date-fns';
import { Search, Filter, Activity, TrendingUp, TrendingDown, Clock, Bot, AlertCircle } from 'lucide-react';

interface HistoricalSignal {
  id: string;
  createdAt: string;
  botId: number;
  botName?: string;
  userId: number;
  source: string;
  pair: string;
  action: string;
  price: number;
  quantity?: number;
  status: string;
  strategy?: string;
  interval?: string;
  errorMessage?: string;
  webhookReceivedAt?: string;
  processingStartedAt?: string;
  responseTimestamp?: string;
  executionTimeMs?: number;
}

interface HistoricalSignalsResponse {
  signals: HistoricalSignal[];
  total: number;
  page: number;
  totalPages: number;
}

export default function HistoricalSignalsPage() {
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [pairFilter, setPairFilter] = useState('all');

  const { data, isLoading, error } = useQuery<HistoricalSignalsResponse>({
    queryKey: ['/api/webhook-signals/historical', page, searchTerm, statusFilter, actionFilter, pairFilter],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '50'
      });
      
      if (searchTerm) params.set('search', searchTerm);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (actionFilter !== 'all') params.set('action', actionFilter);
      if (pairFilter !== 'all') params.set('pair', pairFilter);
      
      const response = await fetch(`/api/webhook-signals/historical?${params}`);
      if (!response.ok) throw new Error('Failed to fetch historical signals');
      return response.json();
    },
    staleTime: 30000, // 30 seconds
  });

  const getStatusBadge = (status: string, errorMessage?: string) => {
    if (errorMessage) {
      return <Badge variant="destructive" className="flex items-center gap-1"><AlertCircle className="w-3 h-3" />Error</Badge>;
    }
    
    switch (status?.toLowerCase()) {
      case 'success':
      case 'completed':
      case 'executed':
        return <Badge variant="default" className="bg-green-500 text-white">Success</Badge>;
      case 'pending':
        return <Badge variant="secondary" className="flex items-center gap-1"><Clock className="w-3 h-3" />Pending</Badge>;
      case 'processing':
        return <Badge variant="secondary" className="flex items-center gap-1"><Activity className="w-3 h-3" />Processing</Badge>;
      case 'superseded':
        return <Badge variant="outline">Superseded</Badge>;
      default:
        return <Badge variant="secondary">{status || 'Unknown'}</Badge>;
    }
  };

  const getActionIcon = (action: string) => {
    switch (action?.toLowerCase()) {
      case 'buy':
      case 'long':
        return <TrendingUp className="w-4 h-4 text-green-500" />;
      case 'sell':
      case 'short':
        return <TrendingDown className="w-4 h-4 text-red-500" />;
      default:
        return <Activity className="w-4 h-4 text-muted-foreground" />;
    }
  };

  const formatTimestamp = (timestamp?: string) => {
    if (!timestamp) return 'N/A';
    try {
      const date = new Date(timestamp);
      return formatDistanceToNow(date, { addSuffix: true });
    } catch {
      return 'Invalid date';
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 6
    }).format(price);
  };

  // Get unique values for filters
  const uniquePairs = [...new Set(data?.signals.map(s => s.pair).filter(Boolean))].sort();
  const uniqueActions = [...new Set(data?.signals.map(s => s.action).filter(Boolean))].sort();

  if (error) {
    return (
      <div className="container mx-auto p-6">
        <Card>
          <CardContent className="flex items-center justify-center p-8">
            <div className="text-center">
              <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Failed to load historical signals</h3>
              <p className="text-muted-foreground">Please try refreshing the page</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-3xl font-bold">Historical Trading Signals</h1>
          <p className="text-muted-foreground">
            Complete history of all marketplace trading signals and their execution status
          </p>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                <Input
                  placeholder="Search by bot name, pair..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
              
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="success">Success</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="processing">Processing</SelectItem>
                  <SelectItem value="error">Error</SelectItem>
                  <SelectItem value="superseded">Superseded</SelectItem>
                </SelectContent>
              </Select>

              <Select value={actionFilter} onValueChange={setActionFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All Actions" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Actions</SelectItem>
                  {uniqueActions.map(action => (
                    <SelectItem key={action} value={action}>{action}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={pairFilter} onValueChange={setPairFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All Pairs" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Pairs</SelectItem>
                  {uniquePairs.map(pair => (
                    <SelectItem key={pair} value={pair}>{pair}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Button 
                variant="outline" 
                onClick={() => {
                  setSearchTerm('');
                  setStatusFilter('all');
                  setActionFilter('all');
                  setPairFilter('all');
                  setPage(1);
                }}
                className="flex items-center gap-2"
              >
                <Filter className="w-4 h-4" />
                Clear Filters
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Results Summary */}
      {data && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span>Total Signals: <strong className="text-foreground">{data.total.toLocaleString()}</strong></span>
                <span>Page {data.page} of {data.totalPages}</span>
                <span>Showing {data.signals.length} results</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Signals Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="w-5 h-5" />
            Trading Signals History
          </CardTitle>
          <CardDescription>
            Detailed view of all trading signals processed through the marketplace
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <LoadingSpinner />
            </div>
          ) : !data?.signals.length ? (
            <div className="text-center py-8">
              <Activity className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No signals found</h3>
              <p className="text-muted-foreground">Try adjusting your filters or search terms</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Column Headers */}
              <div className="hidden md:grid grid-cols-9 gap-4 px-4 py-2 text-sm font-medium text-muted-foreground border-b">
                <div>Action</div>
                <div>Pair</div>
                <div>Bot</div>
                <div>Price</div>
                <div>Time</div>
                <div>Speed</div>
                <div>Strategy</div>
                <div>Status</div>
                <div>Errors</div>
              </div>

              {/* Signal Rows */}
              <div className="space-y-3">
                {data.signals.map((signal) => (
                  <div
                    key={signal.id}
                    className="grid grid-cols-1 md:grid-cols-9 gap-4 p-4 rounded-lg border hover:bg-muted/50 transition-colors"
                  >
                    {/* Action */}
                    <div className="flex items-center gap-2">
                      {getActionIcon(signal.action)}
                      <span className="font-medium">{signal.action}</span>
                    </div>

                    {/* Pair */}
                    <div className="font-mono text-sm">{signal.pair}</div>

                    {/* Bot */}
                    <div className="flex items-center gap-2">
                      <Bot className="w-4 h-4 text-muted-foreground" />
                      <span className="text-sm">
                        {signal.botName || `Bot ${signal.botId}`}
                      </span>
                    </div>

                    {/* Price */}
                    <div className="font-mono text-sm">{formatPrice(signal.price)}</div>

                    {/* Time */}
                    <div className="text-sm text-muted-foreground">
                      {formatTimestamp(signal.webhookReceivedAt || signal.createdAt)}
                    </div>

                    {/* Speed */}
                    <div className="text-sm">
                      {signal.executionTimeMs ? (
                        <Badge variant="outline" className="text-xs">
                          {signal.executionTimeMs}ms
                        </Badge>
                      ) : (
                        'N/A'
                      )}
                    </div>

                    {/* Strategy */}
                    <div className="text-sm text-muted-foreground">
                      {signal.strategy || signal.interval || 'N/A'}
                    </div>

                    {/* Status */}
                    <div>{getStatusBadge(signal.status, signal.errorMessage)}</div>

                    {/* Errors */}
                    <div className="text-sm">
                      {signal.errorMessage ? (
                        <Badge variant="destructive" className="text-xs">
                          Error
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">None</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {data && data.totalPages > 1 && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page <= 1}
              >
                Previous
              </Button>
              
              <div className="flex items-center gap-1">
                {Array.from({ length: Math.min(5, data.totalPages) }, (_, i) => {
                  const pageNum = Math.max(1, Math.min(data.totalPages - 4, page - 2)) + i;
                  return (
                    <Button
                      key={pageNum}
                      variant={pageNum === page ? "default" : "outline"}
                      size="sm"
                      onClick={() => setPage(pageNum)}
                    >
                      {pageNum}
                    </Button>
                  );
                })}
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(Math.min(data.totalPages, page + 1))}
                disabled={page >= data.totalPages}
              >
                Next
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}