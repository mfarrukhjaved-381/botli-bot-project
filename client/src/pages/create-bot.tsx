import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { ArrowLeft, Code, LineChart, Shield } from "lucide-react";
import { SiTradingview } from "react-icons/si";

export default function CreateBot() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="absolute top-4 right-4">
        <Link href="/dashboard">
          <Button variant="outline">Go to Dashboard</Button>
        </Link>
      </div>
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="text-center mb-8">
          <div className="flex items-center gap-4 mb-8">
            <Link href="/">
              <Button variant="outline" size="icon">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div className="text-left">
              <h1 className="text-4xl font-bold mb-2">Create Your Trading Bot</h1>
              <p className="text-xl text-muted-foreground">
                Choose your preferred method of bot creation
              </p>
            </div>
          </div>

          {/* Educational message about API Keys */}
          <div className="max-w-4xl mx-auto mb-8">
            <Card className="bg-primary/5 border-primary/20">
              <CardContent className="pt-6 pb-6">
                <div className="flex items-start gap-4">
                  <Shield className="h-6 w-6 text-primary flex-shrink-0 mt-1" />
                  <div>
                    <h3 className="font-medium text-base mb-2">How API Keys Work with Copy Bot Trading</h3>
                    <div className="text-sm space-y-2 text-muted-foreground">
                      <p>
                        To connect your exchange to Botli, you'll use something called API keys. These are secure credentials 
                        created from your exchange account that allow Botli to send trading signals—nothing more.
                      </p>
                      <p>
                        We do not control your funds, and we cannot withdraw money from your account. You're always in full control.
                      </p>
                      <p>
                        When you set up your API keys, you can (and should) limit access to trading only—no deposits, no withdrawals. 
                        This keeps everything secure while still allowing the bot to follow strategies you choose.
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {/* Botli Builder card removed - Bot trainer functionality removed */}

            <Card className="p-6 hover:border-primary transition-colors cursor-pointer relative overflow-hidden">
              <div className="absolute top-2 right-2 px-2 py-1 bg-primary/10 text-primary rounded text-xs font-medium">
                Advanced
              </div>
              <Link href="/tradingview-connect" className="block h-full">
                <CardContent className="p-0 text-center h-full flex flex-col">
                  <SiTradingview className="h-12 w-12 mx-auto mb-4 text-primary" />
                  <h2 className="text-2xl font-semibold mb-2">TradingView Integration</h2>
                  <p className="text-muted-foreground flex-grow">
                    Connect Botli to your TradingView account for advanced strategy development and backtesting.
                  </p>
                  <div className="mt-6 space-y-4">
                    <div className="text-sm">
                      <strong className="block mb-2">Advanced Features:</strong>
                      <ul className="list-disc text-left pl-4 space-y-1">
                        <li>Advanced technical analysis</li>
                        <li>Comprehensive backtesting</li>
                        <li>Custom indicator creation</li>
                        <li>Professional charting tools</li>
                      </ul>
                    </div>
                    <Button className="w-full">
                      Connect TradingView
                    </Button>
                  </div>
                </CardContent>
              </Link>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}