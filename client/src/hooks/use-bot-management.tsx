import { useMutation, useQuery } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { Bot } from '@/components/dashboard/types';
import { useAuth } from './use-auth';
import { useToast } from './use-toast';
import { useState } from 'react';

// Bot Management Hook - Consolidates bots, activations, and emergency deletion
export function useBotManagement() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isEmergencyDeleting, setIsEmergencyDeleting] = useState(false);
  const [emergencyError, setEmergencyError] = useState<string | null>(null);

  // ============ BOT QUERIES ============
  
  // Get user's bots
  const { 
    data: bots = [], 
    isLoading: botsLoading, 
    error: botsError 
  } = useQuery({
    queryKey: ['/api/bots'],
    enabled: !!user?.id,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
    retry: (failureCount, error: any) => {
      // Don't retry on authentication errors
      if (error?.message?.includes('Authentication required')) {
        console.log('Authentication error in bots query, not retrying');
        return false;
      }
      return failureCount < 2;
    },
    queryFn: async () => {
      console.log('Fetching bots with authenticated request');
      
      // Get auth token for API authentication (same pattern as auth hook)
      const authToken = sessionStorage.getItem('authToken') || localStorage.getItem('authToken');
      
      const headers: Record<string, string> = {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache'
      };
      
      // Add Authorization header if token is available
      if (authToken) {
        console.log('Using auth token for bots request');
        headers['Authorization'] = `Bearer ${authToken}`;
      } else {
        console.log('No auth token found for bots request');
      }
      
      const response = await fetch('/api/bots', {
        credentials: 'include',
        headers
      });
      
      console.log('Bots API response:', response.status, response.statusText);
      
      if (!response.ok) {
        if (response.status === 401) {
          console.log('Bots query: Authentication failed');
          throw new Error('Authentication required');
        }
        throw new Error(`Failed to fetch bots: ${response.status}`);
      }
      
      const data = await response.json();
      console.log('Bots data loaded:', data.length, 'bots');
      return data;
    }
  });

  // Get admin bots (for admin users)
  const { 
    data: adminBots = [], 
    isLoading: adminBotsLoading, 
    error: adminBotsError 
  } = useQuery({
    queryKey: ['/api/admin/bots'],
    enabled: user?.role === 'admin',
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    queryFn: async () => {
      console.log('Fetching admin bots with authenticated request');
      
      // Get auth token for API authentication (same pattern as auth hook)
      const authToken = sessionStorage.getItem('authToken') || localStorage.getItem('authToken');
      
      const headers: Record<string, string> = {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache'
      };
      
      // Add Authorization header if token is available
      if (authToken) {
        console.log('Using auth token for admin bots request');
        headers['Authorization'] = `Bearer ${authToken}`;
      } else {
        console.log('No auth token found for admin bots request');
      }
      
      const response = await fetch('/api/admin/bots', {
        credentials: 'include',
        headers
      });
      
      console.log('Admin bots API response:', response.status, response.statusText);
      
      if (!response.ok) {
        if (response.status === 401) {
          console.log('Admin bots query: Authentication failed');
          throw new Error('Authentication required');
        }
        throw new Error(`Failed to fetch admin bots: ${response.status}`);
      }
      
      const data = await response.json();
      console.log('Admin bots data loaded:', data.length, 'bots');
      return data;
    }
  });

  // Get marketplace bots - using correct endpoint
  const { 
    data: marketplaceBots = [], 
    isLoading: marketplaceLoading, 
    error: marketplaceError 
  } = useQuery({
    queryKey: ['/api/bots/published'],
    staleTime: 60 * 1000, // 1 minute
    gcTime: 10 * 60 * 1000,
  });

  // ============ BOT MUTATIONS ============

  // Create bot
  const createBotMutation = useMutation({
    mutationFn: (botData: any) => apiRequest('POST', '/api/bots', botData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
      toast({
        title: "Bot Created",
        description: "Your bot has been created successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error Creating Bot",
        description: error.message || "Failed to create bot",
        variant: "destructive",
      });
    },
  });

  // Update bot
  const updateBotMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => 
      apiRequest('PUT', `/api/bots/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/bots'] });
      toast({
        title: "Bot Updated",
        description: "Your bot has been updated successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error Updating Bot",
        description: error.message || "Failed to update bot",
        variant: "destructive",
      });
    },
  });

  // Delete bot (regular user)
  const deleteBotMutation = useMutation({
    mutationFn: (botId: number) => apiRequest('DELETE', `/api/bots/${botId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
      toast({
        title: "Bot Deleted",
        description: "Your bot has been deleted successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error Deleting Bot",
        description: error.message || "Failed to delete bot",
        variant: "destructive",
      });
    },
  });

  // Delete bot (admin)
  const deleteAdminBotMutation = useMutation({
    mutationFn: (botId: number) => apiRequest('DELETE', `/api/admin/bots/${botId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/bots'] });
      toast({
        title: "Bot Deleted",
        description: "Bot has been deleted successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error Deleting Bot",
        description: error.message || "Failed to delete bot",
        variant: "destructive",
      });
    },
  });

  // ============ BOT ACTIVATION ============

  // Activate bot
  const activateBotMutation = useMutation({
    mutationFn: ({ botId, apiKey, apiSecret }: { botId: number; apiKey: string; apiSecret: string }) =>
      apiRequest('POST', `/api/bots/${botId}/activate`, { apiKey, apiSecret }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
      toast({
        title: "Bot Activated",
        description: "Your bot is now active and ready to trade.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Activation Failed",
        description: error.message || "Failed to activate bot",
        variant: "destructive",
      });
    },
  });

  // Deactivate bot
  const deactivateBotMutation = useMutation({
    mutationFn: (botId: number) => {
      console.log('[MUTATION] Deactivating bot:', botId);
      return apiRequest('POST', `/api/bots/${botId}/deactivate`);
    },
    onSuccess: (data, botId) => {
      console.log('[MUTATION] Deactivate success:', data, 'Bot ID:', botId);
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
      queryClient.invalidateQueries({ queryKey: ['/api/bots/active'] });
      queryClient.invalidateQueries({ queryKey: ['/api/bots/inactive'] });
      toast({
        title: "Bot Deactivated",
        description: "Your bot has been deactivated and removed from live trading.",
      });
    },
    onError: (error: any, botId) => {
      console.error('[MUTATION] Deactivate error:', error, 'Bot ID:', botId);
      toast({
        title: "Deactivation Failed",
        description: error.message || "Failed to deactivate bot",
        variant: "destructive",
      });
    },
  });

  // ============ BOT COPYING ============

  // Copy bot from marketplace
  const copyBotMutation = useMutation({
    mutationFn: ({ id, exchange }: { id: number; exchange: string }) =>
      apiRequest('POST', `/api/bots/${id}/copy`, { exchange }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
      toast({
        title: "Bot Copied",
        description: "Bot has been copied to your account.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Copy Failed",
        description: error.message || "Failed to copy bot",
        variant: "destructive",
      });
    },
  });

  // ============ BOT PUBLISHING ============

  // Publish bot to marketplace
  const publishBotMutation = useMutation({
    mutationFn: ({ botId, price }: { botId: number; price: number }) =>
      apiRequest('POST', `/api/bots/${botId}/publish`, { subscriptionPrice: price }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
      queryClient.invalidateQueries({ queryKey: ['/api/bots/published'] });
      toast({
        title: "Bot Published",
        description: "Your bot is now available in the marketplace.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Publishing Failed",
        description: error.message || "Failed to publish bot",
        variant: "destructive",
      });
    },
  });

  // Unpublish bot from marketplace
  const unpublishBotMutation = useMutation({
    mutationFn: (botId: number) => apiRequest('POST', `/api/bots/${botId}/unpublish`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
      queryClient.invalidateQueries({ queryKey: ['/api/marketplace/bots'] });
      toast({
        title: "Bot Unpublished",
        description: "Your bot has been removed from the marketplace.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Unpublishing Failed",
        description: error.message || "Failed to unpublish bot",
        variant: "destructive",
      });
    },
  });

  // ============ EMERGENCY DELETION ============

  const emergencyDeleteBot = async (botId: number, botName: string): Promise<boolean> => {
    if (isEmergencyDeleting) return false;
    
    setIsEmergencyDeleting(true);
    setEmergencyError(null);
    
    try {
      const response = await fetch(`/api/bots/emergency/${botId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Emergency deletion failed');
      }

      // Invalidate all bot queries
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/bots'] });
      queryClient.invalidateQueries({ queryKey: ['/api/marketplace/bots'] });

      toast({
        title: "Emergency Deletion Successful",
        description: `Bot "${botName}" has been permanently deleted.`,
      });

      return true;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Emergency deletion failed';
      setEmergencyError(errorMessage);
      
      toast({
        title: "Emergency Deletion Failed",
        description: errorMessage,
        variant: "destructive",
      });
      
      return false;
    } finally {
      setIsEmergencyDeleting(false);
    }
  };

  // ============ HELPER FUNCTIONS ============

  // Filter bots by status
  const getActiveBots = (botList: Bot[] = bots) => 
    botList.filter(bot => bot.active && !bot.isSuspended);

  const getInactiveBots = (botList: Bot[] = bots) => 
    botList.filter(bot => !bot.active && !bot.isSuspended);

  const getPublishedBots = (botList: Bot[] = bots) => 
    botList.filter(bot => bot.isPublished);

  const getSuspendedBots = (botList: Bot[] = bots) => 
    botList.filter(bot => bot.isSuspended);

  // Get bots with API credentials
  const getBotsWithCredentials = (botList: Bot[] = bots) => 
    botList.filter(bot => bot.config?.apiKey);

  // ============ RETURN INTERFACE ============

  return {
    // Data
    bots,
    adminBots,
    marketplaceBots,
    
    // Loading states
    botsLoading,
    adminBotsLoading,
    marketplaceLoading,
    
    // Error states
    botsError,
    adminBotsError,
    marketplaceError,
    
    // Bot CRUD operations
    createBot: createBotMutation.mutate,
    updateBot: updateBotMutation.mutate,
    deleteBot: deleteBotMutation.mutate,
    deleteAdminBot: deleteAdminBotMutation.mutate,
    
    // Bot activation/deactivation
    activateBot: activateBotMutation.mutate,
    deactivateBot: deactivateBotMutation.mutate,
    
    // Bot copying
    copyBot: copyBotMutation.mutate,
    
    // Bot publishing
    publishBot: publishBotMutation.mutate,
    unpublishBot: unpublishBotMutation.mutate,
    
    // Emergency deletion
    emergencyDeleteBot,
    isEmergencyDeleting,
    emergencyError,
    
    // Loading states for mutations
    createBotLoading: createBotMutation.isPending,
    updateBotLoading: updateBotMutation.isPending,
    deleteBotLoading: deleteBotMutation.isPending,
    deleteAdminBotLoading: deleteAdminBotMutation.isPending,
    activateBotLoading: activateBotMutation.isPending,
    deactivateBotLoading: deactivateBotMutation.isPending,
    copyBotLoading: copyBotMutation.isPending,
    publishBotLoading: publishBotMutation.isPending,
    unpublishBotLoading: unpublishBotMutation.isPending,
    
    // Helper functions
    getActiveBots,
    getInactiveBots,
    getPublishedBots,
    getSuspendedBots,
    getBotsWithCredentials,
    
    // Legacy compatibility
    deleteBotIsLoading: deleteBotMutation.isPending,
    deleteAdminBotIsLoading: deleteAdminBotMutation.isPending,
  };
}

// Legacy exports for backward compatibility
export function useBots() {
  const {
    bots,
    createBot,
    updateBot,
    deleteBot,
    deleteAdminBot,
    activateBot,
    deactivateBot,
    copyBot,
    publishBot,
    unpublishBot,
    botsLoading,
    deleteBotLoading,
    deleteAdminBotLoading,
    createBotLoading,
    updateBotLoading,
    activateBotLoading,
    deactivateBotLoading,
    copyBotLoading,
    publishBotLoading,
    unpublishBotLoading,
    deleteBotIsLoading,
    deleteAdminBotIsLoading,
  } = useBotManagement();

  return {
    bots,
    createBot,
    updateBot,
    deleteBot,
    deleteAdminBot,
    activateBot,
    deactivateBot,
    copyBot,
    publishBot,
    unpublishBot,
    botsLoading,
    deleteBotLoading,
    deleteAdminBotLoading,
    createBotLoading,
    updateBotLoading,
    activateBotLoading,
    deactivateBotLoading,
    copyBotLoading,
    publishBotLoading,
    unpublishBotLoading,
    deleteBotIsLoading,
    deleteAdminBotIsLoading,
  };
}

export function useBotActivations() {
  const {
    activateBot,
    deactivateBot,
    activateBotLoading,
    deactivateBotLoading,
    getActiveBots,
    getInactiveBots,
    getBotsWithCredentials,
  } = useBotManagement();

  return {
    activateBot,
    deactivateBot,
    activateBotLoading,
    deactivateBotLoading,
    getActiveBots,
    getInactiveBots,
    getBotsWithCredentials,
  };
}

export function useEmergencyDeletion() {
  const { emergencyDeleteBot, isEmergencyDeleting, emergencyError } = useBotManagement();
  
  return {
    emergencyDeleteBot,
    isDeleting: isEmergencyDeleting,
    error: emergencyError,
  };
}