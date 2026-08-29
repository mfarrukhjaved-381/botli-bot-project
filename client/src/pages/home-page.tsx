import { useAuth } from "@/hooks/use-auth";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Marketplace from "@/components/dashboard/marketplace";
import Membership from "@/components/dashboard/membership";
import Exchanges from "@/components/dashboard/exchanges";
import Settings from "@/components/dashboard/settings";
import BotList from "@/components/dashboard/bot-list";
import TradingSignals from "@/components/dashboard/trading-signals";
import { AdminPortal } from "@/components/dashboard/admin-portal";
import ContactUs from "@/components/dashboard/contact-us";
import { WebhookSignalsCard } from "@/components/dashboard/webhook-signals-card";
import { Loader2, TrendingUp, Bot, ChartBar, Moon, Sun, ShieldCheck, ShieldAlert, MessageCircle, Footprints, LogOut, Settings as SettingsIcon, BarChart3 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useState, useEffect } from "react";
import { useTheme } from "@/hooks/use-theme";
import Education from "@/components/dashboard/education";
import FirstTimeUser from "@/components/dashboard/first-time-user";
import { useTradingSignals } from "@/hooks/use-trading";
import TradingViewConnect from "./tradingview-connect";
import OnboardingFlow from "@/components/onboarding/onboarding-flow";
import { useQuery } from "@tanstack/react-query";
// import { usePortfolio } from "@/hooks/use-portfolio"; // Hook doesn't exist - removing
import { QuickLogin } from "@/components/quick-login";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { useIframeDetection } from "@/hooks/use-responsive";
// NDA modal removed - NDA acceptance now handled during registration

// No sample trade data - users will create their own trading bots
const sampleTrades: { strategyName: string; trades: any[] }[] = [];

// Define the bot statistics interface based on what the API returns
interface BotStats {
  total_bots: number;
  active_bots: number;
  published_bots?: number;
  bot_creators?: number;
}

export default function HomePage() {
  console.log("HomePage component rendering...");
  
  try {
    const { user, logoutMutation, isLoading } = useAuth();
    const isInIframe = useIframeDetection();
    const [selectedTab, setSelectedTab] = useState("dashboard");
    const { theme, setTheme } = useTheme();
    const [, navigate] = useLocation();
    const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);
    const { toast } = useToast();
    
    console.log("HomePage - user:", !!user, "isLoading:", isLoading);
    
    // Check authentication status and redirect if needed
    if (!user) {
      navigate("/auth");
      return null;
    }
    
    // Fetch bot statistics with error handling
    const { data: botStats, isLoading: isLoadingStats, error: statsError } = useQuery<BotStats>({
      queryKey: ['/api/stats/bots'],
      enabled: !!user,
      retry: false,
      throwOnError: false
    });
    
    // Logout functionality handled below
  
    // Debug stats data
    useEffect(() => {
      console.log("Bot stats data:", botStats);
      console.log("HomePage - stats loading:", isLoadingStats);
      if (statsError) {
        console.error("Bot stats error:", statsError);
      }
    }, [botStats, statsError, isLoadingStats]);

  // Add error boundary effect to catch runtime errors
  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      console.error("HomePage - Runtime error caught:", event.error);
      console.error("HomePage - Error stack:", event.error?.stack);
    };
    
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      console.error("HomePage - Unhandled promise rejection:", event.reason);
      console.error("HomePage - Promise rejection details:", event);
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);

    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, []);
  
  // Debug user object to see if isAdmin property exists
  useEffect(() => {
    if (user) {
      console.log("User object:", user);
      console.log("Is admin?", user.isAdmin);
      console.log("Username:", user.username);
    }
  }, [user]);

  useEffect(() => {
    const onboardingCompleted = localStorage.getItem("botli_onboarding_completed");
    setHasCompletedOnboarding(!!onboardingCompleted);
  }, []);

  const handleOnboardingComplete = () => {
    localStorage.setItem("botli_onboarding_completed", "true");
    setHasCompletedOnboarding(true);
  };

  // NDA acceptance handler removed - NDA now handled during registration

  const handleLogout = async () => {
    try {
      console.log("Initiating logout process");
      // First, call the logout mutation
      await logoutMutation.mutateAsync();
      console.log("Logout mutation completed successfully");
      
      // Clear any stored local state that might affect navigation
      localStorage.removeItem("hasCompletedOnboarding");
      sessionStorage.removeItem("lastTabSelected");
      
      // Use a short timeout to ensure UI updates before navigation
      setTimeout(() => {
        console.log("Navigating to auth page");
        // Force navigation to auth page
        window.location.href = "/auth";
      }, 100);
    } catch (error) {
      console.error('Logout failed:', error);
      // Even if the server-side logout fails, attempt to navigate to auth page
      setTimeout(() => {
        window.location.href = "/auth";
      }, 500);
    }
  };

  const handleLoginSuccess = () => {
    // Refresh the page to reload user data and show dashboard
    window.location.reload();
  };

  // If not authenticated, redirect to login page
  if (!user) {
    console.log("HomePage - No user, redirecting to auth");
    navigate("/auth");
    return null;
  }

  // Use the authenticated user
  const currentUser = user;
  console.log("HomePage - About to render with user:", currentUser.username);

  // Skip loading state - let components render immediately with fallback data

  // If there's a stats error, show error state instead of blank page
  if (statsError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Dashboard Unavailable</h1>
          <p className="text-muted-foreground mb-4">Unable to load dashboard data. Please try refreshing.</p>
          <Button onClick={() => window.location.reload()}>Refresh Dashboard</Button>
        </div>
      </div>
    );
  }

  // Simplified minimal render to test what's causing the crash
  console.log("HomePage - Attempting to render main component");
  
  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* NDA Modal removed - NDA acceptance now handled during registration */}
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        {/* Simplified Mobile Header */}
        <div className="lg:hidden flex h-16 items-center px-4 justify-between">
          <div className="flex items-center space-x-2">
            <Bot className="h-6 w-6 text-primary" />
            <span className="text-lg font-bold gradient-text">Botli</span>
          </div>
          
          <div className="flex items-center space-x-2">
            <div className="text-right mr-2">
              <div className="text-xs font-medium">
                {botStats?.active_bots ?? 0} bots
              </div>
              <div className="text-xs text-muted-foreground">
                {user?.membershipTier === 'premium' ? 'Premium' : 'Free'}
              </div>
            </div>
            
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
              className="h-8 w-8 p-0"
            >
              {theme === "light" ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </Button>
            
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              disabled={logoutMutation.isPending}
              className="text-red-600 hover:text-red-700"
            >
              {logoutMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogOut className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>

        {/* Desktop Header */}
        <div className="hidden lg:flex container h-16 items-center py-4">
          <div className="mr-6 flex flex-col justify-center">
            <Link href="/" className="flex items-center space-x-3">
              <Bot className="h-8 w-8 text-primary" />
              <span className="text-2xl font-bold gradient-text">Botli</span>
            </Link>
            <span className="text-sm text-muted-foreground mt-1">
              Copy, build, and run advanced strategies—automatically, all day, every day.
            </span>
          </div>
          <div className="flex-1 flex items-center justify-center gap-6">
            <div className="flex flex-col">
              <span className="text-xs font-medium text-muted-foreground">Portfolio Value</span>
              <div className="flex items-baseline">
                <span className="text-lg font-bold text-muted-foreground">$0.00</span>
              </div>
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-medium text-muted-foreground">24h Performance</span>
              <div className="flex items-baseline">
                <span className="text-lg font-bold text-muted-foreground">No data yet</span>
              </div>
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-medium text-muted-foreground">Active Bots</span>
              <div className="flex items-baseline">
                <span className="text-lg font-bold">{botStats?.active_bots ?? 0}</span>
                <span className="ml-1 text-xs">of {botStats?.total_bots ?? 10}</span>
              </div>
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-medium text-muted-foreground">Total Net Profit</span>
              <div className="flex items-baseline">
                <span className="text-lg font-bold text-muted-foreground">No data yet</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            >
              {theme === "light" ? (
                <Moon className="h-5 w-5" />
              ) : (
                <Sun className="h-5 w-5" />
              )}
              <span className="sr-only">Toggle theme</span>
            </Button>
            <Button
              variant="ghost"
              onClick={handleLogout}
              disabled={logoutMutation.isPending}
            >
              {logoutMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Logout
            </Button>
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        <Tabs defaultValue="dashboard" className="flex flex-1" onValueChange={setSelectedTab}>
          {/* Desktop Sidebar */}
          <div className="hidden lg:flex fixed left-0 w-48 bg-card/30 backdrop-blur-sm border-r border-border/50 h-[calc(100vh-3.5rem)]">
            <TabsList className="flex flex-col h-full justify-start items-stretch p-4 pt-8 space-y-1">
              <TabsTrigger value="dashboard" className="justify-start text-base">
                Dashboard
              </TabsTrigger>
              <TabsTrigger value="marketplace" className="justify-start text-base">
                Marketplace
              </TabsTrigger>

              <TabsTrigger value="tradingview-connect" className="justify-start text-base">
                Strategy Creator
              </TabsTrigger>
              <TabsTrigger value="things-to-know" className="justify-start text-base">
                Things to Know
              </TabsTrigger>

              <TabsTrigger value="onboarding" className="justify-start text-base">
                <Footprints className="mr-2 h-4 w-4" />
                Onboarding Guide
              </TabsTrigger>
              
              {/* Admin Section - Only visible for admin users */}
              {(currentUser.isAdmin === true && currentUser.role === 'admin') && (
                <>
                  <div className="flex-1 min-h-[0.5rem] border-t border-border/50 my-3"></div>
                  <TabsTrigger value="marketplace-monitor" className="justify-start text-base">
                    <BarChart3 className="mr-2 h-4 w-4" />
                    Marketplace Monitor
                  </TabsTrigger>
                  <TabsTrigger value="admin" className="justify-start text-base">
                    <ShieldCheck className="mr-2 h-4 w-4" />
                    Admin Portal
                  </TabsTrigger>
                </>
              )}

              <div className="flex-1 min-h-[0.5rem] border-t border-border/50 my-2"></div>

              <TabsTrigger value="settings" className="justify-start text-sm text-muted-foreground">
                Settings
              </TabsTrigger>
              <TabsTrigger value="referral" className="justify-start text-sm text-muted-foreground">
                Referral Bonus
              </TabsTrigger>
              
              <div className="flex-1 min-h-[0.5rem] border-t border-border/50 my-2"></div>
              
              <TabsTrigger value="contact-us" className="justify-start text-base">
                <MessageCircle className="mr-2 h-4 w-4" />
                Contact Us
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Mobile Bottom Navigation */}
          <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-card/95 backdrop-blur-sm border-t border-border/50 z-50">
            <TabsList className="flex w-full h-16 bg-transparent rounded-none p-1 justify-around">
              <TabsTrigger value="dashboard" className="flex-1 flex flex-col items-center justify-center h-full text-xs">
                <TrendingUp className="h-4 w-4 mb-1" />
                Dashboard
              </TabsTrigger>
              <TabsTrigger value="marketplace" className="flex-1 flex flex-col items-center justify-center h-full text-xs">
                <Bot className="h-4 w-4 mb-1" />
                Bots
              </TabsTrigger>
              <TabsTrigger value="tradingview-connect" className="flex-1 flex flex-col items-center justify-center h-full text-xs">
                <ChartBar className="h-4 w-4 mb-1" />
                Create
              </TabsTrigger>
              <TabsTrigger value="settings" className="flex-1 flex flex-col items-center justify-center h-full text-xs">
                <ShieldCheck className="h-4 w-4 mb-1" />
                Settings
              </TabsTrigger>
            </TabsList>
          </div>

          <div className="lg:ml-48 flex-1 overflow-y-auto pb-20 lg:pb-0">
            <TabsContent value="dashboard" className="m-0 pt-4 lg:pt-8 px-4 lg:px-2 min-h-full">
              {!hasCompletedOnboarding ? (
                <FirstTimeUser onComplete={handleOnboardingComplete} />
              ) : (
                <div className="w-full lg:max-w-[85%] mx-auto">
                  {/* Dashboard Overview */}
                  <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 mb-8">
                    <Card>
                      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Active Bots</CardTitle>
                        <Bot className="h-4 w-4 text-muted-foreground" />
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">{botStats?.active_bots ?? 0}</div>
                      </CardContent>
                    </Card>
                    
                    <Card>
                      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Total Bots</CardTitle>
                        <TrendingUp className="h-4 w-4 text-muted-foreground" />
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">{botStats?.total_bots ?? 0}</div>
                      </CardContent>
                    </Card>
                    
                    <Card>
                      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Portfolio</CardTitle>
                        <ChartBar className="h-4 w-4 text-muted-foreground" />
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">$0.00</div>
                      </CardContent>
                    </Card>
                    
                    <Card>
                      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Membership</CardTitle>
                        <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">{user?.membershipTier || 'Free'}</div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Live Bots Performance Section */}
                  <h2 className="text-xl lg:text-2xl font-semibold mb-6">Live Bot Performance</h2>
                  <div className="grid gap-4 mb-8 w-full lg:max-w-[80rem] mx-auto">
                    <Card className="p-4 lg:p-6 text-center">
                      <div className="flex justify-center mb-4">
                        <div className="p-3 bg-primary/10 rounded-full">
                          <Bot className="h-8 w-8 text-primary" />
                        </div>
                      </div>
                      <h3 className="text-lg lg:text-xl font-medium mb-2">No Trading Bots Active</h3>
                      <p className="text-sm lg:text-base text-muted-foreground max-w-md mx-auto mb-4">
                        You haven't activated any trading bots yet. Browse the marketplace to find and activate bots to see performance metrics and trading history.
                      </p>
                      <Button 
                        onClick={() => setSelectedTab("marketplace")}
                        className="mx-auto"
                      >
                        Browse Marketplace
                      </Button>
                    </Card>
                  </div>
                  
                  {/* Admin-only Webhook Signals Section - Show in iframe/preview for demo */}
                  {((currentUser.isAdmin === true && currentUser.role === 'admin') ||
                    isInIframe // Show in preview window for demonstration
                  ) && (
                    <div className="mb-8 w-full lg:max-w-[80rem] mx-auto">
                      <h2 className="text-xl lg:text-2xl font-semibold mb-6">Incoming Signals Monitoring</h2>
                      <WebhookSignalsCard />
                    </div>
                  )}
                </div>
              )}
            </TabsContent>



            <TabsContent value="marketplace" className="m-0 pt-4 lg:pt-8 px-4 lg:px-0 min-h-full">
              <Marketplace />
            </TabsContent>

            <TabsContent value="exchanges" className="m-0 pt-4 lg:pt-8 px-4 lg:px-0 min-h-full">
              <Exchanges />
            </TabsContent>
            
            <TabsContent value="tradingview-connect" className="m-0 pt-4 lg:pt-8 px-4 lg:px-0 min-h-full">
              {(currentUser.isAdmin === true && currentUser.role === 'admin') ? (
                <TradingViewConnect />
              ) : (
                <div className="w-full lg:max-w-2xl mx-auto">
                  <Card className="p-4 lg:p-6 text-center">
                    <div className="flex justify-center mb-4">
                      <div className="p-3 bg-primary/10 rounded-full">
                        <ChartBar className="h-8 w-8 text-primary" />
                      </div>
                    </div>
                    <h3 className="text-lg lg:text-xl font-medium mb-2">Strategy Creator</h3>
                    <p className="text-sm lg:text-base text-muted-foreground max-w-md mx-auto mb-4">
                      Create and customize your own trading strategies with our advanced strategy builder.
                      Design custom signals and automated trading rules.
                    </p>
                    <Button variant="outline" className="mx-auto">
                      Coming Soon
                    </Button>
                  </Card>
                </div>
              )}
            </TabsContent>

            <TabsContent value="membership" className="m-0 pt-4 lg:pt-8 px-4 lg:px-0 min-h-full">
              <Membership />
            </TabsContent>

            <TabsContent value="settings" className="m-0 pt-4 lg:pt-8 px-4 lg:px-0 min-h-full">
              <Settings />
            </TabsContent>

            <TabsContent value="referral" className="m-0 pt-4 lg:pt-8 px-4 lg:px-4 min-h-full">
              <div className="w-full lg:max-w-4xl mx-auto">
                <Card className="p-4 lg:p-6">
                  <h2 className="text-xl lg:text-2xl font-bold mb-4">Referral Program</h2>
                  <p className="text-sm lg:text-base text-muted-foreground">
                    Earn rewards by inviting friends to join Botli.
                    Coming soon!
                  </p>
                </Card>
              </div>
            </TabsContent>


            <TabsContent value="things-to-know" className="m-0 pt-4 lg:pt-8 px-4 lg:px-4 min-h-full">
              <Education />
            </TabsContent>
            
            <TabsContent value="onboarding" className="m-0 pt-4 lg:pt-8 px-4 lg:px-4 min-h-full">
              <OnboardingFlow />
            </TabsContent>
            
            <TabsContent value="contact-us" className="m-0 pt-4 lg:pt-8 px-4 lg:px-4 min-h-full">
              <ContactUs />
            </TabsContent>
            
            <TabsContent value="admin" className="m-0 pt-4 lg:pt-8 px-4 lg:px-4 min-h-full">
              {(currentUser.isAdmin === true && currentUser.role === 'admin') ? (
                <AdminPortal />
              ) : (
                <Card className="p-6 text-center max-w-2xl mx-auto">
                  <div className="flex justify-center mb-4">
                    <div className="p-3 bg-destructive/10 rounded-full">
                      <ShieldAlert className="h-8 w-8 text-destructive" />
                    </div>
                  </div>
                  <h3 className="text-xl font-medium mb-2">Access Denied</h3>
                  <p className="text-muted-foreground max-w-md mx-auto mb-4">
                    You don't have permission to access the admin portal.
                    This area is restricted to admin users only.
                  </p>
                </Card>
              )}
            </TabsContent>
          </div>
        </Tabs>
      </div>
    </div>
  );
  
  } catch (error) {
    console.error("HomePage component error:", error);
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Something went wrong</h1>
          <p className="text-muted-foreground mb-4">Please refresh the page or try again later.</p>
          <Button onClick={() => window.location.reload()}>Refresh Page</Button>
        </div>
      </div>
    );
  }
}