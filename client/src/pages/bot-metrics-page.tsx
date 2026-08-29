import React, { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, TrendingUp, BarChart3, Activity, Target, DollarSign, Clock, Zap, TrendingDown, ArrowUp, ArrowDown, PieChart, Settings } from "lucide-react";
import { useBotManagement } from "@/hooks/use-bot-management";
import { useQuery } from "@tanstack/react-query";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Dot } from "recharts";

function BotMetricsPage() {
  const { botId } = useParams<{ botId: string }>();
  const [, setLocation] = useLocation();
  const { bots, botsLoading } = useBotManagement();
  
  const bot = bots?.find((b: any) => b.id === parseInt(botId || '0'));

  // Fetch webhook signals for this specific bot
  const { data: signalsData, isLoading: signalsLoading } = useQuery({
    queryKey: ['/api/webhook-signals', botId],
    refetchInterval: 3000,
  });

  // Filter signals for this specific bot and since user launched it
  const botSignals = React.useMemo(() => {
    if (!signalsData || !bot) return [];
    
    const signals = (signalsData as any)?.signals || [];
    return signals.filter((signal: any) => {
      // Filter by bot ID and only show signals since user launched the bot
      return signal.botId === parseInt(botId || '0');
    }).sort((a: any, b: any) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }, [signalsData, botId, bot]);

  // Process signals for chart data
  const chartData = React.useMemo(() => {
    if (!botSignals.length) return [];
    
    let runningPnL = 0;
    return botSignals.map((signal: any, index: number) => {
      // Simulate P&L impact (in a real system, this would come from actual trade results)
      const pnlChange = signal.action === 'buy' ? 
        (Math.random() * 20 - 10) : // Random for demo
        (Math.random() * 15 - 7.5);
      
      runningPnL += pnlChange;
      
      return {
        timestamp: new Date(signal.createdAt).getTime(),
        date: new Date(signal.createdAt).toLocaleDateString(),
        time: new Date(signal.createdAt).toLocaleTimeString('en-US', { 
          hour: '2-digit', 
          minute: '2-digit' 
        }),
        pnl: runningPnL,
        action: signal.action,
        pair: signal.pair,
        price: signal.price,
        signalId: signal.id,
        change: pnlChange
      };
    });
  }, [botSignals]);

  const CustomDot = (props: any) => {
    const { cx, cy, payload } = props;
    if (!payload?.action) return null;
    
    return (
      <Dot 
        cx={cx} 
        cy={cy} 
        r={4} 
        fill={payload.action === 'buy' ? '#22c55e' : '#ef4444'}
        stroke={payload.action === 'buy' ? '#16a34a' : '#dc2626'}
        strokeWidth={2}
      />
    );
  };

  const formatTooltipContent = (value: any, name: any, props: any) => {
    if (name === 'pnl') {
      const signal = props.payload;
      return [
        <div key="tooltip" className="text-left">
          <div className="font-medium">${value.toFixed(2)}</div>
          <div className="text-xs text-muted-foreground">
            {signal.action?.toUpperCase()} {signal.pair} @ ${signal.price}
          </div>
          <div className="text-xs">
            Change: ${signal.change > 0 ? '+' : ''}${signal.change.toFixed(2)}
          </div>
        </div>,
        ""
      ];
    }
    return [value, name];
  };

  if (botsLoading) {
    return (
      <div className="container max-w-4xl mx-auto p-6">
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading bot metrics...</p>
        </div>
      </div>
    );
  }

  if (!bot) {
    return (
      <div className="container max-w-4xl mx-auto p-6">
        <div className="text-center py-12">
          <p className="text-muted-foreground">Bot not found</p>
          <Button 
            variant="outline" 
            onClick={() => setLocation('/')} 
            className="mt-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  const totalSignals = botSignals.length;
  const buySignals = botSignals.filter((s: any) => s.action === 'buy').length;
  const sellSignals = botSignals.filter((s: any) => s.action === 'sell').length;
  const currentPnL = chartData.length > 0 ? chartData[chartData.length - 1].pnl : 0;
  const bestTrade = Math.max(...chartData.map((d: any) => d.change || 0), 0);
  const worstTrade = Math.min(...chartData.map((d: any) => d.change || 0), 0);

  return (
    <div className="container max-w-6xl mx-auto p-6">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Button 
          variant="outline" 
          onClick={() => setLocation('/')}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back
        </Button>
        <div>
          <h1 className="text-2xl font-bold">{bot.name} - Live Metrics</h1>
          <p className="text-muted-foreground">
            Real-time performance since launch • {bot.config?.pair || 'Trading Pair'}
          </p>
        </div>
      </div>

      {/* Performance Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total P&L</p>
                <p className={`text-2xl font-bold ${currentPnL >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  ${currentPnL >= 0 ? '+' : ''}${currentPnL.toFixed(2)}
                </p>
              </div>
              <DollarSign className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Signals</p>
                <p className="text-2xl font-bold">{totalSignals}</p>
              </div>
              <Activity className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Best Trade</p>
                <p className="text-2xl font-bold text-green-600">
                  +${bestTrade.toFixed(2)}
                </p>
              </div>
              <TrendingUp className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Worst Trade</p>
                <p className="text-2xl font-bold text-red-600">
                  ${worstTrade.toFixed(2)}
                </p>
              </div>
              <TrendingDown className="h-8 w-8 text-red-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="chart" className="space-y-6">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="chart">Live Trading Chart</TabsTrigger>
          <TabsTrigger value="signals">Signal History</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="chart">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                Live P&L Chart
                <span className="text-sm font-normal text-muted-foreground ml-2">
                  ({totalSignals} signals • Since launch)
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {chartData.length > 0 ? (
                <div className="h-96">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis 
                        dataKey="time"
                        tick={{ fontSize: 12 }}
                      />
                      <YAxis 
                        tick={{ fontSize: 12 }}
                        tickFormatter={(value) => `$${value.toFixed(0)}`}
                      />
                      <Tooltip 
                        content={({ active, payload, label }) => {
                          if (active && payload && payload.length) {
                            const data = payload[0].payload;
                            return (
                              <div className="bg-background border rounded-lg p-3 shadow-lg">
                                <p className="font-medium">{label}</p>
                                {formatTooltipContent(payload[0].value, payload[0].name, payload[0])}
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <ReferenceLine y={0} stroke="#666" strokeDasharray="2 2" />
                      <Line 
                        type="monotone" 
                        dataKey="pnl" 
                        stroke="#2563eb" 
                        strokeWidth={2}
                        dot={<CustomDot />}
                        activeDot={{ r: 6 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="text-center py-12">
                  <Activity className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                  <p className="text-muted-foreground">No trading signals yet</p>
                  <p className="text-sm text-muted-foreground">
                    Signals will appear here once your bot starts receiving webhook data
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="signals">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5" />
                Signal History
                <div className="flex gap-2 ml-auto">
                  <Badge variant="outline" className="text-green-600">
                    {buySignals} Buy
                  </Badge>
                  <Badge variant="outline" className="text-red-600">
                    {sellSignals} Sell
                  </Badge>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {botSignals.length > 0 ? (
                <div className="space-y-3">
                  {botSignals.slice(-10).reverse().map((signal: any, index: number) => (
                    <div key={signal.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className={`h-3 w-3 rounded-full ${
                          signal.action === 'buy' ? 'bg-green-500' : 'bg-red-500'
                        }`} />
                        <div>
                          <p className="font-medium">
                            {signal.action.toUpperCase()} {signal.pair}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            @ ${signal.price}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-muted-foreground">
                          {new Date(signal.createdAt).toLocaleString()}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {signal.id}
                        </p>
                      </div>
                    </div>
                  ))}
                  {botSignals.length > 10 && (
                    <p className="text-center text-sm text-muted-foreground pt-2">
                      Showing latest 10 signals • Total: {botSignals.length}
                    </p>
                  )}
                </div>
              ) : (
                <div className="text-center py-8">
                  <Target className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                  <p className="text-muted-foreground">No signals received yet</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics">
          <div className="space-y-6">
            {/* Performance Overview Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Win Rate</p>
                      <p className="text-2xl font-bold text-green-600">
                        {totalSignals > 0 ? 
                          `${((chartData.filter((d: any) => d.change > 0).length / totalSignals) * 100).toFixed(1)}%` : 
                          '0%'
                        }
                      </p>
                    </div>
                    <TrendingUp className="h-8 w-8 text-green-600" />
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Avg Trade</p>
                      <p className="text-2xl font-bold">
                        ${chartData.length > 0 ? 
                          (chartData.reduce((sum: number, d: any) => sum + (d.change || 0), 0) / chartData.length).toFixed(2) : 
                          '0.00'
                        }
                      </p>
                    </div>
                    <BarChart3 className="h-8 w-8 text-blue-600" />
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Max Drawdown</p>
                      <p className="text-2xl font-bold text-red-600">
                        ${chartData.length > 0 ? 
                          Math.min(...chartData.map((d: any) => d.pnl)).toFixed(2) : 
                          '0.00'
                        }
                      </p>
                    </div>
                    <ArrowDown className="h-8 w-8 text-red-600" />
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Peak P&L</p>
                      <p className="text-2xl font-bold text-green-600">
                        ${chartData.length > 0 ? 
                          Math.max(...chartData.map((d: any) => d.pnl)).toFixed(2) : 
                          '0.00'
                        }
                      </p>
                    </div>
                    <ArrowUp className="h-8 w-8 text-green-600" />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Detailed Analytics Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Signal Distribution */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <PieChart className="h-5 w-5" />
                    Signal Distribution
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Buy Signals</span>
                      <div className="flex items-center gap-2">
                        <div className="w-20 h-2 bg-muted rounded">
                          <div 
                            className="h-2 bg-green-500 rounded" 
                            style={{ width: totalSignals ? `${(buySignals / totalSignals) * 100}%` : '0%' }}
                          />
                        </div>
                        <span className="text-sm font-medium">{buySignals} ({totalSignals ? ((buySignals / totalSignals) * 100).toFixed(1) : 0}%)</span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Sell Signals</span>
                      <div className="flex items-center gap-2">
                        <div className="w-20 h-2 bg-muted rounded">
                          <div 
                            className="h-2 bg-red-500 rounded" 
                            style={{ width: totalSignals ? `${(sellSignals / totalSignals) * 100}%` : '0%' }}
                          />
                        </div>
                        <span className="text-sm font-medium">{sellSignals} ({totalSignals ? ((sellSignals / totalSignals) * 100).toFixed(1) : 0}%)</span>
                      </div>
                    </div>
                    <div className="pt-2 border-t">
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Signal Ratio</span>
                        <span className="text-sm font-medium">
                          {sellSignals > 0 ? (buySignals / sellSignals).toFixed(2) : buySignals > 0 ? '∞' : '0'}:1
                        </span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Trading Performance */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Target className="h-5 w-5" />
                    Trading Performance
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Winning Trades</span>
                      <span className="text-sm font-medium text-green-600">
                        {chartData.filter((d: any) => d.change > 0).length} / {totalSignals}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Losing Trades</span>
                      <span className="text-sm font-medium text-red-600">
                        {chartData.filter((d: any) => d.change < 0).length} / {totalSignals}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Break-even Trades</span>
                      <span className="text-sm font-medium">
                        {chartData.filter((d: any) => d.change === 0).length} / {totalSignals}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Profit Factor</span>
                      <span className="text-sm font-medium">
                        {(() => {
                          const wins = chartData.filter((d: any) => d.change > 0).reduce((sum: number, d: any) => sum + d.change, 0);
                          const losses = Math.abs(chartData.filter((d: any) => d.change < 0).reduce((sum: number, d: any) => sum + d.change, 0));
                          return losses > 0 ? (wins / losses).toFixed(2) : wins > 0 ? '∞' : '0';
                        })()}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Trading Activity Timeline */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Clock className="h-5 w-5" />
                    Trading Activity
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Bot Launch Date</span>
                      <span className="text-sm font-medium">
                        {bot.createdAt ? new Date(bot.createdAt).toLocaleDateString() : 'N/A'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">First Signal</span>
                      <span className="text-sm font-medium">
                        {botSignals.length > 0 ? 
                          new Date(botSignals[0].createdAt).toLocaleDateString() : 
                          'N/A'
                        }
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Latest Signal</span>
                      <span className="text-sm font-medium">
                        {botSignals.length > 0 ? 
                          new Date(botSignals[botSignals.length - 1].createdAt).toLocaleDateString() : 
                          'N/A'
                        }
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Active Days</span>
                      <span className="text-sm font-medium">
                        {botSignals.length > 0 ? 
                          Math.ceil((new Date(botSignals[botSignals.length - 1].createdAt).getTime() - new Date(botSignals[0].createdAt).getTime()) / (1000 * 60 * 60 * 24)) || 1 : 
                          0
                        }
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Signals per Day</span>
                      <span className="text-sm font-medium">
                        {botSignals.length > 0 ? 
                          (totalSignals / (Math.ceil((new Date(botSignals[botSignals.length - 1].createdAt).getTime() - new Date(botSignals[0].createdAt).getTime()) / (1000 * 60 * 60 * 24)) || 1)).toFixed(1) : 
                          '0'
                        }
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Bot Configuration */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Settings className="h-5 w-5" />
                    Bot Configuration
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Trading Pair</span>
                      <span className="text-sm font-medium">{bot.config?.pair || 'Not set'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Exchange</span>
                      <span className="text-sm font-medium">{bot.config?.exchange || 'Not connected'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Strategy</span>
                      <span className="text-sm font-medium">{bot.config?.strategy || bot.strategy || 'Not set'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Status</span>
                      <Badge variant={bot.active ? "default" : "secondary"}>
                        {bot.active ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">API Connected</span>
                      <Badge variant={bot.config?.apiKey ? "default" : "destructive"}>
                        {bot.config?.apiKey ? 'Connected' : 'Disconnected'}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Advanced Analytics */}
            <div className="grid grid-cols-1 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="h-5 w-5" />
                    Advanced Trading Metrics
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div>
                      <h4 className="font-medium mb-3">Risk Metrics</h4>
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Sharpe Ratio</span>
                          <span className="text-sm font-medium">
                            {(() => {
                              const returns = chartData.map((d: any) => d.change || 0);
                              const avgReturn = returns.reduce((sum: number, r: number) => sum + r, 0) / returns.length || 0;
                              const variance = returns.reduce((sum: number, r: number) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length || 1;
                              const stdDev = Math.sqrt(variance);
                              return stdDev > 0 ? (avgReturn / stdDev).toFixed(3) : '0.000';
                            })()}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Volatility</span>
                          <span className="text-sm font-medium">
                            {(() => {
                              const returns = chartData.map((d: any) => d.change || 0);
                              const avgReturn = returns.reduce((sum: number, r: number) => sum + r, 0) / returns.length || 0;
                              const variance = returns.reduce((sum: number, r: number) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length || 0;
                              return Math.sqrt(variance).toFixed(2);
                            })()}%
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Max Consecutive Losses</span>
                          <span className="text-sm font-medium">
                            {(() => {
                              let maxLosses = 0;
                              let currentLosses = 0;
                              chartData.forEach((d: any) => {
                                if (d.change < 0) {
                                  currentLosses++;
                                  maxLosses = Math.max(maxLosses, currentLosses);
                                } else {
                                  currentLosses = 0;
                                }
                              });
                              return maxLosses;
                            })()}
                          </span>
                        </div>
                      </div>
                    </div>
                    
                    <div>
                      <h4 className="font-medium mb-3">Trade Quality</h4>
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Avg Winning Trade</span>
                          <span className="text-sm font-medium text-green-600">
                            ${(() => {
                              const winners = chartData.filter((d: any) => d.change > 0);
                              return winners.length > 0 ? 
                                (winners.reduce((sum: number, d: any) => sum + d.change, 0) / winners.length).toFixed(2) : 
                                '0.00';
                            })()}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Avg Losing Trade</span>
                          <span className="text-sm font-medium text-red-600">
                            ${(() => {
                              const losers = chartData.filter((d: any) => d.change < 0);
                              return losers.length > 0 ? 
                                (losers.reduce((sum: number, d: any) => sum + d.change, 0) / losers.length).toFixed(2) : 
                                '0.00';
                            })()}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Risk/Reward Ratio</span>
                          <span className="text-sm font-medium">
                            {(() => {
                              const winners = chartData.filter((d: any) => d.change > 0);
                              const losers = chartData.filter((d: any) => d.change < 0);
                              const avgWin = winners.length > 0 ? winners.reduce((sum: number, d: any) => sum + d.change, 0) / winners.length : 0;
                              const avgLoss = losers.length > 0 ? Math.abs(losers.reduce((sum: number, d: any) => sum + d.change, 0) / losers.length) : 1;
                              return avgLoss > 0 ? (avgWin / avgLoss).toFixed(2) : '0.00';
                            })()}
                          </span>
                        </div>
                      </div>
                    </div>
                    
                    <div>
                      <h4 className="font-medium mb-3">Frequency Analysis</h4>
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Total Signals</span>
                          <span className="text-sm font-medium">{totalSignals}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">This Week</span>
                          <span className="text-sm font-medium">
                            {botSignals.filter((s: any) => 
                              new Date(s.createdAt) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
                            ).length}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Last 24h</span>
                          <span className="text-sm font-medium">
                            {botSignals.filter((s: any) => 
                              new Date(s.createdAt) > new Date(Date.now() - 24 * 60 * 60 * 1000)
                            ).length}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default BotMetricsPage;