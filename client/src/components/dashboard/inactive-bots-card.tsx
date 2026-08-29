import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bot, Rocket, AlertCircle, ExternalLink } from "lucide-react";
import type { Bot as BotType } from "./types";
import { CopyBotDialog } from "./copy-bot-dialog";
import { useState } from "react";
import { useBotManagement } from "@/hooks/use-bot-management";

export function InactiveBotsCard() {
  const [selectedBotForCopy, setSelectedBotForCopy] = useState<BotType | null>(null);
  const [copyDialogOpen, setCopyDialogOpen] = useState(false);
  const { bots: allBots, isLoading: botsLoading } = useBotManagement();

  // Filter for inactive strategies - exclude marketplace copies, prioritize disconnected bots
  const inactiveBots = (allBots || [])
    .filter((bot: any) => 
      (!bot.config?.apiKey || !bot.config?.exchange) && // No active API connection
      !bot.isCopied // Exclude marketplace copies - they stay in marketplace
    )
    .sort((a: any, b: any) => {
      // Priority: disconnected (had API keys) > never connected
      const aHadConnection = a.config?.apiKey && !a.config?.exchange; // Had keys but no active exchange
      const bHadConnection = b.config?.apiKey && !b.config?.exchange;
      
      if (aHadConnection && !bHadConnection) return -1; // a goes first (higher priority)
      if (!aHadConnection && bHadConnection) return 1;  // b goes first
      return 0; // same priority, maintain order
    });

  const handleLaunchBot = (bot: BotType) => {
    setSelectedBotForCopy(bot);
    setCopyDialogOpen(true);
  };

  if (botsLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bot className="h-5 w-5" />
            Inactive Strategies
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-20">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-gray-500" />
            Inactive Strategies
            <Badge variant="secondary">{inactiveBots.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {inactiveBots.length === 0 ? (
            <div className="text-center py-8">
              <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">No Inactive Strategies</h3>
              <p className="text-muted-foreground">
                Create strategies in the Strategy Creator to see them here. Then launch them for live trading.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {inactiveBots.map((bot) => (
                <div key={bot.id} className="border rounded-lg p-4 hover:shadow-sm transition-shadow">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-medium">{bot.name}</h4>
                        {bot.isPublished ? (
                          <Badge variant="outline" className="text-xs">
                            <ExternalLink className="h-3 w-3 mr-1" />
                            Marketplace
                          </Badge>
                        ) : (
                          <Badge variant="default" className="text-xs">
                            Personal
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Strategy: {bot.strategy} | Pair: {bot.config?.pair || 'Not set'}
                      </p>
                      <div className="flex gap-2 mt-2">
                        <Badge variant="outline">Webhook Ready</Badge>
                        {bot.config?.apiKey && !bot.config?.exchange ? (
                          <Badge variant="destructive">Disconnected</Badge>
                        ) : (
                          <Badge variant="secondary">Never Connected</Badge>
                        )}
                      </div>
                    </div>
                    <Button
                      onClick={() => handleLaunchBot(bot)}
                      size="sm"
                      className="flex items-center gap-2"
                    >
                      <Rocket className="h-4 w-4" />
                      Launch
                    </Button>
                  </div>
                </div>
              ))}
              
              <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-950/20 rounded-lg border border-blue-200 dark:border-blue-800">
                <div className="flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5" />
                  <div>
                    <h4 className="font-medium text-blue-900 dark:text-blue-100">Your Personal Strategies</h4>
                    <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                      These are strategies you created. Click "Launch" to connect API keys and start live trading. 
                      Marketplace bots remain in the Marketplace tab until launched.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <CopyBotDialog
        open={copyDialogOpen}
        onOpenChange={setCopyDialogOpen}
        bot={selectedBotForCopy}
        isLaunchMode={true}
      />
    </>
  );
}