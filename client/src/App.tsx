import React, { useState, useEffect, Suspense, lazy } from 'react';
import { QueryClientProvider } from "@tanstack/react-query";
import { Switch, Route, useLocation, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { AuthProvider, useAuth } from "./hooks/use-auth";
import { ThemeProvider } from "./hooks/use-theme";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { ShieldAlert, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
// Removed ErrorBoundary import - not needed

// Import essential components normally for auth pages
import { TutorialProvider } from "./hooks/use-tutorial";
import { TradingProvider } from "./hooks/use-trading";  
import { WebSocketProvider } from "@/components/websocket-provider";
import ErrorBoundary from "@/components/error-boundary";
import { TutorialOverlay } from "./components/tutorial/tutorial-overlay";
import { CFTCFooter } from "@/components/cftc-footer";
import { ProtectedRoute } from "./lib/protected-route";
import { AdminProtectedRoute } from "./lib/admin-protected-route";
import { TermsAgreementChecker } from "@/components/terms-agreement-checker";
import { ForceLogin } from "@/components/force-login";

// Eagerly load critical components for faster login
import NotFound from "@/pages/not-found";
import AuthPage from "@/pages/auth-page";
// Lazy load heavy components
const HomePage = lazy(() => import("@/pages/home-page-restored"));
const AdminPortalPage = lazy(() => import("@/pages/admin-portal-page"));

// Core auth-related components loaded eagerly for faster login
import ResetPasswordPage from "@/pages/reset-password-page";

// Non-critical components lazy loaded
const AdminIncidents = lazy(() => import("@/pages/admin-incidents"));
const BotDetails = lazy(() => import("@/components/dashboard/bot-details"));
const BotMetricsPage = lazy(() => import("@/pages/bot-metrics-page"));
const StrategySelection = lazy(() => import("@/pages/strategy-selection"));
const ExchangeSelection = lazy(() => import("@/pages/exchange-selection"));
const MarketplaceResults = lazy(() => import("@/pages/marketplace-results"));
const BotParameters = lazy(() => import("@/pages/bot-parameters"));
const ExchangeSetup = lazy(() => import("@/pages/exchange-setup"));
const CreateBot = lazy(() => import("@/pages/create-bot"));
const TradingViewConnect = lazy(() => import("@/pages/tradingview-connect"));
const FirstTimeUser = lazy(() => import("@/components/dashboard/first-time-user"));
const LandingPage = lazy(() => import("@/components/onboarding/landing-page"));
const BotSelection = lazy(() => import("@/components/onboarding/bot-selection"));

const MembershipOnboarding = lazy(() => import("@/pages/membership-onboarding"));
const VerifyEmailPage = lazy(() => import("@/pages/verify-email"));
const VerificationRequiredPage = lazy(() => import("@/pages/verification-required"));
const EmailVerifiedPage = lazy(() => import("@/pages/email-verified"));
const EmailVerificationPage = lazy(() => import("@/pages/email-verification"));

// Eagerly load billing for faster auth flows
import BillingHistoryPage from "@/pages/billing-history";

// Legal Documentation Pages
const TermsOfServicePage = lazy(() => import("@/pages/terms-of-service"));
const PrivacyPolicyPage = lazy(() => import("@/pages/privacy-policy"));
const RiskDisclosurePage = lazy(() => import("@/pages/risk-disclosure"));
const LegalDisclaimersPage = lazy(() => import("@/pages/legal-disclaimers"));
const SoftwareServiceAgreementPage = lazy(() => import("@/pages/software-service-agreement"));

// Resource Center Pages
const HelpCenterPage = lazy(() => import("@/pages/help-center"));
const DocumentationPage = lazy(() => import("@/pages/documentation"));
const TutorialsPage = lazy(() => import("@/pages/tutorials"));
const WebhookGuidePage = lazy(() => import("@/pages/webhook-guide"));
const ExchangeSetupGuidePage = lazy(() => import("@/pages/exchange-setup"));
const FAQPage = lazy(() => import("@/pages/faq"));
const NDAPage = lazy(() => import("@/pages/nda-page"));
const RiskControlsDemo = lazy(() => import("@/pages/risk-controls-demo"));
const HistoricalSignalsPage = lazy(() => import("@/pages/historical-signals"));


// Simplified auth check to prevent crashes
const OptimizedAuthApp = () => {
  const { user, isLoading, error } = useAuth();
  const [location] = useLocation();
  
  // Handle auth errors gracefully
  if (error) {
    console.log("Auth error detected, showing auth page:", error);
    return (
      <div className="min-h-screen">
        <AuthPage />
        <Toaster />
      </div>
    );
  }
  
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }
  
  // For auth pages or no user, show just the auth page
  if (location === '/auth' || !user) {
    return (
      <div className="min-h-screen">
        <AuthPage />
        <Toaster />
      </div>
    );
  }
  
  // Wrap app loading with error boundary to prevent crashes
  return (
    <ErrorBoundary>
      <AppWithAuthCheck />
    </ErrorBoundary>
  );
};

// Wrapper components for protected routes
const OnboardingComponent = () => {
  const { user } = useAuth();
  const [step, setStep] = useState(1);
  const [selectedBotId, setSelectedBotId] = useState<number | null>(null);

  // Admin users should go directly to dashboard instead of onboarding
  useEffect(() => {
    if (user?.isAdmin) {
      window.location.replace("/dashboard");
    }
  }, [user]);

  // If user is admin, don't render onboarding content
  if (user?.isAdmin) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner size="lg" text="Redirecting to dashboard..." />
      </div>
    );
  }

  // Handle step completion
  const handleStepComplete = () => {
    if (step < 4) {
      setStep(step + 1);
    }
  };

  // Handle bot selection
  const handleBotSelected = (botId: number) => {
    setSelectedBotId(botId);
    setStep(4); // Go to membership
  };

  // Handle skipping bot selection
  const handleSkipBotSelection = () => {
    setSelectedBotId(null);
    setStep(4); // Go to membership
  };

  // Render appropriate component based on step
  switch (step) {
    case 1:
      return <LandingPage onComplete={handleStepComplete} />;
    case 2:
      return <FirstTimeUser onComplete={handleStepComplete} />;
    case 3:
      return <BotSelection onComplete={handleBotSelected} onSkip={handleSkipBotSelection} />;
    case 4:
      return <MembershipOnboarding />;
    default:
      return null;
  }
};



const DashboardComponent = () => {
  const { user } = useAuth();
  const onboardingCompleted = localStorage.getItem("botli_onboarding_completed");
  
  // Admin users bypass onboarding requirement
  if (user?.isAdmin) {
    return <HomePage />;
  }
  
  if (!onboardingCompleted) {
    window.location.href = "/onboarding";
    return null;
  }
  return <HomePage />;
};

// Type-safe higher-order component for protected routes
const ProtectedComponent = (Component: React.ComponentType): React.FC => {
  // Use explicit return type annotation
  return function WrappedComponent(): React.ReactElement | null {
    const { user } = useAuth();
    const onboardingCompleted = localStorage.getItem("botli_onboarding_completed");
    
    // Admin users bypass onboarding requirement
    if (user?.isAdmin) {
      return <Component />;
    }
    
    if (!onboardingCompleted) {
      window.location.href = "/onboarding";
      return null;
    }
    return <Component />;
  };
};

// Root component with streamlined authentication check
const RootRedirect = () => {
  const { user, isLoading } = useAuth();
  const [, setLocation] = useLocation();
  
  useEffect(() => {
    if (isLoading) return; // Wait for auth check to complete
    
    if (!user) {
      setLocation("/auth");
    } else {
      const onboardingCompleted = localStorage.getItem("botli_onboarding_completed");
      // Admin users always go to dashboard, bypassing onboarding
      if (user.isAdmin) {
        setLocation("/dashboard");
      } else {
        setLocation(onboardingCompleted ? "/dashboard" : "/onboarding");
      }
    }
  }, [user, isLoading, setLocation]);
  
  // Streamlined loading with deployment reliability
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner size="lg" text="Loading Botli..." />
      </div>
    );
  }
  
  return null; // Redirect will handle navigation
};

// Utility function to check if the path is an authentication-related path
const isAuthPath = (path: string): boolean => {
  const authPaths = [
    '/auth',
    '/verification-required',
    '/verify-email',
    '/email-verified',
    '/verify-email-click',
    '/reset-password'
  ];
  return authPaths.some(authPath => path.startsWith(authPath));
};

// Streamlined route wrapper - remove unnecessary auth checks for faster loading
const RouteWithAuthCheck = ({ component: Component, path }: { component: React.ComponentType<any>, path: string }) => {
  const { user, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  // If it's an auth-related path, render directly without loading states
  if (isAuthPath(path)) {
    return <Component />;
  }

  // Skip loading spinner here - let Suspense handle it
  if (isLoading) {
    return null;
  }

  // If user is not authenticated, redirect to auth page
  if (!user) {
    console.log("User not authenticated, redirecting to auth page");
    setLocation("/auth");
    return null;
  }

  // User is authenticated, render the component
  return <Component />;
};

function Router() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-[#0a0a0a]">
        <LoadingSpinner size="lg" text="Loading..." />
      </div>
    }>
      <Switch>
        <Route path="/">
          {() => {
            // Simple redirect - auth check is handled by AppWithAuthCheck
            const [, setLocation] = useLocation();
            setLocation("/auth");
            return null;
          }}
        </Route>
        
        {/* Auth routes - directly accessible */}
        <Route path="/auth" component={AuthPage} />
        <Route path="/verification-required" component={VerificationRequiredPage} />
        <Route path="/verify-email" component={VerifyEmailPage} />
        <Route path="/email-verified" component={EmailVerifiedPage} />
        <Route path="/email-verification" component={EmailVerificationPage} />
        <Route path="/reset-password" component={ResetPasswordPage} />
      <Route path="/verify-email-click" component={() => {
        // We need to handle the redirect from server to the client-side verification page
        // This component just redirects to verify-email with the token preserved
        const searchParams = new URLSearchParams(window.location.search);
        const token = searchParams.get("token");
        if (token) {
          window.location.href = `/verify-email?token=${token}`;
        } else {
          window.location.href = "/verify-email?error=no-token";
        }
        return null;
      }} />
      
      {/* Protected routes - require authentication */}
      <ProtectedRoute path="/onboarding" component={OnboardingComponent} />
      <ProtectedRoute path="/dashboard" component={DashboardComponent} />
      
      {/* Admin routes - now properly protected with AdminProtectedRoute */}
      <AdminProtectedRoute path="/admin-portal-page" component={AdminPortalPage} />

      <AdminProtectedRoute path="/admin-incidents" component={AdminIncidents} />
      <AdminProtectedRoute path="/admin" component={() => {
        // Go through the admin protected route to ensure proper access check
        return <Redirect to="/admin-portal-page" />;
      }} />
      <ProtectedRoute path="/exchange-selection" component={ProtectedComponent(ExchangeSelection)} />
      <ProtectedRoute path="/strategy-selection" component={ProtectedComponent(StrategySelection)} />
      <ProtectedRoute path="/marketplace/:strategy" component={ProtectedComponent(MarketplaceResults)} />
      <ProtectedRoute path="/bot/:id/parameters" component={ProtectedComponent(BotParameters)} />
      <ProtectedRoute path="/exchange-setup/:exchange/:botId" component={ProtectedComponent(ExchangeSetup)} />
      <ProtectedRoute path="/create-bot" component={ProtectedComponent(CreateBot)} />
      
      {/* Routes that previously weren't protected but now are */}
      <Route path="/tradingview-connect" component={() => 
        <RouteWithAuthCheck path="/tradingview-connect" component={TradingViewConnect} />
      } />

      
      {/* Bot metrics route */}
      <ProtectedRoute path="/bot/:botId/metrics" component={ProtectedComponent(BotMetricsPage)} />
      
      {/* Bot Strategy Trainer route removed */}
      <ProtectedRoute path="/bot/:id" component={() => {
        // Create a standalone wrapper component instead of using the HOC
        const onboardingCompleted = localStorage.getItem("bingbot_onboarding_completed");
        if (!onboardingCompleted) {
          window.location.href = "/onboarding";
          return null;
        }
        
        // Extract id from the URL and pass it to BotDetails
        const [location] = useLocation();
        const botId = parseInt(location.split('/').pop() || '0');
        return <BotDetails botId={botId} />;
      }} />
      
      {/* Payment routes - now also protected */}
      <Route path="/membership/payment" component={() => {
        return <RouteWithAuthCheck path="/membership/payment" component={() => {
          // Extract tier from query parameters
          const searchParams = new URLSearchParams(window.location.search);
          const tier = searchParams.get('tier');
          const tierValue = searchParams.get('tierValue');
          const from = searchParams.get('from');
          
          console.log('Payment page parameters:', { tier, tierValue, from });
          return <MembershipOnboarding />;
        }} />;
      }} />
      <Route path="/membership/payment-stripe" component={() => 
        <RouteWithAuthCheck path="/membership/payment-stripe" component={MembershipOnboarding} />
      } />
      
      <ProtectedRoute path="/membership/onboarding" component={ProtectedComponent(MembershipOnboarding)} />
      
      {/* Billing History - Protected route */}
      <ProtectedRoute path="/billing-history" component={ProtectedComponent(BillingHistoryPage)} />
      
      {/* Legal Documentation - Public routes accessible to all users */}
      <Route path="/terms-of-service" component={TermsOfServicePage} />
      <Route path="/terms" component={TermsOfServicePage} />
      <Route path="/privacy-policy" component={PrivacyPolicyPage} />
      <Route path="/privacy" component={PrivacyPolicyPage} />
      <Route path="/risk-disclosure" component={RiskDisclosurePage} />
      <Route path="/legal-disclaimers" component={LegalDisclaimersPage} />
      <Route path="/software-agreement" component={SoftwareServiceAgreementPage} />
      <Route path="/nda" component={NDAPage} />
      
      {/* Resource Center - Public routes for educational content */}
      <Route path="/help" component={HelpCenterPage} />
      <Route path="/documentation" component={DocumentationPage} />
      <Route path="/tutorials" component={TutorialsPage} />
      <Route path="/webhook-guide" component={WebhookGuidePage} />
      <Route path="/exchange-setup" component={ExchangeSetupGuidePage} />
      <Route path="/faq" component={FAQPage} />
      <Route path="/risk-controls" component={RiskControlsDemo} />
      
      {/* Historical signals page - protected route */}
      <ProtectedRoute path="/historical-signals" component={HistoricalSignalsPage} />
      
      {/* Not Found route - also add auth check */}
      <Route component={() => <RouteWithAuthCheck path="/not-found" component={NotFound} />} />
      </Switch>
    </Suspense>
  );
}

// App wrapper with deployment-optimized authentication check
function AppWithAuthCheck() {
  // ALL hooks must be called at the top level, unconditionally
  const { user, isLoading, error } = useAuth();
  const [location, setLocation] = useLocation();
  const [redirecting, setRedirecting] = React.useState(false);
  const [isInIframe, setIsInIframe] = React.useState(false);
  
  // Detect if we're in an iframe (preview window) and force desktop view
  React.useEffect(() => {
    const checkIframe = () => {
      try {
        const inIframe = window.self !== window.top;
        setIsInIframe(inIframe);
        
        // Apply force-desktop-view class to body when in iframe
        if (inIframe) {
          document.body.classList.add('force-desktop-view');
          console.log('Preview window detected - forcing desktop layout');
        } else {
          document.body.classList.remove('force-desktop-view');
        }
      } catch (e) {
        // If we can't access window.top due to CORS, assume we're in iframe
        setIsInIframe(true);
        document.body.classList.add('force-desktop-view');
        console.log('Iframe detected via security error - forcing desktop layout');
      }
    };
    
    checkIframe();
    // Check again after a short delay in case iframe state changes
    const timeout = setTimeout(checkIframe, 100);
    
    return () => {
      clearTimeout(timeout);
      document.body.classList.remove('force-desktop-view');
    };
  }, []);
  
  // DEPLOYMENT URL FIX: Optimized authentication redirect logic with error handling
  React.useEffect(() => {
    try {
      // Skip redirects during initial loading phase
      if (isLoading) return;
      
      // Handle auth errors by redirecting to auth page
      if (error) {
        console.log('Auth error detected, redirecting to auth page:', error);
        setLocation("/auth");
        return;
      }
      
      // Only redirect if user is clearly not authenticated and not on auth pages
      if (!user && !isAuthPath(location) && location !== "/auth" && !redirecting) {
        console.log('User not authenticated, redirecting to auth page');
        setRedirecting(true);
        // Use immediate redirect for faster navigation
        setLocation("/auth");
      }
      
      // Clear redirecting state once user is authenticated
      if (user && redirecting) {
        setRedirecting(false);
      }
    } catch (err) {
      console.error('Error in auth redirect logic:', err);
      // Fallback to auth page
      setLocation("/auth");
    }
  }, [user, location, setLocation, isLoading, redirecting, error]);
  
  // For auth pages, render immediately without footer/providers for faster loading
  if (isAuthPath(location)) {
    return (
      <div className="min-h-screen">
        <Router />
        <Toaster />
      </div>
    );
  }
  
  // DEPLOYMENT URL FIX: Reduced loading states to prevent unnecessary delays
  if (isLoading && !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a0a0a]">
        <LoadingSpinner size="lg" text="Loading..." />
      </div>
    );
  }
  
  // Quick redirect without loading screen for better UX
  if (!user && !isAuthPath(location) && !redirecting) {
    return null; // Let redirect effect handle navigation
  }
  
  // User is authenticated, load full app with error boundary
  return (
    <ErrorBoundary>
      <WebSocketProvider>
        <TutorialProvider>
          <TradingProvider>
            <TermsAgreementChecker>
              <div className="min-h-screen flex flex-col">
                <div className="flex-1">
                  <Router />
                </div>
                <CFTCFooter />
              </div>
              <TutorialOverlay />

              <Toaster />
            </TermsAgreementChecker>
          </TradingProvider>
        </TutorialProvider>
      </WebSocketProvider>
    </ErrorBoundary>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark" storageKey="app-theme">
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <OptimizedAuthApp />
          </AuthProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;