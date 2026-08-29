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
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { Bot, Loader2, Eye, EyeOff } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

// Define the password reset schema
const passwordResetSchema = z.object({
  password: z.string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[0-9]/, "Password must contain at least one number")
    .regex(/[\W_]/, "Password must contain at least one special character"),
  confirmPassword: z.string(),
}).refine(data => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"]
});

type PasswordResetFormData = z.infer<typeof passwordResetSchema>;

export default function ResetPasswordPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [token, setToken] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(true);
  const [isTokenValid, setIsTokenValid] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resetEmail, setResetEmail] = useState<string | null>(null);

  const form = useForm<PasswordResetFormData>({
    resolver: zodResolver(passwordResetSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
  });

  useEffect(() => {
    // Extract token from URL
    const urlParams = new URLSearchParams(window.location.search);
    const tokenParam = urlParams.get('token');
    
    if (!tokenParam) {
      toast({
        title: "Invalid Request",
        description: "No reset token found. Please request a password reset again.",
        variant: "destructive",
      });
      setIsVerifying(false);
      return;
    }
    
    setToken(tokenParam);
    
    // Verify token
    const verifyToken = async () => {
      try {
        const response = await fetch(`/api/password-reset/verify-token/${tokenParam}`);
        const data = await response.json();
        
        if (!response.ok || !data.valid) {
          toast({
            title: "Invalid or Expired Token",
            description: "Your password reset link has expired or is invalid. Please request a new one.",
            variant: "destructive",
          });
          setIsTokenValid(false);
        } else {
          setIsTokenValid(true);
          setResetEmail(data.email);
        }
      } catch (error) {
        console.error("Token verification error:", error);
        toast({
          title: "Verification Error",
          description: "Failed to verify reset token. Please try again.",
          variant: "destructive",
        });
        setIsTokenValid(false);
      } finally {
        setIsVerifying(false);
      }
    };
    
    verifyToken();
  }, [toast]);

  const handleResetPassword = async (data: PasswordResetFormData) => {
    if (!token) return;
    
    setIsSubmitting(true);
    
    try {
      const response = await fetch('/api/password-reset/reset-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          token,
          password: data.password,
        }),
      });
      
      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.message || 'Failed to reset password');
      }
      
      toast({
        title: "Password Reset Successful",
        description: "Your password has been reset. You can now log in with your new password.",
      });
      
      // Redirect to login page after 2 seconds
      setTimeout(() => {
        setLocation('/auth');
      }, 2000);
      
    } catch (error: any) {
      console.error("Password reset error:", error);
      toast({
        title: "Password Reset Failed",
        description: error.message || "An error occurred while resetting your password. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center">
      <Card className="w-[400px]">
        <CardContent className="pt-6">
          <div className="flex justify-center mb-6">
            <Bot className="h-16 w-16 text-primary" />
          </div>
          
          <h2 className="text-2xl font-bold text-center mb-6">Reset Password</h2>
          
          {isVerifying ? (
            <div className="text-center py-8">
              <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
              <p>Verifying your reset link...</p>
            </div>
          ) : !isTokenValid ? (
            <Alert variant="destructive" className="mb-4">
              <AlertTitle>Invalid Reset Link</AlertTitle>
              <AlertDescription>
                Your password reset link is invalid or has expired. Please request a new password reset.
              </AlertDescription>
              <Button 
                className="w-full mt-4" 
                onClick={() => setLocation('/auth')}
              >
                Back to Login
              </Button>
            </Alert>
          ) : (
            <>
              {resetEmail && (
                <p className="text-center mb-4 text-muted-foreground">
                  Resetting password for: <span className="font-semibold">{resetEmail}</span>
                </p>
              )}
              
              <Form {...form}>
                <form
                  onSubmit={form.handleSubmit(handleResetPassword)}
                  className="space-y-4"
                >
                  <FormField
                    control={form.control}
                    name="password"
                    render={({ field }) => {
                      const [showPassword, setShowPassword] = useState(false);
                      return (
                        <FormItem>
                          <FormLabel>New Password</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Input
                                type={showPassword ? "text" : "password"}
                                placeholder="Enter your new password"
                                {...field}
                                disabled={isSubmitting}
                                className="pr-10"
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
                    control={form.control}
                    name="confirmPassword"
                    render={({ field }) => {
                      const [showPassword, setShowPassword] = useState(false);
                      return (
                        <FormItem>
                          <FormLabel>Confirm Password</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Input
                                type={showPassword ? "text" : "password"}
                                placeholder="Confirm your new password"
                                {...field}
                                disabled={isSubmitting}
                                className="pr-10"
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
                  
                  <div className="pt-2">
                    <Button
                      type="submit"
                      className="w-full"
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Resetting Password...
                        </>
                      ) : (
                        "Reset Password"
                      )}
                    </Button>
                  </div>
                  
                  <div className="text-center mt-4">
                    <Button 
                      variant="link" 
                      onClick={() => setLocation('/auth')}
                      disabled={isSubmitting}
                    >
                      Back to Login
                    </Button>
                  </div>
                </form>
              </Form>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}