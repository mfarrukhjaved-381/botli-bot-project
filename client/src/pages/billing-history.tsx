import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RefreshCw, Download, CreditCard, Calendar, DollarSign, TrendingUp } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

interface BillingRecord {
  id: number;
  amount: number;
  currency: string;
  status: string;
  type: string;
  description: string;
  paidAt?: string;
  failedAt?: string;
  createdAt: string;
  stripePaymentIntentId?: string;
  stripeInvoiceId?: string;
  stripeSubscriptionId?: string;
  receipt_url?: string;
  paymentMethod?: string;
  last4?: string;
  brand?: string;
  billingPeriodStart?: string;
  billingPeriodEnd?: string;
}

interface BillingStats {
  totalSpent: number;
  totalTransactions: number;
  lastPayment?: string;
}

interface BillingAnalytics {
  totalSpent: number;
  totalTransactions: number;
  successfulPayments: number;
  failedPayments: number;
  lastPayment?: string;
  monthlySpending: { month: string; amount: number }[];
  paymentMethods: { method: string; count: number }[];
}

export default function BillingHistoryPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedPeriod, setSelectedPeriod] = useState<"all" | "year" | "month">("all");

  const { data: billingHistory = [], isLoading: historyLoading } = useQuery({
    queryKey: ["/api/billing/history"],
    retry: false,
  });

  const { data: billingStats, isLoading: statsLoading } = useQuery({
    queryKey: ["/api/billing/stats"],
    retry: false,
  });

  const { data: billingAnalytics, isLoading: analyticsLoading } = useQuery({
    queryKey: ["/api/billing/analytics"],
    retry: false,
  });

  const syncStripeMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/billing/sync-stripe");
    },
    onSuccess: (data) => {
      toast({
        title: "Billing History Synced",
        description: `Successfully synced ${data.recordsCount} records from Stripe`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/billing/history"] });
      queryClient.invalidateQueries({ queryKey: ["/api/billing/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/billing/analytics"] });
    },
    onError: () => {
      toast({
        title: "Sync Failed",
        description: "Failed to sync billing history from Stripe",
        variant: "destructive",
      });
    },
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "succeeded":
        return <Badge variant="default" className="bg-green-100 text-green-800">Paid</Badge>;
      case "failed":
        return <Badge variant="destructive">Failed</Badge>;
      case "pending":
        return <Badge variant="secondary">Pending</Badge>;
      case "refunded":
        return <Badge variant="outline">Refunded</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getTypeBadge = (type: string) => {
    switch (type) {
      case "subscription":
        return <Badge variant="outline" className="bg-blue-50 text-blue-700">Subscription</Badge>;
      case "one_time":
        return <Badge variant="outline" className="bg-purple-50 text-purple-700">One-time</Badge>;
      default:
        return <Badge variant="outline">{type}</Badge>;
    }
  };

  const formatAmount = (amount: number, currency: string = "usd") => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency.toUpperCase(),
    }).format(amount / 100);
  };

  const filteredHistory = billingHistory.filter((record: BillingRecord) => {
    if (selectedPeriod === "all") return true;
    
    const recordDate = new Date(record.createdAt);
    const now = new Date();
    
    if (selectedPeriod === "month") {
      return recordDate >= new Date(now.getFullYear(), now.getMonth(), 1);
    }
    
    if (selectedPeriod === "year") {
      return recordDate >= new Date(now.getFullYear(), 0, 1);
    }
    
    return true;
  });

  if (historyLoading || statsLoading || analyticsLoading) {
    return (
      <div className="container mx-auto py-8">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-32 bg-gray-200 rounded"></div>
            ))}
          </div>
          <div className="h-96 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Billing History</h1>
          <p className="text-muted-foreground">Track your payments and subscription details</p>
        </div>
        <Button 
          onClick={() => syncStripeMutation.mutate()}
          disabled={syncStripeMutation.isPending}
          className="flex items-center gap-2"
        >
          <RefreshCw className={`h-4 w-4 ${syncStripeMutation.isPending ? "animate-spin" : ""}`} />
          Sync with Stripe
        </Button>
      </div>

      {/* Analytics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Spent</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {billingAnalytics ? formatAmount(billingAnalytics.totalSpent) : "$0.00"}
            </div>
            <p className="text-xs text-muted-foreground">
              Across {billingAnalytics?.totalTransactions || 0} transactions
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {billingAnalytics ? 
                `${Math.round((billingAnalytics.successfulPayments / billingAnalytics.totalTransactions) * 100)}%` 
                : "0%"
              }
            </div>
            <p className="text-xs text-muted-foreground">
              {billingAnalytics?.successfulPayments || 0} successful payments
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Last Payment</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {billingAnalytics?.lastPayment ? 
                format(new Date(billingAnalytics.lastPayment), "MMM dd") 
                : "None"
              }
            </div>
            <p className="text-xs text-muted-foreground">
              {billingAnalytics?.lastPayment ? 
                format(new Date(billingAnalytics.lastPayment), "yyyy") 
                : "No payments yet"
              }
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Failed Payments</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {billingAnalytics?.failedPayments || 0}
            </div>
            <p className="text-xs text-muted-foreground">
              Requires attention
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Billing Table */}
      <Tabs value={selectedPeriod} onValueChange={(value) => setSelectedPeriod(value as any)}>
        <div className="flex justify-between items-center">
          <TabsList>
            <TabsTrigger value="all">All Time</TabsTrigger>
            <TabsTrigger value="year">This Year</TabsTrigger>
            <TabsTrigger value="month">This Month</TabsTrigger>
          </TabsList>
          
          {filteredHistory.length > 0 && (
            <Button variant="outline" size="sm">
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
          )}
        </div>

        <TabsContent value={selectedPeriod} className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Payment History</CardTitle>
              <CardDescription>
                Detailed view of all your transactions and billing events
              </CardDescription>
            </CardHeader>
            <CardContent>
              {filteredHistory.length === 0 ? (
                <div className="text-center py-8">
                  <CreditCard className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-medium mb-2">No billing history</h3>
                  <p className="text-muted-foreground">
                    Your payment transactions will appear here once you make a purchase.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Payment Method</TableHead>
                        <TableHead>Receipt</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredHistory.map((record: BillingRecord) => (
                        <TableRow key={record.id}>
                          <TableCell>
                            {format(new Date(record.createdAt), "MMM dd, yyyy")}
                          </TableCell>
                          <TableCell>
                            <div>
                              <div className="font-medium">{record.description}</div>
                              {record.billingPeriodStart && record.billingPeriodEnd && (
                                <div className="text-sm text-muted-foreground">
                                  {format(new Date(record.billingPeriodStart), "MMM dd")} - {format(new Date(record.billingPeriodEnd), "MMM dd, yyyy")}
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            {getTypeBadge(record.type)}
                          </TableCell>
                          <TableCell className="font-medium">
                            {formatAmount(record.amount, record.currency)}
                          </TableCell>
                          <TableCell>
                            {getStatusBadge(record.status)}
                          </TableCell>
                          <TableCell>
                            {record.brand && record.last4 ? (
                              <div className="flex items-center gap-2">
                                <span className="capitalize">{record.brand}</span>
                                <span className="text-muted-foreground">•••• {record.last4}</span>
                              </div>
                            ) : (
                              record.paymentMethod && (
                                <span className="capitalize">{record.paymentMethod}</span>
                              )
                            )}
                          </TableCell>
                          <TableCell>
                            {record.receipt_url && (
                              <Button variant="outline" size="sm" asChild>
                                <a href={record.receipt_url} target="_blank" rel="noopener noreferrer">
                                  View
                                </a>
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Payment Methods Summary */}
      {billingAnalytics?.paymentMethods && billingAnalytics.paymentMethods.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Payment Methods Used</CardTitle>
            <CardDescription>Summary of payment methods from your transaction history</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {billingAnalytics.paymentMethods.map((method, index) => (
                <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                  <span className="capitalize font-medium">{method.method}</span>
                  <Badge variant="secondary">{method.count} transactions</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}