import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useBotPublishing } from "@/hooks/use-bot-publishing";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Bot } from "./types";
import { Loader2 } from "lucide-react";
import { BotCreatorEarningsDisclosure } from "@/components/bot-creator-earnings-disclosure";

// Define the schema for bot publishing
const publishBotSchema = z.object({
  description: z.string().min(10, "Description must be at least 10 characters").max(500, "Description must be less than 500 characters"),
  metrics: z.object({
    datesTested: z.string().optional(),
    netProfit: z.string().optional(),
    bnhReturn: z.string().optional(),
    botBnhRatio: z.string().optional(),
    totalTrades: z.string().optional(),
    profitFactor: z.string().optional(),
    profitableTrades: z.string().optional(),
    sortinoRatio: z.string().optional(),
    avgWinningTrade: z.string().optional(),
    avgLosingTrade: z.string().optional(),
    avgPnL: z.string().optional(),
    winRate: z.string().optional(),
    maxDrawdown: z.string().optional(),
    averageWin: z.string().optional(),
    averageLoss: z.string().optional(),
    sharpeRatio: z.string().optional(),
    recoveryFactor: z.string().optional(),
  }).optional(),
  // Always set to free by default
  pricingType: z.literal("free"),
  subscriptionPrice: z.literal(0),
});

type PublishBotFormValues = z.infer<typeof publishBotSchema>;

interface PublishBotDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bot: Bot | null;
}

export function PublishBotDialog({ open, onOpenChange, bot }: PublishBotDialogProps) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("details");
  const [showEarningsDisclosure, setShowEarningsDisclosure] = useState(false);
  const { publishBot, isPublishing } = useBotPublishing();

  // Initialize the form with default values
  const form = useForm<PublishBotFormValues>({
    resolver: zodResolver(publishBotSchema),
    defaultValues: {
      description: bot?.description || "",
      metrics: {
        datesTested: "",
        netProfit: "",
        bnhReturn: "",
        botBnhRatio: "",
        totalTrades: "",
        profitFactor: "",
        profitableTrades: "",
        sortinoRatio: "",
        avgWinningTrade: "",
        avgLosingTrade: "",
        avgPnL: "",
        winRate: "",
        maxDrawdown: "",
        averageWin: "",
        averageLoss: "",
        sharpeRatio: "",
        recoveryFactor: "",
      },
      pricingType: "free",
      subscriptionPrice: 0,
    }
  });

  // Handle form submission - show earnings disclosure first
  const onSubmit = async (values: PublishBotFormValues) => {
    if (!bot) {
      toast({
        title: "Error",
        description: "No bot selected for publishing",
        variant: "destructive",
      });
      return;
    }

    // Show earnings disclosure before proceeding
    setShowEarningsDisclosure(true);
  };

  // Handle earnings disclosure acceptance
  const handleEarningsDisclosureAccept = async () => {
    setShowEarningsDisclosure(false);
    
    const values = form.getValues();
    
    try {
      // Convert string metrics to numbers where appropriate
      const processedMetrics = Object.entries(values.metrics || {}).reduce((acc, [key, value]) => {
        if (value === "") return acc;
        
        // Try to convert to number if possible
        const numValue = Number(value);
        acc[key] = isNaN(numValue) ? value : numValue;
        return acc;
      }, {} as Record<string, string | number>);

      // Publish the bot with enhanced data
      publishBot(
        {
          botId: bot.id,
          pricingType: "free",
          subscriptionPrice: 0,
          description: values.description,
          metrics: processedMetrics,
        },
        {
          onSuccess: () => {
            toast({
              title: "Bot Published",
              description: "Your bot has been published to the marketplace with 80% revenue sharing",
            });
            onOpenChange(false);
          },
          onError: (error) => {
            toast({
              title: "Publication Failed",
              description: error.message || "There was an error publishing your bot",
              variant: "destructive",
            });
          },
        }
      );
    } catch (error) {
      console.error("Error publishing bot:", error);
      toast({
        title: "Publication Failed",
        description: "There was an error processing your bot metrics",
        variant: "destructive",
      });
    }
  };

  // Handle earnings disclosure rejection
  const handleEarningsDisclosureReject = () => {
    setShowEarningsDisclosure(false);
    toast({
      title: "Publishing Cancelled",
      description: "You must accept the earnings disclosure to publish your bot",
      variant: "destructive",
    });
  };

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Publish Bot to Marketplace</DialogTitle>
          <DialogDescription>
            Provide information about your bot for others to see in the marketplace.
            All bots are published as free by default.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <Tabs defaultValue="details" value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid grid-cols-2">
                <TabsTrigger value="details">Bot Details</TabsTrigger>
                <TabsTrigger value="metrics">Performance Metrics</TabsTrigger>
              </TabsList>

              <TabsContent value="details" className="space-y-4 pt-4">
                <div className="space-y-4">
                  <div className="bg-muted/40 p-4 rounded-md">
                    <h3 className="font-medium mb-2">Bot Information</h3>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <span className="text-muted-foreground">Name:</span>
                        <span className="ml-2 font-medium">{bot?.name}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Strategy:</span>
                        <span className="ml-2 font-medium capitalize">{bot?.strategy}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Trading Pair:</span>
                        <span className="ml-2 font-medium">{bot?.config?.pair}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Timeframe:</span>
                        <span className="ml-2 font-medium">{bot?.config?.interval}</span>
                      </div>
                    </div>
                  </div>

                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Bot Description</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Describe your trading strategy, its goals, and how it works..."
                            className="resize-none h-32"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          Provide a clear description of your bot's strategy and what makes it unique.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="flex justify-between pt-2">
                  <Button variant="outline" onClick={() => onOpenChange(false)}>
                    Cancel
                  </Button>
                  <Button type="button" onClick={() => setActiveTab("metrics")}>
                    Next: Performance Metrics
                  </Button>
                </div>
              </TabsContent>

              <TabsContent value="metrics" className="space-y-4 pt-4">
                <div className="space-y-4">
                  <div className="bg-blue-50 dark:bg-blue-950/20 p-4 rounded-md border border-blue-200 dark:border-blue-800">
                    <h3 className="text-blue-700 dark:text-blue-400 font-medium mb-2">Performance Metrics</h3>
                    <p className="text-sm text-muted-foreground">
                      Enter your bot's performance metrics to help traders evaluate your strategy.
                      These metrics should be based on actual backtesting results.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="metrics.datesTested"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Testing Period</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g., Jan 2023 - Apr 2023" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="metrics.netProfit"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Net Profit (%)</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g., 15.7" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="metrics.bnhReturn"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Buy & Hold Return (%)</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g., 8.2" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="metrics.botBnhRatio"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Bot/BnH Ratio</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g., 1.92" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="metrics.totalTrades"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Total Trades</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g., 42" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="metrics.winRate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Win Rate (%)</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g., 68.5" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="metrics.profitFactor"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Profit Factor</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g., 1.75" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="metrics.maxDrawdown"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Max Drawdown (%)</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g., 12.4" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="metrics.averageWin"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Average Win (%)</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g., 2.8" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="metrics.averageLoss"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Average Loss (%)</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g., -1.5" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="metrics.sharpeRatio"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Sharpe Ratio</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g., 1.2" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="metrics.sortinoRatio"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Sortino Ratio</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g., 1.8" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                <DialogFooter className="flex justify-between">
                  <Button type="button" variant="outline" onClick={() => setActiveTab("details")}>
                    Back
                  </Button>
                  <Button type="submit" disabled={isPublishing}>
                    {isPublishing ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Publishing...
                      </>
                    ) : (
                      "Publish Bot"
                    )}
                  </Button>
                </DialogFooter>
              </TabsContent>
            </Tabs>
          </form>
        </Form>
      </DialogContent>
    </Dialog>

    {/* Bot Creator Earnings Disclosure Modal */}
    <BotCreatorEarningsDisclosure
      open={showEarningsDisclosure}
      onOpenChange={setShowEarningsDisclosure}
      onAccept={handleEarningsDisclosureAccept}
      onReject={handleEarningsDisclosureReject}
    />
    </>
  );
}