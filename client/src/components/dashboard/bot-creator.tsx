import { useState } from 'react';
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Bot, History, TrendingUp, LineChart, Rocket } from "lucide-react";
import { useTutorial } from "@/hooks/use-tutorial";

const TRADING_PAIRS = [
  { value: 'BTCUSDT', label: 'BTC/USDT' },
  { value: 'ETHUSDT', label: 'ETH/USDT' },
  { value: 'SOLUSDC', label: 'SOL/USDC' },
  { value: 'BNBUSDT', label: 'BNB/USDT' },
];

const STRATEGIES = [
  {
    id: 'ema-cross',
    name: 'EMA Crossover',
    description: 'Uses exponential moving average crossovers to identify trends',
  },
  {
    id: 'rsi-div',
    name: 'RSI Divergence',
    description: 'Identifies potential reversals using RSI divergence',
  },
  {
    id: 'grid',
    name: 'Grid Trading',
    description: 'Places buy and sell orders at regular price intervals',
  },
  {
    id: 'dca',
    name: 'Dollar Cost Averaging',
    description: 'Automatically buys at regular time intervals',
  },
];

export default function BotCreator() {
  const { startTutorial } = useTutorial();
  const [selectedStrategy, setSelectedStrategy] = useState('');
  const [selectedPairs, setSelectedPairs] = useState<string[]>([]);
  const [riskSettings, setRiskSettings] = useState({
    positionSize: 100,
    stopLoss: 2,
    takeProfit: 4,
  });
  const [backtestResults, setBacktestResults] = useState<any>(null);
  const [isBacktesting, setIsBacktesting] = useState(false);

  const handleStartTutorial = () => {
    startTutorial('bot-creation');
  };

  const handleBacktest = () => {
    setIsBacktesting(true);
    // Simulate backtest results after a delay
    setTimeout(() => {
      setBacktestResults({
        totalTrades: 48,
        winRate: '68%',
        profit: '+12.4%',
        sharpeRatio: 1.8,
        maxDrawdown: '-8.2%',
      });
      setIsBacktesting(false);
    }, 2000);
  };

  return (
    <div className="space-y-4 max-w-[85%] mx-auto">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold mb-1">Create New Bot</h2>
          <p className="text-muted-foreground text-sm">
            Configure your trading strategy step by step
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleStartTutorial}>
          Start Tutorial
        </Button>
      </div>

      <Card className="p-4">
        <h3 className="text-lg font-semibold mb-3">1. Choose Strategy</h3>
        <div data-tutorial="strategy-selector" className="grid grid-cols-2 gap-3">
          {STRATEGIES.map((strategy) => (
            <Card 
              key={strategy.id}
              className={`p-3 cursor-pointer hover:border-primary transition-colors ${
                selectedStrategy === strategy.id ? 'border-primary' : ''
              }`}
              onClick={() => setSelectedStrategy(strategy.id)}
            >
              <h4 className="font-medium">{strategy.name}</h4>
              <p className="text-sm text-muted-foreground">{strategy.description}</p>
            </Card>
          ))}
        </div>
      </Card>

      <Card className="p-4">
        <h3 className="text-lg font-semibold mb-3">2. Select Trading Pairs</h3>
        <div data-tutorial="pairs-selector" className="space-y-3">
          {TRADING_PAIRS.map((pair) => (
            <div key={pair.value} className="flex items-center gap-2">
              <input
                type="checkbox"
                id={pair.value}
                checked={selectedPairs.includes(pair.value)}
                onChange={(e) => {
                  if (e.target.checked) {
                    setSelectedPairs([...selectedPairs, pair.value]);
                  } else {
                    setSelectedPairs(selectedPairs.filter(p => p !== pair.value));
                  }
                }}
                className="w-4 h-4"
              />
              <label htmlFor={pair.value}>{pair.label}</label>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-4">
        <h3 className="text-lg font-semibold mb-3">3. Risk Management</h3>
        <div data-tutorial="risk-settings" className="space-y-6">
          <div className="space-y-2">
            <label className="text-sm">Position Size (USDT)</label>
            <Input
              type="number"
              value={riskSettings.positionSize}
              onChange={(e) => setRiskSettings({
                ...riskSettings,
                positionSize: Number(e.target.value)
              })}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm">Stop Loss (%)</label>
            <Slider
              value={[riskSettings.stopLoss]}
              onValueChange={(value) => setRiskSettings({
                ...riskSettings,
                stopLoss: value[0]
              })}
              max={10}
              step={0.1}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm">Take Profit (%)</label>
            <Slider
              value={[riskSettings.takeProfit]}
              onValueChange={(value) => setRiskSettings({
                ...riskSettings,
                takeProfit: value[0]
              })}
              max={20}
              step={0.1}
            />
          </div>
        </div>
      </Card>

      <Card className="p-4">
        <h3 className="text-lg font-semibold mb-3">4. Backtest Strategy</h3>
        <div className="space-y-4">
          <Button 
            data-tutorial="backtest-button"
            onClick={handleBacktest}
            disabled={isBacktesting}
            className="w-full"
          >
            <History className="mr-2 h-4 w-4" />
            {isBacktesting ? 'Running Backtest...' : 'Start Backtest'}
          </Button>

          {backtestResults && (
            <div data-tutorial="backtest-results" className="grid grid-cols-3 gap-4">
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Win Rate</p>
                <p className="text-lg font-semibold">{backtestResults.winRate}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Total Profit</p>
                <p className="text-lg font-semibold text-green-500">
                  {backtestResults.profit}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Max Drawdown</p>
                <p className="text-lg font-semibold text-red-500">
                  {backtestResults.maxDrawdown}
                </p>
              </div>
            </div>
          )}
        </div>
      </Card>

      {backtestResults && (
        <Card className="p-4">
          <h3 className="text-lg font-semibold mb-3">5. Deploy Bot</h3>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Your strategy has been tested and is ready for deployment.
              Choose your trading mode to begin.
            </p>
            <div className="flex gap-2">
              <Button data-tutorial="deploy-button" className="flex-1">
                <Rocket className="mr-2 h-4 w-4" />
                Deploy to Paper Trading
              </Button>
              <Button variant="outline" className="flex-1">
                <Bot className="mr-2 h-4 w-4" />
                Deploy to Live Trading
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}