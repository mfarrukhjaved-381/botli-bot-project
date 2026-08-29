import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BotRiskControls } from "@/components/bot-risk-controls";
import { Shield, ArrowLeft, AlertCircle } from "lucide-react";
import { Link } from "wouter";

// Mock bot data for demonstration
const mockBot = {
  id: 1,
  name: "Demo Trading Bot",
  strategy: "Long Strategy",
  config: {
    pair: "BTC/USD",
    interval: "1h",
    portfolioAllocation: 15,
    exchange: "coinbase"
  },
  active: false,
  profitLoss: 0,
  trades: 0
};

export default function RiskControlsDemo() {
  const [showDemo, setShowDemo] = useState(false);

  // Check if user is authenticated to show real controls
  const { data: user } = useQuery({
    queryKey: ['/api/user'],
    retry: false
  });

  const isAuthenticated = !!user;

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Link href="/">
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-primary">Simplified Risk Controls</h1>
            <p className="text-muted-foreground">CFTC-compliant two-parameter risk management system</p>
          </div>
        </div>

        {/* Authentication Notice */}
        {!isAuthenticated && (
          <Card className="mb-6 border-muted bg-muted/10">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <AlertCircle className="w-5 h-5 text-muted-foreground" />
                <div>
                  <p className="text-sm text-muted-foreground">
                    <Link href="/auth" className="text-primary hover:underline">Sign in</Link> to access your real bot controls. 
                    This demo shows how the simplified risk management system works.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Introduction */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-primary" />
              Two-Parameter Risk Management
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground">
              Botli's simplified risk control system meets CFTC compliance requirements with just two essential parameters:
            </p>
            
            <div className="grid md:grid-cols-2 gap-4">
              <div className="bg-muted/30 rounded-lg p-4">
                <h3 className="font-semibold mb-2">1. Trading Timeframe</h3>
                <p className="text-sm text-muted-foreground">
                  Controls how often your bot analyzes the market and potentially makes trades. 
                  Longer timeframes typically mean fewer trades and lower risk exposure.
                </p>
              </div>
              
              <div className="bg-muted/30 rounded-lg p-4">
                <h3 className="font-semibold mb-2">2. Portfolio Allocation</h3>
                <p className="text-sm text-muted-foreground">
                  Determines what percentage of your exchange account balance the bot can use. 
                  You control total risk by managing your exchange account deposit amount.
                </p>
              </div>
            </div>

            <div className="bg-primary/5 border border-primary/20 rounded-lg p-4">
              <h4 className="font-semibold text-primary mb-2">Why This Approach Works</h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• <strong>User Control:</strong> You decide both the total funds at risk and the bot's allocation</li>
                <li>• <strong>Simple to Understand:</strong> No complex calculations or confusing parameters</li>
                <li>• <strong>CFTC Compliant:</strong> Meets regulatory requirements for user risk parameter control</li>
                <li>• <strong>Flexible:</strong> Easy to adjust based on market conditions and risk tolerance</li>
              </ul>
            </div>
          </CardContent>
        </Card>

        {/* Demo Controls */}
        <div className="space-y-6">
          <div className="flex justify-center">
            <Button 
              onClick={() => setShowDemo(!showDemo)}
              variant={showDemo ? "outline" : "default"}
            >
              {showDemo ? "Hide Demo Controls" : "Show Interactive Demo"}
            </Button>
          </div>

          {showDemo && (
            <BotRiskControls bot={mockBot} />
          )}
        </div>

        {/* Educational Content */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle>How to Use Risk Controls Effectively</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid md:grid-cols-3 gap-4">
              <div className="text-center p-4 bg-muted/20 rounded-lg">
                <div className="text-2xl font-bold text-primary mb-2">Step 1</div>
                <h4 className="font-semibold mb-2">Set Your Risk Budget</h4>
                <p className="text-sm text-muted-foreground">
                  Only deposit money you can afford to lose into your exchange account. This is your maximum possible loss.
                </p>
              </div>
              
              <div className="text-center p-4 bg-muted/20 rounded-lg">
                <div className="text-2xl font-bold text-primary mb-2">Step 2</div>
                <h4 className="font-semibold mb-2">Choose Allocation</h4>
                <p className="text-sm text-muted-foreground">
                  Start conservative (10-20%) and increase gradually as you gain confidence in the bot's performance.
                </p>
              </div>
              
              <div className="text-center p-4 bg-muted/20 rounded-lg">
                <div className="text-2xl font-bold text-primary mb-2">Step 3</div>
                <h4 className="font-semibold mb-2">Select Timeframe</h4>
                <p className="text-sm text-muted-foreground">
                  Longer timeframes (4h, 1d) are generally more conservative. Start there and adjust based on results.
                </p>
              </div>
            </div>

            <div className="mt-6 p-4 bg-muted/10 rounded-lg">
              <h4 className="font-semibold mb-2">Example Risk Management Strategy</h4>
              <div className="text-sm text-muted-foreground space-y-2">
                <p><strong>Conservative:</strong> $500 in exchange, 15% allocation, 4-hour timeframe = $75 maximum exposure</p>
                <p><strong>Moderate:</strong> $1,000 in exchange, 25% allocation, 1-hour timeframe = $250 maximum exposure</p>
                <p><strong>Aggressive:</strong> $2,000 in exchange, 40% allocation, 15-minute timeframe = $800 maximum exposure</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}