import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Mail, Loader2, AlertTriangle, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";

export default function VerificationRequiredPage() {
  const [loading, setLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  
  // Extract email from URL query parameters if available
  const email = new URLSearchParams(window.location.search).get('email');
  
  // Function to check if user is verified after receiving the verification email
  const checkVerificationStatus = async (email: string) => {
    try {
      // Try to check verification status using the /api/user/verification-status endpoint
      const response = await fetch(`/api/user/verification-status?email=${encodeURIComponent(email)}`, {
        method: 'GET',
        headers: {
          'Cache-Control': 'no-cache'
        },
        credentials: 'include',
        cache: 'no-cache'
      });
      
      if (response.ok) {
        const data = await response.json();
        return data.verified;
      }
      
      return false;
    } catch (error) {
      console.error("Error checking verification status:", error);
      return false;
    }
  };
  
  const handleResendVerification = async () => {
    if (loading) return;
    
    // Make sure we have an email to send the verification to
    if (!email) {
      toast({
        title: "Email Required",
        description: "Please go back to the login page and try again with your email address.",
        variant: "destructive"
      });
      return;
    }
    
    setLoading(true);
    try {
      console.log("VerificationRequired: Sending verification email request for:", email);
      
      // Always use the new improved endpoint
      const response = await fetch('/api/verify-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ 
          email: email.trim().toLowerCase(),
          resend: true,
          // Add registration to help handle newly registered users
          newRegistration: true
        }),
        credentials: 'include'
      });
      
      console.log("VerificationRequired: Verification response status:", response.status);
      
      let data;
      try {
        data = await response.json();
        console.log("VerificationRequired: Verification response data:", data);
      } catch (e) {
        console.error("VerificationRequired: Could not parse JSON response:", e);
        data = { error: "Failed to parse server response" };
      }
      
      // If successful
      if (response.ok) {
        console.log("VerificationRequired: Email request successful");
        setEmailSent(true);
        toast({
          title: "Verification Email Sent",
          description: "Please check your inbox and follow the link to verify your email.",
        });
        
        // If we are in development and have a preview URL, show it
        if (data && data.previewUrl) {
          console.log("VerificationRequired: Email preview URL available:", data.previewUrl);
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
        console.error("VerificationRequired: Email request failed");
        
        // Handle specific error cases
        if (data && data.error === "Email required") {
          toast({
            title: "Email Required",
            description: "Please go back to the login page and try again with your email address.",
            variant: "destructive"
          });
        } else if (data && data.error && data.error.includes("not found")) {
          // Try to register the user if they're not found - this is a special case
          // for users who might have started registration but didn't complete it
          console.log("VerificationRequired: User not found, attempting to create verification token anyway");
          
          try {
            const createResponse = await fetch('/api/verify-email/create-token', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({ 
                email: email.trim().toLowerCase()
              }),
              credentials: 'include'
            });
            
            const createData = await createResponse.json();
            console.log("VerificationRequired: Create token response:", createData);
            
            if (createResponse.ok) {
              setEmailSent(true);
              toast({
                title: "Verification Email Sent",
                description: "Please check your inbox and follow the link to verify your email.",
              });
              
              if (createData.previewUrl) {
                toast({
                  title: "Development Preview",
                  description: (
                    <a href={createData.previewUrl} target="_blank" rel="noopener noreferrer" className="underline">
                      View email preview
                    </a>
                  ),
                });
              }
            } else {
              toast({
                title: "Failed to Send Verification Email",
                description: createData?.message || "Please ensure you have an account and try again.",
                variant: "destructive"
              });
            }
          } catch (createError) {
            console.error("VerificationRequired: Error creating verification token:", createError);
            toast({
              title: "User Not Found",
              description: "The email address is not registered. Please sign up first.",
              variant: "destructive"
            });
          }
        } else {
          toast({
            title: "Failed to Send Verification Email",
            description: data?.message || data?.error || "An unexpected error occurred. Please try again later.",
            variant: "destructive"
          });
        }
      }
    } catch (error) {
      console.error("VerificationRequired: Error sending verification email:", error);
      toast({
        title: "Error",
        description: "An unexpected error occurred. Please try again later.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-background">
      <Card className="w-full max-w-md shadow-lg">
        <CardContent className="pt-6">
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <div className="flex justify-center">
                <div className="bg-blue-100 p-3 rounded-full">
                  <Mail className="h-6 w-6 text-blue-600" />
                </div>
              </div>
              
              <h1 className="text-2xl font-bold">Verify Your Email</h1>
              
              <div className="flex items-center justify-center">
                <AlertTriangle className="h-4 w-4 text-amber-500 mr-1" />
                <p className="text-sm text-muted-foreground">Your account requires email verification</p>
              </div>
            </div>
            
            <div className="space-y-4">
              <div className="p-4 border rounded-md bg-muted/50">
                <p className="text-sm">
                  We've sent a verification email to <span className="font-medium">{email}</span>.
                  Click the link in the email to verify your account and access all features.
                </p>
              </div>
              <p className="text-sm text-muted-foreground mb-4">
                Check your spam folder or click below to resend the verification email.
              </p>
              
              <Button 
                onClick={handleResendVerification} 
                className="w-full"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Sending...
                  </>
                ) : emailSent ? (
                  "Send Again"
                ) : (
                  "Resend Verification Email"
                )}
              </Button>
            </div>
            
            <div className="w-full flex flex-wrap justify-between mt-2">
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  onClick={() => setLocation("/auth")}
                >
                  Back to Login
                </Button>
                
                <Button 
                  variant="ghost"
                  onClick={() => window.location.href = "/"}
                >
                  Return to Home
                </Button>
              </div>
              
              {emailSent && (
                <Button 
                  variant="default"
                  onClick={async () => {
                    if (!email) {
                      toast({
                        title: "Error",
                        description: "No email address available for verification check.",
                        variant: "destructive"
                      });
                      return;
                    }
                    
                    setLoading(true);
                    try {
                      const isVerified = await checkVerificationStatus(email);
                      
                      if (isVerified) {
                        toast({
                          title: "Email Verified",
                          description: "Your email has been successfully verified. You can now proceed to login.",
                        });
                        
                        // Redirect to login page after a short delay
                        setTimeout(() => {
                          setLocation("/auth");
                        }, 1500);
                      } else {
                        toast({
                          title: "Not Verified",
                          description: "Your email has not been verified yet. Please check your inbox and click the verification link.",
                          variant: "destructive"
                        });
                      }
                    } catch (error) {
                      console.error("Error checking verification status:", error);
                      toast({
                        title: "Error",
                        description: "Failed to check verification status. Please try again later.",
                        variant: "destructive"
                      });
                    } finally {
                      setLoading(false);
                    }
                  }}
                >
                  Check Status
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}