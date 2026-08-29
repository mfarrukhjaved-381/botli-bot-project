import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { DollarSign, TrendingUp, Percent } from "lucide-react";

interface RevenueBreakdownProps {
  subscriptionAmount: number;
  className?: string;
}

export function RevenueBreakdownCard({ subscriptionAmount, className }: RevenueBreakdownProps) {
  // Calculate fee-adjusted breakdown
  const grossRevenue = subscriptionAmount;
  const collectionFee = (grossRevenue * 0.029) + 0.30;
  const netRevenue = grossRevenue - collectionFee;
  
  const creatorShare = netRevenue * 0.80;
  const platformShare = netRevenue * 0.20;
  
  const payoutFee = (creatorShare * 0.029) + 0.30;
  const creatorNetPayout = creatorShare - payoutFee;
  const platformNetRevenue = platformShare + payoutFee;
  
  const effectiveCreatorRate = (creatorNetPayout / grossRevenue) * 100;
  const effectivePlatformRate = (platformNetRevenue / grossRevenue) * 100;
  const totalFeeRate = ((collectionFee + payoutFee) / grossRevenue) * 100;

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Percent className="h-5 w-5" />
          Revenue Breakdown
        </CardTitle>
        <CardDescription>
          ${subscriptionAmount} monthly subscription analysis
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-sm font-medium">Gross Revenue</span>
            <span className="font-semibold">${grossRevenue.toFixed(2)}</span>
          </div>
          
          <div className="space-y-1">
            <div className="flex justify-between items-center text-sm">
              <span className="text-muted-foreground">Collection Fee (2.9% + $0.30)</span>
              <span className="text-red-600">-${collectionFee.toFixed(2)}</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-muted-foreground">Payout Fee (2.9% + $0.30)</span>
              <span className="text-red-600">-${payoutFee.toFixed(2)}</span>
            </div>
          </div>
          
          <div className="border-t pt-2 space-y-2">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Creator Receives</span>
                <Badge variant="default">{effectiveCreatorRate.toFixed(1)}%</Badge>
              </div>
              <span className="font-semibold text-green-600">${creatorNetPayout.toFixed(2)}</span>
            </div>
            
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Platform Retains</span>
                <Badge variant="secondary">{effectivePlatformRate.toFixed(1)}%</Badge>
              </div>
              <span className="font-semibold text-blue-600">${platformNetRevenue.toFixed(2)}</span>
            </div>
          </div>
          
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Creator Share</span>
              <span>{effectiveCreatorRate.toFixed(1)}%</span>
            </div>
            <Progress value={effectiveCreatorRate} className="h-2" />
            
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Platform + Fees</span>
              <span>{(effectivePlatformRate + totalFeeRate).toFixed(1)}%</span>
            </div>
            <Progress value={effectivePlatformRate + totalFeeRate} className="h-2" />
          </div>
        </div>
        
        <div className="text-xs text-muted-foreground border-t pt-2">
          <p>• Total fees: ${(collectionFee + payoutFee).toFixed(2)} ({totalFeeRate.toFixed(1)}%)</p>
          <p>• Effective split: {effectiveCreatorRate.toFixed(1)}% creator / {effectivePlatformRate.toFixed(1)}% platform</p>
        </div>
      </CardContent>
    </Card>
  );
}