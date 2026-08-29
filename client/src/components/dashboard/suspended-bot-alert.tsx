import React, { useState, useEffect } from 'react';
import { Bot } from '../../../../shared/schema';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { Alert, AlertDescription, AlertTitle } from '../ui/alert';
import { Button } from '../ui/button';
import { ArrowUpCircle, Info } from 'lucide-react';

export const SuspendedBotAlert = () => {
  const [suspendedBots, setSuspendedBots] = useState<Bot[]>([]);
  const [membershipStatus, setMembershipStatus] = useState<string | null>(null);

  // Fetch user's bots
  const { data: bots, isLoading } = useQuery({
    queryKey: ['/api/bots'],
    enabled: true,
  });

  // Fetch user membership status
  const { data: user } = useQuery({
    queryKey: ['/api/user'],
    enabled: true,
  });

  useEffect(() => {
    if (bots && Array.isArray(bots)) {
      const suspended = bots.filter(bot => bot.isSuspended);
      setSuspendedBots(suspended);
    }
    
    if (user) {
      setMembershipStatus(user.membershipStatus);
    }
  }, [bots, user]);

  if (isLoading || !suspendedBots.length || !membershipStatus) {
    return null;
  }

  // Only show the alert if membership is expired or payment failed
  if (!['expired', 'payment_failed'].includes(membershipStatus)) {
    return null;
  }

  return (
    <Alert className="mb-6 border-amber-500 bg-amber-50 dark:bg-amber-950 dark:border-amber-800">
      <Info className="h-5 w-5 text-amber-600 dark:text-amber-400" />
      <AlertTitle className="text-amber-800 dark:text-amber-300 font-semibold text-base">
        You have {suspendedBots.length} suspended bot{suspendedBots.length > 1 ? 's' : ''}
      </AlertTitle>
      <AlertDescription className="mt-2">
        <p className="text-amber-700 dark:text-amber-200">
          Your bots have been temporarily suspended due to {membershipStatus === 'expired' ? 'an expired membership' : 'a payment issue'}. 
          Don't worry, all your bot data is safe! Upgrade your membership to resume trading.
        </p>
        <div className="mt-3 flex space-x-3">
          <Button asChild variant="secondary" className="bg-amber-100 hover:bg-amber-200 dark:bg-amber-900 dark:hover:bg-amber-800">
            <Link to="/membership-onboarding">
              <ArrowUpCircle className="mr-2 h-4 w-4" />
              Upgrade Membership
            </Link>
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
};