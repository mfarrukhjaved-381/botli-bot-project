import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { DollarSign, CreditCard, Bank, AlertCircle, CheckCircle, Info } from "lucide-react";

interface PayoutMethod {
  id: string;
  type: 'stripe_express';
  stripeAccountId: string;
  email: string;
  status: 'pending' | 'verified' | 'failed' | 'restricted';
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsSubmitted: boolean;
}

interface CreatorEarnings {
  currentBalance: number;
  pendingPayouts: number;
  lastPayoutDate: string;
  nextPayoutDate: string;
  totalEarnings: number;
  minimumPayout: number;
}

export function CreatorPayoutSettings() {
  const [payoutMethods, setPayoutMethods] = useState<PayoutMethod[]>([]);
  const [earnings, setEarnings] = useState<CreatorEarnings | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<string>('paypal');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  // Stripe Connect state
  const [stripeConnectStatus, setStripeConnectStatus] = useState<'none' | 'pending' | 'connected'>('none');

  useEffect(() => {
    loadPayoutData();
  }, []);

  const loadPayoutData = async () => {
    try {
      // Load creator earnings
      const earningsResponse = await fetch('/api/creator/earnings', {
        credentials: 'include'
      });
      
      if (earningsResponse.ok) {
        const earningsData = await earningsResponse.json();
        setEarnings(earningsData);
      }

      // Load payout methods
      const methodsResponse = await fetch('/api/creator/payout-methods', {
        credentials: 'include'
      });
      
      if (methodsResponse.ok) {
        const methodsData = await methodsResponse.json();
        setPayoutMethods(methodsData);
      }
    } catch (error) {
      console.error('Error loading payout data:', error);
      toast({
        title: "Error",
        description: "Failed to load payout settings",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const connectStripeAccount = async () => {
    setSaving(true);
    try {
      const response = await fetch('/api/creator/stripe-connect/setup', {
        method: 'POST',
        credentials: 'include'
      });

      if (response.ok) {
        const { setupUrl } = await response.json();
        setStripeConnectStatus('pending');
        window.location.href = setupUrl;
      } else {
        throw new Error('Failed to create Stripe Connect account');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to setup Stripe account",
        variant: "destructive"
      });
    } finally {
      setSaving(false);
    }
  };

  const refreshStripeStatus = async () => {
    try {
      const response = await fetch('/api/creator/stripe-connect/status', {
        credentials: 'include'
      });

      if (response.ok) {
        const status = await response.json();
        if (status.connected) {
          setPayoutMethods([status.account]);
          setStripeConnectStatus('connected');
        }
      }
    } catch (error) {
      console.error('Error refreshing Stripe status:', error);
    }
  };

  const createStripeExpressLink = async () => {
    try {
      const response = await fetch('/api/creator/stripe-connect/express-link', {
        method: 'POST',
        credentials: 'include'
      });

      if (response.ok) {
        const { url } = await response.json();
        window.location.href = url;
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create express dashboard link",
        variant: "destructive"
      });
    }
  };

  // Check for return parameters from Stripe Connect
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('setup') === 'complete') {
      refreshStripeStatus();
      toast({
        title: "Success",
        description: "Stripe account setup completed",
      });
    }
  }, []);

  const getStripeStatusBadge = (method: PayoutMethod) => {
    if (!method.detailsSubmitted) {
      return <Badge variant="secondary">Setup Required</Badge>;
    }
    if (!method.chargesEnabled || !method.payoutsEnabled) {
      return <Badge variant="destructive">Restricted</Badge>;
    }
    return <Badge variant="default">Active</Badge>;
  };

  const getStatusBadge = (status: string) => {
    const config = {
      pending: { variant: "secondary" as const, icon: AlertCircle },
      verified: { variant: "default" as const, icon: CheckCircle },
      failed: { variant: "destructive" as const, icon: AlertCircle }
    };
    
    const { variant, icon: Icon } = config[status as keyof typeof config] || config.pending;
    
    return (
      <Badge variant={variant} className="flex items-center gap-1">
        <Icon className="h-3 w-3" />
        {status}
      </Badge>
    );
  };

  if (loading) {
    return (
      <div className="p-6">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4" />
          <p>Loading payout settings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Creator Payout Settings</h1>
        <p className="text-muted-foreground">Manage how you receive payments from bot subscriptions</p>
      </div>

      {/* Earnings Overview */}
      {earnings && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Current Balance</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${earnings.currentBalance.toFixed(2)}</div>
              <p className="text-xs text-muted-foreground">Available for payout</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending Payouts</CardTitle>
              <AlertCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${earnings.pendingPayouts.toFixed(2)}</div>
              <p className="text-xs text-muted-foreground">Processing</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Earnings</CardTitle>
              <CheckCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${earnings.totalEarnings.toFixed(2)}</div>
              <p className="text-xs text-muted-foreground">All time</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Next Payout</CardTitle>
              <Info className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{new Date(earnings.nextPayoutDate).toLocaleDateString()}</div>
              <p className="text-xs text-muted-foreground">15th of each month</p>
            </CardContent>
          </Card>
        </div>
      )}

      <Alert>
        <Info className="h-4 w-4" />
        <AlertTitle>Creator Earnings & Fees</AlertTitle>
        <AlertDescription>
          You receive ~64% of subscription revenue after all Stripe fees (2.9% collection + 2.9% payout + $0.60 fixed fees).
          Monthly payouts on 15th with $25 minimum threshold.
        </AlertDescription>
      </Alert>

      <Tabs defaultValue="stripe" className="w-full">
        <TabsList>
          <TabsTrigger value="stripe">Stripe Connect</TabsTrigger>
          <TabsTrigger value="history">Payout History</TabsTrigger>
        </TabsList>

        <TabsContent value="stripe" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Stripe Connect Account</CardTitle>
              <CardDescription>Connect your Stripe account to receive creator earnings</CardDescription>
            </CardHeader>
            <CardContent>
              {payoutMethods.length === 0 ? (
                <div className="text-center py-8">
                  <CreditCard className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-medium mb-2">No Stripe Account Connected</h3>
                  <p className="text-muted-foreground mb-4">
                    Connect your Stripe account to receive creator earnings directly to your bank account
                  </p>
                  <Alert className="mb-4">
                    <Info className="h-4 w-4" />
                    <AlertTitle>What You'll Need</AlertTitle>
                    <AlertDescription>
                      • Valid government ID
                      • Bank account information
                      • Business or personal tax information
                      • Phone number for verification
                    </AlertDescription>
                  </Alert>
                  <Button 
                    onClick={connectStripeAccount} 
                    disabled={saving}
                    className="w-full"
                  >
                    {saving ? 'Setting up...' : 'Connect Stripe Account'}
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  {payoutMethods.map((method) => (
                    <div key={method.id} className="border rounded-lg p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <CreditCard className="h-5 w-5" />
                          <div>
                            <div className="font-medium">Stripe Connect Account</div>
                            <div className="text-sm text-muted-foreground">
                              {method.email}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {getStripeStatusBadge(method)}
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={createStripeExpressLink}
                          >
                            Manage Account
                          </Button>
                        </div>
                      </div>
                      
                      <div className="mt-4 grid grid-cols-3 gap-4 text-sm">
                        <div>
                          <div className="text-muted-foreground">Charges</div>
                          <div className={method.chargesEnabled ? "text-green-600" : "text-red-600"}>
                            {method.chargesEnabled ? "Enabled" : "Disabled"}
                          </div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">Payouts</div>
                          <div className={method.payoutsEnabled ? "text-green-600" : "text-red-600"}>
                            {method.payoutsEnabled ? "Enabled" : "Disabled"}
                          </div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">Details</div>
                          <div className={method.detailsSubmitted ? "text-green-600" : "text-red-600"}>
                            {method.detailsSubmitted ? "Complete" : "Incomplete"}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Payout History</CardTitle>
              <CardDescription>View your previous creator earnings payouts</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8">
                <Clock className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">No Payout History</h3>
                <p className="text-muted-foreground">
                  Your payout history will appear here once you start receiving payments
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}