import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Clock, TrendingUp, Shield, AlertTriangle } from "lucide-react";

interface BotRiskControlsProps {
  bot: {
    id: number;
    name: string;
    config: {
      interval: string;
      portfolioAllocation?: number;
    };
  };
}

const timeFrameOptions = [
  { value: "1m", label: "1 Minute", description: "High frequency trading" },
  { value: "5m", label: "5 Minutes", description: "Active trading" },
  { value: "15m", label: "15 Minutes", description: "Moderate frequency" },
  { value: "1h", label: "1 Hour", description: "Conservative approach" },
  { value: "4h", label: "4 Hours", description: "Swing trading" },
  { value: "1d", label: "1 Day", description: "Long-term positions" }
];

export function BotRiskControls({ bot }: BotRiskControlsProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [timeFrame, setTimeFrame] = useState(bot.config.interval || "1h");
  const [portfolioAllocation, setPortfolioAllocation] = useState([bot.config.portfolioAllocation || 10]);

  const updateBotRisk = useMutation({
    mutationFn: async (data: { timeFrame: string; portfolioAllocation: number }) => {
      return apiRequest('PATCH', `/api/bots/${bot.id}/risk-parameters`, {
        interval: data.timeFrame,
        portfolioAllocation: data.portfolioAllocation
      });
    },
    onSuccess: () => {
      toast({
        title: "Risk Parameters Updated",
        description: "Your bot's risk settings have been saved successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
    },
    onError: () => {
      toast({
        title: "Update Failed",
        description: "Failed to update risk parameters. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSave = () => {
    updateBotRisk.mutate({
      timeFrame,
      portfolioAllocation: portfolioAllocation[0]
    });
  };

  const currentTimeFrame = timeFrameOptions.find(opt => opt.value === timeFrame);
  const allocationValue = portfolioAllocation[0];

  return (
    <Card className="border-muted">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-primary">
          <Shield className="w-5 h-5" />
          Risk Controls
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Control your trading exposure with these two essential parameters
        </p>
      </CardHeader>
      
      <CardContent className="space-y-6">
        {/* Timeframe Selection */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-muted-foreground" />
            <Label className="text-sm font-medium">Trading Timeframe</Label>
          </div>
          
          <div className="bg-muted/30 rounded-lg p-3 space-y-2">
            <p className="text-sm text-muted-foreground">
              <strong>What this controls:</strong> How often your bot analyzes the market and makes trades.
            </p>
            <p className="text-sm text-muted-foreground">
              <strong>Example:</strong> 1-hour timeframe = bot checks market every hour and may trade 1-24 times per day. 
              1-day timeframe = bot checks market daily and may trade 1-7 times per week.
            </p>
            <p className="text-sm text-muted-foreground">
              <strong>Risk impact:</strong> Shorter timeframes = more frequent trades = higher transaction costs and volatility exposure.
            </p>
          </div>

          <Select value={timeFrame} onValueChange={setTimeFrame}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select timeframe" />
            </SelectTrigger>
            <SelectContent>
              {timeFrameOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  <div className="flex flex-col">
                    <span className="font-medium">{option.label}</span>
                    <span className="text-xs text-muted-foreground">{option.description}</span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Selected: {currentTimeFrame?.label} - {currentTimeFrame?.description}
          </p>
        </div>

        {/* Portfolio Allocation */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-muted-foreground" />
            <Label className="text-sm font-medium">Portfolio Allocation</Label>
          </div>
          
          <div className="bg-muted/30 rounded-lg p-3 space-y-2">
            <p className="text-sm text-muted-foreground">
              <strong>What this controls:</strong> What percentage of your exchange account balance the bot can use for trading.
            </p>
            <p className="text-sm text-muted-foreground">
              <strong>Example:</strong> You have $1,000 in your Coinbase account. Set to 20% = bot trades with maximum $200. 
              Set to 50% = bot trades with maximum $500.
            </p>
            <p className="text-sm text-muted-foreground">
              <strong>Risk management:</strong> You control total risk by only depositing what you can afford to lose in your exchange account.
            </p>
          </div>

          <div className="space-y-4">
            <div className="px-3">
              <Slider
                value={portfolioAllocation}
                onValueChange={setPortfolioAllocation}
                max={90}
                min={1}
                step={1}
                className="w-full"
              />
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">1%</span>
              <div className="text-center">
                <div className="text-2xl font-bold text-primary">{allocationValue}%</div>
                <div className="text-xs text-muted-foreground">of exchange account</div>
              </div>
              <span className="text-sm text-muted-foreground">90%</span>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Bot will use {allocationValue}% of your exchange account balance for trading
          </p>
        </div>

        {/* Risk Information */}
        <div className="bg-muted/50 rounded-lg p-4 space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-medium text-muted-foreground">How Risk Control Works</span>
          </div>
          <div className="text-sm text-muted-foreground space-y-2">
            <div>
              <strong>Two-Layer Protection:</strong>
              <p>1. You control the total amount at risk by only depositing what you can afford to lose in your exchange account</p>
              <p>2. The bot only uses the percentage you specify of that deposit</p>
            </div>
            <div>
              <strong>Practical Example:</strong>
              <p>• Deposit $500 in Coinbase (your maximum risk)</p>
              <p>• Set bot to 30% allocation = bot trades with max $150</p>
              <p>• Choose 4-hour timeframe = bot checks market 6 times per day</p>
              <p>• Result: Conservative, controlled trading approach</p>
            </div>
            <div>
              <strong>Adjustment Tips:</strong>
              <p>• Start conservative (10-20% allocation, longer timeframes)</p>
              <p>• Monitor performance before increasing allocation</p>
              <p>• Higher timeframes generally mean less risk exposure</p>
            </div>
          </div>
        </div>

        {/* Save Button */}
        <Button 
          onClick={handleSave} 
          disabled={updateBotRisk.isPending}
          className="w-full"
        >
          {updateBotRisk.isPending ? "Updating..." : "Save Risk Parameters"}
        </Button>
      </CardContent>
    </Card>
  );
}