import { useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";

export function ForceLogin() {
  const [, setLocation] = useLocation();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (isLoading) return; // Wait for auth check
    
    if (user) {
      // User is authenticated, redirect to dashboard
      // Set onboarding as completed for existing users to avoid redirect loops
      localStorage.setItem("botli_onboarding_completed", "true");
      setLocation("/dashboard");
    } else {
      // User is not authenticated, redirect to login
      setLocation("/auth");
    }
  }, [user, isLoading, setLocation]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
        <p className="text-muted-foreground">
          {isLoading ? "Checking authentication..." : user ? "Redirecting to dashboard..." : "Redirecting to login..."}
        </p>
      </div>
    </div>
  );
}