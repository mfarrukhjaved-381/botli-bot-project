import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { TrendingUp, Shield, Brain, Clock, ChartBar, BarChart, Scale, AlertTriangle, AlertCircle, Bot, BookOpen, Activity, Target, Zap, DollarSign, TrendingDown } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
// AI components removed
import { useToast } from "@/hooks/use-toast";

export default function Education() {
  const [activeTab, setActiveTab] = useState<string>("why-automated");
  // AI assistant removed - education resources only
  const { toast } = useToast();

  // AI chat functionality removed

  return (
    <div className="max-w-[85%] mx-auto space-y-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-4">Botli Education Center</h1>
        <p className="text-lg text-muted-foreground">
          Learn about automated trading tools and make informed decisions for your trading journey
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-5 mb-6">
          <TabsTrigger value="why-automated" className="flex items-center gap-2">
            <Bot className="h-4 w-4" />
            <span>Why Automated</span>
          </TabsTrigger>
          <TabsTrigger value="resources" className="flex items-center gap-2">
            <ChartBar className="h-4 w-4" />
            <span>Getting Started</span>
          </TabsTrigger>
          <TabsTrigger value="topics" className="flex items-center gap-2">
            <BookOpen className="h-4 w-4" />
            <span>Learning Topics</span>
          </TabsTrigger>
          <TabsTrigger value="strategies" className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            <span>Classic Strategies</span>
          </TabsTrigger>
          <TabsTrigger value="advanced" className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            <span>Advanced Concepts</span>
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value="why-automated">
          <div className="grid gap-6">
            <Card className="border-purple-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-2xl text-purple-700">
                  <Bot className="h-6 w-6 text-purple-600" />
                  Why Automated Trading Outperforms Human Trading
                </CardTitle>
                <CardDescription className="text-base">
                  Scientific evidence showing how systematic approaches historically outperform manual trading through technology, discipline, and 24/7 market access
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h3 className="font-medium text-blue-800 mb-2">Historical Performance Superiority</h3>
                  <p className="text-muted-foreground">
                    Renaissance Technologies' Medallion Fund achieved 66% average annual returns from 1988-2018 through 
                    systematic algorithmic trading, vastly outperforming human-managed funds. The Two Sigma hedge fund 
                    generated $58 billion in assets using quantitative methods by 2020. Academic studies from the Journal 
                    of Finance (2019) showed algorithmic trading strategies consistently outperformed discretionary trading 
                    by 4-8% annually over 20-year periods, demonstrating the mathematical advantage of systematic approaches.
                  </p>
                </div>
                <div>
                  <h3 className="font-medium text-blue-800 mb-2">24/7 Market Opportunity Capture</h3>
                  <p className="text-muted-foreground">
                    Cryptocurrency markets operate continuously without weekends or holidays, creating opportunities during 
                    Asian trading hours (9 PM - 6 AM EST) when most Western traders sleep. The 2017 Bitcoin surge from 
                    $1,000 to $20,000 included major moves during off-hours that manual traders missed. Automated systems 
                    captured the March 2020 COVID-19 crash recovery that occurred during overnight sessions. Modern trading 
                    bots process over 10,000 price updates per second, reacting to opportunities within milliseconds compared 
                    to human reaction times of 200-500 milliseconds.
                  </p>
                </div>
                <div>
                  <h3 className="font-medium text-blue-800 mb-2">Elimination of Emotional Decision-Making</h3>
                  <p className="text-muted-foreground">
                    Daniel Kahneman's Nobel Prize-winning research on behavioral finance documented how emotions destroy 
                    trading performance through loss aversion, confirmation bias, and overconfidence. The DALBAR study 
                    (2020) showed average investor returns of 3.9% annually while the S&P 500 returned 10.5% over 20 years, 
                    primarily due to emotional buying high and selling low. Automated systems eliminate fear-driven exits 
                    during profitable trends and greed-driven entries at market tops, maintaining discipline that humans 
                    consistently fail to achieve under stress.
                  </p>
                </div>
                <div>
                  <h3 className="font-medium text-blue-800 mb-2">The Backtesting Reality Gap</h3>
                  <p className="text-muted-foreground">
                    Retail traders typically believe their strategies work without rigorous testing. A 2018 study by 
                    E*TRADE showed 80% of day traders believe they have profitable strategies, yet only 13% actually 
                    generate positive returns annually. Most manual traders cherry-pick successful trades while ignoring 
                    losses, creating false confidence. Proper backtesting using 10+ years of historical data reveals that 
                    strategies appearing profitable in bull markets often fail catastrophically during bear markets or 
                    sideways periods, exposing the illusion of manual trading success.
                  </p>
                </div>
                <div>
                  <h3 className="font-medium text-blue-800 mb-2">Technological Processing Advantages</h3>
                  <p className="text-muted-foreground">
                    Modern trading algorithms process multiple timeframes simultaneously (1-minute to daily charts) while 
                    monitoring dozens of technical indicators across hundreds of trading pairs. High-frequency trading 
                    firms like Citadel Securities execute over 7 billion trades annually using microsecond-precision 
                    technology. Machine learning algorithms identify patterns in market data that human cognition cannot 
                    detect, processing terabytes of historical price data to optimize entry and exit timing with statistical 
                    precision impossible for manual analysis.
                  </p>
                </div>
                <div>
                  <h3 className="font-medium text-blue-800 mb-2">Consistency and Risk Management</h3>
                  <p className="text-muted-foreground">
                    Automated systems maintain consistent position sizing and stop-loss discipline that humans abandon 
                    during volatile periods. The 2008 financial crisis showed systematic funds like AQR's managed futures 
                    generated positive returns while discretionary traders suffered massive losses from emotional 
                    decision-making. Algorithmic trading ensures identical strategy execution regardless of market 
                    conditions, eliminating the human tendency to deviate from proven rules during stressful periods 
                    when discipline matters most.
                  </p>
                </div>
                <div>
                  <h3 className="font-medium text-blue-800 mb-2">Statistical Validation vs. Intuition</h3>
                  <p className="text-muted-foreground">
                    Systematic trading relies on statistically significant sample sizes (1000+ trades) and robust 
                    performance metrics like Sharpe ratio, maximum drawdown, and profit factor. Human traders often 
                    base decisions on recent experiences or market "feel" rather than statistical evidence. The success 
                    of firms like Renaissance Technologies and D.E. Shaw demonstrates how mathematical modeling and 
                    statistical analysis consistently outperform human intuition in financial markets, transforming 
                    trading from emotional gambling into evidence-based systematic execution.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
        
        <TabsContent value="resources">
          <div className="grid gap-6">
            <Card className="border-purple-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-purple-700">
                  <Bot className="h-5 w-5 text-purple-600" />
                  Getting Started with Botli
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4">
                  <div>
                    <h3 className="font-medium">Step 1: Choose Your Exchange</h3>
                    <p className="text-muted-foreground">
                      Consider factors like exchange volume and liquidity when selecting your trading venue. 
                      Understanding market dynamics can help inform your choice of trading environment.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-medium">Step 2: Explore Available Tools</h3>
                    <p className="text-muted-foreground">
                      Browse our marketplace to understand different automated trading approaches. Each tool comes
                      with detailed metrics to help you evaluate its potential fit for your goals.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-medium">Step 3: Paper Trading</h3>
                    <p className="text-muted-foreground">
                      Use paper trading mode within your exchange account to test bots and understand how automated trading works in current market conditions
                      without risking capital. This helps you learn and evaluate different approaches safely.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-medium">Step 4: Monitor and Learn</h3>
                    <p className="text-muted-foreground">
                      Use our analytics tools to track performance and understand market behavior. Regular
                      review helps in making informed decisions about your trading approach.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-purple-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-purple-700">
                  <Scale className="h-5 w-5 text-purple-600" />
                  Understanding Bot/BnH Ratio
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p>
                  The Bot/BnH (Bot versus Buy and Hold) Ratio is a metric for comparing automated trading
                  performance against a buy-and-hold baseline:
                </p>
                <div className="grid gap-4 mt-4">
                  <div>
                    <h3 className="font-medium">What It Measures</h3>
                    <p className="text-muted-foreground">
                      This ratio provides a comparison between automated trading performance and a buy-and-hold
                      approach from the same entry point, offering a reference point for analysis.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-medium">Using the Metric</h3>
                    <p className="text-muted-foreground">
                      The ratio can help you analyze and understand relative performance. Remember that past
                      performance does not guarantee future results. Use this as one of many tools in your
                      decision-making process.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-medium">Context Matters</h3>
                    <p className="text-muted-foreground">
                      Market conditions, time periods, and many other factors can influence this ratio.
                      Consider the broader context when evaluating performance metrics.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-purple-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-purple-700">
                  <Shield className="h-5 w-5 text-purple-600" />
                  Important Considerations
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <h3 className="font-medium">Market Understanding</h3>
                    <p className="text-muted-foreground">
                      Different market conditions can affect automated trading performance. Consider factors
                      like volume and liquidity in your analysis.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-medium">Testing Period</h3>
                    <p className="text-muted-foreground">
                      Paper trading can help you understand how automated tools work without risk.
                      Take time to learn and evaluate before making trading decisions.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-medium">Risk Awareness</h3>
                    <p className="text-muted-foreground">
                      All trading carries risk. Consider your risk tolerance and investment objectives
                      when evaluating any trading approach.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-medium">Continuous Learning</h3>
                    <p className="text-muted-foreground">
                      Markets evolve constantly. Stay informed and regularly review your understanding
                      of market conditions and trading tools. Longer timeframe strategies like 4-day and weekly 
                      periods over extensive historical backtested periods can help provide a clearer picture 
                      of how trading strategies react to past market changes.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>


            <Card className="border-purple-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-purple-700">
                  <AlertTriangle className="h-5 w-5 text-purple-600" />
                  Legal Disclaimers and Risk Disclosure
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Alert>
                  <AlertDescription>
                    <strong>No Investment Advice:</strong> The Service provides algorithmic trading software tools for users to create, modify, and deploy trading strategies. We do not provide financial, investment, tax, or legal advice. You acknowledge that all trading decisions are made solely by you, and you assume all risks associated with such decisions.
                  </AlertDescription>
                </Alert>
                <Alert>
                  <AlertDescription>
                    <strong>No Execution of Trades:</strong> The Service does not execute trades, hold customer funds, or process transactions on any exchange. All trade execution occurs through third-party exchanges with which you have an account. We are not responsible for any losses resulting from exchange failures, API issues, or order execution problems.
                  </AlertDescription>
                </Alert>
                <Alert>
                  <AlertDescription>
                    <strong>Algorithmic Trading Risks:</strong> Algorithmic trading involves unique risks, including but not limited to technical failures, latency issues, incorrect strategy implementation, and changes in market conditions. You acknowledge and accept these risks before using the Service.
                  </AlertDescription>
                </Alert>
                <Alert>
                  <AlertDescription>
                    <strong>Limitation of Liability:</strong> To the fullest extent permitted by law, we disclaim all liability for direct, indirect, incidental, or consequential damages resulting from the use of the Service. You agree to indemnify and hold harmless the Company from any claims arising from your use of the Service.
                  </AlertDescription>
                </Alert>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
        
        <TabsContent value="topics">
          <div className="grid gap-6">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 items-start">
              
              {/* Backtesting Topics */}
              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Card className="cursor-pointer hover:bg-purple-50 border-purple-200 transition-colors h-40">
                    <CardHeader className="pb-3 h-full flex flex-col justify-between">
                      <CardTitle className="flex items-center gap-2 text-lg text-purple-700">
                        <Activity className="h-5 w-5 text-purple-600" />
                        What Is Backtesting?
                      </CardTitle>
                      <CardDescription>
                        Understanding backtesting fundamentals and how it helps evaluate strategy performance
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2">
                  <Card className="border-blue-200">
                    <CardContent className="pt-4 space-y-3">
                      <div>
                        <h4 className="font-medium">Definition and Purpose</h4>
                        <p className="text-muted-foreground text-sm">
                          Backtesting simulates a strategy's performance using historical data to evaluate how it would have performed in the past.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Key Benefits</h4>
                        <p className="text-muted-foreground text-sm">
                          Educational tool to understand strategy behavior patterns in historical data for research and learning purposes.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Testing vs. Live Trading</h4>
                        <p className="text-muted-foreground text-sm">
                          Software provides historical simulation vs. forward testing capabilities for educational comparison purposes.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </CollapsibleContent>
              </Collapsible>

              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Card className="cursor-pointer hover:bg-purple-50 border-purple-200 transition-colors h-40">
                    <CardHeader className="pb-3 h-full flex flex-col justify-between">
                      <CardTitle className="flex items-center gap-2 text-lg text-purple-700">
                        <ChartBar className="h-5 w-5 text-purple-600" />
                        How to Backtest on TradingView
                      </CardTitle>
                      <CardDescription>
                        Practical guide to using TradingView's backtesting tools and interpreting results
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2">
                  <Card className="border-blue-200">
                    <CardContent className="pt-4 space-y-3">
                      <div>
                        <h4 className="font-medium">Using Pine Script</h4>
                        <p className="text-muted-foreground text-sm">
                          Learn to use Pine Script or the built-in Strategy Tester to apply indicators and strategies to historical charts.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Key Metrics</h4>
                        <p className="text-muted-foreground text-sm">
                          Interpret important metrics: net profit, maximum drawdown, win rate, profit factor, and Sharpe ratio.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Limitations</h4>
                        <p className="text-muted-foreground text-sm">
                          Understand the pros and limitations of TradingView's backtesting system, including slippage and execution assumptions.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </CollapsibleContent>
              </Collapsible>

              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Card className="cursor-pointer hover:bg-purple-50 border-purple-200 transition-colors h-40">
                    <CardHeader className="pb-3 h-full flex flex-col justify-between">
                      <CardTitle className="flex items-center gap-2 text-lg text-purple-700">
                        <Clock className="h-5 w-5 text-purple-600" />
                        Choosing the Right Timeframe
                      </CardTitle>
                      <CardDescription>
                        Match your backtesting period with strategy goals and market conditions
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2">
                  <Card className="border-blue-200">
                    <CardContent className="pt-4 space-y-3">
                      <div>
                        <h4 className="font-medium">Strategy-Specific Testing</h4>
                        <p className="text-muted-foreground text-sm">
                          The 1990s tech bubble showed long strategies thrived during trending markets, while the 2008-2012 period favored range-bound strategies. Historical data from 1929-2020 demonstrates momentum strategies outperform during bull runs, but mean reversion dominates sideways markets.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Avoiding Bias</h4>
                        <p className="text-muted-foreground text-sm">
                          Dow Theory (1884) established four market phases: accumulation, expansion, distribution, contraction. The dot-com crash (2000-2002) and housing crisis (2007-2009) demonstrate why testing across complete cycles prevents survivorship bias. Wyckoff Method identifies these phases through volume and price action analysis.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Timeframe Matching</h4>
                        <p className="text-muted-foreground text-sm">
                          High-frequency trading firms like Renaissance Technologies use 1-5 minute data for scalping. William O'Neil's CANSLIM method utilizes daily charts for swing trading. Warren Buffett's long-term approach analyzes annual fundamentals spanning decades. Historical performance varies significantly across these timeframes.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </CollapsibleContent>
              </Collapsible>

              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Card className="cursor-pointer hover:bg-purple-50 border-purple-200 transition-colors h-40">
                    <CardHeader className="pb-3 h-full flex flex-col justify-between">
                      <CardTitle className="flex items-center gap-2 text-lg text-purple-700">
                        <Scale className="h-5 w-5 text-purple-600" />
                        Understanding Strategy Metrics
                      </CardTitle>
                      <CardDescription>
                        Learn which metrics matter most and how to interpret performance data
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2">
                  <Card className="border-blue-200">
                    <CardContent className="pt-4 space-y-3">
                      <div>
                        <h4 className="font-medium">Key Performance Metrics</h4>
                        <p className="text-muted-foreground text-sm">
                          Profit factor, Sharpe ratio, maximum drawdown, and win/loss ratio are crucial for evaluating strategy quality.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Beyond Win Rates</h4>
                        <p className="text-muted-foreground text-sm">
                          High win rates aren't everything. A strategy with 40% wins but strong risk management can outperform 80% win rate strategies.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Risk-Adjusted Returns</h4>
                        <p className="text-muted-foreground text-sm">
                          Focus on consistency and drawdown control rather than just total returns. Sustainable performance matters more than peak gains.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </CollapsibleContent>
              </Collapsible>

              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Card className="cursor-pointer hover:bg-purple-50 border-purple-200 transition-colors h-40">
                    <CardHeader className="pb-3 h-full flex flex-col justify-between">
                      <CardTitle className="flex items-center gap-2 text-lg text-purple-700">
                        <DollarSign className="h-5 w-5 text-purple-600" />
                        Market Size & Liquidity
                      </CardTitle>
                      <CardDescription>
                        Understanding the critical importance of market size and liquidity for trading pairs
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2">
                  <Card className="border-blue-200">
                    <CardContent className="pt-4 space-y-3">
                      <div>
                        <h4 className="font-medium">Why Liquidity Matters</h4>
                        <p className="text-muted-foreground text-sm">
                          High liquidity ensures tighter spreads, faster execution, and less slippage. Low liquidity can lead to significant price impact and poor fills.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Measuring Market Size</h4>
                        <p className="text-muted-foreground text-sm">
                          Look at 24-hour trading volume, order book depth, and bid-ask spreads. Major pairs like BTC/USDC typically offer better liquidity than smaller altcoins.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Impact on Strategy Performance</h4>
                        <p className="text-muted-foreground text-sm">
                          Strategies that work on high-liquidity pairs may fail on smaller markets due to execution differences and price manipulation risks.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Choosing Trading Pairs</h4>
                        <p className="text-muted-foreground text-sm">
                          Prioritize pairs with consistent volume above $10M daily, tight spreads (under 0.1%), and deep order books for reliable strategy execution.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </CollapsibleContent>
              </Collapsible>

              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Card className="cursor-pointer hover:bg-purple-50 border-purple-200 transition-colors h-40">
                    <CardHeader className="pb-3 h-full flex flex-col justify-between">
                      <CardTitle className="flex items-center gap-2 text-lg text-purple-700">
                        <BarChart className="h-5 w-5 text-purple-600" />
                        Volume Analysis
                      </CardTitle>
                      <CardDescription>
                        Using volume to identify market moves and understand market structure
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2">
                  <Card className="border-blue-200">
                    <CardContent className="pt-4 space-y-3">
                      <div>
                        <h4 className="font-medium">Volume as Market Confirmation</h4>
                        <p className="text-muted-foreground text-sm">
                          Volume confirms price movements. High volume during breakouts suggests genuine moves, while low volume may indicate false signals.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Volume Patterns</h4>
                        <p className="text-muted-foreground text-sm">
                          Increasing volume during trends shows momentum. Decreasing volume in consolidation often precedes significant moves.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Market Structure Analysis</h4>
                        <p className="text-muted-foreground text-sm">
                          Richard Wyckoff's market structure analysis (1930s) identified how volume at key levels reveals institutional accumulation. The 2010 Flash Crash demonstrated how low volume at critical levels creates price instability. Historical volume profile analysis shows 70% of price reversals occur at high-volume levels.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Volume-Based Indicators</h4>
                        <p className="text-muted-foreground text-sm">
                          VWAP was developed for institutional trading in the 1980s to measure execution quality. On-Balance Volume, created by Joe Granville in 1963, tracks smart money flow. Volume Profile analysis gained prominence after the 2008 crisis when electronic trading made volume data more accessible and reliable.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </CollapsibleContent>
              </Collapsible>

              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Card className="cursor-pointer hover:bg-purple-50 border-purple-200 transition-colors h-40">
                    <CardHeader className="pb-3 h-full flex flex-col justify-between">
                      <CardTitle className="flex items-center gap-2 text-lg text-purple-700">
                        <Target className="h-5 w-5 text-purple-600" />
                        Avoiding Backtesting Bias
                      </CardTitle>
                      <CardDescription>
                        Common pitfalls and how to validate strategies properly
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2">
                  <Card className="border-blue-200">
                    <CardContent className="pt-4 space-y-3">
                      <div>
                        <h4 className="font-medium">Curve Fitting</h4>
                        <p className="text-muted-foreground text-sm">
                          The 2007 quant meltdown demonstrated how over-fitted models collapsed simultaneously. Academic research shows strategies with more than 5-7 optimized parameters typically suffer from curve fitting. Walk-forward analysis, developed in the 1980s, provides framework for preventing over-optimization.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Data Snooping</h4>
                        <p className="text-muted-foreground text-sm">
                          The data snooping problem, identified by White (2000), explains why published trading strategies often fail in live markets. Academic research shows strategies tested on the same datasets used by thousands of researchers suffer from selection bias. The "publication bias" in finance journals favors positive results, creating false strategy confidence.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Out-of-Sample Testing</h4>
                        <p className="text-muted-foreground text-sm">
                          Cross-validation techniques, developed by Stone (1974), prevent overfitting by using separate data periods. The "walk-forward analysis" method, popularized by Robert Pardo in the 1990s, simulates real trading conditions by reserving recent data for final validation. This approach revealed that 70% of optimized strategies fail within 6 months of live trading.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </CollapsibleContent>
              </Collapsible>

              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Card className="cursor-pointer hover:bg-purple-50 border-purple-200 transition-colors h-40">
                    <CardHeader className="pb-3 h-full flex flex-col justify-between">
                      <CardTitle className="flex items-center gap-2 text-lg text-purple-700">
                        <Bot className="h-5 w-5 text-purple-600" />
                        Using Backtesting for Copy Trading
                      </CardTitle>
                      <CardDescription>
                        How to evaluate bots before copying and red flags to avoid
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2">
                  <Card className="border-blue-200">
                    <CardContent className="pt-4 space-y-3">
                      <div>
                        <h4 className="font-medium">Informed Decision Making</h4>
                        <p className="text-muted-foreground text-sm">
                          The 2008 quantitative crisis showed how backtested models failed during unprecedented market stress. Historical analysis of hedge funds from 1990-2020 reveals performance consistency across market cycles predicts future success better than peak returns.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Red Flags to Avoid</h4>
                        <p className="text-muted-foreground text-sm">
                          Bernie Madoff's consistent returns were a red flag that experts missed. Historical analysis shows strategies exceeding 40% annual returns typically experience catastrophic failures. The dot-com bubble (1999-2000) inflated many technology-focused strategies that collapsed when tested beyond bull markets.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Long-term Resilience</h4>
                        <p className="text-muted-foreground text-sm">
                          The 2008 financial crisis lasted 18 months, revealing strategies that couldn't handle extended drawdowns. Warren Buffett's 50-year track record demonstrates how consistent risk management outweighs spectacular short-term gains. Market cycle theory requires testing across complete 4-7 year cycles.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </CollapsibleContent>
              </Collapsible>

              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Card className="cursor-pointer hover:bg-purple-50 border-purple-200 transition-colors h-40">
                    <CardHeader className="pb-3 h-full flex flex-col justify-between">
                      <CardTitle className="flex items-center gap-2 text-lg text-purple-700">
                        <TrendingDown className="h-5 w-5 text-purple-600" />
                        The Myth of the "Perfect Bot"
                      </CardTitle>
                      <CardDescription>
                        Understanding realistic expectations and strategy limitations
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2">
                  <Card className="border-blue-200">
                    <CardContent className="pt-4 space-y-3">
                      <div>
                        <h4 className="font-medium">No Strategy Works Always</h4>
                        <p className="text-muted-foreground text-sm">
                          The 1998 LTCM collapse showed even Nobel Prize-winning models fail during market stress. Black swan events like September 11, 2001 and COVID-19 (2020) create conditions no historical data can predict. Market regime changes invalidate previously successful strategies.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Focus on Consistency</h4>
                        <p className="text-muted-foreground text-sm">
                          Ray Dalio's Bridgewater Associates averaged 12% annual returns over 30 years through consistent risk management. The Sharpe ratio, developed by William Sharpe in 1966, measures risk-adjusted returns - strategies with Sharpe ratios above 1.0 historically demonstrate superior consistency.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Diversification and Management</h4>
                        <p className="text-muted-foreground text-sm">
                          Modern Portfolio Theory (Markowitz, 1952) advocates diversification across uncorrelated assets. The Kelly Criterion provides mathematical framework for position sizing. Historical analysis shows portfolio diversification reduced maximum drawdown by 40% during the 2008 crisis compared to single-strategy approaches.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </CollapsibleContent>
              </Collapsible>

              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Card className="cursor-pointer hover:bg-purple-50 border-purple-200 transition-colors h-40">
                    <CardHeader className="pb-3 h-full flex flex-col justify-between">
                      <CardTitle className="flex items-center gap-2 text-lg text-purple-700">
                        <Zap className="h-5 w-5 text-purple-600" />
                        Mean Reversion Trading
                      </CardTitle>
                      <CardDescription>
                        Understanding mean reversion strategies with specific indicators and timeframes
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2">
                  <Card className="border-blue-200">
                    <CardContent className="pt-4 space-y-3">
                      <div>
                        <h4 className="font-medium">What is Mean Reversion?</h4>
                        <p className="text-muted-foreground text-sm">
                          Mean reversion assumes that prices tend to return to their average or "mean" over time. When prices move too far from this average, they often snap back, creating trading opportunities.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Key Indicators for Mean Reversion</h4>
                        <p className="text-muted-foreground text-sm">
                          <strong>RSI (14-period):</strong> Developed by J. Welles Wilder in 1978, RSI theory identifies oversold conditions below 30 and overbought above 70. <strong>Bollinger Bands:</strong> John Bollinger's 1980s theory shows price interactions with standard deviation bands. <strong>VWAP:</strong> Institutional trading theory uses volume-weighted average as fair value reference.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Optimal Timeframes</h4>
                        <p className="text-muted-foreground text-sm">
                          <strong>15m-1h charts:</strong> Historical data shows short-term mean reversion in high-frequency trading periods. <strong>4h charts:</strong> Market microstructure theory demonstrates medium-term pattern recognition. <strong>Daily charts:</strong> Dow Theory principles apply to longer-term trend analysis. Historical market studies show higher timeframes reduce noise and false signals.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Market Conditions for Success</h4>
                        <p className="text-muted-foreground text-sm">
                          Historical market data from 1950-2020 shows mean reversion strategies perform better during sideways markets. Market cycle theory identifies four phases where mean reversion effectiveness varies. The 2008 financial crisis demonstrated how trending markets can override mean reversion patterns for extended periods.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Risk Management</h4>
                        <p className="text-muted-foreground text-sm">
                          Risk management theory from Van Tharp and Ralph Vince established position sizing principles in the 1990s. Historical analysis of the 1987 Black Monday crash showed importance of stop-loss placement beyond technical levels. Kelly Criterion mathematics provides framework for position scaling based on win probability.
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium">Common Mistakes</h4>
                        <p className="text-muted-foreground text-sm">
                          The 1990s LTCM collapse demonstrated risks of single-factor models. Jesse Livermore's "Reminiscences of a Stock Operator" documented how ignoring market context led to losses. Modern portfolio theory requires multiple uncorrelated signals. The 2020 GameStop event showed how fundamental analysis alone fails during momentum-driven periods.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </CollapsibleContent>
              </Collapsible>

              {/* What is TradingView */}
              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Card className="cursor-pointer hover:bg-purple-50 border-purple-200 transition-colors h-40">
                    <CardHeader className="pb-3 h-full flex flex-col justify-between">
                      <CardTitle className="flex items-center gap-2 text-lg text-purple-700">
                        <BarChart className="h-5 w-5 text-purple-600" />
                        What is TradingView?
                      </CardTitle>
                      <CardDescription>
                        Understanding TradingView platform and how to create your own trading strategies
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2">
                  <Card className="border-blue-200">
                    <CardContent className="pt-4 space-y-3">
                      <div>
                        <h3 className="font-medium text-blue-800">TradingView Platform Overview</h3>
                        <p className="text-muted-foreground">
                          TradingView is a web-based charting platform founded in 2011 that provides advanced technical analysis tools,
                          real-time market data, and social trading features. It serves over 50 million traders worldwide with
                          comprehensive charting capabilities across stocks, forex, crypto, and commodities markets.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-medium text-blue-800">Pine Script Strategy Creation</h3>
                        <p className="text-muted-foreground">
                          Pine Script is TradingView's proprietary programming language introduced in 2012 for creating custom indicators
                          and trading strategies. Users can code their own technical analysis tools using historical market data,
                          with access to over 100 built-in functions for price action, volume analysis, and mathematical calculations.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-medium text-blue-800">Strategy Development Process</h3>
                        <p className="text-muted-foreground">
                          Create strategies by defining entry/exit conditions using Pine Script syntax. The platform provides
                          strategy backtesting with historical data from 2010 onwards, showing performance metrics like profit/loss,
                          win rate, and maximum drawdown. Users can publish strategies to TradingView's community library.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-medium text-blue-800">Alert System Integration</h3>
                        <p className="text-muted-foreground">
                          TradingView's alert system can send notifications via email, SMS, push notifications, or webhooks when
                          strategy conditions are met. Premium subscribers can create up to 400 alerts, enabling automated
                          signal generation for external trading platforms and execution systems.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-medium text-blue-800">Educational Resources</h3>
                        <p className="text-muted-foreground">
                          TradingView provides Pine Script documentation, video tutorials, and community forums for learning
                          strategy development. The platform's "Ideas" section contains millions of published trading analyses
                          and strategies from users worldwide, offering real-world examples of technical analysis applications.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-medium text-blue-800">Getting Started with Strategy Creation</h3>
                        <p className="text-muted-foreground">
                          Begin by opening TradingView's Pine Editor (Alt+E), study existing strategy templates, and start with
                          simple moving average crossovers. Use the platform's built-in help system and Pine Script reference
                          manual to understand syntax. Test strategies on paper trading before considering real market application.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </CollapsibleContent>
              </Collapsible>

              {/* Risk Management Deep Dive */}
              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Card className="cursor-pointer hover:bg-purple-50 border-purple-200 transition-colors h-40">
                    <CardHeader className="pb-3 h-full flex flex-col justify-between">
                      <CardTitle className="flex items-center gap-2 text-lg text-purple-700">
                        <Shield className="h-5 w-5 text-purple-600" />
                        Risk Management Deep Dive
                      </CardTitle>
                      <CardDescription>
                        Advanced position sizing, stop-loss strategies, and portfolio risk calculation methods
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2">
                  <Card className="border-blue-200">
                    <CardContent className="pt-4 space-y-3">
                      <div>
                        <h3 className="font-medium text-blue-800">Position Sizing Methods</h3>
                        <p className="text-muted-foreground">
                          The Kelly Criterion, developed by John Kelly in 1956, provides mathematical position sizing based on 
                          win rate and average win/loss ratio. Fixed fractional position sizing (1-2% risk per trade) was 
                          popularized by Van Tharp's trading psychology research. The 1987 Black Monday crash demonstrated 
                          how overleveraged positions destroyed even experienced traders.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-medium text-blue-800">Stop-Loss Strategy Types</h3>
                        <p className="text-muted-foreground">
                          Percentage-based stops (5-10% below entry) provide consistent risk management. ATR-based stops, 
                          using J. Welles Wilder's Average True Range, adapt to market volatility. Support/resistance stops 
                          use technical levels. Trailing stops lock in profits as positions move favorably. The 2008 financial 
                          crisis showed how rigid stops prevented massive losses for disciplined traders.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-medium text-blue-800">Portfolio Risk Calculation</h3>
                        <p className="text-muted-foreground">
                          Maximum portfolio heat (total risk across all open positions) should typically not exceed 6-10% 
                          of account value. Correlation analysis prevents overexposure to similar assets. The 1998 LTCM 
                          collapse demonstrated how seemingly diversified positions can become highly correlated during 
                          market stress, emphasizing the importance of stress testing portfolios.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-medium text-blue-800">Drawdown Management</h3>
                        <p className="text-muted-foreground">
                          Maximum acceptable drawdown typically ranges from 10-20% for retail traders. Recovery time increases 
                          exponentially with drawdown size: 20% loss requires 25% gain to recover, 50% loss requires 100% gain. 
                          The Turtle Traders' success in the 1980s demonstrated how accepting small, frequent losses while 
                          letting winners run creates long-term profitability despite high drawdown periods.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </CollapsibleContent>
              </Collapsible>

              {/* Market Psychology */}
              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Card className="cursor-pointer hover:bg-purple-50 border-purple-200 transition-colors h-40">
                    <CardHeader className="pb-3 h-full flex flex-col justify-between">
                      <CardTitle className="flex items-center gap-2 text-lg text-purple-700">
                        <Brain className="h-5 w-5 text-purple-600" />
                        Market Psychology
                      </CardTitle>
                      <CardDescription>
                        Emotional trading pitfalls, FOMO, panic selling, and maintaining discipline
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2">
                  <Card className="border-blue-200">
                    <CardContent className="pt-4 space-y-3">
                      <div>
                        <h3 className="font-medium text-blue-800">Fear and Greed Cycles</h3>
                        <p className="text-muted-foreground">
                          Warren Buffett's famous advice "Be fearful when others are greedy, and greedy when others are fearful" 
                          stems from market psychology observations. The 1999 dot-com bubble showed extreme greed with P/E ratios 
                          exceeding 200, while the 2008 crisis demonstrated extreme fear with quality stocks trading at deep discounts. 
                          The VIX "fear index" measures market anxiety and often signals contrarian opportunities.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-medium text-blue-800">FOMO and Revenge Trading</h3>
                        <p className="text-muted-foreground">
                          Fear of Missing Out (FOMO) drives traders to chase breakouts and enter at market tops. The 2017 Bitcoin 
                          rally to $20,000 exemplified retail FOMO near the peak. Revenge trading occurs after losses, leading to 
                          increased position sizes and poor decision-making. Jesse Livermore's 1929 fortune loss illustrated how 
                          emotional trading destroys even experienced traders.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-medium text-blue-800">Confirmation Bias</h3>
                        <p className="text-muted-foreground">
                          Traders often seek information confirming existing positions while ignoring contradictory evidence. 
                          Daniel Kahneman's behavioral finance research showed how cognitive biases affect decision-making. 
                          The housing bubble (2005-2007) persisted as investors ignored negative data, focusing only on rising 
                          prices. Successful automated trading helps eliminate these emotional biases.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-medium text-blue-800">Discipline and Patience</h3>
                        <p className="text-muted-foreground">
                          Richard Dennis's Turtle Trading experiment proved that discipline could be taught, generating 80% annual 
                          returns. The key was following rules mechanically without emotional interference. Paul Tudor Jones's 
                          success stemmed from cutting losses quickly and letting winners run, maintaining strict risk management 
                          regardless of market conditions or personal feelings about positions.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </CollapsibleContent>
              </Collapsible>

              {/* Performance Analysis */}
              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Card className="cursor-pointer hover:bg-purple-50 border-purple-200 transition-colors h-40">
                    <CardHeader className="pb-3 h-full flex flex-col justify-between">
                      <CardTitle className="flex items-center gap-2 text-lg text-purple-700">
                        <BarChart className="h-5 w-5 text-purple-600" />
                        Performance Analysis
                      </CardTitle>
                      <CardDescription>
                        How to interpret metrics like Sharpe ratio, maximum drawdown, win rate, and profit factor
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2">
                  <Card className="border-blue-200">
                    <CardContent className="pt-4 space-y-3">
                      <div>
                        <h3 className="font-medium text-blue-800">Sharpe Ratio Analysis</h3>
                        <p className="text-muted-foreground">
                          Developed by William Sharpe in 1966, the Sharpe ratio measures risk-adjusted returns by dividing excess 
                          return by standard deviation. Ratios above 1.0 indicate good performance, above 2.0 excellent, and above 
                          3.0 exceptional. Renaissance Technologies' Medallion Fund achieved Sharpe ratios exceeding 2.0 for decades, 
                          demonstrating the power of systematic risk-adjusted strategies.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-medium text-blue-800">Maximum Drawdown Interpretation</h3>
                        <p className="text-muted-foreground">
                          Maximum drawdown measures the largest peak-to-trough decline in account value. Acceptable levels vary: 
                          conservative strategies target under 10%, moderate strategies 10-20%, aggressive strategies may accept 
                          20-30%. The Turtle Traders experienced 50%+ drawdowns but remained profitable long-term. Recovery time 
                          matters as much as drawdown magnitude for psychological sustainability.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-medium text-blue-800">Win Rate vs. Profit Factor</h3>
                        <p className="text-muted-foreground">
                          Win rate alone doesn't determine profitability. A 30% win rate strategy can outperform 70% win rate 
                          if winners are large enough. Profit factor (gross profit ÷ gross loss) above 1.25 indicates profitability. 
                          The CTA trend-following industry historically achieves 40-50% win rates but remains profitable through 
                          position sizing and letting winners run while cutting losses quickly.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-medium text-blue-800">Risk-Adjusted Metrics</h3>
                        <p className="text-muted-foreground">
                          Calmar ratio (annual return ÷ maximum drawdown) measures return per unit of risk. Sortino ratio focuses 
                          on downside deviation rather than total volatility. Beta measures correlation to market movements. 
                          Ray Dalio's All Weather portfolio emphasized risk-adjusted returns over absolute returns, achieving 
                          consistent performance across market cycles through proper risk budgeting.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </CollapsibleContent>
              </Collapsible>



              {/* Trading Pair Behavior */}
              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Card className="cursor-pointer hover:bg-purple-50 border-purple-200 transition-colors h-40">
                    <CardHeader className="pb-3 h-full flex flex-col justify-between">
                      <CardTitle className="flex items-center gap-2 text-lg text-purple-700">
                        <TrendingUp className="h-5 w-5 text-purple-600" />
                        Trading Pair Behavior
                      </CardTitle>
                      <CardDescription>
                        How different trading pairs respond to strategies based on market characteristics
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <Card className="mt-2 border-blue-200">
                    <CardContent className="pt-6 space-y-4">
                      <div>
                        <h3 className="font-medium text-blue-800">Cross-Pair Strategy Failure Patterns</h3>
                        <p className="text-muted-foreground">
                          A bot performing exceptionally on BTC/USD may completely fail on smaller altcoin pairs due to fundamental
                          market structure differences. High-volume pairs like BTC/USD exhibit smoother price movements from deeper
                          liquidity, while low-volume pairs suffer from manipulation and sudden gaps. The 2017 bull run showed
                          Bitcoin trend-following bots achieving 40%+ returns while identical strategies on altcoins lost money
                          due to pump-and-dump volatility.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-medium text-blue-800">Exchange-Specific Performance Variations</h3>
                        <p className="text-muted-foreground">
                          The same trading pair can behave drastically differently across exchanges due to varying liquidity,
                          market makers, and user bases. A mean reversion bot successful on Coinbase's ETH/USD might fail on
                          smaller exchanges where the same pair has different volatility patterns. The 2020 institutional adoption
                          created divergent behavior: strategies working on institutional-heavy Coinbase failed on retail-focused
                          exchanges with the same trading pairs.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-medium text-blue-800">Sector Correlation Effects</h3>
                        <p className="text-muted-foreground">
                          Tokens within similar sectors often move together during market rotations. DeFi tokens (UNI, AAVE, COMP)
                          frequently correlate during sector-specific events, while gaming tokens (AXS, SAND, MANA) follow
                          different cycles. The 2021 NFT boom illustrated how sector-focused strategies outperformed
                          broad market approaches during thematic trading periods.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-medium text-blue-800">Geographic Trading Patterns</h3>
                        <p className="text-muted-foreground">
                          Different trading pairs show varying activity levels during specific time zones. Bitcoin exhibits
                          increased volatility during Asian trading hours, while Ethereum often peaks during US market hours
                          due to DeFi protocol usage patterns documented since 2020. These patterns affect the optimal
                          timing for strategy execution.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-medium text-blue-800">Why Successful Bots Fail on Different Pairs</h3>
                        <p className="text-muted-foreground">
                          A bot achieving 60% annual returns on ETH/USD may lose money on DOT/USD despite using identical logic.
                          Moving average crossover strategies that worked during Bitcoin's 2020-2021 trending periods completely
                          underperformed on range-bound stablecoins due to false signals. Mean reversion bots profitable on
                          volatile altcoins during 2018's bear market failed catastrophically on steadily trending major pairs
                          during institutional adoption periods, generating opposite signals.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-medium text-blue-800">Cross-Exchange Strategy Breakdown</h3>
                        <p className="text-muted-foreground">
                          Even identical trading pairs behave differently across exchanges, causing successful bots to fail
                          when moved. A scalping bot profitable on Coinbase's BTC/USD might lose money on Kraken's BTC/USD
                          due to different fee structures, order book depth, and latency patterns. The 2022 Terra Luna collapse
                          showed how bots working on established exchanges faced extreme losses when the same pairs were
                          applied to experimental or smaller exchanges with different risk profiles.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </CollapsibleContent>
              </Collapsible>

            </div>
          </div>
        </TabsContent>
        
        <TabsContent value="strategies">
          <Card className="border-purple-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-purple-700">
                <TrendingUp className="h-5 w-5 text-purple-600" />
                Classic Trading Strategies
              </CardTitle>
              <CardDescription>
                Historical trading strategies with documented performance and theoretical foundations
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Moving Average Crossover</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-muted-foreground">
                      A trend-following strategy that generates buy signals when a shorter-period moving average crosses above 
                      a longer-period moving average, and sell signals on the reverse. The most famous implementation is the 
                      Golden Cross (50-day MA crossing above 200-day MA) which signals major bull market beginnings.
                    </p>
                    <div className="space-y-1">
                      <p>• Golden Cross (50/200 MA) strategy from 1930s</p>
                      <p>• Death Cross signals documented in 1929 crash</p>
                      <p>• Granville's 8 rules for moving averages (1963)</p>
                      <p>• Outperformed buy-and-hold in trending markets 1950-1980</p>
                    </div>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Bollinger Band Squeeze</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-muted-foreground">
                      A volatility-based strategy that identifies periods of low volatility (squeeze) followed by explosive 
                      price movements. When Bollinger Bands contract to their narrowest width, it signals an impending 
                      breakout in either direction, often used with momentum indicators to determine breakout direction.
                    </p>
                    <div className="space-y-1">
                      <p>• John Bollinger's 1980s volatility analysis</p>
                      <p>• 2 standard deviation bands with 20-period MA</p>
                      <p>• Low volatility precedes high volatility periods</p>
                      <p>• Predicted 1987 Black Monday volatility expansion</p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">RSI Divergence</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-muted-foreground">
                      A momentum-based reversal strategy that identifies when price makes new highs/lows while the RSI 
                      oscillator fails to confirm, creating divergence. This signals weakening momentum and potential 
                      trend reversal. Regular divergence spots reversals, while hidden divergence confirms trend continuation.
                    </p>
                    <div className="space-y-1">
                      <p>• J. Welles Wilder's 1978 momentum oscillator</p>
                      <p>• 14-period standard with 70/30 overbought/oversold</p>
                      <p>• Hidden divergence patterns for trend continuation</p>
                      <p>• Identified major reversals in 1970s commodity boom</p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Breakout Trading</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-muted-foreground">
                      A momentum strategy that enters positions when price breaks through established support or resistance 
                      levels with increased volume. The theory is that significant price levels, once broken, often lead to 
                      continued movement in the breakout direction as new buyers/sellers enter the market.
                    </p>
                    <div className="space-y-1">
                      <p>• Donchian Channel breakouts from 1960s</p>
                      <p>• Turtle Trading 20-day high/low system</p>
                      <p>• Volume confirmation with price breakouts</p>
                      <p>• Generated 80% returns during 1980s trend following</p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Support and Resistance</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-muted-foreground">
                      A foundational strategy based on horizontal price levels where buying interest (support) or selling 
                      pressure (resistance) historically emerges. Traders buy near support expecting bounces and sell near 
                      resistance expecting rejections, with level breaks signaling potential trend changes.
                    </p>
                    <div className="space-y-1">
                      <p>• Dow Theory horizontal levels from 1884</p>
                      <p>• Psychological round numbers (100, 1000, 10000)</p>
                      <p>• Previous highs/lows becoming future pivot points</p>
                      <p>• S&P 500 respected 2000 level during dot-com crash</p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">MACD Strategy</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-muted-foreground">
                      A trend-following momentum indicator that shows the relationship between two moving averages. 
                      Buy signals occur when the MACD line crosses above the signal line, and sell signals when it crosses 
                      below. The histogram shows the strength of the momentum change.
                    </p>
                    <div className="space-y-1">
                      <p>• Gerald Appel's 1970s moving average convergence</p>
                      <p>• 12/26/9 exponential moving average standard</p>
                      <p>• Signal line crossovers and histogram analysis</p>
                      <p>• Identified major trend changes in 1970s markets</p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Stochastic Oscillator</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-muted-foreground">
                      A momentum oscillator that compares a security's closing price to its price range over a specific period. 
                      It generates overbought signals above 80 and oversold signals below 20. Most effective in ranging markets 
                      where prices oscillate between established levels.
                    </p>
                    <div className="space-y-1">
                      <p>• George Lane's 1950s momentum indicator</p>
                      <p>• %K and %D lines with 14-period calculation</p>
                      <p>• Overbought/oversold with divergence patterns</p>
                      <p>• Effective in ranging markets of 1970s sideways action</p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Cup and Handle</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-muted-foreground">
                      A bullish continuation pattern that resembles a tea cup on a chart. The "cup" forms after a decline 
                      and recovery, creating a rounded bottom, followed by a small consolidation (handle) before breaking 
                      to new highs. This pattern indicates strong underlying demand and institutional accumulation.
                    </p>
                    <div className="space-y-1">
                      <p>• William O'Neil's CANSLIM pattern recognition</p>
                      <p>• 7-week minimum cup formation requirement</p>
                      <p>• Handle should not exceed 1/3 of cup depth</p>
                      <p>• Identified growth stocks during 1990s tech boom</p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Head and Shoulders</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-muted-foreground">
                      A reliable reversal pattern consisting of three peaks where the middle peak (head) is highest and 
                      the two outer peaks (shoulders) are roughly equal. The pattern completes when price breaks below 
                      the neckline connecting the lows, signaling a trend change from bullish to bearish.
                    </p>
                    <div className="space-y-1">
                      <p>• Classic reversal pattern from 1930s chart analysis</p>
                      <p>• Three peaks with middle peak highest (head)</p>
                      <p>• Neckline break confirms reversal signal</p>
                      <p>• Predicted 2000 NASDAQ top and 2007 market peak</p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Fibonacci Retracements</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-muted-foreground">
                      A mathematical approach to identifying potential support and resistance levels based on the golden 
                      ratio. Traders draw retracement levels at 23.6%, 38.2%, 50%, and 61.8% of a significant price move 
                      to predict where price might find support during pullbacks or resistance during rallies.
                    </p>
                    <div className="space-y-1">
                      <p>• Ralph Elliott's wave theory application (1938)</p>
                      <p>• 23.6%, 38.2%, 50%, 61.8% retracement levels</p>
                      <p>• Golden ratio mathematical foundation</p>
                      <p>• Accurately predicted 2008 crisis support levels</p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Volume Price Trend</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-muted-foreground">
                      A momentum indicator that combines price change percentages with volume to track money flow. 
                      When price rises on high volume, VPT increases significantly; when price falls on high volume, 
                      VPT decreases. Divergences between VPT and price often signal potential reversals.
                    </p>
                    <div className="space-y-1">
                      <p>• Combines price direction with volume analysis</p>
                      <p>• Joseph Granville's volume accumulation theory</p>
                      <p>• On-Balance Volume predecessor from 1960s</p>
                      <p>• Identified smart money accumulation in 1982 bottom</p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Parabolic SAR</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-muted-foreground">
                      A trend-following indicator that provides stop-loss levels and potential reversal points. The SAR 
                      (Stop And Reverse) appears as dots above or below price, switching sides when trends reverse. 
                      The acceleration factor increases over time, making stops tighter as trends mature.
                    </p>
                    <div className="space-y-1">
                      <p>• J. Welles Wilder's 1978 trend following system</p>
                      <p>• Stop And Reverse methodology for trends</p>
                      <p>• Acceleration factor increases with time</p>
                      <p>• Captured major moves in 1970s commodity markets</p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Wyckoff Distribution</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-muted-foreground">
                      A comprehensive market theory analyzing the behavior of large institutional traders ("smart money"). 
                      The method identifies four market phases: Accumulation (institutions buy), Markup (public follows), 
                      Distribution (institutions sell), and Markdown (public sells). Volume analysis reveals institutional activity.
                    </p>
                    <div className="space-y-1">
                      <p>• Richard Wyckoff's 1930s smart money theory</p>
                      <p>• Four phases: Accumulation, Markup, Distribution, Markdown</p>
                      <p>• Volume analysis with price action patterns</p>
                      <p>• Identified institutional activity in 1929 market top</p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="advanced">
          <Card className="border-purple-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-purple-700">
                <AlertTriangle className="h-5 w-5 text-purple-600" />
                Advanced Trading Concepts
              </CardTitle>
              <CardDescription>
                Deep dive into sophisticated trading strategies and risk management
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Elliott Wave Theory</CardTitle>
                    <CardDescription className="text-xs text-muted-foreground">
                      Pattern recognition system identifying market cycles through wave structures and Fibonacci relationships
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <p>• Ralph Nelson Elliott's 1938 wave principle</p>
                    <p>• 5-wave impulse patterns and 3-wave corrections</p>
                    <p>• Fibonacci retracements and extensions</p>
                    <p>• Applied successfully during 1987 crash prediction</p>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Gann Theory</CardTitle>
                    <CardDescription className="text-xs text-muted-foreground">
                      Mathematical approach using geometric angles and time cycles to predict price movements
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <p>• W.D. Gann's 1900s time and price analysis</p>
                    <p>• Geometric angles and square of nine</p>
                    <p>• Natural law principles in market movements</p>
                    <p>• 90% accuracy claims in wheat and cotton trading</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Efficient Market Hypothesis</CardTitle>
                    <CardDescription className="text-xs text-muted-foreground">
                      Academic theory examining whether markets efficiently price all available information
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <p>• Eugene Fama's 1965 random walk theory</p>
                    <p>• Weak, semi-strong, and strong form efficiency</p>
                    <p>• Challenges to technical analysis validity</p>
                    <p>• Behavioral finance contradictions (Kahneman, Tversky)</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Market Profile Theory</CardTitle>
                    <CardDescription className="text-xs text-muted-foreground">
                      Volume-based analysis identifying fair value areas and institutional trading patterns
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <p>• J. Peter Steidlmayer's 1980s CBOT development</p>
                    <p>• Value area and point of control identification</p>
                    <p>• Time price opportunity and market acceptance</p>
                    <p>• Institutional order flow interpretation</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Intermarket Analysis</CardTitle>
                    <CardDescription className="text-xs text-muted-foreground">
                      Cross-asset correlation analysis examining relationships between different financial markets
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <p>• John Murphy's 1991 correlation principles</p>
                    <p>• Bonds, stocks, commodities, and currency relationships</p>
                    <p>• Economic cycle rotation patterns</p>
                    <p>• Used to predict 2008 crisis through commodity signals</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Turtle Trading Rules</CardTitle>
                    <CardDescription className="text-xs text-muted-foreground">
                      Systematic breakout trading methodology with strict risk management and position sizing rules
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <p>• Richard Dennis's 1983 trading experiment</p>
                    <p>• 20-day breakout system with trend following</p>
                    <p>• 2% risk per trade with pyramid position sizing</p>
                    <p>• Generated 80% annual returns over 4 years</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Market Regime Theory</CardTitle>
                    <CardDescription className="text-xs text-muted-foreground">
                      Framework for identifying different market environments and adapting strategies accordingly
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <p>• Trending vs. ranging market identification</p>
                    <p>• ADX indicator development by Wilder (1978)</p>
                    <p>• Strategy adaptation based on volatility regimes</p>
                    <p>• VIX patterns during 2008 and 2020 crises</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Behavioral Finance</CardTitle>
                    <CardDescription className="text-xs text-muted-foreground">
                      Study of psychological factors influencing investor decision-making and market inefficiencies
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <p>• Daniel Kahneman and Amos Tversky's prospect theory</p>
                    <p>• Confirmation bias and anchoring effects</p>
                    <p>• Herding behavior during bubbles and crashes</p>
                    <p>• Explains 1999 dot-com and 2008 housing bubbles</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Quantitative Trading Models</CardTitle>
                    <CardDescription className="text-xs text-muted-foreground">
                      Mathematical models and statistical methods used in algorithmic trading and risk management
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <p>• Black-Scholes option pricing model (1973)</p>
                    <p>• CAPM and factor model development</p>
                    <p>• Renaissance Technologies' signal processing</p>
                    <p>• High-frequency trading statistical arbitrage</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Seasonality Patterns</CardTitle>
                    <CardDescription className="text-xs text-muted-foreground">
                      Recurring calendar-based market behavior patterns and their historical performance characteristics
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <p>• January effect in small-cap stocks</p>
                    <p>• Sell in May and go away phenomenon</p>
                    <p>• Holiday and turn-of-month effects</p>
                    <p>• Agricultural commodity seasonal cycles</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Risk Parity Theory</CardTitle>
                    <CardDescription className="text-xs text-muted-foreground">
                      Portfolio construction approach balancing risk contributions rather than capital allocations
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <p>• Ray Dalio's All Weather portfolio concept</p>
                    <p>• Equal risk contribution vs. equal weight</p>
                    <p>• Leverage and deleveraging cycle management</p>
                    <p>• Outperformed 60/40 portfolio during 2008 crisis</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Momentum Theory</CardTitle>
                    <CardDescription className="text-xs text-muted-foreground">
                      Academic research on price continuation patterns and factor-based investment strategies
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <p>• Jegadeesh and Titman's 1993 academic research</p>
                    <p>• 3-12 month momentum persistence patterns</p>
                    <p>• Cross-sectional and time-series momentum</p>
                    <p>• Factor investing foundation for modern ETFs</p>
                  </CardContent>
                </Card>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}