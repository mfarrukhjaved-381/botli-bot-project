import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Check, X, Loader2, Anchor } from "lucide-react";
import { useLocation } from "wouter";
import { SiCoinbase, SiBitcoin } from "react-icons/si";
import { IconType } from "react-icons";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";

// Custom Kraken Icon Component for consistent display
const KrakenIcon = ({ className }: { className?: string }) => (
  <svg 
    xmlns="http://www.w3.org/2000/svg" 
    viewBox="0 0 24 24" 
    className={className}
    fill="currentColor"
  >
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 2c4.41 0 8 3.59 8 8s-3.59 8-8 8-8-3.59-8-8 3.59-8 8-8zm-4 8c0 .55-.45 1-1 1s-1-.45-1-1 .45-1 1-1 1 .45 1 1zm8 0c0 .55-.45 1-1 1s-1-.45-1-1 .45-1 1-1 1 .45 1 1zm-5.5 4.5c.28.28.72.28 1 0l1.5-1.5 1.5 1.5c.28.28.72.28 1 0s.28-.72 0-1L14 14l-2-2-2 2-1.5 1.5c-.28.28-.28.72 0 1z" />
  </svg>
);

interface Exchange {
  id: string;
  name: string;
  icon: IconType;
  description: string;
}

// Custom Bitstamp Icon Component
const BitstampIcon = ({ className }: { className?: string }) => (
  <svg 
    xmlns="http://www.w3.org/2000/svg" 
    viewBox="0 0 24 24" 
    className={className}
    fill="currentColor"
  >
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h3l-4 4-4-4h3V7z"/>
  </svg>
);

// Custom Gemini Icon Component  
const GeminiIcon = ({ className }: { className?: string }) => (
  <svg 
    xmlns="http://www.w3.org/2000/svg" 
    viewBox="0 0 24 24" 
    className={className}
    fill="currentColor"
  >
    <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
  </svg>
);

const exchanges: Exchange[] = [
  {
    id: "coinbase",
    name: "Coinbase Advanced",
    icon: SiCoinbase,
    description: "US-based regulated exchange with institutional features",
  },
  {
    id: "kraken",
    name: "Kraken",
    icon: KrakenIcon as unknown as IconType,
    description: "Security-focused US/EU regulated exchange",
  },
  {
    id: "bitstamp",
    name: "Bitstamp",
    icon: BitstampIcon as unknown as IconType,
    description: "Europe's longest-running regulated exchange",
  },
  {
    id: "gemini",
    name: "Gemini",
    icon: GeminiIcon as unknown as IconType,
    description: "US-regulated Winklevoss exchange",
  }];

function ExchangeCard({ exchange }: { exchange: Exchange }) {
  const [isConnecting, setIsConnecting] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [, navigate] = useLocation();

  const handleConnect = () => {
    if (isConnected) return;
    navigate(`/exchange-setup/${exchange.id}/new`);
  };

  const Icon = exchange.icon;

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Icon className="h-8 w-8" />
            <div>
              <h3 className="font-semibold">{exchange.name}</h3>
              <p className="text-sm text-muted-foreground">{exchange.description}</p>
            </div>
          </div>
          <Button 
            variant={isConnected ? "outline" : "default"}
            onClick={handleConnect}
          >
            {isConnected ? (
              <>
                <Check className="h-4 w-4 mr-2 text-green-500" />
                Connected
              </>
            ) : (
              <>
                <Plus className="h-4 w-4 mr-2" />
                Connect API
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Exchanges() {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Connected Exchanges</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            <p className="text-sm text-muted-foreground">
              Connect your cryptocurrency exchanges to start trading. Your API keys are encrypted and stored securely.
            </p>

            {/* Educational message about API Keys */}
            <Card className="bg-primary/5 border-primary/20">
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <Anchor className="h-6 w-6 text-primary flex-shrink-0 mt-1" />
                  <div>
                    <h3 className="font-medium text-base mb-2">How API Keys Work with Copy Bot Trading</h3>
                    <div className="text-sm space-y-2 text-muted-foreground">
                      <p>
                        To connect your exchange to EasyBot, you'll use something called API keys. These are secure credentials 
                        created from your exchange account that allow EasyBot to send trading signals—nothing more.
                      </p>
                      <p>
                        Botli operates as signal generation software only. We never control your funds or execute trades directly.
                      </p>
                      <p>
                        When you connect API keys, ensure they have read-only or trading permissions only—never withdrawal access. 
                        Our software delivers signals to your exchange for your independent evaluation and execution.
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="grid gap-4 md:grid-cols-2">
              {exchanges.map((exchange) => (
                <ExchangeCard key={exchange.id} exchange={exchange} />
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}