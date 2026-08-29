import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Webhook, 
  Settings, 
  TrendingUp, 
  Clock, 
  Building, 
  DollarSign,
  Target,
  BarChart3,
  Users,
  Lock,
  ExternalLink,
  Plus,
  Copy
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { Bot } from "@/components/dashboard/types";

interface WebhookFormData {
  name: string;
  description: string;
  pair: string;
  timeframe: string;
  exchange: string;
}

interface BotConfigData extends WebhookFormData {
  metrics: {
    winRate: string;
    totalTrades: string;
    profitFactor: string;
    maxDrawdown: string;
    averageWin: string;
    averageLoss: string;
  };
  creationType: 'private' | 'marketplace';
}

export default function StrategyCreator() {
  const [activeStep, setActiveStep] = useState<'webhook' | 'config'>('webhook');
  const [webhookData, setWebhookData] = useState<WebhookFormData>({
    name: '',
    description: '',
    pair: '',
    timeframe: '',
    exchange: ''
  });
  const [configData, setConfigData] = useState<BotConfigData>({
    ...webhookData,
    metrics: {
      winRate: '',
      totalTrades: '',
      profitFactor: '',
      maxDrawdown: '',
      averageWin: '',
      averageLoss: ''
    },
    creationType: 'private'
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Get existing webhooks/strategies
  const { data: existingBots = [], isLoading: botsLoading } = useQuery({
    queryKey: ['/api/bots'],
    staleTime: 30000
  });

  // Create bot mutation
  const createBotMutation = useMutation({
    mutationFn: async (data: BotConfigData) => {
      const botPayload = {
        name: data.name,
        strategy: 'custom',
        config: {
          pair: data.pair,
          interval: data.timeframe,
          exchange: data.exchange,
          description: data.description
        },
        metrics: {
          winRate: parseFloat(data.metrics.winRate) || 0,
          totalTrades: parseInt(data.metrics.totalTrades) || 0,
          profitFactor: parseFloat(data.metrics.profitFactor) || 0,
          maxDrawdown: parseFloat(data.metrics.maxDrawdown) || 0,
          averageWin: parseFloat(data.metrics.averageWin) || 0,
          averageLoss: parseFloat(data.metrics.averageLoss) || 0
        },
        active: false,
        isPublished: data.creationType === 'marketplace'
      };

      return apiRequest('/api/bots', {
        method: 'POST',
        body: JSON.stringify(botPayload)
      });
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
      queryClient.invalidateQueries({ queryKey: ['/api/bots/inactive'] });
      queryClient.invalidateQueries({ queryKey: ['/api/bots/published'] });
      
      toast({
        title: "Strategy Created",
        description: configData.creationType === 'marketplace' 
          ? `${data.name} published to marketplace with webhook key: ${data.webhookKey}`
          : `${data.name} created for private use with webhook key: ${data.webhookKey}`
      });

      // Reset form
      setWebhookData({ name: '', description: '', pair: '', timeframe: '', exchange: '' });
      setConfigData({
        name: '', description: '', pair: '', timeframe: '', exchange: '',
        metrics: { winRate: '', totalTrades: '', profitFactor: '', maxDrawdown: '', averageWin: '', averageLoss: '' },
        creationType: 'private'
      });
      setActiveStep('webhook');
    },
    onError: (error: any) => {
      toast({
        title: "Creation Failed",
        description: error.message || "Failed to create strategy",
        variant: "destructive"
      });
    }
  });

  const handleWebhookNext = () => {
    if (!webhookData.name || !webhookData.pair || !webhookData.timeframe || !webhookData.exchange) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields",
        variant: "destructive"
      });
      return;
    }
    
    setConfigData(prev => ({
      ...prev,
      ...webhookData
    }));
    setActiveStep('config');
  };

  const handleCreateBot = () => {
    createBotMutation.mutate(configData);
  };

  const copyWebhookKey = (webhookKey: string) => {
    navigator.clipboard.writeText(webhookKey);
    toast({
      title: "Copied",
      description: "Webhook key copied to clipboard"
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto p-6 w-full lg:max-w-[85%]">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-foreground mb-2">Strategy Creator</h1>
          <p className="text-muted-foreground">Create trading strategies and webhooks for TradingView integration</p>
        </div>

        <Tabs value={activeStep} onValueChange={(value) => setActiveStep(value as 'webhook' | 'config')} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="webhook" className="flex items-center space-x-2">
              <Webhook className="h-4 w-4" />
              <span>Step 1: Webhook Creation</span>
            </TabsTrigger>
            <TabsTrigger value="config" className="flex items-center space-x-2" disabled={!webhookData.name}>
              <Settings className="h-4 w-4" />
              <span>Step 2: Bot Configuration</span>
            </TabsTrigger>
          </TabsList>

          {/* Step 1: Webhook Creation */}
          <TabsContent value="webhook" className="mt-6">
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Webhook Form */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Webhook className="h-5 w-5" />
                    Create Webhook Strategy
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="name">Strategy Name *</Label>
                    <Input
                      id="name"
                      value={webhookData.name}
                      onChange={(e) => setWebhookData(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="e.g., BTC Trend Following"
                    />
                  </div>

                  <div>
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      value={webhookData.description}
                      onChange={(e) => setWebhookData(prev => ({ ...prev, description: e.target.value }))}
                      placeholder="Describe your trading strategy..."
                      rows={3}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="pair">Trading Pair *</Label>
                      <Input
                        id="pair"
                        value={webhookData.pair}
                        onChange={(e) => setWebhookData(prev => ({ ...prev, pair: e.target.value }))}
                        placeholder="BTC/USDT"
                      />
                    </div>
                    <div>
                      <Label htmlFor="timeframe">Timeframe *</Label>
                      <Select onValueChange={(value) => setWebhookData(prev => ({ ...prev, timeframe: value }))}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select timeframe" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1m">1 Minute</SelectItem>
                          <SelectItem value="5m">5 Minutes</SelectItem>
                          <SelectItem value="15m">15 Minutes</SelectItem>
                          <SelectItem value="1h">1 Hour</SelectItem>
                          <SelectItem value="4h">4 Hours</SelectItem>
                          <SelectItem value="1d">1 Day</SelectItem>
                          <SelectItem value="1w">1 Week</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="exchange">Trained On Exchange *</Label>
                    <Select onValueChange={(value) => setWebhookData(prev => ({ ...prev, exchange: value }))}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select exchange" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="binance">Binance</SelectItem>
                        <SelectItem value="coinbase">Coinbase</SelectItem>
                        <SelectItem value="kraken">Kraken</SelectItem>
                        <SelectItem value="bybit">Bybit</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <Button 
                    onClick={handleWebhookNext} 
                    className="w-full"
                    disabled={!webhookData.name || !webhookData.pair || !webhookData.timeframe || !webhookData.exchange}
                  >
                    Next: Configure Strategy
                  </Button>
                </CardContent>
              </Card>

              {/* Existing Webhooks */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="h-5 w-5" />
                    Existing Strategies
                    <Badge variant="secondary">{existingBots.length}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {botsLoading ? (
                    <div className="flex items-center justify-center h-32">
                      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                    </div>
                  ) : existingBots.length === 0 ? (
                    <div className="text-center py-8">
                      <Plus className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                      <p className="text-muted-foreground">No strategies created yet</p>
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-96 overflow-y-auto">
                      {existingBots.map((bot: Bot) => (
                        <div key={bot.id} className="border rounded-lg p-3">
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <h4 className="font-medium text-sm">{bot.name}</h4>
                                {bot.isPublished ? (
                                  <Badge variant="outline" className="text-xs">
                                    <ExternalLink className="h-3 w-3 mr-1" />
                                    Marketplace
                                  </Badge>
                                ) : (
                                  <Badge variant="default" className="text-xs">Personal</Badge>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground">
                                {bot.config?.pair || 'N/A'} • {bot.config?.interval || 'N/A'} • {bot.config?.exchange || 'N/A'}
                              </p>
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => copyWebhookKey(bot.webhookKey || '')}
                            >
                              <Copy className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Step 2: Bot Configuration */}
          <TabsContent value="config" className="mt-6">
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Configuration Form */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Settings className="h-5 w-5" />
                    Configure Strategy
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Pre-filled Strategy Info */}
                  <div className="bg-muted p-4 rounded-lg">
                    <h3 className="font-medium mb-2">Strategy Information</h3>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div><span className="text-muted-foreground">Name:</span> {configData.name}</div>
                      <div><span className="text-muted-foreground">Pair:</span> {configData.pair}</div>
                      <div><span className="text-muted-foreground">Timeframe:</span> {configData.timeframe}</div>
                      <div><span className="text-muted-foreground">Exchange:</span> {configData.exchange}</div>
                    </div>
                  </div>

                  {/* Backtested Metrics */}
                  <div>
                    <h3 className="font-medium mb-3">Backtested Performance Metrics</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="winRate">Win Rate (%)</Label>
                        <Input
                          id="winRate"
                          type="number"
                          value={configData.metrics.winRate}
                          onChange={(e) => setConfigData(prev => ({
                            ...prev,
                            metrics: { ...prev.metrics, winRate: e.target.value }
                          }))}
                          placeholder="65.5"
                        />
                      </div>
                      <div>
                        <Label htmlFor="totalTrades">Total Trades</Label>
                        <Input
                          id="totalTrades"
                          type="number"
                          value={configData.metrics.totalTrades}
                          onChange={(e) => setConfigData(prev => ({
                            ...prev,
                            metrics: { ...prev.metrics, totalTrades: e.target.value }
                          }))}
                          placeholder="150"
                        />
                      </div>
                      <div>
                        <Label htmlFor="profitFactor">Profit Factor</Label>
                        <Input
                          id="profitFactor"
                          type="number"
                          step="0.01"
                          value={configData.metrics.profitFactor}
                          onChange={(e) => setConfigData(prev => ({
                            ...prev,
                            metrics: { ...prev.metrics, profitFactor: e.target.value }
                          }))}
                          placeholder="1.85"
                        />
                      </div>
                      <div>
                        <Label htmlFor="maxDrawdown">Max Drawdown (%)</Label>
                        <Input
                          id="maxDrawdown"
                          type="number"
                          value={configData.metrics.maxDrawdown}
                          onChange={(e) => setConfigData(prev => ({
                            ...prev,
                            metrics: { ...prev.metrics, maxDrawdown: e.target.value }
                          }))}
                          placeholder="12.5"
                        />
                      </div>
                      <div>
                        <Label htmlFor="averageWin">Average Win (%)</Label>
                        <Input
                          id="averageWin"
                          type="number"
                          step="0.01"
                          value={configData.metrics.averageWin}
                          onChange={(e) => setConfigData(prev => ({
                            ...prev,
                            metrics: { ...prev.metrics, averageWin: e.target.value }
                          }))}
                          placeholder="2.8"
                        />
                      </div>
                      <div>
                        <Label htmlFor="averageLoss">Average Loss (%)</Label>
                        <Input
                          id="averageLoss"
                          type="number"
                          step="0.01"
                          value={configData.metrics.averageLoss}
                          onChange={(e) => setConfigData(prev => ({
                            ...prev,
                            metrics: { ...prev.metrics, averageLoss: e.target.value }
                          }))}
                          placeholder="1.5"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Creation Type */}
                  <div>
                    <Label>Creation Type</Label>
                    <div className="grid grid-cols-2 gap-4 mt-2">
                      <Button
                        variant={configData.creationType === 'private' ? 'default' : 'outline'}
                        onClick={() => setConfigData(prev => ({ ...prev, creationType: 'private' }))}
                        className="h-auto p-4 flex flex-col items-start"
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <Lock className="h-4 w-4" />
                          <span className="font-medium">Private Use</span>
                        </div>
                        <span className="text-xs text-left">Create for personal trading only</span>
                      </Button>
                      <Button
                        variant={configData.creationType === 'marketplace' ? 'default' : 'outline'}
                        onClick={() => setConfigData(prev => ({ ...prev, creationType: 'marketplace' }))}
                        className="h-auto p-4 flex flex-col items-start"
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <Users className="h-4 w-4" />
                          <span className="font-medium">Marketplace</span>
                        </div>
                        <span className="text-xs text-left">Publish for others to copy</span>
                      </Button>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Button 
                      variant="outline" 
                      onClick={() => setActiveStep('webhook')}
                      className="flex-1"
                    >
                      Back
                    </Button>
                    <Button 
                      onClick={handleCreateBot}
                      disabled={createBotMutation.isPending}
                      className="flex-1"
                    >
                      {createBotMutation.isPending ? 'Creating...' : 'Create Strategy'}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Preview Card */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5" />
                    Strategy Preview
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-medium">{configData.name || 'Strategy Name'}</h3>
                      <p className="text-sm text-muted-foreground">{configData.description || 'No description provided'}</p>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <span>{configData.timeframe || 'N/A'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Building className="h-4 w-4 text-muted-foreground" />
                        <span>{configData.exchange || 'N/A'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <TrendingUp className="h-4 w-4 text-muted-foreground" />
                        <span>{configData.pair || 'N/A'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {configData.creationType === 'marketplace' ? <Users className="h-4 w-4 text-muted-foreground" /> : <Lock className="h-4 w-4 text-muted-foreground" />}
                        <span>{configData.creationType === 'marketplace' ? 'Marketplace' : 'Private'}</span>
                      </div>
                    </div>

                    {/* Metrics Preview */}
                    {(configData.metrics.winRate || configData.metrics.totalTrades) && (
                      <div>
                        <h4 className="font-medium mb-2">Performance Metrics</h4>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          {configData.metrics.winRate && <div><span className="text-muted-foreground">Win Rate:</span> {configData.metrics.winRate}%</div>}
                          {configData.metrics.totalTrades && <div><span className="text-muted-foreground">Total Trades:</span> {configData.metrics.totalTrades}</div>}
                          {configData.metrics.profitFactor && <div><span className="text-muted-foreground">Profit Factor:</span> {configData.metrics.profitFactor}</div>}
                          {configData.metrics.maxDrawdown && <div><span className="text-muted-foreground">Max Drawdown:</span> {configData.metrics.maxDrawdown}%</div>}
                        </div>
                      </div>
                    )}

                    <div className="p-3 bg-blue-50 dark:bg-blue-950/20 rounded-lg border border-blue-200 dark:border-blue-800">
                      <p className="text-sm text-blue-700 dark:text-blue-300">
                        {configData.creationType === 'marketplace' 
                          ? 'This strategy will be published to the marketplace for others to copy and use.'
                          : 'This strategy will be created for your private use. You can launch it for live trading by connecting your API keys.'
                        }
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}