import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

// Define the TradingSignal type
export interface TradingSignal {
  id: string;
  botId: number;
  userId: number;
  source: string;
  pair: string;
  action: string;
  price: number;
  status: string;
  createdAt: string;
  updatedAt: string;
  strategy?: string;
  interval?: string;
  exchange?: string;
  webhookReceived?: boolean;
  webhookReceivedAt?: string;
  webhookProcessingTime?: number;
  signalProcessed?: boolean;
  signalProcessedAt?: string;
  exchangeConfirmed?: boolean;
  exchangeConfirmedAt?: string;
  errorMessage?: string;
}

// Define hook to fetch trading signals
export function useTradingSignals(botId?: number) {
  const { toast } = useToast();
  const [websocket, setWebsocket] = useState<WebSocket | null>(null);
  const [lastTestedSignal, setLastTestedSignal] = useState<TradingSignal | null>(null);
  const [isTestingSignal, setIsTestingSignal] = useState(false);

  // Query for fetching trading signals
  const {
    data: signals,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['/api/signals', botId],
    queryFn: async () => {
      const url = botId ? `/api/signals?botId=${botId}` : '/api/signals';
      const response = await fetch(url);
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to fetch signals');
      }
      
      return await response.json();
    },
    enabled: !!botId, // Only fetch if botId is provided
  });

  // Mutation for testing a signal
  const testSignalMutation = useMutation({
    mutationFn: async (payload: any) => {
      setIsTestingSignal(true);
      
      const { botId, webhookKey, payload: testPayload } = payload;
      
      // First, try the test endpoint
      const response = await fetch(`/api/webhook-test/${webhookKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(testPayload),
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to test signal');
      }
      
      return await response.json();
    },
    onSuccess: (data) => {
      setLastTestedSignal(data);
      toast({
        title: 'Signal Sent',
        description: 'Test signal was sent successfully',
      });
      
      // Invalidate signals query to refresh data
      queryClient.invalidateQueries({queryKey: ['/api/signals', botId]});
    },
    onError: (error: Error) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to test signal',
        variant: 'destructive',
      });
    },
    onSettled: () => {
      setIsTestingSignal(false);
    }
  });

  // WebSocket connections disabled to prevent flickering
  // The saved signal data provides consistent information without real-time updates
  useEffect(() => {
    // No-op - WebSocket connections disabled
  }, [botId]);

  // Function to refresh signal status
  const refreshSignalStatus = () => {
    if (lastTestedSignal) {
      fetch(`/api/signals/${lastTestedSignal.id}`)
        .then(response => response.json())
        .then(data => {
          setLastTestedSignal(data);
        })
        .catch(error => {
          console.error("Error refreshing signal status:", error);
        });
    }
  };

  return {
    signals,
    isLoading,
    error,
    refetch,
    testSignal: testSignalMutation.mutate,
    isTestingSignal,
    lastTestedSignal,
    refreshSignalStatus,
  };
}