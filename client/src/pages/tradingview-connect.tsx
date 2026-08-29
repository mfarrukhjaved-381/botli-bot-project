import React, { useState } from 'react';
import { useLocation, useRoute } from 'wouter';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Loader2, ArrowLeft, TrendingUp, Shield, Zap, Target, CheckCircle, AlertTriangle, Copy, ExternalLink, Lock, Users, Calendar, Clock, Bot, KeyRound } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/use-auth';




// Validation schemas
const webhookSchema = z.object({
  name: z.string().min(1, 'Strategy name is required').max(100, 'Name must be under 100 characters'),
  description: z.string().max(500, 'Description must be under 500 characters').optional(),
  tradingPair: z.string().min(1, 'Trading pair is required'),
  exchange: z.string().optional(), // Exchange is selected when copying/launching bot
});

const strategySchema = z.object({
  timeframe: z.string().min(1, 'Timeframe is required'),
  entryLogic: z.string().min(1, 'Entry logic is required'),
  exitLogic: z.string().min(1, 'Exit logic is required'),
  targetPrice: z.number({
    required_error: "Target price is required",
    invalid_type_error: "Target price must be a number",
  }).min(0.01, 'Target price must be greater than 0'),
  stopLoss: z.number({
    required_error: "Stop loss is required", 
    invalid_type_error: "Stop loss must be a number",
  }).min(0.01, 'Stop loss must be greater than 0'),
  backtestStartDate: z.string().min(1, 'Backtest start date is required'),
  backtestEndDate: z.string().min(1, 'Backtest end date is required'),
  testingPeriodDays: z.number().min(1, 'Testing period must be at least 1 day').max(365, 'Testing period cannot exceed 365 days'),
});

type WebhookFormValues = z.infer<typeof webhookSchema>;
type StrategyFormValues = z.infer<typeof strategySchema>;

export default function TradingViewConnect() {
  const [location, navigate] = useLocation();
  const [, params] = useRoute('/tradingview-connect/:step?');
  const { toast } = useToast();
  const { user } = useAuth();

  // Show Coming Soon page for non-admin users
  if (!user?.isAdmin) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto text-center">
          <div className="mb-8">
            <div className="inline-flex items-center justify-center w-24 h-24 bg-primary/10 rounded-full mb-6">
              <Lock className="w-12 h-12 text-primary" />
            </div>
            <h1 className="text-4xl font-bold mb-4">Strategy Creator</h1>
            <p className="text-xl text-muted-foreground mb-8">
              Advanced strategy creation tools coming soon
            </p>
          </div>

          <Card className="p-8 mb-8">
            <div className="space-y-6">
              <div className="flex items-center justify-center space-x-3 text-lg font-semibold text-primary">
                <Clock className="w-6 h-6" />
                <span>Coming Soon</span>
              </div>
              
              <p className="text-muted-foreground">We're building powerful strategy creation tools that will allow you to design, backtest, and deploy custom trading strategies directly within Botli.</p>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="flex items-start space-x-3 p-3 rounded-lg border bg-card/50 hover:bg-card/80 transition-colors">
                  <TrendingUp className="w-5 h-5 text-blue-500 mt-0.5" />
                  <div>
                    <div className="font-medium">Visual Strategy Builder</div>
                    <div className="text-muted-foreground">Drag-and-drop interface for creating complex strategies</div>
                  </div>
                </div>
                
                <div className="flex items-start space-x-3 p-3 rounded-lg border bg-card/50 hover:bg-card/80 transition-colors">
                  <Shield className="w-5 h-5 text-green-500 mt-0.5" />
                  <div>
                    <div className="font-medium">Advanced Backtesting</div>
                    <div className="text-muted-foreground">Test strategies against historical market data</div>
                  </div>
                </div>
                
                <div className="flex items-start space-x-3 p-3 rounded-lg border bg-card/50 hover:bg-card/80 transition-colors">
                  <KeyRound className="w-5 h-5 text-purple-500 mt-0.5" />
                  <div>
                    <div className="font-medium">External Strategy Integration</div>
                    <div className="text-muted-foreground">Connect your current/external strategies via API keys</div>
                  </div>
                </div>
                
                <div className="flex items-start space-x-3 p-3 rounded-lg border bg-card/50 hover:bg-card/80 transition-colors">
                  <Users className="w-5 h-5 text-orange-500 mt-0.5" />
                  <div>
                    <div className="font-medium">Strategy Marketplace</div>
                    <div className="text-muted-foreground">Share and monetize your strategies</div>
                  </div>
                </div>
              </div>
              

            </div>
          </Card>
          
          <div className="text-sm text-muted-foreground">
            <p>In the meantime, explore our{" "}
              <button 
                onClick={() => navigate('/marketplace')}
                className="text-primary underline hover:no-underline"
              >
                strategy marketplace
              </button>
              {" "}to find proven trading strategies.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // State management
  const [currentStep, setCurrentStep] = useState(1);
  const [createdWebhook, setCreatedWebhook] = useState<any>(null);
  const [showPayment, setShowPayment] = useState(false);
  const [copied, setCopied] = useState(false);

  // Form initialization
  const webhookForm = useForm<WebhookFormValues>({
    resolver: zodResolver(webhookSchema),
    defaultValues: {
      name: '',
      description: '',
      tradingPair: 'BTC/USD',
    },
  });

  const strategyForm = useForm<StrategyFormValues>({
    resolver: zodResolver(strategySchema),
    defaultValues: {
      timeframe: '1h',
      entryLogic: '',
      exitLogic: '',
      targetPrice: undefined as any,
      stopLoss: undefined as any,
      backtestStartDate: '',
      backtestEndDate: '',
      testingPeriodDays: 30,
    },
  });

  // API mutations
  const createWebhookMutation = useMutation({
    mutationFn: async (data: WebhookFormValues) => {
      // Create the bot data object matching the expected format
      const botData = {
        name: data.name,
        strategy: 'TradingView', // Default strategy for webhook-based bots
        config: {
          pair: data.tradingPair || 'BTC/USD',
          interval: '1h', // Default interval
        },
        active: false, // All new bots start as inactive
        isPublished: false,
        subscriptionPrice: 0,
        description: data.description || 'TradingView strategy bot',
      };
      
      // Use the API request directly instead of the mutation wrapper
      const res = await apiRequest('POST', '/api/bots', botData);
      if (!res.ok) {
        throw new Error('Failed to create webhook bot');
      }
      return res.json();
    },
    onSuccess: (data) => {
      setCreatedWebhook(data);
      setCurrentStep(2);
      toast({
        title: 'Webhook Created Successfully',
        description: 'Your TradingView webhook is ready for configuration',
      });
      // Invalidate bots query to refresh the list
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error Creating Webhook',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const updateStrategyMutation = useMutation({
    mutationFn: async (data: StrategyFormValues) => {
      if (!createdWebhook) throw new Error('No webhook found');
      
      const response = await fetch(`/api/bots/${createdWebhook.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to update strategy');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
      toast({
        title: 'Strategy Configuration Complete',
        description: 'Your strategy has been saved and is ready for activation',
      });
      navigate('/dashboard');
    },
    onError: (error: Error) => {
      toast({
        title: 'Error Updating Strategy',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Handle form submissions
  const handleWebhookSubmit = (data: WebhookFormValues) => {
    // Simple name validation without CFTC validator
    if (!data.name || data.name.trim().length === 0) {
      toast({
        title: 'Validation Error',
        description: 'Strategy name is required',
        variant: 'destructive',
      });
      return;
    }
    
    // Add small delay for mobile touch event handling
    setTimeout(() => {
      createWebhookMutation.mutate(data);
    }, 50);
  };

  const handleStrategySubmit = (data: StrategyFormValues) => {
    // Validate that required fields are filled
    if (!data.targetPrice || !data.stopLoss) {
      toast({
        title: 'Validation Error',
        description: 'Please fill in both Target Price and Stop Loss fields',
        variant: 'destructive',
      });
      return;
    }
    updateStrategyMutation.mutate(data);
  };

  const copyWebhookUrl = () => {
    if (createdWebhook?.webhookKey) {
      const webhookUrl = `${window.location.origin}/webhook/${createdWebhook.webhookKey}`;
      navigator.clipboard.writeText(webhookUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({
        title: 'Webhook URL Copied',
        description: 'Paste this URL in your TradingView alert settings',
      });
    }
  };

  if (showPayment) {
    return (
      <div className="min-h-screen">
        <div className="p-4 text-center">
          <p className="text-muted-foreground">Payment form will be available soon</p>
          <Button onClick={() => setShowPayment(false)} className="mt-4">
            Back to Strategy
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto py-8 px-4 max-w-4xl">
        <Button 
          variant="ghost" 
          className="mb-6" 
          onClick={() => navigate('/dashboard')}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Dashboard
        </Button>

        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">TradingView Connect</h1>
          <p className="text-muted-foreground">
            Connect TradingView to your Botli account with our streamlined 2-step process
          </p>
        </div>

        {/* Progress Steps */}
        <div className="flex items-center mb-8">
          <div className={`flex items-center ${currentStep >= 1 ? 'text-primary' : 'text-muted-foreground'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${currentStep >= 1 ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
              {currentStep > 1 ? <CheckCircle className="h-5 w-5" /> : '1'}
            </div>
            <span className="ml-2 hidden sm:inline">Create Webhook</span>
          </div>
          <div className="flex-1 h-px bg-border mx-4"></div>
          <div className={`flex items-center ${currentStep >= 2 ? 'text-primary' : 'text-muted-foreground'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${currentStep >= 2 ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
              2
            </div>
            <span className="ml-2 hidden sm:inline">Configure Strategy</span>
          </div>
        </div>

        {/* Step 1: Create Webhook */}
        {currentStep === 1 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5" />
                Step 1: Create Strategy Webhook
              </CardTitle>
              <CardDescription>
                Set up your webhook endpoint for TradingView signal integration
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...webhookForm}>
                <form 
                  onSubmit={webhookForm.handleSubmit(handleWebhookSubmit)} 
                  className="space-y-6"
                >
                  <FormField
                    control={webhookForm.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Strategy Name</FormLabel>
                        <FormControl>
                          <Input placeholder="My Trading Strategy" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={webhookForm.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description (Optional)</FormLabel>
                        <FormControl>
                          <Input placeholder="Brief description of your strategy..." {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={webhookForm.control}
                    name="tradingPair"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Trading Pair</FormLabel>
                        <FormControl>
                          <Input placeholder="BTC/USD" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Alert>
                    <Shield className="h-4 w-4" />
                    <AlertDescription>
                      Your webhook will be created as inactive. No API credentials are required at this stage.
                    </AlertDescription>
                  </Alert>

                  <Button 
                    type="submit" 
                    className="w-full" 
                    disabled={createWebhookMutation.isPending}
                  >
                    {createWebhookMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Creating Webhook...
                      </>
                    ) : (
                      'Create Webhook'
                    )}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>
        )}

        {/* Step 2: Configure Strategy */}
        {currentStep === 2 && createdWebhook && (
          <div className="space-y-6">
            {/* Webhook URL Display */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-green-500" />
                  Webhook Created Successfully
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <Label>Your Webhook URL</Label>
                    <div className="flex gap-2 mt-1">
                      <Input 
                        value={`${window.location.origin}/webhook/${createdWebhook.webhookKey}`}
                        readOnly
                        className="font-mono text-sm"
                      />
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={copyWebhookUrl}
                        className={copied ? 'text-green-500' : ''}
                      >
                        {copied ? <CheckCircle className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                  
                  <Alert>
                    <ExternalLink className="h-4 w-4" />
                    <AlertDescription>
                      Copy this URL and paste it in your TradingView alert webhook settings. 
                      Use POST method with JSON payload.
                    </AlertDescription>
                  </Alert>
                </div>
              </CardContent>
            </Card>

            {/* Strategy Configuration */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Step 2: Configure Strategy Parameters
                </CardTitle>
                <CardDescription>
                  Define your strategy's performance characteristics and settings
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Form {...strategyForm}>
                  <form onSubmit={strategyForm.handleSubmit(handleStrategySubmit)} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <FormField
                        control={strategyForm.control}
                        name="timeframe"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Timeframe</FormLabel>
                            <FormControl>
                              <select {...field} className="w-full p-2 border rounded-md bg-[#020817]">
                                <option value="1m">1 Minute</option>
                                <option value="5m">5 Minutes</option>
                                <option value="15m">15 Minutes</option>
                                <option value="1h">1 Hour</option>
                                <option value="4h">4 Hours</option>
                                <option value="1d">1 Day</option>
                                <option value="2d">2 Days</option>
                                <option value="4d">4 Days</option>
                                <option value="1w">1 Week</option>
                                <option value="2w">2 Weeks</option>
                                <option value="1M">1 Month</option>
                              </select>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />



                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField
                          control={strategyForm.control}
                          name="entryLogic"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Entry Logic</FormLabel>
                              <FormControl>
                                <textarea 
                                  {...field}
                                  className="w-full p-2 border rounded-md min-h-[80px] bg-[#020817]"
                                  placeholder="Describe your entry conditions..."
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={strategyForm.control}
                          name="exitLogic"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Exit Logic</FormLabel>
                              <FormControl>
                                <textarea 
                                  {...field}
                                  className="w-full p-2 border rounded-md min-h-[80px] bg-[#020817]"
                                  placeholder="Describe your exit conditions..."
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>


                      <div className="space-y-4">
                        <h3 className="text-lg font-medium">Backtest Parameters</h3>
                        
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <FormField
                            control={strategyForm.control}
                            name="backtestStartDate"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Backtest Start Date</FormLabel>
                                <FormControl>
                                  <Input 
                                    type="date" 
                                    {...field}
                                    className="bg-[#020817]"
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={strategyForm.control}
                            name="backtestEndDate"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Backtest End Date</FormLabel>
                                <FormControl>
                                  <Input 
                                    type="date" 
                                    {...field}
                                    className="bg-[#020817]"
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />


                        </div>
                      </div>
                    </div>



                    <Button 
                      type="submit" 
                      className="w-full" 
                      disabled={updateStrategyMutation.isPending}
                    >
                      {updateStrategyMutation.isPending ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Saving Strategy...
                        </>
                      ) : (
                        'Complete Strategy Setup'
                      )}
                    </Button>
                  </form>
                </Form>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Strategy Creator Package Card */}
        <Card className="mt-8 max-w-2xl mx-auto">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Strategy Creator Package</CardTitle>
          </CardHeader>
          <CardContent className="pb-3">
            <div className="space-y-3">
              <div className="flex justify-between items-center mb-1 pb-1 border-b">
                <h3 className="font-medium text-sm">Premium Features</h3>
                <div className="text-lg font-bold text-primary">$99</div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex items-center text-sm">
                    <CheckCircle className="h-4 w-4 text-green-500 mr-2 flex-shrink-0" />
                    Unlimited webhook strategies
                  </div>
                  <div className="flex items-center text-sm">
                    <CheckCircle className="h-4 w-4 text-green-500 mr-2 flex-shrink-0" />
                    Advanced strategy analytics
                  </div>
                  <div className="flex items-center text-sm">
                    <CheckCircle className="h-4 w-4 text-green-500 mr-2 flex-shrink-0" />
                    Marketplace publishing rights
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center text-sm">
                    <CheckCircle className="h-4 w-4 text-green-500 mr-2 flex-shrink-0" />
                    Multi-exchange compatibility
                  </div>
                  <div className="flex items-center text-sm">
                    <CheckCircle className="h-4 w-4 text-green-500 mr-2 flex-shrink-0" />
                    Real-time performance tracking
                  </div>
                  <div className="flex items-center text-sm">
                    <CheckCircle className="h-4 w-4 text-green-500 mr-2 flex-shrink-0" />
                    Priority customer support
                  </div>
                </div>
              </div>
              <Button 
                onClick={() => setShowPayment(true)}
                className="w-full mt-4"
                variant="outline"
              >
                <Zap className="h-4 w-4 mr-2" />
                Upgrade to Premium
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}