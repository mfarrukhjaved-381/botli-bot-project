import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { Bot } from "./types";

interface CopyBotDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bot: Bot | null;
  isLaunchMode?: boolean;
}

export function CopyBotDialog({ open, onOpenChange, bot, isLaunchMode = false }: CopyBotDialogProps) {
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [selectedExchange, setSelectedExchange] = useState('coinbase');
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const launchBotMutation = useMutation({
    mutationFn: async () => {
      if (!bot) throw new Error('No bot selected');
      
      console.log('Launch bot attempt for bot:', bot.id, 'with isLaunchMode:', isLaunchMode);
      
      try {
        const response = await apiRequest('POST', `/api/bots/${bot.id}/copy`, {
          apiKey,
          apiSecret,
          exchange: selectedExchange,
          isLaunchMode
        });
        
        console.log('Launch bot response:', response);
        return response;
      } catch (error) {
        console.error('Launch bot API error:', error);
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/bots/active'] });
      queryClient.invalidateQueries({ queryKey: ['/api/bots/inactive'] });
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
      
      toast({
        title: "Bot Launched",
        description: `${bot?.name} is now active and ready for live trading`
      });
      
      setApiKey('');
      setApiSecret('');
      setSelectedExchange('coinbase');
      onOpenChange(false);
    },
    onError: (error: any) => {
      console.error('Launch bot error:', error);
      const errorMessage = error.message || "Failed to launch bot";
      
      // Check for authentication errors - don't redirect automatically
      if (errorMessage.includes("Authentication required") || errorMessage.includes("401")) {
        toast({
          title: "Authentication Session Issue",
          description: "Session expired or authentication mismatch. Please refresh the page and try again.",
          variant: "destructive"
        });
        return;
      }
      
      // Check for API key validation errors
      if (errorMessage.includes("API key") && errorMessage.includes("security")) {
        toast({
          title: "API Key Security Issue",
          description: "Your API key doesn't meet security requirements. Ensure it has read and trade permissions only (no withdrawal access).",
          variant: "destructive"
        });
        return;
      }
      
      // Check for validation result with more details
      if (error.errors && Array.isArray(error.errors)) {
        toast({
          title: "API Key Validation Failed",
          description: error.errors.join(", "),
          variant: "destructive"
        });
        return;
      }
      
      toast({
        title: "Launch Failed",
        description: errorMessage,
        variant: "destructive"
      });
    }
  });

  const handleLaunch = () => {
    if (!apiKey || !apiSecret) {
      toast({
        title: "Missing Credentials",
        description: "Please provide both API key and secret",
        variant: "destructive"
      });
      return;
    }
    launchBotMutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isLaunchMode ? 'Launch Bot' : 'Copy Bot'}: {bot?.name}</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Connect your exchange API credentials to {isLaunchMode ? 'launch' : 'copy'} this bot for live trading. 
            Ensure your API key has <span className="font-bold">trade permissions</span> and <span className="font-bold text-red-600">no withdrawal access</span>.
            <br />
            <span className="text-xs text-blue-600">If using the preview window, open this page in a new tab to avoid session issues.</span>
          </p>
          
          <div>
            <Label htmlFor="apiKey">API Key</Label>
            <Input
              id="apiKey"
              type="text"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Enter your exchange API key"
            />
          </div>
          
          <div>
            <Label htmlFor="apiSecret">API Secret</Label>
            <Input
              id="apiSecret"
              type="password"
              value={apiSecret}
              onChange={(e) => setApiSecret(e.target.value)}
              placeholder="Enter your exchange API secret"
            />
          </div>
          
          <div>
            <Label htmlFor="exchange">Exchange</Label>
            <select
              id="exchange"
              value={selectedExchange}
              onChange={(e) => setSelectedExchange(e.target.value)}
              className="w-full p-2 border rounded-md bg-background"
            >
              <option value="coinbase">Coinbase Advanced</option>
              <option value="kraken">Kraken</option>
              <option value="bitstamp">Bitstamp</option>
              <option value="gemini">Gemini</option>
            </select>
            <p className="text-xs text-muted-foreground mt-1">
              The bot strategy will adapt to work with your chosen exchange
            </p>
          </div>
          
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleLaunch}
              disabled={launchBotMutation.isPending}
              className="flex-1"
            >
              {launchBotMutation.isPending ? (isLaunchMode ? 'Launching...' : 'Copying...') : (isLaunchMode ? 'Launch Bot' : 'Copy Bot')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}