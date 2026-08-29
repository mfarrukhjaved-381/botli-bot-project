import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Check, AlertTriangle, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

export default function VerifyEmailPage() {
  const [location, navigate] = useLocation();
  const [verificationStatus, setVerificationStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [verificationToken, setVerificationToken] = useState<string>("");
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Extract token from URL query parameters (for backward compatibility)
  const searchParams = new URLSearchParams(window.location.search);
  const token = searchParams.get("token");

  const verifyEmail = async (tokenToVerify: string) => {
    if (!tokenToVerify) {
      setVerificationStatus("error");
      setErrorMessage("Please enter a verification token");
      return;
    }

    setVerificationStatus("loading");

    try {
      // Call the verification API
      const response = await fetch(`/api/verify-email?token=${tokenToVerify}`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-cache"
        },
        credentials: "include"
      });
      
      const data = await response.json();
      
      if (data.message === "Email verified successfully") {
        setVerificationStatus("success");
        
        // Refresh the user data to get the updated emailVerified status
        queryClient.invalidateQueries({ queryKey: ['/api/user'] });
        
        // Also update the user data directly in the cache
        queryClient.setQueryData(['/api/user'], (oldData: any) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            emailVerified: true
          };
        });
        
        toast({
          title: "Email verified",
          description: "Your email has been successfully verified.",
          variant: "default"
        });
      } else {
        setVerificationStatus("error");
        setErrorMessage(data.message || "Failed to verify email");
        
        toast({
          title: "Verification failed",
          description: data.message || "Failed to verify email",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error("Error verifying email:", error);
      setVerificationStatus("error");
      setErrorMessage("An error occurred while verifying your email");
      
      toast({
        title: "Error",
        description: "An error occurred while verifying your email",
        variant: "destructive"
      });
    }
  };

  // Handle form submission
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    verifyEmail(verificationToken);
  };

  // Check for status=success parameter (from one-click verification)
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const status = searchParams.get("status");
    const error = searchParams.get("error");
    
    if (status === "success") {
      setVerificationStatus("success");
      toast({
        title: "Email verified",
        description: "Your email has been successfully verified.",
        variant: "default"
      });
      
      // Refresh the user data
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      
      // Update the user data directly in the cache
      queryClient.setQueryData(['/api/user'], (oldData: any) => {
        if (!oldData) return oldData;
        return {
          ...oldData,
          emailVerified: true
        };
      });
    } 
    else if (error) {
      setVerificationStatus("error");
      let errorMessage = "An error occurred during verification";
      
      switch (error) {
        case "invalid-token":
          errorMessage = "The verification token is invalid or has expired";
          break;
        case "user-not-found":
          errorMessage = "User not found";
          break;
        case "no-token":
          errorMessage = "No verification token provided";
          break;
        case "internal":
          errorMessage = "An internal error occurred during verification";
          break;
      }
      
      setErrorMessage(errorMessage);
      
      toast({
        title: "Verification failed",
        description: errorMessage,
        variant: "destructive"
      });
    }
    // If there's a token but no status, verify it (for backward compatibility)
    else if (token && !status) {
      verifyEmail(token);
    }
  }, [token, queryClient, toast]);

  // Redirect to dashboard if already logged in
  const handleContinue = () => {
    navigate(user ? "/dashboard" : "/auth");
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-background">
      <Card className="w-full max-w-md mx-4">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Email Verification</CardTitle>
          <CardDescription>
            {verificationStatus === "loading" && "Verifying your email address..."}
            {verificationStatus === "success" && "Your email has been verified!"}
            {verificationStatus === "error" && "Verification Failed"}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center p-6">
          {verificationStatus === "loading" && (
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="h-16 w-16 text-primary animate-spin" />
              <p className="text-sm text-muted-foreground mt-4">Please wait while we verify your email address</p>
            </div>
          )}

          {verificationStatus === "success" && (
            <div className="flex flex-col items-center gap-4">
              <div className="h-16 w-16 rounded-full bg-green-100 dark:bg-green-900 flex items-center justify-center">
                <Check className="h-8 w-8 text-green-600 dark:text-green-300" />
              </div>
              <p className="text-center mt-4">
                Thank you for verifying your email address. Your account is now fully activated!
              </p>
            </div>
          )}

          {verificationStatus === "error" && (
            <div className="flex flex-col items-center gap-4">
              <div className="h-16 w-16 rounded-full bg-red-100 dark:bg-red-900 flex items-center justify-center">
                <AlertTriangle className="h-8 w-8 text-red-600 dark:text-red-300" />
              </div>
              <p className="text-center mt-4 text-red-600 dark:text-red-400">{errorMessage}</p>
              <p className="text-sm text-muted-foreground mt-2">
                The verification token may have expired or is invalid. Please try entering your token manually below
                or request a new verification email from your account settings.
              </p>
            </div>
          )}
          
          {/* Manual token entry form - shown only if we're not already loading or successful */}
          {(verificationStatus === "idle" || verificationStatus === "error") && (
            <form onSubmit={handleSubmit} className="w-full mt-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <label htmlFor="token" className="text-sm font-medium">Verification Token</label>
                  <Input
                    id="token"
                    type="text"
                    placeholder="Enter your verification token here"
                    value={verificationToken}
                    onChange={(e) => setVerificationToken(e.target.value)}
                    className="w-full"
                  />
                  <p className="text-xs text-muted-foreground">
                    You can find this token in the verification email we sent you.
                  </p>
                </div>
                <Button type="submit" className="w-full">Verify Email</Button>
              </div>
            </form>
          )}
        </CardContent>
        <CardFooter className="flex justify-center">
          <Button 
            onClick={handleContinue} 
            className="w-full"
            variant={verificationStatus === "success" ? "default" : "outline"}
          >
            {verificationStatus === "success" 
              ? user
                ? "Go to Dashboard"
                : "Sign In"
              : "Return to Homepage"}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}