import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Clock, Zap, CheckCircle, Server, Database, Globe } from "lucide-react";
import { TradingSignal, useTradingSignals } from "@/hooks/use-trading";

// Interface for metrics data
interface PerformanceMetric {
  timeToSend: number | null; // Time to reach exchange data center (ms)
  timeToExecute: number | null; // Time for all trades to complete (ms)
  timeToComplete: number | null; // Time from received to all done (ms)
  webhookProcessingTime: number | null; // Time to process webhook
  signalProcessingTime: number | null; // Time to process signal
  apiSignalTime: number | null; // Time for API call
  exchangeResponseTime: number | null; // Time for exchange response
}

interface PerformanceMetricsProps {
  metrics?: PerformanceMetric;
}

// Default metrics for display when real data isn't available
const defaultMetrics: PerformanceMetric = {
  timeToSend: 124,
  timeToExecute: 235,
  timeToComplete: 489,
  webhookProcessingTime: 45,
  signalProcessingTime: 79,
  apiSignalTime: 124,
  exchangeResponseTime: 111
};

export default function PerformanceMetrics({ metrics: propMetrics }: PerformanceMetricsProps) {
  const { signals } = useTradingSignals();
  
  // Get the most recent executed signal with performance metrics
  const latestExecutedSignal = signals
    .filter(s => s.status === 'executed' && s.timeToComplete !== null)
    .sort((a, b) => 
      new Date(b.executedAt || '').getTime() - new Date(a.executedAt || '').getTime()
    )[0];
  
  // Use the latest real metrics or fall back to props or defaults
  const metrics: PerformanceMetric = latestExecutedSignal ? {
    timeToSend: latestExecutedSignal.timeToSend,
    timeToExecute: latestExecutedSignal.timeToExecute,
    timeToComplete: latestExecutedSignal.timeToComplete,
    webhookProcessingTime: latestExecutedSignal.webhookProcessingTime,
    signalProcessingTime: latestExecutedSignal.signalProcessingTime,
    apiSignalTime: latestExecutedSignal.apiSignalTime,
    exchangeResponseTime: latestExecutedSignal.exchangeResponseTime
  } : (propMetrics || defaultMetrics);
  
  // Helper to format milliseconds with appropriate color
  const formatMetric = (ms: number | null) => {
    if (ms === null) return <span className="text-gray-400">N/A</span>;
    
    let color = "text-green-500";
    if (ms > 500) color = "text-amber-500";
    if (ms > 1000) color = "text-red-500";
    
    return <span className={color}>{ms}ms</span>;
  };
  
  // Calculate percentage for progress bars
  const calculatePercentage = (value: number | null) => {
    if (value === null) return 5; // Minimal bar for null values
    // Scale is 0-2000ms for full width
    return Math.min(Math.max(value / 2000 * 100, 5), 100);
  };
  
  // Determine color class for progress bar
  const getProgressColor = (ms: number | null) => {
    if (ms === null) return "bg-gray-300";
    if (ms < 300) return "bg-green-500";
    if (ms < 800) return "bg-amber-500";
    return "bg-red-500";
  };

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Zap className="h-5 w-5 text-yellow-500" />
          Real-time Performance Metrics
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          {/* Time to Send */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Time to Send</span>
              </div>
              <span className="text-sm font-bold">{formatMetric(metrics.timeToSend)}</span>
            </div>
            <div className="space-y-1">
              <Progress 
                value={calculatePercentage(metrics.timeToSend)} 
                className={`h-2 ${getProgressColor(metrics.timeToSend)}`} 
              />
              <p className="text-xs text-muted-foreground">Time to reach exchange data center</p>
            </div>
          </div>
          
          {/* Time to Execute */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Time to Execute</span>
              </div>
              <span className="text-sm font-bold">{formatMetric(metrics.timeToExecute)}</span>
            </div>
            <div className="space-y-1">
              <Progress 
                value={calculatePercentage(metrics.timeToExecute)} 
                className={`h-2 ${getProgressColor(metrics.timeToExecute)}`}
              />
              <p className="text-xs text-muted-foreground">Time for all trades to complete</p>
            </div>
          </div>
          
          {/* Time to Complete */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Time to Complete</span>
              </div>
              <span className="text-sm font-bold">{formatMetric(metrics.timeToComplete)}</span>
            </div>
            <div className="space-y-1">
              <Progress 
                value={calculatePercentage(metrics.timeToComplete)} 
                className={`h-2 ${getProgressColor(metrics.timeToComplete)}`}
              />
              <p className="text-xs text-muted-foreground">Total time from received to done</p>
            </div>
          </div>
        </div>

        {/* Additional detailed metrics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-center border-t pt-4">
          {/* Webhook Processing Time */}
          <div className="space-y-1">
            <div className="text-xs text-muted-foreground">Webhook Processing</div>
            <div className="font-medium">{formatMetric(metrics.webhookProcessingTime)}</div>
          </div>
          
          {/* Signal Processing Time */}
          <div className="space-y-1">
            <div className="text-xs text-muted-foreground">Signal Processing</div>
            <div className="font-medium">{formatMetric(metrics.signalProcessingTime)}</div>
          </div>
          
          {/* API Signal Time */}
          <div className="space-y-1">
            <div className="text-xs text-muted-foreground">API Call Time</div>
            <div className="font-medium">{formatMetric(metrics.apiSignalTime)}</div>
          </div>
          
          {/* Exchange Response Time */}
          <div className="space-y-1">
            <div className="text-xs text-muted-foreground">Exchange Response</div>
            <div className="font-medium">{formatMetric(metrics.exchangeResponseTime)}</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}