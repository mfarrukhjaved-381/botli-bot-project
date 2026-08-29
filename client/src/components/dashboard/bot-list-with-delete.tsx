import React from 'react';
import { 
  Card, 
  CardContent 
} from "@/components/ui/card";
import { 
  Badge 
} from "@/components/ui/badge";
import { 
  Button 
} from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Bot, Loader2, ShieldCheck } from 'lucide-react';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { Bot as BotType } from '../dashboard/types';
import { formatDate, formatCurrency } from "@/lib/utils";
import { BotControls } from './bot-controls';

interface BotListProps {
  bots: BotType[];
  isLoading: boolean;
  isAdmin?: boolean; // Add isAdmin flag for proper deletion permissions
}

export function BotListWithDelete({ bots, isLoading, isAdmin = false }: BotListProps) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!bots || bots.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64">
        <p className="text-muted-foreground text-center">No bots found</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {bots.map((bot) => (
        <Card key={bot.id} className="overflow-hidden">
          <CardContent className="p-4">
            <div className="flex flex-col h-full">
              <div className="flex items-center flex-wrap mb-2">
                <Bot className="h-5 w-5 mr-2" />
                <h4 className="font-semibold text-lg mr-2">{bot.name}</h4>
                <div className="flex flex-wrap gap-1 items-center">
                  {bot.isPublished && (
                    <Badge className="">Published</Badge>
                  )}
                  {!bot.active && (
                    <Badge variant="outline">Inactive</Badge>
                  )}
                  {bot.isProtected && (
                    <Badge variant="outline" className="border-green-500 text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-900/20">Protected</Badge>
                  )}
                </div>
              </div>
              <p className="text-sm text-muted-foreground mb-2">
                <span className="block mb-1">Strategy: {bot.strategy}</span>
                <span className="block mb-1">Pair: {bot.config?.pair || 'N/A'} | Interval: {bot.config?.interval || 'N/A'}</span>
              </p>
              <div className="grid grid-cols-2 gap-2 text-sm mb-2">
                <span>Created: {formatDate(bot.createdAt)}</span>
                <span>Creator ID: {bot.userId || 0}</span>
                <span>Price: {formatCurrency(bot.subscriptionPrice || 0)}</span>
                <span>Profit/Loss: {bot.profitLoss || 0}%</span>
                <span>Trades: {bot.trades || 0}</span>
              </div>
              <div className="flex-grow"></div>
            </div>
            <div className="flex flex-wrap gap-2 mt-4">
              <BotControls
                bot={bot}
                showDeleteButton={true}
                showProtectionToggle={isAdmin}
                onProtectionToggle={(updatedBot) => {
                  // The updated bot comes back from the API response
                  console.log('Protection status updated for bot:', updatedBot);
                }}
              />
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm">View Details</Button>
                </DialogTrigger>
                <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
                  <DialogHeader className="pb-3">
                    <DialogTitle className="text-lg">Bot Details - {bot.name}</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label className="text-xs text-muted-foreground">ID</Label>
                        <div className="text-sm font-medium">{bot.id}</div>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Creator ID</Label>
                        <div className="text-sm font-medium">{bot.userId || 0}</div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label className="text-xs text-muted-foreground">Strategy</Label>
                        <div className="text-sm font-medium">{bot.strategy}</div>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Pair</Label>
                        <div className="text-sm font-medium">{bot.config?.pair || 'N/A'}</div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label className="text-xs text-muted-foreground">Interval</Label>
                        <div className="text-sm font-medium">{bot.config?.interval || 'N/A'}</div>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Price</Label>
                        <div className="text-sm font-medium">{formatCurrency(bot.subscriptionPrice || 0)}</div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label className="text-xs text-muted-foreground">Status</Label>
                        <Badge variant={bot.active ? "default" : "secondary"} className="text-xs w-fit">
                          {bot.active ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Published</Label>
                        <Badge variant={bot.isPublished ? "default" : "secondary"} className="text-xs w-fit">
                          {bot.isPublished ? 'Yes' : 'No'}
                        </Badge>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label className="text-xs text-muted-foreground">Protected</Label>
                        <Badge variant={(bot.isProtected || bot.isPublished) ? "default" : "secondary"} className="text-xs w-fit">
                          {(bot.isProtected || bot.isPublished) ? 'Yes' : 'No'}
                        </Badge>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Webhook Key</Label>
                        <div className="text-xs font-mono">{bot.webhookKey ? bot.webhookKey.substring(0, 8) + '...' : 'None'}</div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label className="text-xs text-muted-foreground">Created</Label>
                        <div className="text-xs">{formatDate(bot.createdAt)}</div>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">P&L</Label>
                        <div className="text-sm font-medium">{bot.profitLoss}%</div>
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Config</Label>
                      <pre className="p-2 bg-muted rounded text-xs font-mono overflow-auto max-h-24 border">
                        {JSON.stringify(bot.config, null, 2)}
                      </pre>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}