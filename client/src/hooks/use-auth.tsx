import React, { createContext, ReactNode, useContext, useState, useRef } from "react";
import {
  useQuery,
  useMutation,
  UseMutationResult,
} from "@tanstack/react-query";
import { insertUserSchema, User as SelectUser, InsertUser } from "@shared/schema";
import { getQueryFn, apiRequest, queryClient } from "../lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type AuthContextType = {
  user: SelectUser | null;
  isLoading: boolean;
  error: Error | null;
  isAuthenticated: boolean;
  refetchUser: () => Promise<any>;
  loginMutation: UseMutationResult<SelectUser, Error, LoginData>;
  logoutMutation: UseMutationResult<void, Error, void>;
  registerMutation: UseMutationResult<SelectUser, Error, RegisterData>;
  forgotPasswordMutation: UseMutationResult<any, Error, { email: string }>;
  resetPasswordMutation: UseMutationResult<any, Error, { token: string; newPassword: string }>;
  applyDiscountMutation: UseMutationResult<any, Error, { code: string }>;
  updateUserMutation: UseMutationResult<SelectUser, Error, Partial<SelectUser>>;
  // User settings mutations
  updateUserSettingsMutation: UseMutationResult<Partial<SelectUser>, Error, UserSettings>;
  // Special mutation for phone number updates that uses a more reliable endpoint
  updatePhoneNumberMutation: UseMutationResult<any, Error, { phone: string }>;
  enable2FAMutation: UseMutationResult<any, Error, { method: string }>;
  disable2FAMutation: UseMutationResult<any, Error, { code: string }>;
  verify2FAMutation: UseMutationResult<any, Error, { code: string }>;
};

type LoginData = {
  email: string; // Now explicitly using email for authentication
  password: string;
  rememberMe: boolean;
};

type RegisterData = {
  username?: string; // Make username optional to align with server schema
  email: string;
  password: string;
  phone?: string;
  discountCode?: string;
};

type UserSettings = {
  emailNotifications?: boolean;
  smsNotifications?: boolean;
  tradeSignalNotifications?: boolean;
  securityAlerts?: boolean;
  phone?: string;
  forcedLogout?: boolean;
  username?: string;  // Adding additional user properties that can be updated
  email?: string;
  emailVerified?: boolean;
  timezone?: string;  // Add timezone to updatable user settings
};

export const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  
  // Check for stored auth data from login on component mount (optimized)
  const [initialAuthData, setInitialAuthData] = React.useState<SelectUser | null>(() => {
    try {
      const stored = localStorage.getItem("botli_user_auth");
      if (stored) {
        const parsed = JSON.parse(stored);
        console.log("Found stored auth data:", parsed);
        return parsed;
      }
    } catch (error) {
      console.error("Error parsing stored auth data:", error);
    }
    return null;
  });
  
  const {
    data: user,
    error,
    isLoading,
    refetch: refetchUser,
  } = useQuery<SelectUser | null, Error>({
    queryKey: ["/api/user"],
    enabled: true,
    retry: (failureCount, error: any) => {
      // Don't retry 401 errors as they indicate authentication failure
      if (error?.message?.includes('401') || error?.message?.includes('Authentication required')) {
        console.log('Auth query: Not retrying authentication error');
        return false;
      }
      // Increase retry count for AWS initialization delays
      return failureCount < 2;
    },
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
    gcTime: 1000 * 60 * 10, // Reduced to 10 minutes
    refetchOnWindowFocus: true, // Enable refetch on focus for better session sync
    refetchOnMount: true,
    throwOnError: false,
    initialData: initialAuthData,
    queryFn: async ({ queryKey }) => {
      const endpoint = queryKey[0] as string;
      
      // Internal retry function for AWS deployment environments
      const performAuthRequest = async (): Promise<SelectUser | null> => {
        try {
          console.log("Making auth request to:", endpoint);
          
          // Robust headers for deployment environments
          const headers: Record<string, string> = {
            'Accept': 'application/json',
            'Content-Type': 'application/json',
            'Cache-Control': 'no-cache',
            'X-Requested-With': 'XMLHttpRequest' // Help servers identify AJAX requests
          };
          
          // Detect deployment environment
          const isDeploymentEnv = window.location.hostname.includes('replit.app') || 
                                  window.location.hostname.includes('botli.io') ||
                                  window.location.protocol === 'https:';
          
          // Use token auth for deployment environments where session cookies may be restricted
          const authToken = sessionStorage.getItem('authToken');
          if (authToken && (isDeploymentEnv || window.self !== window.top)) {
            console.log("Using stored auth token for deployment/iframe context");
            headers['Authorization'] = `Bearer ${authToken}`;
          } else {
            console.log("Using session-based authentication");
          }
          
          const response = await fetch(endpoint, {
            method: 'GET',
            credentials: 'include', // Always include cookies for session auth
            headers,
            mode: 'cors', // Explicitly set CORS mode
            cache: 'no-cache' // Prevent stale auth responses
          }).catch((fetchError) => {
            console.error("Network error during auth request:", fetchError);
            console.error("Fetch error details:", {
              name: fetchError.name,
              message: fetchError.message,
              stack: fetchError.stack
            });
            throw new Error(`Network connection failed: ${fetchError.message}`);
          });

          console.log("Auth response status:", response.status, response.statusText);
          
          if (!response.ok) {
            console.log("Auth response not ok:", response.status, response.statusText);
            if (response.status === 401) {
              // Clear stored data on auth failure
              sessionStorage.removeItem('authToken');
              localStorage.removeItem('authToken');
              localStorage.removeItem("botli_user_auth");
              console.log("🚨 Authentication failed - cleared stored data");
              return null;
            }
            
            // Handle server errors - throw to enable retry for AWS initialization issues
            if (response.status >= 500) {
              console.log("Server error during authentication - will retry");
              throw new Error(`Server error: ${response.status}`);
            }
            
            throw new Error(`Auth error: ${response.status}`);
          }

          const userData = await response.json().catch((jsonError) => {
            console.error("Error parsing auth response JSON:", jsonError);
            throw new Error("Invalid response format");
          });
          
          console.log("Auth response data:", userData);
          
          // Validate user object
          if (userData && typeof userData === 'object' && 'id' in userData) {
            console.log("Auth query returning user:", userData);
            return userData;
          }
          console.log("Auth query returning null - invalid user data");
          return null;
        } catch (error) {
          console.log("Auth request failed with error:", error);
          console.log("Error details:", {
            name: (error as any)?.name,
            message: (error as any)?.message,
            stack: (error as any)?.stack
          });
          
          // Clear stored auth data if server rejects it
          localStorage.removeItem("botli_user_auth");
          
          // Rethrow error to enable retry mechanism for initialization issues
          throw error;
        }
      };

      // Implement retry logic with delay for AWS initialization race conditions
      try {
        return await performAuthRequest();
      } catch (error) {
        // Check if this is a network/initialization error that should be retried
        const errorMessage = (error as any)?.message || '';
        const isRetryableError = errorMessage.includes('Network connection failed') || 
                                errorMessage.includes('Server error') ||
                                errorMessage.includes('Failed to fetch');
        
        if (isRetryableError) {
          console.warn("Failed to obtain CSRF token, continuing without it");
          console.log("Retrying auth request after AWS initialization delay...");
          // Wait for AWS initialization
          await new Promise(resolve => setTimeout(resolve, 1000));
          
          try {
            return await performAuthRequest();
          } catch (retryError) {
            console.error("Network error during auth request:", retryError);
            // For non-auth errors, return null instead of throwing to prevent crash
            if (!(retryError as any)?.message?.includes('401')) {
              console.log("Returning null after retry failure to prevent app crash");
              return null;
            }
            throw retryError;
          }
        }
        
        // For auth errors (401), return null instead of throwing to prevent crash
        if (errorMessage.includes('401') || errorMessage.includes('Authentication required')) {
          return null;
        }
        
        throw error;
      }
    }
  });
  
  // Use stored auth data if available, otherwise use fetched data
  const currentUser = user || initialAuthData;
  // Determine if the user is authenticated
  const isAuthenticated = !!currentUser;
  
  // Always prefer fresh server data over localStorage
  React.useEffect(() => {
    if (user && !error) {
      // Update localStorage with fresh server data
      localStorage.setItem("botli_user_auth", JSON.stringify(user));
      if (initialAuthData) {
        setInitialAuthData(null);
      }
    } else if (error) {
      // Clear stale data on auth errors
      localStorage.removeItem("botli_user_auth");
      setInitialAuthData(null);
    }
  }, [user, error, initialAuthData]);

  const loginMutation = useMutation({
    mutationFn: async (credentials: LoginData): Promise<any> => {
      try {
        console.log("Login attempt with credentials:", credentials.email);
        
        const response = await fetch("/api/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Accept": "application/json",
          },
          body: JSON.stringify(credentials),
          credentials: "include",
        });

        // Handle network errors or server unavailable
        if (!response) {
          throw new Error("Network error - server unavailable");
        }

        const data = await response.json().catch(() => ({
          message: "Invalid server response"
        }));
        
        // Handle 2FA requirement (status 200 with requiresTwoFactor flag)
        if (response.ok && data.requiresTwoFactor) {
          console.log("2FA response received from server:", data);
          return data; // This is a successful response, not an error
        }
        
        if (!response.ok) {
          // Handle verification required (status 403)
          if (response.status === 403 && data.verified === false) {
            throw new Error(`VERIFICATION_REQUIRED:${data.email || credentials.email}`);
          }
          
          // Handle session initialization failure
          if (response.status === 500 && data.message?.includes("Session initialization")) {
            throw new Error("Authentication service temporarily unavailable. Please try again.");
          }
          
          throw new Error(data.message || `Login failed (${response.status})`);
        }
        
        // Return the response data (complete login success)
        return data;
      } catch (error) {
        console.error("Login mutation error:", error);
        // Re-throw with better error handling
        if (error instanceof Error) {
          throw error;
        }
        throw new Error("Unexpected login error");
      }
    },
    onSuccess: (data) => {
      console.log("Login mutation onSuccess called with data:", data);
      
      // Handle successful login or 2FA requirement
      if (data?.requiresTwoFactor) {
        console.log("2FA required - mutation success handler acknowledges this");
        return; // Don't refetch user yet, wait for 2FA completion
      }
      
      // For complete login, set user data and use session-based authentication
      console.log("Login successful, setting auth data");
      localStorage.setItem("botli_onboarding_completed", "true");
      
      // Store auth data in localStorage as backup
      localStorage.setItem("botli_user_auth", JSON.stringify(data));
      
      // Store auth token ONLY if provided (for iframe contexts)
      if (data.authToken) {
        console.log('🔑 Storing auth token for admin portal access');
        sessionStorage.setItem('authToken', data.authToken);
        localStorage.setItem('authToken', data.authToken);
      }
      
      // Set the user data directly in cache
      queryClient.setQueryData(["/api/user"], data);
      
      console.log('✅ Authentication successful, redirecting to dashboard');
      console.log('Token stored:', {
        sessionStorage: !!sessionStorage.getItem('authToken'),
        localStorage: !!localStorage.getItem('authToken'),
        tokenLength: data.authToken?.length
      });
      
      // Simplified redirect - no immediate refetch to avoid auth conflicts
      console.log('Login complete - preparing dashboard redirect for deployment URL');
      setTimeout(() => {
        if (window.location.hostname.includes('.replit.dev') || window.location.hostname.includes('.replit.app')) {
          console.log('Deployment URL detected - using enhanced redirect');
          window.location.href = "/dashboard";
        } else {
          window.location.replace("/dashboard");
        }
      }, 200);
    },
    onError: (error: Error) => {
      console.error("Login failed:", error.message);
      
      // Handle verification required errors
      if (error.message.startsWith('VERIFICATION_REQUIRED:')) {
        const email = error.message.split(':')[1];
        toast({
          title: "Email Verification Required",
          description: `Please check your email (${email}) and click the verification link before logging in.`,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Login Failed",
          description: error.message,
          variant: "destructive",
        });
      }
    }
  });

  const registerMutation = useMutation({
    mutationFn: async (data: RegisterData) => {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        body: JSON.stringify(data),
        credentials: "include",
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || "Registration failed");
      }
      
      return await response.json();
    },
    onSuccess: (user: any) => { // Using any to capture all response fields including redirect
      // Store user data in the query cache
      queryClient.setQueryData(["/api/user"], user);
      
      // Check if a redirect URL is provided (for verification flow)
      if (user.redirect) {
        // Notify the user about email verification
        toast({
          title: "Registration successful",
          description: "Please check your email to verify your account.",
        });
        
        // Redirect to the verification required page
        window.location.href = user.redirect;
      } else {
        // Standard success message if no redirect
        toast({
          title: "Registration successful",
          description: "Welcome to Easybot!",
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Registration failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Prevent multiple concurrent logout attempts
  const logoutInProgress = useRef(false);

  const logoutMutation = useMutation({
    mutationFn: async () => {
      // Prevent multiple concurrent logout requests
      if (logoutInProgress.current) {
        console.log("Logout already in progress, skipping");
        return;
      }
      
      logoutInProgress.current = true;
      
      try {
        // Use direct fetch with additional options for more reliable logout
        const res = await fetch("/api/logout", {
          method: "POST",
          credentials: "include",
          headers: {
            "Accept": "application/json",
            "Cache-Control": "no-cache",
            "Pragma": "no-cache"
          },
          cache: "no-cache"
        });
        
        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.message || "Logout failed");
        }
        
        return;
      } finally {
        // Reset after a short delay to prevent rapid re-triggers
        setTimeout(() => {
          logoutInProgress.current = false;
        }, 2000);
      }
    },
    onSuccess: () => {
      console.log("Logout successful, clearing authentication state");
      
      // Clear all auth data immediately
      queryClient.setQueryData(["/api/user"], null);
      queryClient.clear();
      
      // Clear localStorage without triggering cross-context events that cause loops
      localStorage.removeItem('botli_auth_recovery');
      localStorage.removeItem('botli_session_active');
      localStorage.removeItem('botli_user_data');
      localStorage.removeItem('authToken');
      sessionStorage.removeItem('authToken');
      
      // Clear cookies including auth_token
      document.cookie = "auth_token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
      document.cookie = "botli.sid=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
      document.cookie = "connect.sid=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
      
      toast({
        title: "Logged out",
        description: "You have been logged out successfully.",
        duration: 2000,
      });
      
      // Unified logout behavior - use location.href for proper cleanup
      console.log("Logout complete - navigating to auth page");
      window.location.href = "/auth";
    },
    onError: (error: Error) => {
      toast({
        title: "Logout failed",
        description: error.message,
        variant: "destructive",
      });
      
      // Even on error, try to clear client-side state
      queryClient.setQueryData(["/api/user"], null);
      document.cookie = "auth_token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
      document.cookie = "botli.sid=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
      document.cookie = "connect.sid=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
      
      // Still redirect to auth page
      setTimeout(() => {
        window.location.href = "/auth";
      }, 1000);
    },
  });
  
  // Password reset request
  const forgotPasswordMutation = useMutation({
    mutationFn: async ({ email }: { email: string }) => {
      const res = await apiRequest("POST", "/api/forgot-password", { email });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Failed to request password reset");
      }
      return await res.json();
    },
    onSuccess: () => {
      toast({
        title: "Password Reset Email Sent",
        description: "If an account with that email exists, you will receive reset instructions.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Password Reset Request Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Reset password with token
  const resetPasswordMutation = useMutation({
    mutationFn: async ({ token, newPassword }: { token: string; newPassword: string }) => {
      const res = await apiRequest("POST", "/api/reset-password", { token, newPassword });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Failed to reset password");
      }
      return await res.json();
    },
    onSuccess: () => {
      toast({
        title: "Password Reset Successful",
        description: "Your password has been reset. You can now log in with your new password.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Password Reset Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Apply discount code
  const applyDiscountMutation = useMutation({
    mutationFn: async ({ code }: { code: string }) => {
      const res = await apiRequest("POST", "/api/apply-discount", { code });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Failed to apply discount code");
      }
      return await res.json();
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["/api/user"], data.user);
      toast({
        title: "Discount Applied",
        description: data.message || "Discount code applied successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Discount Application Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Update user settings
  const updateUserMutation = useMutation({
    mutationFn: async (userData: Partial<SelectUser>) => {
      const res = await apiRequest("PATCH", `/api/users/${user?.id}`, userData);
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Failed to update user");
      }
      return await res.json();
    },
    onSuccess: (updatedUser: SelectUser) => {
      queryClient.setQueryData(["/api/user"], updatedUser);
      toast({
        title: "Settings Updated",
        description: "Your account settings have been updated.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Update Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Update user settings specific mutation
  const updateUserSettingsMutation = useMutation({
    mutationFn: async (settings: UserSettings) => {
      const res = await apiRequest("PATCH", "/api/user/settings", settings);
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Failed to update settings");
      }
      return await res.json();
    },
    onSuccess: async (response: any) => {
      // Extract the user data from the response
      const updatedUserData = response.user || response;
      
      // Update the user data in the cache with the new settings
      queryClient.setQueryData(["/api/user"], (prevUser: SelectUser | null | undefined) => {
        if (!prevUser) return null;
        return {
          ...prevUser,
          ...updatedUserData
        };
      });
      
      // Force a cache invalidation and refetch to ensure UI reflects changes
      await queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      
      toast({
        title: "Settings Updated",
        description: "Your notification and security settings have been updated.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Settings Update Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Special phone number update mutation that uses a dedicated endpoint
  // This is more reliable than the general settings update
  const updatePhoneNumberMutation = useMutation({
    mutationFn: async ({ phone }: { phone: string }) => {
      console.log("Using enhanced phone update endpoint with phone:", phone);
      
      // Make a direct fetch call instead of using apiRequest to have more control
      const res = await fetch("/api/user/update-phone", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          "Cache-Control": "no-cache",
          "Pragma": "no-cache"
        },
        body: JSON.stringify({ phone }),
        credentials: "include",
        cache: "no-cache"
      });
      
      // Log detailed information about the response to help debug
      console.log("Phone update response status:", res.status);
      console.log("Phone update response headers:", 
        Array.from(res.headers.entries())
          .map(([key, value]) => `${key}: ${value}`)
          .join(', ')
      );
      
      if (!res.ok) {
        let errorMessage = "Failed to update phone number";
        try {
          const errorData = await res.json();
          errorMessage = errorData.error || errorMessage;
        } catch (e) {
          console.error("Failed to parse error response:", e);
        }
        throw new Error(errorMessage);
      }
      
      return await res.json();
    },
    onSuccess: (data) => {
      // Update user data in cache to reflect new phone number
      queryClient.setQueryData(["/api/user"], (prevUser: SelectUser | null | undefined) => {
        if (!prevUser) return null;
        return {
          ...prevUser,
          phone: data.user.phone
        };
      });
      
      toast({
        title: "Phone Number Updated",
        description: "Your phone number has been updated successfully.",
      });
    },
    onError: (error: Error) => {
      console.error("Error updating phone number:", error);
      toast({
        title: "Phone Update Failed",
        description: error.message || "Failed to update phone number. Please try again.",
        variant: "destructive",
      });
    },
  });
  
  // Enable two-factor authentication
  const enable2FAMutation = useMutation({
    mutationFn: async ({ method }: { method: string }) => {
      console.log(`Initializing 2FA setup with method: ${method}`);
      
      // Make a direct API call using the apiRequest helper to ensure consistent handling
      const res = await apiRequest("POST", "/api/user/2fa/initialize", { method });
      
      // Check for errors
      if (!res.ok) {
        // Attempt to parse the error response
        try {
          const errorData = await res.json();
          throw new Error(errorData.error || `Failed to initialize 2FA: ${res.status} ${res.statusText}`);
        } catch (jsonError) {
          // If we can't parse the JSON, throw a generic error with the status
          throw new Error(`Failed to initialize 2FA: ${res.status} ${res.statusText}`);
        }
      }
      
      // Parse the success response
      const responseData = await res.json();
      console.log('2FA initialize success response:', responseData);
      
      // Add special debugging for authenticator method
      if (method === 'authenticator' && responseData.otpauthUrl) {
        console.log('Authenticator QR Code URL:', responseData.otpauthUrl);
        
        // Verify the URL format is correct
        if (!responseData.otpauthUrl.startsWith('otpauth://')) {
          console.warn('Warning: Invalid otpauthUrl format! URL should start with otpauth://');
          // Fix the URL if needed (this is just a fallback and should not be necessary after server fix)
          if (responseData.secret) {
            const account = 'TradingAccount';
            const issuer = 'EasyBot';
            responseData.otpauthUrl = `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${responseData.secret}&issuer=${encodeURIComponent(issuer)}`;
            console.log('Fixed otpauthUrl:', responseData.otpauthUrl);
          }
        }
      }
      
      return responseData;
    },
    onSuccess: (data) => {
      // Update the user data in the cache with 2FA setup started
      queryClient.setQueryData(["/api/user"], (prevUser: SelectUser | null | undefined) => {
        if (!prevUser) return null;
        return {
          ...prevUser,
          twoFASetupMethod: data.method
        };
      });
      
      toast({
        title: "Two-Factor Authentication Setup Started",
        description: `Follow the instructions to complete 2FA setup with ${data.method}.`,
      });
      
      return data;
    },
    onError: (error: Error) => {
      console.error('Error enabling 2FA:', error);
      toast({
        title: "Failed to Enable 2FA",
        description: error.message || 'An unexpected error occurred',
        variant: "destructive",
      });
    },
  });
  
  // Disable two-factor authentication
  const disable2FAMutation = useMutation({
    mutationFn: async ({ code }: { code: string }) => {
      console.log('Attempting to disable 2FA with verification code');
      
      // First, verify the user is authenticated
      const userCheckResponse = await fetch("/api/user", {
        credentials: "include", 
        headers: { 
          "Accept": "application/json",
          "Cache-Control": "no-cache",
          "Pragma": "no-cache"
        },
        cache: "no-cache"
      });
      
      if (userCheckResponse.status === 401) {
        console.error('User is not authenticated - cannot disable 2FA');
        throw new Error("You need to be logged in to disable 2FA. Please log in and try again.");
      }
      
      // Then attempt to disable 2FA with verification code
      try {
        const res = await apiRequest("POST", "/api/user/2fa/disable", { code });
        console.log('2FA disable response status:', res.status, res.statusText);
        
        const responseData = await res.json();
        console.log('2FA disable success response:', responseData);
        return responseData;
      } catch (error) {
        console.error('Error in 2FA disable:', error);
        
        // Check if the error contains a detailed message
        if (error instanceof Error) {
          // If the error message already has details, use it
          throw error;
        }
        
        // Otherwise, provide a generic error message
        throw new Error("Failed to disable two-factor authentication");
      }
    },
    onSuccess: () => {
      // Update the user data in the cache with 2FA disabled
      queryClient.setQueryData(["/api/user"], (prevUser: SelectUser | null | undefined) => {
        if (!prevUser) return null;
        return {
          ...prevUser,
          twoFactorEnabled: false,
          twoFactorMethod: null,
          twoFactorSecret: null,
          twoFASetupMethod: null
        };
      });
      
      toast({
        title: "Two-Factor Authentication Disabled",
        description: "2FA has been disabled. Consider re-enabling it for better account security.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to Disable 2FA",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Verify 2FA code
  const verify2FAMutation = useMutation({
    mutationFn: async ({ code }: { code: string }) => {
      console.log(`Verifying 2FA code: ${code}`);
      
      // First, verify the user is authenticated
      const userCheckResponse = await fetch("/api/user", {
        credentials: "include", 
        headers: { 
          "Accept": "application/json",
          "Cache-Control": "no-cache",
          "Pragma": "no-cache"
        },
        cache: "no-cache"
      });
      
      if (userCheckResponse.status === 401) {
        console.error('User is not authenticated - cannot verify 2FA');
        throw new Error("You need to be logged in to verify 2FA. Please log in and try again.");
      }
      
      // Then attempt to verify the 2FA code
      try {
        const res = await apiRequest("POST", "/api/user/2fa/verify", { code });
        console.log('2FA verify response status:', res.status, res.statusText);
        
        const responseData = await res.json();
        console.log('2FA verify success response:', responseData);
        return responseData;
      } catch (error) {
        console.error('Error in 2FA verification:', error);
        
        // If the error has a detailed message about invalid code, extract it
        if (error instanceof Error) {
          const errorMessage = error.message;
          if (errorMessage.includes("Invalid verification code")) {
            throw new Error("The verification code is incorrect. Please try again.");
          }
          
          // If the error message already has details, use it
          throw error;
        }
        
        // Otherwise, provide a generic error message
        throw new Error("Failed to verify two-factor authentication code");
      }
    },
    onSuccess: (data) => {
      // Update the user data in the cache with 2FA enabled
      queryClient.setQueryData(["/api/user"], (prevUser: SelectUser | null | undefined) => {
        if (!prevUser) return null;
        return {
          ...prevUser,
          twoFactorEnabled: true,
          twoFactorMethod: prevUser.twoFASetupMethod,
          twoFASetupMethod: null
        };
      });
      
      toast({
        title: "Verification Successful",
        description: "Two-factor authentication has been enabled for your account.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Verification Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Force session clearing on page load
  React.useEffect(() => {
    // Mark initialization to avoid duplicate operations during hot reloads
    if (sessionStorage.getItem('app_initialized') !== 'true') {
      sessionStorage.setItem('app_initialized', 'true');
    }
  }, []);
  
  // Add a separate effect to check if the user has the forcedLogout flag
  React.useEffect(() => {
    if (user?.forcedLogout === true) {
      console.log('User has forcedLogout flag set to true, logging out...');
      logoutMutation.mutate();
    }
  }, [user, logoutMutation]);

  return (
    <AuthContext.Provider
      value={{
        user: currentUser,
        isLoading,
        error,
        isAuthenticated,
        refetchUser,
        loginMutation,
        logoutMutation,
        registerMutation,
        forgotPasswordMutation,
        resetPasswordMutation,
        applyDiscountMutation,
        updateUserMutation,
        updateUserSettingsMutation,
        updatePhoneNumberMutation,
        enable2FAMutation,
        disable2FAMutation,
        verify2FAMutation,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}