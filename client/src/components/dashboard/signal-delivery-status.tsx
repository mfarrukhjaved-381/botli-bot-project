import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CheckCircle, XCircle, Clock, Zap, AlertTriangle, TrendingUp, Loader2 } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';

interface WebhookStats {
  successfulDeliveries: number;
  failedDeliveries: number;
  avgProcessingTime: number;
}

interface BotReliabilityStats {
  successRate: number;
  avgProcessingTime: number;
  totalEvents: number;
}

interface SignalDeliveryStatus {
  delivered: boolean;
  processingTime?: number;
  errorMessage?: string;
}

interface WebhookEvent {
  id: number;
  source: string;
  status: string;
  processingTimeMs: number;
  receivedAt: string;
  errorMessage?: string;
  signalId?: string;
}

export function SignalDeliveryStatus({ signalId }: { signalId?: string }) {
  const { data: webhookStats, isLoading: statsLoading } = useQuery<WebhookStats>({
    queryKey: ['/api/webhook-stats'],
  });

  const { data: deliveryStatus, isLoading: deliveryLoading } = useQuery<SignalDeliveryStatus>({
    queryKey: ['/api/signal-delivery', signalId],
    enabled: !!signalId,
  });

  const { data: webhookEvents, isLoading: eventsLoading } = useQuery<WebhookEvent[]>({
    queryKey: ['/api/webhook-events'],
  });

  if (statsLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5" />
            Signal Delivery Status
          </CardTitle>
          <CardDescription>Loading delivery metrics...</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-gray-200 rounded w-3/4"></div>
            <div className="h-4 bg-gray-200 rounded w-1/2"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const totalDeliveries = (webhookStats?.successfulDeliveries || 0) + (webhookStats?.failedDeliveries || 0);
  const successRate = totalDeliveries > 0 ? ((webhookStats?.successfulDeliveries || 0) / totalDeliveries) * 100 : 0;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5" />
            Signal Delivery Overview
          </CardTitle>
          <CardDescription>Real-time webhook delivery performance</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Success Rate */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Success Rate</span>
                <Badge variant={successRate >= 95 ? "default" : successRate >= 80 ? "secondary" : "destructive"}>
                  {successRate.toFixed(1)}%
                </Badge>
              </div>
              <Progress value={successRate} className="h-2" />
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <CheckCircle className="h-3 w-3 text-green-500" />
                {webhookStats?.successfulDeliveries || 0} successful
                <XCircle className="h-3 w-3 text-red-500" />
                {webhookStats?.failedDeliveries || 0} failed
              </div>
            </div>

            {/* Processing Time */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Avg Processing Time</span>
                <Badge variant="outline">
                  {webhookStats?.avgProcessingTime ? `${webhookStats.avgProcessingTime.toFixed(0)}ms` : 'N/A'}
                </Badge>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Clock className="h-3 w-3" />
                Response time indicator
              </div>
              {webhookStats?.avgProcessingTime && (
                <Progress 
                  value={Math.min((webhookStats.avgProcessingTime / 1000) * 100, 100)} 
                  className="h-2" 
                />
              )}
            </div>

            {/* Total Deliveries */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Total Deliveries</span>
                <Badge variant="outline">{totalDeliveries}</Badge>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <TrendingUp className="h-3 w-3" />
                All-time webhook events
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Individual Signal Status */}
      {signalId && (
        <Card>
          <CardHeader>
            <CardTitle>Signal Delivery Details</CardTitle>
            <CardDescription>Status for signal: {signalId}</CardDescription>
          </CardHeader>
          <CardContent>
            {deliveryLoading ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : deliveryStatus ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  {deliveryStatus.delivered ? (
                    <CheckCircle className="h-5 w-5 text-green-500" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-500" />
                  )}
                  <span className="font-medium">
                    {deliveryStatus.delivered ? 'Successfully Delivered' : 'Delivery Failed'}
                  </span>
                </div>
                
                {deliveryStatus.processingTime && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Clock className="h-4 w-4" />
                    Processed in {deliveryStatus.processingTime}ms
                  </div>
                )}
                
                {deliveryStatus.errorMessage && (
                  <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{deliveryStatus.errorMessage}</AlertDescription>
                  </Alert>
                )}
              </div>
            ) : (
              <div className="text-sm text-muted-foreground">No delivery information available</div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Recent Events */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Webhook Events</CardTitle>
          <CardDescription>Latest signal delivery attempts</CardDescription>
        </CardHeader>
        <CardContent>
          {eventsLoading ? (
            <div className="space-y-2">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="animate-pulse flex items-center space-x-4">
                  <div className="rounded-full bg-gray-200 h-3 w-3"></div>
                  <div className="flex-1 space-y-1">
                    <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                    <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : webhookEvents && webhookEvents.length > 0 ? (
            <div className="space-y-3">
              {webhookEvents.slice(0, 5).map((event) => (
                <div key={event.id} className="flex items-center justify-between py-2 border-b last:border-b-0">
                  <div className="flex items-center gap-3">
                    {event.status === 'success' ? (
                      <CheckCircle className="h-4 w-4 text-green-500" />
                    ) : event.status === 'failed' ? (
                      <XCircle className="h-4 w-4 text-red-500" />
                    ) : (
                      <Clock className="h-4 w-4 text-yellow-500" />
                    )}
                    <div>
                      <div className="font-medium text-sm">{event.source}</div>
                      <div className="text-xs text-muted-foreground">
                        {new Date(event.receivedAt).toLocaleString()}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <Badge variant={event.status === 'success' ? 'default' : 'destructive'}>
                      {event.status}
                    </Badge>
                    {event.processingTimeMs && (
                      <div className="text-xs text-muted-foreground mt-1">
                        {event.processingTimeMs}ms
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">No recent webhook events</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function BotReliabilityIndicator({ botId }: { botId: number }) {
  const { data: reliabilityStats, isLoading } = useQuery<BotReliabilityStats>({
    queryKey: ['/api/bot-reliability', botId],
  });

  if (isLoading) {
    return (
      <div className="animate-pulse">
        <div className="h-4 bg-gray-200 rounded w-20"></div>
      </div>
    );
  }

  if (!reliabilityStats || reliabilityStats.totalEvents === 0) {
    return (
      <Badge variant="outline" className="text-xs">
        No data
      </Badge>
    );
  }

  const { successRate } = reliabilityStats;

  return (
    <div className="flex items-center gap-2">
      <Badge variant={successRate >= 95 ? "default" : successRate >= 80 ? "secondary" : "destructive"} className="text-xs">
        {successRate.toFixed(1)}% reliable
      </Badge>
      {successRate >= 95 && <CheckCircle className="h-3 w-3 text-green-500" />}
      {successRate < 80 && <AlertTriangle className="h-3 w-3 text-red-500" />}
    </div>
  );
}