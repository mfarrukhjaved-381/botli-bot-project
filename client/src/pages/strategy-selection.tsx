import { Bot } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

export default function StrategySelection() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="absolute top-4 right-4">
        <Link href="/dashboard">
          <Button variant="outline">Go to Dashboard</Button>
        </Link>
      </div>
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="text-center mb-8 max-w-5xl">
          <div className="flex justify-center mb-6">
            <Bot className="h-24 w-24 text-primary" />
          </div>
          <h1 className="text-4xl font-bold mb-4">Choose Your Trading Strategy</h1>
          <p className="text-xl text-muted-foreground mb-12">
            Select the trading approach that best matches your investment thesis
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="p-6 hover:border-primary transition-colors">
              <Link href="/marketplace/long" className="block h-full">
                <CardContent className="p-0 text-center h-full flex flex-col">
                  <h2 className="text-2xl font-semibold mb-4">Long Strategy</h2>
                  <p className="text-muted-foreground flex-grow">
                    Long-term position trading focusing on upward market trends. This strategy involves buying assets 
                    with the expectation of price appreciation over time. Ideal for investors who believe in the 
                    long-term growth potential of crypto markets and prefer lower-frequency trading.
                  </p>
                  <Button className="mt-6 w-full">
                    Select Long Strategy
                  </Button>
                </CardContent>
              </Link>
            </Card>

            <Card className="p-6 hover:border-primary transition-colors">
              <Link href="/marketplace/short" className="block h-full">
                <CardContent className="p-0 text-center h-full flex flex-col">
                  <h2 className="text-2xl font-semibold mb-4">Short Strategy</h2>
                  <p className="text-muted-foreground flex-grow">
                    Short-selling strategy that profits from downward price movements. This approach involves 
                    selling borrowed assets with the intention to buy them back at lower prices. Suitable for 
                    bearish market conditions and traders comfortable with higher risk.
                  </p>
                  <Button className="mt-6 w-full">
                    Select Short Strategy
                  </Button>
                </CardContent>
              </Link>
            </Card>

            <Card className="p-6 hover:border-primary transition-colors">
              <Link href="/marketplace/channel" className="block h-full">
                <CardContent className="p-0 text-center h-full flex flex-col">
                  <h2 className="text-2xl font-semibold mb-4">Channel/Range Strategy</h2>
                  <p className="text-muted-foreground flex-grow">
                    Trading within established price channels or ranges. This strategy capitalizes on sideways 
                    markets by buying at support levels and selling at resistance. Perfect for stable market 
                    conditions and traders who prefer regular, smaller profit opportunities.
                  </p>
                  <Button className="mt-6 w-full">
                    Select Channel Strategy
                  </Button>
                </CardContent>
              </Link>
            </Card>
          </div>

          <div className="mt-12 flex justify-center gap-4">
            <Link href="/exchange-selection">
              <Button
                variant="outline"
                size="lg"
                className="min-w-[200px]"
              >
                Back
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}