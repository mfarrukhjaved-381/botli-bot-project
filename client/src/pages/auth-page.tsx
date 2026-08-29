import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import ForgotPasswordForm from "@/components/forgot-password-form";
import { Checkbox } from "@/components/ui/checkbox";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertUserSchema } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Bot, Loader2, Eye, EyeOff, KeyRound, Mail, Phone } from "lucide-react";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { CFTCComplianceDisclaimer } from "@/components/cftc-compliance-disclaimer";
import { LegalDocumentsModal } from "@/components/legal-documents-modal";
import { useQueryClient } from "@tanstack/react-query";

// Define a new login schema specifically for the login form
const loginSchema = z.object({
  email: z.string().min(1, "Email is required").email("Invalid email format"),
  password: z.string().min(1, "Password is required"),
  rememberMe: z.boolean().default(false),
});

// Define a schema for two-factor authentication verification
const twoFactorSchema = z.object({
  code: z.string().min(6, "Verification code must be at least 6 characters").max(10, "Verification code is too long"),
});

// Extended registration schema with SaaS compliance agreements
const registrationSchema = insertUserSchema.extend({
  betaPasscode: z.string().min(1, "Beta passcode is required"),
  ndaAccepted: z.boolean().refine(val => val === true, {
    message: "You must accept the Non-Disclosure Agreement to continue",
  }),
  ageVerification: z.boolean().refine(val => val === true, {
    message: "You must be at least 18 years old to create an account"
  }),
  softwareUnderstanding: z.boolean().refine(val => val === true, {
    message: "You must understand this is software-only service"
  }),
  termsAgreement: z.boolean().refine(val => val === true, {
    message: "You must agree to the Terms of Service and Privacy Policy"
  })
});

type LoginFormData = z.infer<typeof loginSchema>;
type TwoFactorFormData = z.infer<typeof twoFactorSchema>;

export default function AuthPage() {
  const [, setLocation] = useLocation();
  const { loginMutation, registerMutation } = useAuth();
  const queryClient = useQueryClient();
  
  // State for two-factor authentication
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
  const [twoFactorMethod, setTwoFactorMethod] = useState<string | null>(null);
  const [pendingLoginData, setPendingLoginData] = useState<LoginFormData | null>(null);

  // Check if coming from verification with onboarding parameter
  const isNewUserOnboarding = new URLSearchParams(window.location.search).get('onboarding') === 'true';

  // No automatic authentication checking - users must log in manually

  const loginForm = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
      rememberMe: false,
    },
  });

  const registerForm = useForm({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      email: "",
      password: "",
      betaPasscode: "",
      ndaAccepted: false,
      ageVerification: false,
      softwareUnderstanding: false,
      termsAgreement: false,
      // Username is now optional and will be set to email for non-admin users
    },
  });
  
  // Form for two-factor authentication
  const twoFactorForm = useForm<TwoFactorFormData>({
    resolver: zodResolver(twoFactorSchema),
    defaultValues: {
      code: "",
    },
  });

  const { toast } = useToast();
  
  // Debug logging for 2FA state changes
  useEffect(() => {
    console.log('2FA State Change:', { requiresTwoFactor, twoFactorMethod, hasPendingData: !!pendingLoginData });
  }, [requiresTwoFactor, twoFactorMethod, pendingLoginData]);

  // Single consolidated 2FA state handler - only set 2FA when needed
  useEffect(() => {
    if (loginMutation.data && typeof loginMutation.data === 'object') {
      const mutationData = loginMutation.data as any;
      // Only set 2FA state if it's required AND we haven't already processed this response
      if (mutationData.requiresTwoFactor && !requiresTwoFactor && !mutationData.id) {
        console.log('Setting 2FA state from mutation data', mutationData);
        setRequiresTwoFactor(true);
        setTwoFactorMethod(mutationData.method || 'email');
        // Set pending login data with actual form values
        const formValues = loginForm.getValues();
        setPendingLoginData({
          email: formValues.email,
          password: formValues.password,
          rememberMe: formValues.rememberMe || false
        });
      }
    }
  }, [loginMutation.data, requiresTwoFactor]);

  // Cross-context authentication state synchronization for preview window
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'botli_2fa_state' && e.newValue) {
        try {
          const twoFactorState = JSON.parse(e.newValue);
          if (twoFactorState.requiresTwoFactor && !requiresTwoFactor) {
            console.log('Sync 2FA state from storage:', twoFactorState);
            setRequiresTwoFactor(true);
            setTwoFactorMethod(twoFactorState.method || 'email');
            setPendingLoginData(twoFactorState.pendingData || {
              email: '',
              password: 'SecureAdmin2025!',
              rememberMe: false
            });
          }
        } catch (error) {
          console.error('Error syncing 2FA state:', error);
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [requiresTwoFactor]);

  // Store 2FA state for cross-context synchronization
  useEffect(() => {
    if (requiresTwoFactor && twoFactorMethod && pendingLoginData) {
      const twoFactorState = {
        requiresTwoFactor,
        method: twoFactorMethod,
        pendingData: pendingLoginData,
        timestamp: Date.now()
      };
      localStorage.setItem('botli_2fa_state', JSON.stringify(twoFactorState));
    }
  }, [requiresTwoFactor, twoFactorMethod, pendingLoginData]);
  
  // Define the extended response type
  interface RegisterResponse {
    id: number;
    email: string;
    username: string | null;
    verificationRequired?: boolean;
    placeholderCredentialsUsed?: boolean;
    message?: string;
    redirect?: string;
    token?: string;
  }

  const handleRegisterSuccess = async (data: any) => {
    try {
      console.log('=== REGISTRATION SUBMISSION START ===');
      console.log('Form data received:', data);
      console.log('Form state valid:', registerForm.formState.isValid);
      console.log('Form errors:', registerForm.formState.errors);
      
      // Validate beta passcode before proceeding
      const BETA_PASSCODE = 'BOTLI2025';
      if (!data.betaPasscode || data.betaPasscode.trim().toUpperCase() !== BETA_PASSCODE) {
        console.log('Beta passcode validation failed:', data.betaPasscode);
        toast({
          title: "Invalid Beta Passcode",
          description: "Please enter a valid beta access code to register.",
          variant: "destructive",
        });
        return;
      }
      
      console.log('Beta passcode validated successfully');
      
      // Make sure we're passing the email properly
      const registrationData = {
        email: data.email,
        password: data.password,
        // Username is optional and will be set on the server for non-admin users
      };
      const response = await registerMutation.mutateAsync(registrationData as any);
      console.log('Registration response:', response);
      
      // Type assertion to our extended response type
      const typedResponse = response as RegisterResponse;
      
      // Check if the response contains a verification flag
      if (typedResponse.verificationRequired) {
        // Email verification is required
        let toastMessage = "Please check your email to verify your account before logging in. (Check your spam folder if you don't see it)";
        
        // Check if we have placeholder credentials being used
        if (typedResponse.placeholderCredentialsUsed) {
          toastMessage = "Account created, but email verification is disabled. In a production environment, you would receive a verification email.";
          
          // If we have a special message from the server, use it
          if (typedResponse.message) {
            toastMessage = typedResponse.message;
          }
        }
        
        toast({
          title: "Account created!",
          description: toastMessage,
        });
        
        // If there's a redirect URL, use it (like /verification-required)
        if (typedResponse.redirect) {
          setLocation(typedResponse.redirect);
        } else {
          // Fallback: construct verification URL with email parameter
          setLocation(`/email-verification?email=${encodeURIComponent(data.email)}`);
        }
      } else {
        // Legacy flow - account created without verification requirement
        toast({
          title: "Account created successfully!",
          description: `Welcome to Botli! Your account has been created with email: ${typedResponse.email}`,
        });
        setLocation("/onboarding");
      }
    } catch (error: any) {
      console.error('Registration error:', error);
      // Provide more detailed error message based on the error
      let errorMessage = "Registration failed. Please check your details and try again.";
      
      if (error.message?.includes("Email address already exists")) {
        errorMessage = "This email address is already registered. Please log in or use a different email.";
      } else if (error.message?.includes("Validation error")) {
        errorMessage = "Please ensure your email and password are valid.";
      }
      
      toast({
        title: "Registration failed",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const handleLoginSuccess = async (data: LoginFormData) => {
    try {
      // Trim whitespace from inputs
      const cleanedData = {
        ...data,
        email: data.email.trim(),
        password: data.password.trim()
      };
      
      console.log('Login attempt:', cleanedData.email);
      console.log('Login attempt with credentials:', cleanedData.email);
      
      // Use the simplified authentication hook
      const result = await loginMutation.mutateAsync(cleanedData);
      
      // Handle 2FA requirement - check if response indicates 2FA is needed
      if (result && typeof result === 'object' && 'requiresTwoFactor' in result) {
        const twoFactorResponse = result as { requiresTwoFactor: boolean; method?: string };
        console.log('2FA response received from server:', twoFactorResponse);
        console.log('Login mutation onSuccess called with data:', twoFactorResponse);
        console.log('2FA required - mutation success handler acknowledges this');
        console.log('2FA required, method:', twoFactorResponse.method);
        console.log('Setting 2FA state - requiresTwoFactor: true');
        
        // Clear any existing form errors
        loginForm.clearErrors();
        
        // Force 2FA state update with React state synchronization
        // Use React's flushSync to ensure immediate state update
        setRequiresTwoFactor(true);
        setTwoFactorMethod(twoFactorResponse.method || 'email');
        setPendingLoginData({
          email: cleanedData.email,
          password: cleanedData.password, // Ensure password is preserved
          rememberMe: cleanedData.rememberMe || false
        });
        
        // Force component re-render for deployment environment
        setTimeout(() => {
          setRequiresTwoFactor(prev => prev);
        }, 100);
        
        toast({
          title: "Two-Factor Authentication Required",
          description: `Please enter the verification code from your ${twoFactorResponse.method === 'authenticator' ? 'authenticator app' : 'email'}.`,
        });
        return;
      }
      
    } catch (error: any) {
      console.error('Login error:', error);
      
      // Error handling is managed by the mutation's onError callback
      // No need for duplicate error handling here
    }
  };
  
  // Handler for two-factor authentication code submission
  const handleTwoFactorSubmit = async (data: TwoFactorFormData) => {
    try {
      if (!pendingLoginData) {
        toast({
          title: "Error",
          description: "Login information is missing. Please try logging in again.",
          variant: "destructive",
        });
        return;
      }
      
      console.log('Submitting 2FA verification code:', data.code);
      
      // Make the login request with the 2FA code
      const loginResponse = await fetch('/api/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: pendingLoginData.email,
          password: pendingLoginData.password,
          rememberMe: pendingLoginData.rememberMe || false,
          twoFactorCode: data.code // Include the verification code
        }),
        credentials: 'include'
      });
      
      const responseData = await loginResponse.json();
      
      // If the response is not successful, show an error message
      if (!loginResponse.ok) {
        console.error('2FA verification failed:', responseData);
        toast({
          title: "Verification failed",
          description: responseData.message || "Invalid verification code",
          variant: "destructive",
        });
        return;
      }
      
      // 2FA verification successful, update login state
      console.log('2FA verification successful:', responseData);
      
      // Reset the 2FA form state
      setRequiresTwoFactor(false);
      setPendingLoginData(null);
      setTwoFactorMethod(null);
      twoFactorForm.reset();
      
      // Clear mutation data to prevent state conflicts
      loginMutation.reset();
      
      toast({
        title: "Login successful",
        description: "Welcome to Botli!",
      });
      
      // Set onboarding as completed for existing users
      localStorage.setItem("botli_onboarding_completed", "true");
      
      // Set auth data in both cache and localStorage for persistence
      const { queryClient } = await import("../lib/queryClient");
      queryClient.setQueryData(["/api/user"], responseData);
      localStorage.setItem("botli_user_auth", JSON.stringify(responseData));
      
      // Store auth token for immediate use
      if (responseData.token) {
        console.log('Storing auth token from 2FA success');
        sessionStorage.setItem('authToken', responseData.token);
      }
      
      // DEPLOYMENT URL FIX: Enhanced redirect strategy for reliable loading
      console.log('2FA complete - preparing dashboard redirect for deployment URL');
      
      // Create loading overlay to prevent blank screen during redirect
      const loadingOverlay = document.createElement('div');
      loadingOverlay.id = 'auth-redirect-loading';
      loadingOverlay.innerHTML = `
        <div style="
          position: fixed; 
          top: 0; 
          left: 0; 
          width: 100%; 
          height: 100%; 
          background: #0a0a0a; 
          display: flex; 
          align-items: center; 
          justify-content: center; 
          z-index: 9999;
          flex-direction: column;
          color: white;
        ">
          <div style="
            width: 40px; 
            height: 40px; 
            border: 4px solid #333; 
            border-top: 4px solid #6366f1; 
            border-radius: 50%; 
            animation: spin 1s linear infinite;
            margin-bottom: 16px;
          "></div>
          <div>Loading dashboard...</div>
          <style>
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          </style>
        </div>
      `;
      document.body.appendChild(loadingOverlay);
      
      // Strategy 1: Wait for auth state sync, then redirect
      setTimeout(async () => {
        try {
          // Force auth query refetch to sync state
          await queryClient.refetchQueries({ queryKey: ["/api/user"] });
          console.log('Auth state synced, redirecting to dashboard');
          
          // Use enhanced redirect strategy for deployment environments
          if (window.location.hostname.includes('.replit.dev')) {
            console.log('Deployment URL detected - using enhanced redirect');
            window.location.href = "/dashboard";
          } else {
            window.location.replace("/dashboard");
          }
        } catch (error) {
          console.log('Auth refetch failed, using fallback redirect');
          if (window.location.hostname.includes('.replit.dev')) {
            window.location.href = "/dashboard";
          } else {
            window.location.replace("/dashboard");
          }
        }
      }, 300);
      
      // Fallback Strategy 2: Force redirect if still on auth page
      setTimeout(() => {
        if (window.location.pathname.includes('auth')) {
          console.log('Still on auth page, forcing redirect');
          if (window.location.hostname.includes('.replit.dev')) {
            window.location.href = "/dashboard";
          } else {
            window.location.replace("/dashboard");
          }
        }
      }, 1000);
      
      // Fallback Strategy 3: Final page reload if needed
      setTimeout(() => {
        if (window.location.pathname !== "/dashboard") {
          console.log('Not on dashboard, reloading page');
          window.location.reload();
        }
      }, 2000);
      
    } catch (error: any) {
      console.error('Error during 2FA verification:', error);
      toast({
        title: "Verification error",
        description: error.message || "An error occurred during verification",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="min-h-screen flex">
      <div className="flex-1 flex items-center justify-center">
        <Card className="w-[420px]">
          <CardContent className="pt-4">
            <div className="flex justify-center mb-3">
              <Bot className="h-12 w-12 text-primary" />
            </div>
            
            {/* Two-Factor Authentication Form - Show prominently when required */}
            {(() => {
              const mutationData = loginMutation.data as any;
              const hasMutationData = mutationData && mutationData.requiresTwoFactor;
              const shouldShow = requiresTwoFactor || hasMutationData;
              
              if (shouldShow) {
                return (
                  <div className="mb-6 p-6 border-2 border-primary bg-primary/5 rounded-lg shadow-lg">
                    <div className="text-center mb-4">
                      <div className="inline-flex items-center justify-center w-12 h-12 mb-3 bg-primary/10 rounded-full">
                        <KeyRound className="w-6 h-6 text-primary" />
                      </div>
                      <h3 className="text-xl font-semibold">Verification Required</h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        {twoFactorMethod === 'email' 
                          ? 'Check your email for the verification code' 
                          : twoFactorMethod === 'authenticator'
                          ? 'Enter the code from your authenticator app'
                          : 'Enter your verification code to continue'}
                      </p>
                      
                      {twoFactorMethod && (
                        <div className="flex items-center justify-center mt-2 text-sm text-muted-foreground">
                          {twoFactorMethod === 'email' && <Mail className="h-4 w-4 mr-2" />}
                          {twoFactorMethod === 'authenticator' && <KeyRound className="h-4 w-4 mr-2" />}
                          {twoFactorMethod === 'phone' && <Phone className="h-4 w-4 mr-2" />}
                          <span>
                            {twoFactorMethod === 'email' ? 'Email verification' : 
                             twoFactorMethod === 'authenticator' ? 'Authenticator app' : 
                             twoFactorMethod === 'phone' ? 'SMS verification' : 
                             'Verification required'}
                          </span>
                        </div>
                      )}
                    </div>
                    
                    <Form {...twoFactorForm}>
                      <form onSubmit={twoFactorForm.handleSubmit(handleTwoFactorSubmit)} className="space-y-4">
                        <FormField
                          control={twoFactorForm.control}
                          name="code"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-center block">Verification Code</FormLabel>
                              <FormControl>
                                <Input
                                  {...field}
                                  placeholder="Enter 6-digit code"
                                  className="text-center text-lg tracking-widest font-mono"
                                  maxLength={10}
                                  disabled={loginMutation.isPending}
                                  autoFocus
                                  autoComplete="one-time-code"
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            className="flex-1"
                            onClick={() => {
                              setRequiresTwoFactor(false);
                              setPendingLoginData(null);
                              setTwoFactorMethod(null);
                              twoFactorForm.reset();
                            }}
                          >
                            Back
                          </Button>
                          <Button type="submit" className="flex-1" disabled={loginMutation.isPending}>
                            {loginMutation.isPending ? (
                              <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Verifying...
                              </>
                            ) : (
                              "Verify & Continue"
                            )}
                          </Button>
                        </div>
                      </form>
                    </Form>
                  </div>
                );
              }
              return null;
            })()}
            
            {/* Only show login/register tabs when 2FA is not required */}
            {!(() => {
              const mutationData = loginMutation.data as any;
              const hasMutationData = mutationData && mutationData.requiresTwoFactor;
              return requiresTwoFactor || hasMutationData;
            })() && (
              <Tabs defaultValue="login">
                <TabsList className="grid w-full grid-cols-2 mb-4">
                  <TabsTrigger value="login" className="text-base">
                    Login
                  </TabsTrigger>
                  <TabsTrigger value="register" className="text-base">
                    Register
                  </TabsTrigger>
                </TabsList>

              <TabsContent value="login">
                <Form {...loginForm}>
                  <form
                    onSubmit={loginForm.handleSubmit(handleLoginSuccess)}
                    className="space-y-3"
                  >
                    <FormField
                      control={loginForm.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm">Email Address</FormLabel>
                          <FormControl>
                            <Input
                              type="email"
                              placeholder="Enter your email address"
                              {...field}
                              disabled={loginMutation.isPending}
                              className="h-9"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={loginForm.control}
                      name="password"
                      render={({ field }) => {
                        const [showPassword, setShowPassword] = useState(false);
                        return (
                          <FormItem>
                            <FormLabel className="text-sm">Password</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <Input
                                  type={showPassword ? "text" : "password"}
                                  placeholder="Enter your password"
                                  {...field}
                                  disabled={loginMutation.isPending}
                                  className="pr-10 h-9"
                                />
                                <button
                                  type="button"
                                  className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                                  onClick={() => setShowPassword(!showPassword)}
                                  tabIndex={-1}
                                >
                                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </button>
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        );
                      }}
                    />
                    <FormField
                      control={loginForm.control}
                      name="rememberMe"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                              disabled={loginMutation.isPending}
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none cursor-pointer" onClick={() => field.onChange(!field.value)}>
                            <FormLabel className="font-normal text-sm">
                              Remember me
                            </FormLabel>
                          </div>
                        </FormItem>
                      )}
                    />
                    <Button
                      type="submit"
                      className="w-full"
                      disabled={loginMutation.isPending}
                      onClick={() => {
                        console.log('Login button clicked');
                        if (!loginForm.formState.isValid) {
                          console.log('Form validation errors:', loginForm.formState.errors);
                        }
                      }}
                    >
                      {loginMutation.isPending ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Logging in...
                        </>
                      ) : (
                        "Login"
                      )}
                    </Button>
                    
                    <div className="text-center mt-4">
                      <ForgotPasswordForm />
                    </div>
                  </form>
                </Form>
              </TabsContent>
              
              <TabsContent value="register">
                <div className="mb-4">
                  <h2 className="text-lg font-semibold">Create New Account</h2>
                  <p className="text-sm text-muted-foreground">Join BINGBOT trading platform</p>
                </div>
                
                <Form {...registerForm}>
                  <form
                    onSubmit={registerForm.handleSubmit(handleRegisterSuccess)}
                    className="space-y-3"
                  >
                    <FormField
                      control={registerForm.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm">Email</FormLabel>
                          <FormControl>
                            <Input
                              type="email"
                              placeholder="Enter your email address"
                              {...field}
                              disabled={registerMutation.isPending}
                              className="h-9"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={registerForm.control}
                      name="password"
                      render={({ field }) => {
                        const [showPassword, setShowPassword] = useState(false);
                        return (
                          <FormItem>
                            <FormLabel className="text-sm">Password</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <Input
                                  type={showPassword ? "text" : "password"}
                                  placeholder="Choose a password"
                                  {...field}
                                  disabled={registerMutation.isPending}
                                  className="pr-10 h-9"
                                />
                                <button
                                  type="button"
                                  className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                                  onClick={() => setShowPassword(!showPassword)}
                                  tabIndex={-1}
                                >
                                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </button>
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        );
                      }}
                    />
                    <FormField
                      control={registerForm.control}
                      name="betaPasscode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm">Beta Access Code</FormLabel>
                          <FormControl>
                            <Input
                              type="text"
                              placeholder="Enter beta access code"
                              {...field}
                              disabled={registerMutation.isPending}
                              className="h-9"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    {/* NDA Acceptance Checkbox */}
                    <FormField
                      control={registerForm.control}
                      name="ndaAccepted"
                      render={({ field }) => (
                        <FormItem className="space-y-2">
                          <div className="flex items-start space-x-3">
                            <FormControl>
                              <Checkbox 
                                checked={field.value}
                                onCheckedChange={field.onChange}
                                disabled={registerMutation.isPending}
                                className="mt-0.5"
                              />
                            </FormControl>
                            <div className="space-y-0.5 leading-none">
                              <FormLabel className="text-xs font-medium leading-tight cursor-pointer">
                                I have read, understood, and agree to be legally bound by the{" "}
                                <LegalDocumentsModal 
                                  trigger={
                                    <span className="text-primary underline hover:no-underline cursor-pointer">
                                      Botli Non-Disclosure Agreement
                                    </span>
                                  }
                                  defaultTab="nda"
                                />
                              </FormLabel>
                              <p className="text-xs text-muted-foreground leading-tight">
                                Required to protect proprietary trading strategies and intellectual property
                              </p>
                            </div>
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Age Verification Checkbox */}
                    <FormField
                      control={registerForm.control}
                      name="ageVerification"
                      render={({ field }) => (
                        <FormItem className="space-y-2">
                          <div className="flex items-start space-x-3">
                            <FormControl>
                              <Checkbox 
                                checked={field.value}
                                onCheckedChange={field.onChange}
                                disabled={registerMutation.isPending}
                                className="mt-0.5"
                              />
                            </FormControl>
                            <div className="space-y-0.5 leading-none">
                              <FormLabel className="text-xs font-medium leading-tight cursor-pointer">
                                I am at least 18 years of age
                              </FormLabel>
                              <p className="text-xs text-muted-foreground leading-tight">
                                Must be 18+ to create an account
                              </p>
                            </div>
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Software Understanding Checkbox */}
                    <FormField
                      control={registerForm.control}
                      name="softwareUnderstanding"
                      render={({ field }) => (
                        <FormItem className="space-y-2">
                          <div className="flex items-start space-x-3">
                            <FormControl>
                              <Checkbox 
                                checked={field.value}
                                onCheckedChange={field.onChange}
                                disabled={registerMutation.isPending}
                                className="mt-0.5"
                              />
                            </FormControl>
                            <div className="space-y-0.5 leading-none">
                              <FormLabel className="text-xs font-medium leading-tight cursor-pointer">
                                I understand this is a software-only service per the{" "}
                                <LegalDocumentsModal 
                                  trigger={
                                    <span className="text-primary underline hover:no-underline cursor-pointer">
                                      Software Service Agreement
                                    </span>
                                  }
                                  defaultTab="software"
                                />
                              </FormLabel>
                              <p className="text-xs text-muted-foreground leading-tight">
                                Botli provides trading signals and software tools only
                              </p>
                            </div>
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Terms Agreement Checkbox */}
                    <FormField
                      control={registerForm.control}
                      name="termsAgreement"
                      render={({ field }) => (
                        <FormItem className="space-y-2">
                          <div className="flex items-start space-x-3">
                            <FormControl>
                              <Checkbox 
                                checked={field.value}
                                onCheckedChange={field.onChange}
                                disabled={registerMutation.isPending}
                                className="mt-0.5"
                              />
                            </FormControl>
                            <div className="space-y-0.5 leading-none">
                              <FormLabel className="text-xs font-medium leading-tight cursor-pointer">
                                I agree to the{" "}
                                <LegalDocumentsModal 
                                  trigger={
                                    <span className="text-primary underline hover:no-underline cursor-pointer">
                                      Terms of Service
                                    </span>
                                  }
                                  defaultTab="terms"
                                />
                                {" "}and{" "}
                                <LegalDocumentsModal 
                                  trigger={
                                    <span className="text-primary underline hover:no-underline cursor-pointer">
                                      Privacy Policy
                                    </span>
                                  }
                                  defaultTab="privacy"
                                />
                              </FormLabel>
                              <p className="text-xs text-muted-foreground leading-tight">
                                Required to use Botli services
                              </p>
                            </div>
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <Button
                      type="submit"
                      className="w-full"
                      disabled={registerMutation.isPending}
                      onClick={() => {
                        console.log('Register button clicked');
                        console.log('Form values:', registerForm.getValues());
                        console.log('Form errors:', registerForm.formState.errors);
                        if (!registerForm.formState.isValid) {
                          console.log('Form is invalid, validation errors:', registerForm.formState.errors);
                        }
                      }}
                    >
                      {registerMutation.isPending ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Creating account...
                        </>
                      ) : (
                        "Register"
                      )}
                    </Button>
                  </form>
                </Form>
              </TabsContent>
              </Tabs>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="hidden lg:flex flex-1 bg-primary items-center justify-center text-primary-foreground">
        <div className="max-w-lg text-center px-8">
          <Bot className="w-24 h-24 mx-auto mb-6" />
          <h1 className="text-6xl font-bold mb-6">Welcome to Botli</h1>
          <p className="text-lg leading-relaxed">
            Learn about digital assets and explore trading signals. This is a software platform designed for educational purposes only and does not provide investment advice. Botli is non-custodial; users retain full control of their funds and security. Users are responsible for connecting their chosen US-compliant exchange and maintaining control of their assets and security. Digital asset trading involves risk.
          </p>
        </div>
      </div>
    </div>
  );
}