import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Bot } from './types';
import { 
  Trash2, 
  Loader2, 
  Shield, 
  ShieldAlert, 
  ShieldCheck, 
  AlertTriangle 
} from "lucide-react";
import { 
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { 
  AlertDialog, 
  AlertDialogAction, 
  AlertDialogCancel, 
  AlertDialogContent, 
  AlertDialogDescription, 
  AlertDialogFooter, 
  AlertDialogHeader, 
  AlertDialogTitle 
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useToast } from "@/hooks/use-toast";
import { useBots, useEmergencyDeletion } from '@/hooks/use-bot-management';
import { useAuth } from '@/hooks/use-auth';
import { queryClient } from '@/lib/queryClient';

interface BotControlsProps {
  bot: Bot;
  onDelete?: (bot: Bot) => void;
  onProtectionToggle?: (bot: Bot) => void;
  className?: string;
  showProtectionToggle?: boolean;
  showDeleteButton?: boolean;
  showEmergencyDelete?: boolean;
}

export function BotControls({ 
  bot, 
  onDelete, 
  onProtectionToggle,
  className = '',
  showProtectionToggle = true,
  showDeleteButton = true,
  showEmergencyDelete = false
}: BotControlsProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const { deleteBot, deleteAdminBot, deleteBotIsLoading, deleteAdminBotIsLoading } = useBots();
  const { emergencyDeleteBot, isDeleting: isEmergencyDeleting, error: emergencyError } = useEmergencyDeletion();
  
  // State management
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [showEmergencyConfirmation, setShowEmergencyConfirmation] = useState(false);
  const [isProtectionLoading, setIsProtectionLoading] = useState(false);
  const [isProtected, setIsProtected] = useState(bot.isProtected || (bot.isPublished === true));
  
  // User permissions
  const isAdmin = user?.role === 'admin';
  const canDelete = isAdmin || bot.userId === user?.id;
  const canToggleProtection = isAdmin;
  
  // Loading states
  const isDeleteLoading = isAdmin ? deleteAdminBotIsLoading : deleteBotIsLoading;

  // Helper function to refresh bot lists
  const refreshBotLists = () => {
    queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
    queryClient.invalidateQueries({ queryKey: ['/api/admin/bots'] });
  };

  // Protection toggle handler
  const handleToggleProtection = async () => {
    if (!canToggleProtection) return;
    
    // If bot is published and we're trying to unprotect it, show warning
    if (bot.isPublished && isProtected) {
      toast({
        title: 'Cannot unprotect published bot',
        description: 'Published bots are automatically protected. Unpublish the bot first to remove protection.',
        variant: 'destructive',
      });
      return;
    }
    
    setIsProtectionLoading(true);
    try {
      const newStatus = !isProtected;
      
      const response = await fetch(`/api/admin/bots/${bot.id}/protection`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ 
          isProtected: newStatus,
          force: true  
        }),
      });
      
      if (!response.ok) {
        throw new Error('Failed to update bot protection');
      }
      
      setIsProtected(newStatus);
      
      toast({
        title: 'Protection updated',
        description: `Bot "${bot.name}" is now ${newStatus ? 'protected' : 'unprotected'}.`,
      });
      
      onProtectionToggle?.(bot);
      refreshBotLists();
    } catch (error) {
      toast({
        title: 'Error updating protection',
        description: error instanceof Error ? error.message : 'Failed to update bot protection',
        variant: 'destructive',
      });
    } finally {
      setIsProtectionLoading(false);
    }
  };

  // Regular delete handler
  const handleDeleteClick = () => {
    setIsDeleteDialogOpen(true);
  };

  const confirmBotDeletion = () => {
    console.log(`Using ${isAdmin ? 'admin' : 'regular'} delete function for bot ID ${bot.id}`);
    
    // For admin users, handle protected/published bots
    if (isAdmin && (bot.isProtected || bot.isPublished)) {
      console.log(`Bot ${bot.id} is protected or published, using admin function with force flag`);
      
      deleteAdminBot(bot.id, {
        onSuccess: () => {
          console.log(`Successfully deleted protected bot ID ${bot.id} using admin function`);
          toast({
            title: "Protected bot deleted",
            description: `Bot "${bot.name}" has been successfully deleted.`,
          });
          setIsDeleteDialogOpen(false);
          onDelete?.(bot);
          setTimeout(() => refreshBotLists(), 400);
        },
        onError: (error) => {
          console.error(`Error deleting protected bot ID ${bot.id} using admin function:`, error);
          toast({
            title: "Error deleting bot",
            description: error.message,
            variant: "destructive",
          });
          setIsDeleteDialogOpen(false);
        }
      });
    } else if (isAdmin) {
      // Regular admin deletion for unprotected bots
      deleteAdminBot(bot.id, {
        onSuccess: () => {
          console.log(`Successfully deleted unprotected bot ID ${bot.id} using admin function`);
          toast({
            title: "Bot deleted",
            description: `Bot "${bot.name}" has been successfully deleted.`,
          });
          setIsDeleteDialogOpen(false);
          onDelete?.(bot);
          setTimeout(() => refreshBotLists(), 400);
        },
        onError: (error) => {
          console.error(`Error deleting unprotected bot ID ${bot.id} using admin function:`, error);
          toast({
            title: "Error deleting bot",
            description: error.message,
            variant: "destructive",
          });
          setIsDeleteDialogOpen(false);
        }
      });
    } else {
      // Regular user deletion
      deleteBot(bot.id, {
        onSuccess: () => {
          console.log(`Successfully deleted bot ID ${bot.id} using regular function`);
          toast({
            title: "Bot deleted",
            description: `Bot "${bot.name}" has been successfully deleted.`,
          });
          setIsDeleteDialogOpen(false);
          onDelete?.(bot);
          setTimeout(() => refreshBotLists(), 400);
        },
        onError: (error) => {
          console.error(`Error deleting bot ID ${bot.id} using regular function:`, error);
          toast({
            title: "Error deleting bot",
            description: error.message,
            variant: "destructive",
          });
          setIsDeleteDialogOpen(false);
        }
      });
    }
  };

  // Emergency delete handler
  const handleEmergencyDelete = async () => {
    if (isEmergencyDeleting) return;
    
    const success = await emergencyDeleteBot(bot.id, bot.name);
    
    if (success) {
      onDelete?.(bot);
      setShowEmergencyConfirmation(false);
      setTimeout(() => refreshBotLists(), 400);
    }
  };

  // Protection status indicator for non-admins
  const ProtectionIndicator = () => {
    if (!bot.isProtected) return null;
    
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="inline-flex items-center text-xs">
              <ShieldCheck className="h-4 w-4 text-green-500 mr-1" />
              <span>Protected</span>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>This bot is protected from being deactivated or unpublished unexpectedly</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  };

  return (
    <div className={`flex items-center space-x-3 ${className}`}>
      {/* Protection Toggle (Admin Only) */}
      {showProtectionToggle && canToggleProtection && (
        <div className="flex items-center space-x-2">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center space-x-2">
                  {isProtectionLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Shield className={`h-4 w-4 ${isProtected ? 'text-green-500' : 'text-gray-400'}`} />
                  )}
                  <Switch
                    checked={isProtected}
                    onCheckedChange={handleToggleProtection}
                    disabled={isProtectionLoading}
                  />
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p>{isProtected ? 'Unprotect' : 'Protect'} this bot</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      )}

      {/* Protection Status (Non-Admin) */}
      {showProtectionToggle && !canToggleProtection && <ProtectionIndicator />}

      {/* Delete Button */}
      {showDeleteButton && canDelete && (
        <Button 
          variant="destructive" 
          size="sm"
          onClick={handleDeleteClick}
          disabled={isDeleteLoading}
        >
          {isDeleteLoading ? (
            <Loader2 className="h-4 w-4 animate-spin mr-1" />
          ) : (
            <Trash2 className="h-4 w-4 mr-1" />
          )}
          Delete
        </Button>
      )}

      {/* Emergency Delete Button (Admin Only) */}
      {showEmergencyDelete && isAdmin && (
        <Button 
          variant="destructive" 
          size="sm"
          onClick={() => setShowEmergencyConfirmation(true)}
          className="flex items-center gap-1"
        >
          <AlertTriangle className="h-4 w-4" />
          <span>Emergency Delete</span>
        </Button>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Bot Deletion</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the bot "{bot.name}"? This action cannot be undone.
              {bot.isProtected && (
                <div className="mt-2 p-2 bg-yellow-50 border border-yellow-200 rounded">
                  <div className="flex items-center text-yellow-800">
                    <ShieldAlert className="h-4 w-4 mr-2" />
                    <span className="font-medium">Protected Bot Warning</span>
                  </div>
                  <p className="text-sm text-yellow-700 mt-1">
                    This bot is protected. Admin permissions are required to delete it.
                  </p>
                </div>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end space-x-2 mt-4">
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={confirmBotDeletion}
              disabled={isDeleteLoading}
            >
              {isDeleteLoading ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              Delete Bot
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Emergency Delete Confirmation Dialog */}
      <AlertDialog open={showEmergencyConfirmation} onOpenChange={setShowEmergencyConfirmation}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-red-500 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              Emergency Bot Deletion
            </AlertDialogTitle>
            <AlertDialogDescription>
              You are about to perform an emergency deletion of bot "{bot.name}" (ID: {bot.id}).
              <br /><br />
              <strong className="text-red-500">Warning:</strong> This is a direct database operation that bypasses normal safeguards. 
              This should only be used when the regular delete function is failing.
              <br /><br />
              This action <strong>cannot be undone</strong>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          
          {emergencyError && (
            <Alert variant="destructive" className="my-2">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Error</AlertTitle>
              <AlertDescription>{emergencyError}</AlertDescription>
            </Alert>
          )}
          
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isEmergencyDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={(e) => {
                e.preventDefault();
                handleEmergencyDelete();
              }}
              disabled={isEmergencyDeleting}
              className="bg-red-500 hover:bg-red-600"
            >
              {isEmergencyDeleting ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <AlertTriangle className="h-4 w-4 mr-2" />
              )}
              Emergency Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}