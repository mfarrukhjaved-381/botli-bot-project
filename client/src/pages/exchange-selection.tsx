import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { SiBinance, SiCoinbase, SiKucoin, SiOkx, SiBitcoin } from "react-icons/si";
import { useState } from "react";

// Custom Kraken Icon Component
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

interface ExchangeOption {
  name: string;
  icon: React.ElementType;
  description: string;
  active: boolean;
  region?: string;
  features?: string[];
}

const exchanges: ExchangeOption[] = [
  {
    name: "Binance",
    icon: SiBinance,
    description: "Global leader in crypto trading",
    active: true,
    region: "Global",
    features: ["Spot", "Futures", "Options", "DCA"]
  },
  {
    name: "Coinbase",
    icon: SiCoinbase,
    description: "US regulated exchange",
    active: true,
    region: "US/EU",
    features: ["Spot", "DCA"]
  },
  {
    name: "KuCoin",
    icon: SiKucoin,
    description: "Wide range of altcoins",
    active: true,
    region: "Global",
    features: ["Spot", "Futures", "Margin"]
  },
  {
    name: "OKX",
    icon: SiOkx,
    description: "Advanced trading platform",
    active: true,
    region: "Global",
    features: ["Spot", "Futures", "Options"]
  },
  {
    name: "BitStamp",
    icon: SiBitcoin,
    description: "Oldest crypto exchange",
    active: true,
    region: "EU/Global",
    features: ["Spot", "Margin"]
  },
  {
    name: "Kraken",
    icon: KrakenIcon,
    description: "Established US exchange",
    active: true,
    region: "US/EU",
    features: ["Spot", "Futures", "Margin"]
  },
  {
    name: "Gemini",
    icon: SiBitcoin,
    description: "Regulated US exchange",
    active: true,
    region: "US",
    features: ["Spot", "DCA"]
  }
];

export default function ExchangeSelection() {
  const [selectedExchanges, setSelectedExchanges] = useState<string[]>([]);

  const toggleExchange = (exchangeName: string) => {
    setSelectedExchanges(prev =>
      prev.includes(exchangeName)
        ? prev.filter(name => name !== exchangeName)
        : [...prev, exchangeName]
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="absolute top-4 right-4 flex gap-2">
        <Link href="/auth">
          <Button variant="outline">Login</Button>
        </Link>
        <Link href="/dashboard">
          <Button variant="outline">Go to Dashboard</Button>
        </Link>
      </div>
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="text-center mb-8 max-w-5xl">
          <h1 className="text-4xl font-bold mb-4">Choose Your Exchange</h1>
          <p className="text-xl text-muted-foreground mb-12">
            Select the exchanges you'd like to connect your trading bot with
          </p>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {exchanges.map((exchange) => {
              const isSelected = selectedExchanges.includes(exchange.name);
              return (
                <Card
                  key={exchange.name}
                  className={`hover:border-primary transition-colors ${
                    exchange.active ? "" : "opacity-50"
                  } ${isSelected ? "border-yellow-400 bg-yellow-400/10" : ""}`}
                >
                  <CardContent className="p-4 text-center">
                    <div className="flex items-center mb-2">
                      <exchange.icon className="h-6 w-6 mr-2" />
                      <h2 className="text-base font-semibold">{exchange.name}</h2>
                    </div>
                    <div className="text-xs text-muted-foreground mb-2">
                      <p className="mb-1">{exchange.description}</p>
                      <p className="text-primary">{exchange.region}</p>
                    </div>
                    <div className="flex flex-wrap gap-1 mb-3">
                      {exchange.features?.map((feature) => (
                        <span key={feature} className="text-[10px] bg-secondary px-1.5 py-0.5 rounded">
                          {feature}
                        </span>
                      ))}
                    </div>
                    <Button
                      className={`w-full text-xs py-1 h-8 ${isSelected ? "bg-yellow-400 hover:bg-yellow-500 text-black" : ""}`}
                      disabled={!exchange.active}
                      onClick={() => toggleExchange(exchange.name)}
                    >
                      {isSelected ? "Selected" : "Select"}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="mt-12 flex justify-center gap-4">
            <Link href="/">
              <Button
                variant="outline"
                size="lg"
                className="min-w-[200px]"
              >
                Back
              </Button>
            </Link>
            <Link href="/strategy-selection">
              <Button
                size="lg"
                disabled={selectedExchanges.length === 0}
                className="min-w-[200px]"
              >
                Continue to Strategy Selection
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}