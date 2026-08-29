import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { DollarSign, TrendingUp, Users, Calendar, AlertCircle, CheckCircle, Clock } from "lucide-react";

interface CreatorEarning {
  id: number;
  creatorId: number;
  creatorEmail: string;
  botId: number;
  botName: string;
  monthYear: string;
  totalRevenue: string;
  creatorShare: string;
  platformFee: string;
  subscriberCount: number;
  status: string;
  createdAt: string;
}

interface PayoutRecord {
  id: number;
  creatorId: number;
  creatorEmail: string;
  monthYear: string;
  totalEarnings: string;
  payoutAmount: string;
  processingFee: string;
  paymentMethod: string;
  status: string;
  payoutDate: string;
  failureReason?: string;
}

interface BotSubscription {
  id: number;
  userId: number;
  userEmail: string;
  botId: number;
  botName: string;
  creatorId: number;
  creatorEmail: string;
  monthlyAmount: string;
  creatorShare: string;
  status: string;
  startDate: string;
  nextBillingDate: string;
}

export function CreatorEarningsDashboard() {
  const [earnings, setEarnings] = useState<CreatorEarning[]>([]);
  const [payouts, setPayouts] = useState<PayoutRecord[]>([]);
  const [subscriptions, setSubscriptions] = useState<BotSubscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTab, setSelectedTab] = useState("earnings");

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      
      // Load earnings data
      const earningsResponse = await fetch('/api/admin/creator-earnings', {
        credentials: 'include'
      });
      if (earningsResponse.ok) {
        const earningsData = await earningsResponse.json();
        setEarnings(earningsData);
      }

      // Load payout records
      const payoutsResponse = await fetch('/api/admin/payout-records', {
        credentials: 'include'
      });
      if (payoutsResponse.ok) {
        const payoutsData = await payoutsResponse.json();
        setPayouts(payoutsData);
      }

      // Load subscriptions
      const subscriptionsResponse = await fetch('/api/admin/bot-subscriptions', {
        credentials: 'include'
      });
      if (subscriptionsResponse.ok) {
        const subscriptionsData = await subscriptionsResponse.json();
        setSubscriptions(subscriptionsData);
      }
    } catch (error) {
      console.error('Error loading creator earnings data:', error);
    } finally {
      setLoading(false);
    }
  };

  const processPayouts = async (monthYear: string) => {
    try {
      const response = await fetch('/api/admin/process-payouts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ monthYear })
      });
      
      if (response.ok) {
        loadData(); // Refresh data
      }
    } catch (error) {
      console.error('Error processing payouts:', error);
    }
  };

  const formatCurrency = (amount: string) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(parseFloat(amount));
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      pending: { variant: "secondary" as const, icon: Clock },
      processing: { variant: "default" as const, icon: Clock },
      completed: { variant: "default" as const, icon: CheckCircle },
      paid: { variant: "default" as const, icon: CheckCircle },
      failed: { variant: "destructive" as const, icon: AlertCircle },
      active: { variant: "default" as const, icon: CheckCircle },
      canceled: { variant: "secondary" as const, icon: AlertCircle }
    };
    
    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.pending;
    const Icon = config.icon;
    
    return (
      <Badge variant={config.variant} className="flex items-center gap-1">
        <Icon className="h-3 w-3" />
        {status}
      </Badge>
    );
  };

  // Calculate summary statistics
  const totalMonthlyRevenue = earnings.reduce((sum, earning) => sum + parseFloat(earning.totalRevenue), 0);
  const totalCreatorEarnings = earnings.reduce((sum, earning) => sum + parseFloat(earning.creatorShare), 0);
  const totalPlatformFees = earnings.reduce((sum, earning) => sum + parseFloat(earning.platformFee), 0);
  const activeSubscriptions = subscriptions.filter(sub => sub.status === 'active').length;

  if (loading) {
    return (
      <div className="p-6">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4" />
          <p>Loading creator earnings data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Creator Earnings Dashboard</h1>
          <p className="text-muted-foreground">Manage creator revenue sharing and payouts</p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Monthly Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(totalMonthlyRevenue.toString())}</div>
            <p className="text-xs text-muted-foreground">Total subscription revenue</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Creator Earnings</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(totalCreatorEarnings.toString())}</div>
            <p className="text-xs text-muted-foreground">80% revenue share</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Platform Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(totalPlatformFees.toString())}</div>
            <p className="text-xs text-muted-foreground">20% platform fee</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Subscriptions</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activeSubscriptions}</div>
            <p className="text-xs text-muted-foreground">Current subscribers</p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={selectedTab} onValueChange={setSelectedTab}>
        <TabsList>
          <TabsTrigger value="earnings">Creator Earnings</TabsTrigger>
          <TabsTrigger value="payouts">Payout Records</TabsTrigger>
          <TabsTrigger value="subscriptions">Bot Subscriptions</TabsTrigger>
        </TabsList>

        <TabsContent value="earnings" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Creator Earnings by Month</CardTitle>
              <CardDescription>Track revenue sharing for each creator and bot</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-96">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Creator</TableHead>
                      <TableHead>Bot</TableHead>
                      <TableHead>Month</TableHead>
                      <TableHead>Subscribers</TableHead>
                      <TableHead>Total Revenue</TableHead>
                      <TableHead>Creator Share (80%)</TableHead>
                      <TableHead>Platform Fee (20%)</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {earnings.map((earning) => (
                      <TableRow key={earning.id}>
                        <TableCell>{earning.creatorEmail}</TableCell>
                        <TableCell>{earning.botName}</TableCell>
                        <TableCell>{earning.monthYear}</TableCell>
                        <TableCell>{earning.subscriberCount}</TableCell>
                        <TableCell>{formatCurrency(earning.totalRevenue)}</TableCell>
                        <TableCell className="text-green-600 font-medium">
                          {formatCurrency(earning.creatorShare)}
                        </TableCell>
                        <TableCell>{formatCurrency(earning.platformFee)}</TableCell>
                        <TableCell>{getStatusBadge(earning.status)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payouts" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Payout Records</CardTitle>
                <CardDescription>Monthly creator payments and processing status</CardDescription>
              </div>
              <Button onClick={() => processPayouts(new Date().toISOString().slice(0, 7))}>
                <Calendar className="h-4 w-4 mr-2" />
                Process Current Month
              </Button>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-96">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Creator</TableHead>
                      <TableHead>Month</TableHead>
                      <TableHead>Total Earnings</TableHead>
                      <TableHead>Processing Fee</TableHead>
                      <TableHead>Payout Amount</TableHead>
                      <TableHead>Payment Method</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Payout Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payouts.map((payout) => (
                      <TableRow key={payout.id}>
                        <TableCell>{payout.creatorEmail}</TableCell>
                        <TableCell>{payout.monthYear}</TableCell>
                        <TableCell>{formatCurrency(payout.totalEarnings)}</TableCell>
                        <TableCell>{formatCurrency(payout.processingFee)}</TableCell>
                        <TableCell className="font-medium">
                          {formatCurrency(payout.payoutAmount)}
                        </TableCell>
                        <TableCell className="capitalize">{payout.paymentMethod}</TableCell>
                        <TableCell>{getStatusBadge(payout.status)}</TableCell>
                        <TableCell>
                          {payout.payoutDate ? new Date(payout.payoutDate).toLocaleDateString() : 'Pending'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="subscriptions" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Bot Subscriptions</CardTitle>
              <CardDescription>Active user subscriptions to creator bots</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-96">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Subscriber</TableHead>
                      <TableHead>Bot</TableHead>
                      <TableHead>Creator</TableHead>
                      <TableHead>Monthly Amount</TableHead>
                      <TableHead>Creator Share</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Start Date</TableHead>
                      <TableHead>Next Billing</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {subscriptions.map((subscription) => (
                      <TableRow key={subscription.id}>
                        <TableCell>{subscription.userEmail}</TableCell>
                        <TableCell>{subscription.botName}</TableCell>
                        <TableCell>{subscription.creatorEmail}</TableCell>
                        <TableCell>{formatCurrency(subscription.monthlyAmount)}</TableCell>
                        <TableCell className="text-green-600 font-medium">
                          {formatCurrency(subscription.creatorShare)}
                        </TableCell>
                        <TableCell>{getStatusBadge(subscription.status)}</TableCell>
                        <TableCell>
                          {new Date(subscription.startDate).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          {new Date(subscription.nextBillingDate).toLocaleDateString()}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>Revenue Sharing Information</AlertTitle>
        <AlertDescription>
          Creators receive 80% of subscription revenue from their published bots. 
          Payouts are processed monthly on the 15th with a $25 minimum threshold. 
          Processing fees vary by payment method (PayPal: 2.9%, Bank Transfer: $5 flat fee).
        </AlertDescription>
      </Alert>
    </div>
  );
}