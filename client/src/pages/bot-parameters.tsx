import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Link, useParams, useLocation } from "wouter";
import { ArrowLeft, AlertTriangle } from "lucide-react";
import { useState, useEffect } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

interface BotParameters {
  entryThreshold: number;
  exitThreshold: number;
  stopLoss: number;
  takeProfit: number;
  maxPositionSize: number;
  leverageMultiplier: number;
  timeFrame: string;
  riskPerTrade: number;
}

const defaultParameters: BotParameters = {
  entryThreshold: 2.5,
  exitThreshold: 1.5,
  stopLoss: 5,
  takeProfit: 10,
  maxPositionSize: 1000,
  leverageMultiplier: 1,
  timeFrame: "4h",
  riskPerTrade: 1
};

const timeFrameOptions = [
  { value: "1m", label: "1 Minute" },
  { value: "5m", label: "5 Minutes" },
  { value: "15m", label: "15 Minutes" },
  { value: "30m", label: "30 Minutes" },
  { value: "1h", label: "1 Hour" },
  { value: "4h", label: "4 Hours" },
  { value: "1d", label: "1 Day" }
];

// Mock function to get bot's preferred exchange
const getBotPreferredExchange = (botId: string) => {
  // This would normally fetch from your bot configuration
  const exchanges = {
    "1": "binance",
    "2": "gemini",
    "3": "bitstamp",
    "4": "coinbase",
    "5": "bybit",
    "6": "kucoin"
  };
  return exchanges[botId] || "binance";
};

export default function BotParameters() {
  const { id } = useParams<{ id: string }>();
  const [parameters, setParameters] = useState<BotParameters>(defaultParameters);
  const [useCurrentParameters, setUseCurrentParameters] = useState(false);
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(false);
  const [, navigate] = useLocation();
  const { toast } = useToast();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const handleParameterChange = (key: keyof BotParameters, value: string) => {
    setParameters(prev => ({
      ...prev,
      [key]: key === 'timeFrame' ? value : Number(value)
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!disclaimerAccepted) {
      toast({
        title: "Disclaimer Required",
        description: "Please acknowledge the disclaimer before proceeding.",
        variant: "destructive",
      });
      return;
    }

    if (!useCurrentParameters) {
      toast({
        title: "Configuration Required",
        description: "Please use current bot parameters before proceeding.",
        variant: "destructive"
      });
      return;
    }

    // Get the selected exchange from the bot configuration
    const selectedExchange = getBotPreferredExchange(id);
    navigate(`/exchange-setup/${selectedExchange}/${id}`);
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="absolute top-4 right-4">
        <Link href="/dashboard">
          <Button variant="outline">Go to Dashboard</Button>
        </Link>
      </div>
      <div className="container mx-auto p-4 pt-8">
        <div className="flex items-center gap-4 mb-8">
          <Link href={`/marketplace/${id}`}>
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold mb-2">Configure Bot Parameters</h1>
            <p className="text-muted-foreground">
              Customize your trading parameters or use the current successful configuration
            </p>
          </div>
        </div>

        <div className="grid gap-6 max-w-4xl mx-auto">
          <Alert className="border-yellow-400/50 bg-yellow-400/5">
            <AlertTriangle className="h-5 w-5 text-yellow-400" />
            <AlertDescription>
              This is the final step before your bot is ready! After configuring these parameters, 
              you'll be directed to set up your exchange connection and your bot will be ready to start trading.
            </AlertDescription>
          </Alert>

          <Card>
            <CardHeader>
              <CardTitle>Parameter Configuration</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center space-x-2 mb-6">
                <Checkbox
                  id="useCurrentParameters"
                  checked={useCurrentParameters}
                  onCheckedChange={(checked) => setUseCurrentParameters(checked as boolean)}
                  className="border-yellow-400 data-[state=checked]:bg-yellow-400 data-[state=checked]:text-black"
                />
                <label
                  htmlFor="useCurrentParameters"
                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                >
                  Use current bot parameters (I have reviewed and prefer the creator's parameters)
                </label>
              </div>

              <div className={`grid gap-4 ${useCurrentParameters ? 'opacity-50 pointer-events-none' : ''}`}>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="entryThreshold">Entry Threshold (%)</Label>
                    <Input
                      id="entryThreshold"
                      type="number"
                      value={parameters.entryThreshold}
                      onChange={(e) => handleParameterChange('entryThreshold', e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">Minimum price movement to trigger entry</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="exitThreshold">Exit Threshold (%)</Label>
                    <Input
                      id="exitThreshold"
                      type="number"
                      value={parameters.exitThreshold}
                      onChange={(e) => handleParameterChange('exitThreshold', e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">Minimum price movement to trigger exit</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="stopLoss">Stop Loss (%)</Label>
                    <Input
                      id="stopLoss"
                      type="number"
                      value={parameters.stopLoss}
                      onChange={(e) => handleParameterChange('stopLoss', e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">Maximum loss before closing position</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="takeProfit">Take Profit (%)</Label>
                    <Input
                      id="takeProfit"
                      type="number"
                      value={parameters.takeProfit}
                      onChange={(e) => handleParameterChange('takeProfit', e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">Target profit to close position</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="maxPositionSize">Max Position Size ($)</Label>
                    <Input
                      id="maxPositionSize"
                      type="number"
                      value={parameters.maxPositionSize}
                      onChange={(e) => handleParameterChange('maxPositionSize', e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">Maximum position size per trade</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="leverageMultiplier">Leverage Multiplier</Label>
                    <Input
                      id="leverageMultiplier"
                      type="number"
                      value={parameters.leverageMultiplier}
                      onChange={(e) => handleParameterChange('leverageMultiplier', e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">Leverage multiplier for trades (1x-125x)</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="timeFrame">Time Frame</Label>
                    <Select
                      value={parameters.timeFrame}
                      onValueChange={(value) => handleParameterChange('timeFrame', value)}
                    >
                      <SelectTrigger id="timeFrame">
                        <SelectValue placeholder="Select time frame" />
                      </SelectTrigger>
                      <SelectContent>
                        {timeFrameOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">Trading interval for analysis</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="riskPerTrade">Risk Per Trade (%)</Label>
                    <Input
                      id="riskPerTrade"
                      type="number"
                      value={parameters.riskPerTrade}
                      onChange={(e) => handleParameterChange('riskPerTrade', e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">Percentage of portfolio to risk per trade</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-yellow-400/50 bg-yellow-400/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-yellow-400" />
                Important Disclaimers
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert>
                <AlertDescription>
                  <strong>No Investment Advice:</strong> The Service provides algorithmic trading software tools for users to create, modify, and deploy trading strategies. We do not provide financial, investment, tax, or legal advice. You acknowledge that all trading decisions are made solely by you, and you assume all risks associated with such decisions.
                </AlertDescription>
              </Alert>
              <Alert>
                <AlertDescription>
                  <strong>No Execution of Trades:</strong> The Service does not execute trades, hold customer funds, or process transactions on any exchange. All trade execution occurs through third-party exchanges with which you have an account. We are not responsible for any losses resulting from exchange failures, API issues, or order execution problems.
                </AlertDescription>
              </Alert>
              <Alert>
                <AlertDescription>
                  <strong>No Guarantees of Performance:</strong> Trading involves significant risks, and past performance does not guarantee future results. The bots and strategies available through our Service are provided "as-is" without any warranty of profitability or performance.
                </AlertDescription>
              </Alert>
              <Alert>
                <AlertDescription>
                  <strong>Algorithmic Trading Risks:</strong> Algorithmic trading involves unique risks, including but not limited to technical failures, latency issues, incorrect strategy implementation, and changes in market conditions. You acknowledge and accept these risks before using the Service.
                </AlertDescription>
              </Alert>
              <Alert>
                <AlertDescription>
                  <strong>Third-Party Exchange Risks:</strong> We do not control third-party exchanges or brokerages. Connectivity issues, exchange policies, or security breaches could affect your trading activities. You should conduct due diligence before linking your exchange account to the Service.
                </AlertDescription>
              </Alert>

              <div className="flex items-center space-x-2 mt-6">
                <Checkbox
                  id="disclaimer"
                  checked={disclaimerAccepted}
                  onCheckedChange={(checked) => setDisclaimerAccepted(checked as boolean)}
                  className="border-yellow-400 data-[state=checked]:bg-yellow-400 data-[state=checked]:text-black"
                />
                <label
                  htmlFor="disclaimer"
                  className="text-sm font-medium leading-none"
                >
                  I understand and accept the risks involved in cryptocurrency trading and acknowledge that
                  I am solely responsible for my trading decisions. I agree that EasyBot shall not be held liable for any losses incurred.
                </label>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-4">
            <Link href={`/marketplace/${id}`}>
              <Button variant="outline">Cancel</Button>
            </Link>
            <Button 
              onClick={handleSubmit} 
              disabled={!disclaimerAccepted || !useCurrentParameters}
            >
              Continue to Exchange Setup
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}