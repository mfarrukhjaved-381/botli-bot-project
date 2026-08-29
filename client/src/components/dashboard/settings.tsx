import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { ThemeToggle } from "@/components/theme-toggle";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Shield, Bell, Sliders, User, CreditCard, Wallet, Mail, Phone, KeyRound, AlertTriangle, Check, Loader2, DollarSign, Clock, CheckCircle2, XCircle, TrendingUp, Calendar } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormDescription, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useToast } from "@/hooks/use-toast";
import { ToastAction } from "@/components/ui/toast";
import Exchanges from "./exchanges";
import Membership from "./membership";
import { QRCodeSVG } from "qrcode.react";
import { SoundSettings } from "./sound-settings";
import ChangePasswordDialog from "./change-password-dialog";
import { TimezoneSelector } from "./timezone-selector";

// Schema for Two-Factor Authentication setup
const enable2FAFormSchema = z.object({
  method: z.enum(["email", "authenticator"], {
    required_error: "Please select a 2FA method",
  }),
});

// Schema for Two-Factor Authentication verification
const verify2FAFormSchema = z.object({
  code: z.string().min(6, "Code must be at least 6 characters"),
});

// Component for enabling Two-Factor Authentication
function TwoFactorAuthDialog() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"select" | "setup" | "verify">("select");
  const [setupData, setSetupData] = useState<{
    secret?: string;
    otpauthUrl?: string;
    method?: string;
  }>({});
  const { user, enable2FAMutation, verify2FAMutation } = useAuth();
  const { toast } = useToast();
  
  const twoFAForm = useForm<z.infer<typeof enable2FAFormSchema>>({
    resolver: zodResolver(enable2FAFormSchema),
    defaultValues: {
      method: "email",
    },
  });
  
  const verifyForm = useForm<z.infer<typeof verify2FAFormSchema>>({
    resolver: zodResolver(verify2FAFormSchema),
    defaultValues: {
      code: "",
    },
  });
  
  const handleEnable2FA = async (data: z.infer<typeof enable2FAFormSchema>) => {
    try {
      console.log(`Initializing 2FA with method: ${data.method}`);
      const response = await enable2FAMutation.mutateAsync({ method: data.method });
      console.log(`2FA initialization response:`, response);
      
      // Validate response data
      if (!response) {
        throw new Error("No response received from server");
      }
      
      // Save setup data for authenticator method
      if (data.method === "authenticator") {
        if (!response.secret || !response.otpauthUrl) {
          console.error("Missing required authenticator data:", response);
          throw new Error("Invalid authenticator setup data received");
        }
        
        setSetupData({
          secret: response.secret,
          otpauthUrl: response.otpauthUrl,
          method: data.method
        });
        
        // Move to setup step for authenticator to show QR code
        setStep("setup");
      } else {
        // For email, go straight to verification step
        setSetupData({ method: data.method });
        setStep("verify");
        
        // Show toast with success message
        toast({
          title: "Verification Code Sent",
          description: "Check your email for the verification code.",
        });
      }
    } catch (error: any) {
      console.error("Error enabling 2FA:", error);
      
      // Reset to initial state on error
      setStep("select");
      setSetupData({});
      
      toast({
        variant: "destructive",
        title: "Failed to enable 2FA",
        description: error?.message || "An error occurred while setting up 2FA.",
      });
    }
  };
  
  const handleVerify2FA = async (data: z.infer<typeof verify2FAFormSchema>) => {
    try {
      // Trim the code to remove any whitespace
      const code = data.code.trim();
      
      console.log(`Verifying 2FA code: ${code} for method: ${setupData.method}`);
      await verify2FAMutation.mutateAsync({ code });
      
      toast({
        title: "Two-Factor Authentication Enabled",
        description: "Your account is now more secure.",
        variant: "default",
      });
      
      setOpen(false);
      setStep("select");
    } catch (error: any) {
      console.error("Error verifying 2FA code:", error);
      
      // Show error toast with details
      toast({
        title: "Verification Failed",
        description: error?.message || "Failed to verify code. Please try again with a new code.",
        variant: "destructive",
      });
    }
  };
  
  const resetDialog = () => {
    setStep("select");
    setSetupData({});
    twoFAForm.reset();
    verifyForm.reset();
  };
  
  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
      setOpen(isOpen);
      if (!isOpen) resetDialog();
    }}>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full text-sm">
          {user?.twoFactorEnabled ? "Manage Two-Factor Authentication" : "Enable Two-Factor Authentication"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Two-Factor Authentication</DialogTitle>
          <DialogDescription>
            {step === "select" && "Add an extra layer of security to your account."}
            {step === "setup" && "Scan the QR code with your authenticator app."}
            {step === "verify" && "Enter the verification code to complete setup."}
          </DialogDescription>
        </DialogHeader>

        {/* Debug info for development */}
        {process.env.NODE_ENV === 'development' && (
          <div className="text-xs text-muted-foreground bg-muted p-2 rounded">
            Debug: Step={step}, Method={setupData.method}, HasSecret={!!setupData.secret}
          </div>
        )}
        
        {step === "select" && (
          <Form {...twoFAForm}>
            <form onSubmit={twoFAForm.handleSubmit(handleEnable2FA)} className="space-y-4">
              <FormField
                control={twoFAForm.control}
                name="method"
                render={({ field }) => (
                  <FormItem className="space-y-3">
                    <FormLabel>Authentication Method</FormLabel>
                    <FormControl>
                      <RadioGroup
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        className="flex flex-col space-y-1"
                      >
                        <FormItem className="flex items-center space-x-3 space-y-0">
                          <FormControl>
                            <RadioGroupItem value="email" />
                          </FormControl>
                          <FormLabel className="font-normal flex items-center gap-2">
                            <Mail className="h-4 w-4" /> Email
                          </FormLabel>
                        </FormItem>
                        <FormItem className="flex items-center space-x-3 space-y-0">
                          <FormControl>
                            <RadioGroupItem value="authenticator" />
                          </FormControl>
                          <FormLabel className="font-normal flex items-center gap-2">
                            <KeyRound className="h-4 w-4" /> Authenticator App
                          </FormLabel>
                        </FormItem>
                      </RadioGroup>
                    </FormControl>
                    <FormDescription>
                      Choose how you want to receive authentication codes
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="submit" disabled={enable2FAMutation.isPending}>
                  {enable2FAMutation.isPending ? "Setting up..." : "Continue"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        )}
        
        {step === "setup" && setupData.method === "authenticator" && (
          <div className="space-y-4">
            <div className="flex flex-col items-center justify-center p-4 space-y-4">
              <div className="border p-2 rounded-lg bg-white">
                {setupData.otpauthUrl ? (
                  <div className="h-40 w-40 flex items-center justify-center">
                    <div className="relative">
                      <QRCodeSVG 
                        value={setupData.otpauthUrl} 
                        size={160}
                        level="M"
                        includeMargin={true}
                        style={{ maxWidth: '100%', height: 'auto' }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="h-40 w-40 flex items-center justify-center">
                    <div className="text-center">
                      <Loader2 className="h-8 w-8 animate-spin mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground">
                        Generating QR Code...
                      </p>
                    </div>
                  </div>
                )}
              </div>
              <div className="text-center space-y-2">
                <p className="text-sm font-medium">
                  Scan this QR code with your authenticator app
                </p>
                <p className="text-xs text-muted-foreground">
                  If you can't scan the QR code, manually enter this key:
                </p>
                <div className="p-2 bg-muted rounded-md">
                  <code className="text-xs break-all">{setupData.secret || "Generating..."}</code>
                </div>
                <p className="text-xs text-muted-foreground">
                  Recommended apps: Google Authenticator, Authy, Microsoft Authenticator
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button 
                onClick={() => setStep("verify")}
                disabled={!setupData.secret}
              >
                Continue to Verification
              </Button>
            </DialogFooter>
          </div>
        )}
        
        {step === "verify" && (
          <Form {...verifyForm}>
            <form onSubmit={verifyForm.handleSubmit(handleVerify2FA)} className="space-y-4">
              <FormField
                control={verifyForm.control}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Verification Code</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter code" {...field} />
                    </FormControl>
                    <FormDescription>
                      {setupData.method === "authenticator" 
                        ? "Enter the code from your authenticator app" 
                        : "Enter the verification code sent to your email address"}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="submit" disabled={verify2FAMutation.isPending}>
                  {verify2FAMutation.isPending ? "Verifying..." : "Verify"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}

// Component for disabling Two-Factor Authentication
function DisableTwoFactorDialog() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"request" | "verify">("request");
  const [verificationCode, setVerificationCode] = useState("");
  const { disable2FAMutation } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const requestDisableMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/user/2fa/disable/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${sessionStorage.getItem('auth_token')}`,
        },
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to send verification code');
      }
      
      return response.json();
    },
    onSuccess: () => {
      setStep("verify");
      toast({
        title: "Verification Code Sent",
        description: "Check your email for the verification code to disable 2FA.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to Send Code",
        description: error.message || "Could not send verification code. Please try again.",
        variant: "destructive",
      });
    },
  });
  
  const handleDisable2FA = async () => {
    if (!verificationCode.trim()) {
      toast({
        title: "Verification Required",
        description: "Please enter the verification code sent to your email.",
        variant: "destructive",
      });
      return;
    }
    
    try {
      await disable2FAMutation.mutateAsync({ code: verificationCode });
      setOpen(false);
      setStep("request");
      setVerificationCode("");
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      toast({
        title: "Two-Factor Authentication Disabled",
        description: "Your account security has been updated.",
      });
    } catch (error) {
      console.error("Error disabling 2FA:", error);
      toast({
        title: "Failed to Disable 2FA",
        description: "Invalid or expired verification code. Please try again.",
        variant: "destructive",
      });
    }
  };

  const resetDialog = () => {
    setStep("request");
    setVerificationCode("");
  };
  
  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
      setOpen(isOpen);
      if (!isOpen) resetDialog();
    }}>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full text-sm" size="sm">
          Disable 2FA
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            Disable Two-Factor Authentication
          </DialogTitle>
          <DialogDescription>
            {step === "request" 
              ? "We'll send a verification code to your email address to confirm this security change."
              : "Enter the verification code sent to your email to disable 2FA."}
          </DialogDescription>
        </DialogHeader>
        
        {step === "request" && (
          <div className="space-y-4 py-4">
            <div className="p-4 border rounded-md bg-amber-50 dark:bg-amber-950/40">
              <div className="flex gap-2 items-start">
                <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-500 mt-0.5 flex-shrink-0" />
                <div>
                  <h4 className="text-sm font-medium text-amber-800 dark:text-amber-400">Security Warning</h4>
                  <p className="text-xs text-amber-800/80 dark:text-amber-400/80 mt-1">
                    Disabling two-factor authentication will reduce the security of your account. 
                    Your trading bots and account data will be less protected.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
        
        {step === "verify" && (
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="verification-code">Verification Code</Label>
              <Input
                id="verification-code"
                type="text"
                placeholder="Enter 6-digit code"
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value)}
                maxLength={6}
                className="text-center text-lg tracking-widest"
              />
              <p className="text-xs text-muted-foreground">
                Check your email for the verification code. It expires in 10 minutes.
              </p>
            </div>
          </div>
        )}
        
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          {step === "request" ? (
            <Button 
              variant="destructive" 
              onClick={() => requestDisableMutation.mutate()}
              disabled={requestDisableMutation.isPending}
            >
              {requestDisableMutation.isPending ? "Sending Code..." : "Send Verification Code"}
            </Button>
          ) : (
            <Button 
              variant="destructive" 
              onClick={handleDisable2FA} 
              disabled={disable2FAMutation.isPending || !verificationCode.trim()}
            >
              {disable2FAMutation.isPending ? "Disabling..." : "Disable 2FA"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}



// BillingHistory component for displaying user billing data
function BillingHistory() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // Fetch billing history data
  const { data: billingData, isLoading: billingLoading, error: billingError } = useQuery({
    queryKey: ['/api/billing/history'],
    queryFn: async () => {
      const response = await apiRequest('GET', '/api/billing/history');
      return response;
    },
    retry: 1,
  });

  // Fetch billing analytics
  const { data: analyticsData, isLoading: analyticsLoading } = useQuery({
    queryKey: ['/api/billing/analytics'],
    queryFn: async () => {
      const response = await apiRequest('GET', '/api/billing/analytics');
      return response;
    },
    retry: 1,
  });

  // Sync with Stripe mutation
  const syncMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest('POST', '/api/billing/sync-stripe');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/billing/history'] });
      queryClient.invalidateQueries({ queryKey: ['/api/billing/analytics'] });
      toast({
        title: "Billing Data Synced",
        description: "Your billing history has been updated with the latest Stripe data.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Sync Failed",
        description: error.message || "Failed to sync billing data",
        variant: "destructive",
      });
    }
  });

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount / 100); // Convert from cents
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  if (billingError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Billing History
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <XCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">Unable to load billing data</p>
            <Button 
              onClick={() => queryClient.invalidateQueries({ queryKey: ['/api/billing/history'] })}
              variant="outline"
              className="mt-4"
            >
              Try Again
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Billing Analytics Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <DollarSign className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Spent</p>
                <p className="text-2xl font-bold">
                  {analyticsLoading ? (
                    <div className="h-8 w-20 bg-muted animate-pulse rounded" />
                  ) : (
                    formatCurrency(analyticsData?.totalSpent || 0)
                  )}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <TrendingUp className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Success Rate</p>
                <p className="text-2xl font-bold">
                  {analyticsLoading ? (
                    <div className="h-8 w-16 bg-muted animate-pulse rounded" />
                  ) : (
                    `${Math.round(((analyticsData?.successfulPayments || 0) / Math.max(analyticsData?.totalTransactions || 1, 1)) * 100)}%`
                  )}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 rounded-lg">
                <Calendar className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Last Payment</p>
                <p className="text-sm font-medium">
                  {analyticsLoading ? (
                    <div className="h-5 w-24 bg-muted animate-pulse rounded" />
                  ) : analyticsData?.lastPayment ? (
                    formatDate(analyticsData.lastPayment.createdAt)
                  ) : (
                    'No payments'
                  )}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Billing Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Billing Management
            </span>
            <Button
              onClick={() => syncMutation.mutate()}
              disabled={syncMutation.isPending}
              size="sm"
            >
              {syncMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Syncing...
                </>
              ) : (
                'Sync with Stripe'
              )}
            </Button>
          </CardTitle>
          <CardDescription>
            Manage your billing information and view transaction history
          </CardDescription>
        </CardHeader>
      </Card>

      {/* Billing History Table */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Transactions</CardTitle>
        </CardHeader>
        <CardContent>
          {billingLoading ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="space-y-2">
                    <div className="h-4 w-32 bg-muted animate-pulse rounded" />
                    <div className="h-3 w-24 bg-muted animate-pulse rounded" />
                  </div>
                  <div className="h-4 w-16 bg-muted animate-pulse rounded" />
                </div>
              ))}
            </div>
          ) : billingData?.billingHistory?.length > 0 ? (
            <div className="space-y-3">
              {billingData.billingHistory.slice(0, 10).map((transaction: any) => (
                <div
                  key={transaction.id}
                  className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${
                      transaction.status === 'succeeded' 
                        ? 'bg-green-100 text-green-600'
                        : transaction.status === 'failed'
                        ? 'bg-red-100 text-red-600'
                        : 'bg-yellow-100 text-yellow-600'
                    }`}>
                      {transaction.status === 'succeeded' ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : transaction.status === 'failed' ? (
                        <XCircle className="h-4 w-4" />
                      ) : (
                        <Clock className="h-4 w-4" />
                      )}
                    </div>
                    <div>
                      <p className="font-medium">{transaction.description || 'Payment'}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatDate(transaction.createdAt)} • {transaction.paymentMethod || 'Unknown method'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">{formatCurrency(transaction.amount)}</p>
                    <p className={`text-sm capitalize ${
                      transaction.status === 'succeeded' 
                        ? 'text-green-600'
                        : transaction.status === 'failed'
                        ? 'text-red-600'
                        : 'text-yellow-600'
                    }`}>
                      {transaction.status}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <CreditCard className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No billing history found</p>
              <p className="text-sm text-muted-foreground mt-2">
                Your payment transactions will appear here
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function Settings() {
  const { user, updateUserSettingsMutation, updatePhoneNumberMutation } = useAuth();
  const { toast } = useToast();

  return (
    <Tabs defaultValue="account" className="w-full">
      <div className="border-b mb-6">
        <TabsList className="w-full justify-start rounded-none h-12 bg-transparent py-0 mb-0">
          <TabsTrigger 
            value="account" 
            className="rounded-none data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:shadow-none py-3 pb-2.5"
          >
            Account & Security
          </TabsTrigger>

          <TabsTrigger 
            value="membership" 
            className="rounded-none data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:shadow-none py-3 pb-2.5"
          >
            Membership
          </TabsTrigger>
          <TabsTrigger 
            value="notifications" 
            className="rounded-none data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:shadow-none py-3 pb-2.5"
          >
            Notifications & Preferences
          </TabsTrigger>
          <TabsTrigger 
            value="billing" 
            className="rounded-none data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:shadow-none py-3 pb-2.5"
          >
            <CreditCard className="h-4 w-4 mr-2" />
            Billing History
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="account" className="space-y-6 mt-0">
        {/* Account Information Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <User className="h-5 w-5" />
              <CardTitle className="text-xl">Account Information</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-4">
              {/* Profile Section */}
              {/* Username section removed - using email as the account identifier */}
              
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-sm font-medium">Email Address</p>
                  <div className="flex items-center gap-2">
                    <p className="text-xs text-muted-foreground">
                      {user?.email || "No email set"}
                      {/* Add debug information to help troubleshoot */}
                      {process.env.NODE_ENV !== 'production' && (
                        <span className="ml-2 text-[10px] bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400 px-1 rounded">
                          emailVerified: {String(user?.emailVerified)}, isAdmin: {String(user?.isAdmin)}
                        </span>
                      )}
                    </p>
                    {user?.emailVerified ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                        <Check className="w-3 h-3 mr-1" /> Verified
                      </span>
                    ) : user?.isAdmin ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                        <Check className="w-3 h-3 mr-1" /> Admin (Verification Bypassed)
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">
                        <AlertTriangle className="w-3 h-3 mr-1" /> Unverified
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  {!user?.emailVerified && !user?.isAdmin && user?.email && (
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => {
                        // Send verification email request using the new improved endpoint
                        console.log("Settings: Requesting verification email for:", user?.email);
                        
                        fetch('/api/verify-email', {
                          method: 'POST',
                          credentials: 'include',
                          headers: {
                            'Content-Type': 'application/json',
                          },
                          body: JSON.stringify({ 
                            email: user?.email,
                            resend: true 
                          })
                        })
                        .then(res => {
                          console.log("Settings: Verification email response status:", res.status);
                          return res.json();
                        })
                        .then(data => {
                          console.log("Settings: Verification email response data:", data);
                          
                          if (data.message) {
                            toast({
                              title: "Verification Email Sent",
                              description: "Please check your inbox and click the verification link.",
                            });
                            
                            // If we are in development and have a preview URL, show it
                            if (data.previewUrl && process.env.NODE_ENV !== 'production') {
                              toast({
                                title: "Development Preview",
                                description: (
                                  <a href={data.previewUrl} target="_blank" rel="noopener noreferrer" className="underline">
                                    View email preview
                                  </a>
                                ),
                              });
                            }
                          } else if (data.error) {
                            throw new Error(data.error);
                          }
                        })
                        .catch(err => {
                          console.error("Settings: Error sending verification email:", err);
                          toast({
                            title: "Error",
                            description: err.message || "Failed to send verification email. Please try again later.",
                            variant: "destructive"
                          });
                        });
                      }}
                    >
                      Verify Email
                    </Button>
                  )}
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm">Edit</Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[425px]">
                      <DialogHeader>
                        <DialogTitle>Update Email Address</DialogTitle>
                        <DialogDescription>
                          Change your email address. You will need to verify your new email address.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="grid gap-4 py-4">
                        <div className="grid grid-cols-4 items-center gap-4">
                          <Label htmlFor="email" className="text-right">
                            Email
                          </Label>
                          <Input
                            id="email"
                            type="email"
                            placeholder="your.email@example.com"
                            className="col-span-3"
                            defaultValue={user?.email || ""}
                          />
                        </div>
                      </div>
                      <DialogFooter>
                        <Button 
                          type="button" 
                          onClick={() => {
                            const email = (document.getElementById('email') as HTMLInputElement).value;
                            
                            if (email) {
                              if (email !== user?.email) {
                                // Show loading state
                                toast({
                                  title: "Updating email...",
                                  description: "Please wait while we update your email address."
                                });
                                
                                updateUserSettingsMutation.mutate({ 
                                  email,
                                  emailVerified: false // Reset verification status for new email
                                }, {
                                  onSuccess: () => {
                                    toast({
                                      title: "Email Updated",
                                      description: "Your email has been updated. Please verify your new email address.",
                                    });
                                    
                                    // Close the dialog by simulating a click on the dialog's close button
                                    const closeButton = document.querySelector('[data-state="open"] button[data-radix-collection-item]');
                                    if (closeButton instanceof HTMLElement) {
                                      closeButton.click();
                                    }
                                  },
                                  onError: (error: any) => {
                                    console.error("Error updating email:", error);
                                    toast({
                                      title: "Error",
                                      description: error?.message || "Failed to update email. Please try again.",
                                      variant: "destructive"
                                    });
                                  }
                                });
                              } else {
                                // No changes made
                                toast({
                                  title: "No Changes",
                                  description: "Email address was not changed.",
                                });
                                
                                // Close the dialog
                                const closeButton = document.querySelector('[data-state="open"] button[data-radix-collection-item]');
                                if (closeButton instanceof HTMLElement) {
                                  closeButton.click();
                                }
                              }
                            } else {
                              toast({
                                title: "Error",
                                description: "Please enter a valid email address",
                                variant: "destructive"
                              });
                            }
                          }}
                          disabled={updateUserSettingsMutation.isPending}
                        >
                          {updateUserSettingsMutation.isPending ? (
                            <>
                              <span className="mr-2">Saving...</span>
                              <Loader2 className="h-4 w-4 animate-spin" />
                            </>
                          ) : "Save changes"}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
              </div>
              
              <div className="flex justify-between items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium">Phone Number</p>
                    <span className="text-xs bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 py-0.5 px-1.5 rounded-full">Coming Soon</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {user?.phone || "No phone number set"}
                  </p>
                </div>
                <Dialog>
                  <DialogTrigger asChild>
                    <Button 
                      variant="outline" 
                      size="sm"
                      aria-label="add-phone-number"
                      disabled={true}
                      className="opacity-70 flex items-center gap-1"
                    >
                      {user?.phone ? "Edit" : "Add Phone"}
                      <span className="text-[10px] bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 py-0.5 px-1 rounded-full">Coming Soon</span>
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                      <DialogTitle>{user?.phone ? "Update Phone Number" : "Add Phone Number"}</DialogTitle>
                      <DialogDescription>
                        Your phone number will be used for SMS notifications and two-factor authentication.
                      </DialogDescription>
                    </DialogHeader>
                    
                    <div className="grid gap-4 py-4">
                      <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="phone" className="text-right">
                          Phone
                        </Label>
                        <Input
                          id="phone"
                          placeholder="+1 (555) 555-5555"
                          className="col-span-3"
                          defaultValue={user?.phone || ""}
                        />
                      </div>
                      <div className="text-xs text-muted-foreground col-span-3 col-start-2 px-2">
                        Enter a phone number with country code (e.g. +1 for US)
                      </div>
                    </div>
                    
                    <DialogFooter>
                      <Button 
                        type="button"
                        onClick={() => {
                          const phoneInput = document.getElementById('phone') as HTMLInputElement;
                          if (!phoneInput) {
                            toast({
                              title: "Error",
                              description: "Could not find phone input field. Please try again.",
                              variant: "destructive"
                            });
                            return;
                          }

                          const phone = phoneInput.value.trim();
                          
                          // Basic validation
                          if (phone && !phone.match(/^\+?[0-9\s\(\)\-\.]{10,20}$/)) {
                            toast({
                              title: "Invalid Phone Number",
                              description: "Please enter a valid phone number with country code (e.g. +1 for US)",
                              variant: "destructive"
                            });
                            return;
                          }
                          
                          // Show loading state
                          toast({
                            title: "Updating phone number...",
                            description: "Please wait while we update your phone number."
                          });
                          
                          // Clean the phone number - remove any non-digit characters except the + at the beginning
                          const cleanedPhone = phone 
                            ? phone.replace(/[^\d+]/g, '').replace(/^\+?/, '+')
                            : phone;
                          
                          // Use our special dedicated phone update mutation for better reliability
                          updatePhoneNumberMutation.mutate({ 
                            phone: cleanedPhone
                          }, {
                            onSuccess: () => {
                              toast({
                                title: "Phone Updated",
                                description: "Your phone number has been updated successfully.",
                              });
                              
                              // Close the dialog by simulating a click on the dialog's close button
                              const closeButton = document.querySelector('[data-state="open"] button[data-radix-collection-item]');
                              if (closeButton instanceof HTMLElement) {
                                closeButton.click();
                              }
                            },
                            onError: (error: any) => {
                              console.error("Error updating phone:", error);
                              toast({
                                title: "Error",
                                description: error?.message || "Failed to update phone number. Please try again.",
                                variant: "destructive"
                              });
                              
                              // As a fallback, try the standard settings update if the dedicated endpoint fails
                              if (error?.message?.includes("401") || error?.message?.includes("authentication")) {
                                console.log("Trying fallback phone update method via settings API");
                                updateUserSettingsMutation.mutate({ 
                                  phone: cleanedPhone
                                }, {
                                  onSuccess: () => {
                                    toast({
                                      title: "Phone Updated",
                                      description: "Your phone number has been updated successfully.",
                                    });
                                    
                                    // Close the dialog by simulating a click on the dialog's close button
                                    const closeButton = document.querySelector('[data-state="open"] button[data-radix-collection-item]');
                                    if (closeButton instanceof HTMLElement) {
                                      closeButton.click();
                                    }
                                  },
                                  onError: (fallbackError: any) => {
                                    console.error("Fallback phone update also failed:", fallbackError);
                                    toast({
                                      title: "Error",
                                      description: "Failed to update phone number after multiple attempts. Please try again later.",
                                      variant: "destructive"
                                    });
                                  }
                                });
                              }
                            }
                          });
                        }}
                        disabled={updatePhoneNumberMutation.isPending || updateUserSettingsMutation.isPending}
                      >
                        {(updatePhoneNumberMutation.isPending || updateUserSettingsMutation.isPending) ? (
                          <>
                            <span className="mr-2">Saving...</span>
                            <Loader2 className="h-4 w-4 animate-spin" />
                          </>
                        ) : "Save changes"}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>

              <div className="flex justify-between items-center">
                <div>
                  <p className="text-sm font-medium">Theme</p>
                  <p className="text-xs text-muted-foreground">Customize your interface</p>
                </div>
                <ThemeToggle />
              </div>
            </div>
            
            {/* Account Status */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium mb-2">Account Status</h3>
              
              <div className="rounded-md border p-4 flex flex-col gap-2">
                {user?.email && user?.emailVerified ? (
                  <div className="flex items-center gap-2 text-green-600">
                    <Check className="h-4 w-4" />
                    <p className="text-xs">Email verified</p>
                  </div>
                ) : user?.email && user?.isAdmin ? (
                  <div className="flex items-center gap-2 text-blue-600">
                    <Check className="h-4 w-4" />
                    <p className="text-xs">Admin account - verification bypassed</p>
                  </div>
                ) : user?.email ? (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-amber-600">
                      <AlertTriangle className="h-4 w-4" />
                      <p className="text-xs">Email not verified</p>
                    </div>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="h-7 text-xs"
                      onClick={async () => {
                        try {
                          console.log("Account Status: Requesting verification email for:", user?.email);
                          
                          // Use the new improved endpoint
                          const response = await fetch('/api/verify-email', {
                            method: 'POST',
                            headers: {
                              'Content-Type': 'application/json',
                            },
                            body: JSON.stringify({ 
                              email: user?.email,
                              resend: true 
                            }),
                            credentials: 'include'
                          });
                          
                          console.log("Account Status: Verification email response status:", response.status);
                          const data = await response.json();
                          console.log("Account Status: Verification email response data:", data);
                          
                          if (response.ok) {
                            toast({
                              title: "Verification email sent",
                              description: "Please check your inbox and follow the link to verify your email.",
                            });
                            
                            // If we are in development and have a preview URL, show it
                            if (data.previewUrl && process.env.NODE_ENV !== 'production') {
                              toast({
                                title: "Development Preview",
                                description: (
                                  <a href={data.previewUrl} target="_blank" rel="noopener noreferrer" className="underline">
                                    View email preview
                                  </a>
                                ),
                              });
                            }
                          } else {
                            toast({
                              title: "Failed to send verification email",
                              description: data.message || "Please try again later.",
                              variant: "destructive"
                            });
                          }
                        } catch (error) {
                          console.error("Account Status: Error sending verification email:", error);
                          toast({
                            title: "Error",
                            description: "Failed to send verification email. Please try again later.",
                            variant: "destructive"
                          });
                        }
                      }}
                    >
                      Verify Email
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Mail className="h-4 w-4" />
                    <p className="text-xs">No email address set</p>
                  </div>
                )}
                
                <div className="flex items-center gap-2">
                  <div className={`flex items-center gap-2 ${user?.twoFactorEnabled ? 'text-green-600' : 'text-muted-foreground'}`}>
                    {user?.twoFactorEnabled ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Shield className="h-4 w-4" />
                    )}
                    <p className="text-xs">
                      {user?.twoFactorEnabled 
                        ? `Two-factor authentication enabled (${user.twoFactorMethod})` 
                        : "Two-factor authentication disabled"}
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-muted-foreground" />
                  <p className="text-xs text-muted-foreground">
                    Membership: {user?.membershipTier || "Free"}
                    {user?.membershipExpiry && 
                      ` (Expires: ${new Date(user.membershipExpiry).toLocaleDateString()})`}
                  </p>
                </div>
                
                <div className="flex items-center gap-2">
                  {user?.ndaAccepted ? (
                    <div className="flex items-center gap-2 text-green-600">
                      <Check className="h-4 w-4" />
                      <p className="text-xs text-green-600">NDA Accepted</p>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <AlertTriangle className="h-4 w-4" />
                      <p className="text-xs">NDA Required</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
        
        {/* Security Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              <CardTitle className="text-xl">Security</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Password Section */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium mb-2">Account Password</h3>
              <ChangePasswordDialog />
            </div>
            
            {/* Two-Factor Authentication Section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">Two-Factor Authentication</h3>
                {user?.twoFactorEnabled && (
                  <div className="flex items-center gap-1 text-xs font-medium text-green-500">
                    <Check className="h-3 w-3" /> Enabled
                  </div>
                )}
              </div>
              
              {user?.twoFactorEnabled ? (
                <div className="grid grid-cols-2 gap-2">
                  <div className="col-span-2">
                    <div className="p-3 border rounded-md bg-muted/50">
                      <p className="text-xs">
                        Your account is secured with two-factor authentication via 
                        <span className="font-medium"> {user.twoFactorMethod}</span>.
                      </p>
                    </div>
                  </div>
                  <TwoFactorAuthDialog />
                  <DisableTwoFactorDialog />
                </div>
              ) : (
                <div>
                  <div className="p-3 border rounded-md bg-amber-50 dark:bg-amber-950/40 mb-3">
                    <div className="flex gap-2 items-start">
                      <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <h4 className="text-sm font-medium text-amber-800 dark:text-amber-400">Security Recommendation</h4>
                        <p className="text-xs text-amber-800/80 dark:text-amber-400/80 mt-1">
                          Two-factor authentication is highly recommended for all users, especially for accounts managing crypto trading bots.
                          It adds an essential layer of security that protects against unauthorized access even if your password is compromised.
                        </p>
                        <p className="text-xs text-amber-800/80 dark:text-amber-400/80 mt-2">
                          <span className="font-medium">Note:</span> Although Botli does not have access to users' trading funds, 
                          hacked accounts can cause interruptions or erratic trading signals. You are responsible for maintaining 
                          secure account practices.
                        </p>
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground mb-3">
                    Add an extra layer of security to your account by requiring a verification code when logging in.
                  </p>
                  <TwoFactorAuthDialog />
                </div>
              )}
            </div>
            

          </CardContent>
        </Card>
      </TabsContent>



      <TabsContent value="membership" className="mt-0">
        <Membership />
      </TabsContent>

      <TabsContent value="notifications" className="space-y-6 mt-0">
        {/* Timezone preferences - moved to top */}
        <TimezoneSelector />
        
        {/* Sound notification settings */}
        <SoundSettings />
        
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              <CardTitle className="text-xl">Notifications</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Notification Methods */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium mb-2">Notification Methods</h3>
              
              <div className="space-y-4 rounded-md border p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <Label htmlFor="email-notifications" className="text-sm font-medium">Email Notifications</Label>
                      <p className="text-xs text-muted-foreground">Receive notifications via email</p>
                    </div>
                  </div>
                  <Switch 
                    id="email-notifications" 
                    checked={user?.emailNotifications || false}
                    onCheckedChange={(checked) => {
                      console.log("Email notifications toggle:", { 
                        currentValue: user?.emailNotifications, 
                        newValue: checked,
                        hasEmailNotifications: 'emailNotifications' in (user || {}),
                        userKeys: user ? Object.keys(user) : [],
                        notificationFields: {
                          emailNotifications: user?.emailNotifications,
                          tradeSignalNotifications: user?.tradeSignalNotifications,
                          securityAlerts: user?.securityAlerts
                        }
                      });
                      
                      // If disabling email notifications, also disable all notification types
                      const updates: any = { emailNotifications: checked };
                      if (!checked) {
                        updates.tradeSignalNotifications = false;
                        updates.securityAlerts = false;
                      }
                      
                      updateUserSettingsMutation.mutate(updates);
                    }}
                    disabled={updateUserSettingsMutation.isPending}
                  />
                </div>
                
                <div className="flex items-center justify-between opacity-70">
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <div className="flex items-center gap-2">
                        <Label htmlFor="sms-notifications" className="text-sm font-medium">SMS Notifications</Label>
                        <span className="text-xs bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 py-0.5 px-1.5 rounded-full">Coming Soon</span>
                      </div>
                      <p className="text-xs text-muted-foreground">Receive text messages for important alerts</p>
                    </div>
                  </div>
                  <Switch 
                    id="sms-notifications" 
                    checked={false}
                    disabled={true}
                  />
                </div>
              </div>
            </div>
            
            {/* Notification Types */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium mb-2">Notification Types</h3>
              
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="trade-notifications" className="text-sm font-medium">Trade Signals</Label>
                  <p className="text-xs text-muted-foreground">Get notified when a bot signals a trade (enables email delivery)</p>
                </div>
                <Switch 
                  id="trade-notifications" 
                  checked={user?.tradeSignalNotifications || false}
                  onCheckedChange={(checked) => {
                    // If enabling trade signals, also enable email notifications as delivery method
                    const updates: any = { tradeSignalNotifications: checked };
                    if (checked && !user?.emailNotifications) {
                      updates.emailNotifications = true;
                    }
                    updateUserSettingsMutation.mutate(updates);
                  }}
                  disabled={updateUserSettingsMutation.isPending}
                />
              </div>
              
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="security-alerts" className="text-sm font-medium">Security Alerts</Label>
                  <p className="text-xs text-muted-foreground">Login attempts and security-related notifications (enables email delivery)</p>
                </div>
                <Switch 
                  id="security-alerts" 
                  checked={user?.securityAlerts || false}
                  onCheckedChange={(checked) => {
                    // If enabling security alerts, also enable email notifications as delivery method
                    const updates: any = { securityAlerts: checked };
                    if (checked && !user?.emailNotifications) {
                      updates.emailNotifications = true;
                    }
                    updateUserSettingsMutation.mutate(updates);
                  }}
                  disabled={updateUserSettingsMutation.isPending}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="billing" className="space-y-6 mt-0">
        <BillingHistory />
      </TabsContent>
    </Tabs>
  );
}