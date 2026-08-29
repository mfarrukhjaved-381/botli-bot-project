import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Lock, Shield } from 'lucide-react';

interface BetaAccessGateProps {
  onAccessGranted: () => void;
}

export function BetaAccessGate({ onAccessGranted }: BetaAccessGateProps) {
  const [passcode, setPasscode] = useState('');
  const [isError, setIsError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Beta passcode - you can change this to any secure value
  const BETA_PASSCODE = 'Botli2025';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setIsError(false);

    // Simulate slight delay for security
    setTimeout(() => {
      if (passcode.trim().toUpperCase() === BETA_PASSCODE) {
        // Store access in localStorage so users don't need to re-enter
        localStorage.setItem('beta_access_granted', 'true');
        localStorage.setItem('beta_access_timestamp', Date.now().toString());
        onAccessGranted();
      } else {
        setIsError(true);
        setPasscode('');
      }
      setIsLoading(false);
    }, 800);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 w-16 h-16 bg-blue-600 rounded-full flex items-center justify-center">
            <Shield className="w-8 h-8 text-white" />
          </div>
          <CardTitle className="text-2xl font-bold">Botli Beta Access</CardTitle>
          <CardDescription>
            Enter the beta passcode to access the trading platform
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="passcode" className="flex items-center gap-2">
                <Lock className="w-4 h-4" />
                Beta Passcode
              </Label>
              <Input
                id="passcode"
                type="password"
                placeholder="Enter beta access code"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                className={isError ? 'border-red-500' : ''}
                disabled={isLoading}
              />
            </div>
            
            {isError && (
              <Alert variant="destructive">
                <AlertDescription>
                  Invalid passcode. Please check your access code and try again.
                </AlertDescription>
              </Alert>
            )}
            
            <Button 
              type="submit" 
              className="w-full" 
              disabled={!passcode.trim() || isLoading}
            >
              {isLoading ? 'Verifying...' : 'Access Platform'}
            </Button>
          </form>
          
          <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
            <h4 className="font-medium text-blue-900 mb-2">Beta Testing Information</h4>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• This is a private beta version</li>
              <li>• Access is restricted to authorized users</li>
              <li>• Please report any issues or feedback</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}