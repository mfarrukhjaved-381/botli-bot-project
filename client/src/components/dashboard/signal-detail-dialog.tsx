import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TradingSignal } from "@/hooks/use-trading";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  ArrowUpRight, 
  ArrowDownRight, 
  CheckCircle2, 
  XCircle,
  Clock,
  Webhook,
  Server,
  Send,
  ReceiptText,
  CheckCheck,
  AlertCircle,
  CreditCard
} from "lucide-react";
import { cn } from "@/lib/utils";

interface SignalDetailDialogProps {
  signal: TradingSignal | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function SignalDetailDialog({ signal, open, onOpenChange }: SignalDetailDialogProps) {
  const [showRawData, setShowRawData] = useState(false);

  if (!signal) return null;

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "Not available";
    const date = new Date(dateString);
    return date.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const formatPrice = (price: number | null) => {
    if (price === null) return "N/A";
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(price);
  };

  // Calculate status progress
  const calculateProgress = () => {
    if (signal.status === 'executed') return 100;
    if (signal.status === 'canceled') return 100;
    if (signal.status === 'expired') return 100;
    
    let progress = 0;
    if (signal.webhookReceived) progress += 20;
    if (signal.signalProcessed) progress += 20;
    if (signal.apiSignalSent) progress += 20;
    if (signal.exchangeOrderId) progress += 20;
    if (signal.exchangeConfirmed) progress += 20;
    
    return progress;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2">
              {signal.action === 'buy' ? (
                <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-600/20">
                  <ArrowUpRight className="h-3 w-3 mr-1" />
                  BUY
                </Badge>
              ) : (
                <Badge variant="outline" className="bg-red-500/10 text-red-600 border-red-600/20">
                  <ArrowDownRight className="h-3 w-3 mr-1" />
                  SELL
                </Badge>
              )}
              <span className="font-medium">{signal.pair}</span>
              <Badge variant="secondary" className="ml-2">
                {signal.source === 'tradingview' ? 'TradingView' : 'EasyBot'}
              </Badge>
            </DialogTitle>
            <Badge
              className={cn(
                "px-3 py-1",
                signal.status === 'executed' && "bg-green-500/10 text-green-600 border-green-600/20",
                signal.status === 'canceled' && "bg-slate-500/10 text-slate-600 border-slate-600/20",
                signal.status === 'expired' && "bg-amber-500/10 text-amber-600 border-amber-600/20",
                signal.status === 'pending' && "bg-blue-500/10 text-blue-600 border-blue-600/20"
              )}
            >
              {signal.status.charAt(0).toUpperCase() + signal.status.slice(1)}
            </Badge>
          </div>
        </DialogHeader>

        <div className="space-y-6">
          {/* Basic signal information */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <h4 className="text-sm font-medium text-muted-foreground mb-1">Signal ID</h4>
              <p className="text-sm font-mono">{signal.id}</p>
            </div>
            <div>
              <h4 className="text-sm font-medium text-muted-foreground mb-1">Created At</h4>
              <p className="text-sm">{formatDate(signal.createdAt)}</p>
            </div>
            <div>
              <h4 className="text-sm font-medium text-muted-foreground mb-1">Price</h4>
              <p className="text-sm font-medium">{formatPrice(signal.price)}</p>
            </div>
            <div>
              <h4 className="text-sm font-medium text-muted-foreground mb-1">Quantity</h4>
              <p className="text-sm">{signal.quantity ?? "Not specified"}</p>
            </div>
            {/* Signal message display */}
            <div className="col-span-2">
              <h4 className="text-sm font-medium text-muted-foreground mb-1">Signal Message</h4>
              <p className="text-sm">{signal.message || "No additional information provided"}</p>
            </div>
            {signal.executedAt && (
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-1">Executed At</h4>
                <p className="text-sm">{formatDate(signal.executedAt)}</p>
              </div>
            )}
            {signal.profitLoss !== null && (
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-1">Profit/Loss</h4>
                <p className={cn(
                  "text-sm font-medium",
                  signal.profitLoss >= 0 ? "text-green-600" : "text-red-600"
                )}>
                  {signal.profitLoss >= 0 ? "+" : ""}{formatPrice(signal.profitLoss)}
                </p>
              </div>
            )}
            {signal.accountBalance !== null && (
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-1">Account Balance</h4>
                <p className="text-sm">{formatPrice(signal.accountBalance)}</p>
              </div>
            )}
          </div>

          {/* Signal processing progress */}
          <div className="space-y-2">
            <h4 className="text-sm font-medium">Signal Processing</h4>
            <Progress value={calculateProgress()} className="h-2" />
            
            <div className="space-y-2 mt-4">
              <div className="flex items-center gap-2 text-sm">
                <div className="w-5 h-5 flex items-center justify-center">
                  {signal.webhookReceived ? (
                    <CheckCircle2 className="h-4 w-4 text-green-600" />
                  ) : (
                    <Clock className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <Webhook className="h-3 w-3 mr-1" />
                      <span>Webhook Received</span>
                    </div>
                    {signal.webhookReceivedAt && (
                      <div className="text-xs text-muted-foreground">
                        {formatDate(signal.webhookReceivedAt)}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 text-sm">
                <div className="w-5 h-5 flex items-center justify-center">
                  {signal.signalProcessed ? (
                    <CheckCircle2 className="h-4 w-4 text-green-600" />
                  ) : (
                    <Clock className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <Server className="h-3 w-3 mr-1" />
                      <span>Signal Processed</span>
                    </div>
                    {signal.signalProcessedAt && (
                      <div className="text-xs text-muted-foreground">
                        {formatDate(signal.signalProcessedAt)}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 text-sm">
                <div className="w-5 h-5 flex items-center justify-center">
                  {signal.apiSignalSent ? (
                    <CheckCircle2 className="h-4 w-4 text-green-600" />
                  ) : (
                    <Clock className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <Send className="h-3 w-3 mr-1" />
                      <span>API Signal Sent</span>
                    </div>
                    {signal.apiSignalSentAt && (
                      <div className="text-xs text-muted-foreground">
                        {formatDate(signal.apiSignalSentAt)}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 text-sm">
                <div className="w-5 h-5 flex items-center justify-center">
                  {signal.exchangeOrderId ? (
                    <CheckCircle2 className="h-4 w-4 text-green-600" />
                  ) : (
                    <Clock className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <ReceiptText className="h-3 w-3 mr-1" />
                      <span>Exchange Order Created</span>
                    </div>
                    {signal.exchangeOrderId && (
                      <div className="text-xs font-mono text-muted-foreground truncate max-w-[200px]" title={signal.exchangeOrderId}>
                        {signal.exchangeOrderId}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 text-sm">
                <div className="w-5 h-5 flex items-center justify-center">
                  {signal.exchangeConfirmed ? (
                    <CheckCircle2 className="h-4 w-4 text-green-600" />
                  ) : (
                    <Clock className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <CheckCheck className="h-3 w-3 mr-1" />
                      <span>Exchange Confirmed</span>
                    </div>
                    {signal.exchangeConfirmedAt && (
                      <div className="text-xs text-muted-foreground">
                        {formatDate(signal.exchangeConfirmedAt)}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Error message if any */}
          {signal.errorMessage && (
            <div className="border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900/50 rounded-md p-3">
              <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
                <AlertCircle className="h-4 w-4" />
                <h4 className="text-sm font-medium">Error</h4>
              </div>
              <p className="text-sm mt-1 text-red-600 dark:text-red-400">{signal.errorMessage}</p>
            </div>
          )}

          {/* Toggle raw data */}
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setShowRawData(!showRawData)}
            className="w-full"
          >
            {showRawData ? "Hide Raw Data" : "Show Raw Data"}
          </Button>

          {/* Raw JSON data */}
          {showRawData && (
            <div className="border rounded-md p-3 overflow-auto max-h-[200px]">
              <pre className="text-xs">{JSON.stringify(signal, null, 2)}</pre>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}