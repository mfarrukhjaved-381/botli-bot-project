import { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';

export default function EmailVerificationPage() {
  const [location, navigate] = useLocation();
  const { toast } = useToast();
  const [verificationCode, setVerificationCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');

  // Extract email from URL parameters
  useEffect(() => {
    console.log('Debug - Wouter location:', location);
    console.log('Debug - Browser search:', window.location.search);
    
    // Use browser's search params since wouter location doesn't include query string
    const params = new URLSearchParams(window.location.search);
    const emailParam = params.get('email');
    
    console.log('Debug - Email verification page URL params:', { 
      wouterLocation: location,
      browserSearch: window.location.search,
      emailParam, 
      decodedEmail: emailParam ? decodeURIComponent(emailParam) : null 
    });
    
    if (emailParam) {
      const decodedEmail = decodeURIComponent(emailParam);
      setEmail(decodedEmail);
      console.log('Debug - Email set from URL:', decodedEmail);
    } else {
      console.log('Debug - No email found in URL parameters');
      setError('Email address not found. Please try registering again or check the verification link.');
    }
  }, [location]);

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!verificationCode || verificationCode.length !== 6) {
      setError('Please enter a valid 6-digit verification code');
      return;
    }

    if (!email) {
      setError('Email address not found');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const response = await fetch('/api/email-verification/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email,
          code: verificationCode
        })
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: "Email Verified!",
          description: "Your email has been verified successfully. You can now log in.",
        });

        // Redirect to login page
        navigate('/auth');
      } else {
        console.log('Debug - Email verification failed:', { 
          responseData: data, 
          email, 
          code: verificationCode 
        });
        setError(data.message || 'Verification failed');
      }
    } catch (error: any) {
      console.error('Email verification error:', error);
      setError(error.message || 'Failed to verify email. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (!email) {
      setError('Email address not found');
      return;
    }

    setIsResending(true);
    setError('');

    try {
      const response = await fetch('/api/email-verification/resend', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email })
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: "Code Resent",
          description: "A new verification code has been sent to your email.",
        });
        setVerificationCode(''); // Clear the input
      } else {
        setError(data.message || 'Failed to resend code');
      }
    } catch (error: any) {
      console.error('Resend code error:', error);
      setError(error.message || 'Failed to resend verification code. Please try again.');
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold">Verify Your Email</CardTitle>
          <CardDescription>
            We've sent a 6-digit verification code to:
            <br />
            <span className="font-medium text-foreground">{email}</span>
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleVerifyCode}>
          <CardContent className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <label htmlFor="verificationCode" className="text-sm font-medium">
                Verification Code
              </label>
              <Input
                id="verificationCode"
                type="text"
                placeholder="000000"
                value={verificationCode}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, '').slice(0, 6);
                  setVerificationCode(value);
                }}
                maxLength={6}
                className="text-center text-lg font-mono tracking-widest"
                disabled={isLoading}
                autoComplete="one-time-code"
                required
              />
              <p className="text-xs text-muted-foreground text-center">
                Enter the 6-digit code from your email
              </p>
            </div>
          </CardContent>

          <CardFooter className="flex flex-col space-y-3">
            <Button 
              type="submit" 
              className="w-full" 
              disabled={isLoading || verificationCode.length !== 6}
            >
              {isLoading ? 'Verifying...' : 'Verify Email'}
            </Button>

            <div className="text-center space-y-2">
              <p className="text-sm text-muted-foreground">
                Didn't receive the code?
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={handleResendCode}
                disabled={isResending}
                className="w-full"
              >
                {isResending ? 'Sending...' : 'Resend Code'}
              </Button>
            </div>

            <div className="text-center">
              <Button
                type="button"
                variant="ghost"
                onClick={() => navigate('/auth')}
                className="text-sm"
              >
                Back to Login
              </Button>
            </div>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}