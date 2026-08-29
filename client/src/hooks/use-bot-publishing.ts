import { useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { Bot } from '@/components/dashboard/types';

export function useBotPublishing() {
  const publishBotMutation = useMutation({
    mutationFn: async ({ 
      botId, 
      pricingType = 'free', 
      subscriptionPrice = 0,
      description = '',
      metrics = {}
    }: { 
      botId: number; 
      pricingType?: 'free' | 'paid'; 
      subscriptionPrice?: number;
      description?: string;
      metrics?: Record<string, string | number>;
    }) => {
      console.log(`Publishing bot ${botId} with pricingType: ${pricingType}, price: ${subscriptionPrice}, metrics:`, metrics);
      
      const response = await apiRequest('POST', `/api/bots/${botId}/publish`, {
        pricingType,
        subscriptionPrice,
        description,
        metrics
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Failed to publish bot to marketplace');
      }
      
      const data = await response.json();
      console.log("Bot publish successful, received:", data);
      return data;
    },
    onSuccess: (updatedBot: Bot) => {
      console.log("Processing successful publication for bot:", updatedBot);
      
      // Update the cache immediately with the published bot
      const bots = queryClient.getQueryData<Bot[]>(['/api/bots']) || [];
      
      // Create a modified bots array with the updated bot
      const updatedBots = bots.map(bot => {
        if (bot.id === updatedBot.id) {
          // Apply all the updates from the server, ensuring the isPublished flag is set
          return { 
            ...bot, 
            ...updatedBot,
            isPublished: true,
            active: true
          };
        }
        return bot;
      });
      
      // Update the cache with our modified data
      queryClient.setQueryData(['/api/bots'], updatedBots);
      
      // Refresh all bot data from server to ensure consistency
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
    },
    onError: (error) => {
      console.error("Error publishing bot:", error);
    }
  });

  return {
    publishBot: publishBotMutation.mutate,
    isPublishing: publishBotMutation.isPending,
    publishingError: publishBotMutation.error,
  };
}