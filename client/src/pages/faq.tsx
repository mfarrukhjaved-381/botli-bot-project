import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CFTCFooter } from "@/components/cftc-footer";
import { ChevronDown, ChevronUp, Search, HelpCircle, Shield, Zap, DollarSign } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

export default function FAQPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [openItems, setOpenItems] = useState<number[]>([]);

  const toggleItem = (index: number) => {
    setOpenItems(prev => 
      prev.includes(index) 
        ? prev.filter(i => i !== index)
        : [...prev, index]
    );
  };

  const faqCategories = [
    {
      title: "Getting Started",
      icon: HelpCircle,
      color: "text-primary",
      questions: [
        {
          question: "What is Botli and how does it work?",
          answer: "Botli is a software platform that connects to your cryptocurrency exchange accounts and executes trades based on signals from TradingView or other sources. The platform acts as a bridge between trading signals and exchange APIs. IMPORTANT: Trading involves substantial risk of loss and is not suitable for all investors. Past performance is not indicative of future results."
        },
        {
          question: "Do I need coding knowledge to use Botli?",
          answer: "No coding knowledge is required. Botli provides a user-friendly interface for creating and managing trading bots. You simply configure your bot settings, connect your exchange APIs, and set up TradingView webhooks through our guided setup process."
        },
        {
          question: "How do I create my first trading bot?",
          answer: "Start by: 1) Creating a Botli account, 2) Connecting your exchange API keys with trading permissions only, 3) Creating a new bot with your preferred strategy settings, 4) Setting up TradingView alerts with the provided webhook URL, 5) Testing with small amounts before scaling up."
        },
        {
          question: "What exchanges are supported?",
          answer: "Botli currently supports Coinbase Advanced, Binance, Kraken, and Bybit. Each exchange has different features and regional availability. US users typically use Coinbase Advanced, while international users often prefer Binance for its low fees and extensive pair selection."
        }
      ]
    },
    {
      title: "Security & Safety",
      icon: Shield,
      color: "text-primary",
      questions: [
        {
          question: "How secure are my API keys and funds?",
          answer: "Your API keys are encrypted and stored securely. Botli is restricted to only connect to API keys with trading permissions - withdrawal privileges are strictly prohibited for additional security. Your funds remain in your exchange account at all times. We recommend using API keys with IP restrictions and regular rotation for maximum security."
        },
        {
          question: "Can Botli withdraw my funds?",
          answer: "No, Botli cannot and will never withdraw your funds. Our platform only requires trading permissions for API keys. Withdrawal permissions should never be granted to any trading bot. Your funds always remain under your direct control in your exchange account."
        },
        {
          question: "What happens if Botli gets hacked?",
          answer: "Even in a worst-case scenario, attackers could only potentially place trades (not withdraw funds) due to our security model. We use multiple layers of protection including encrypted API storage, secure authentication, and monitoring systems. Users can immediately revoke API access from their exchange if needed."
        },
        {
          question: "How can I maximize the security of my setup?",
          answer: "Best practices include: Enable 2FA on your exchange account, use API keys with trading-only permissions, set IP restrictions when possible, use strong unique passwords, set reasonable trading limits on your exchange, regularly monitor your trading activity, and rotate API keys monthly."
        }
      ]
    },
    {
      title: "Trading & Performance",
      icon: Zap,
      color: "text-primary",
      questions: [
        {
          question: "How fast are trade executions?",
          answer: "Botli processes webhook signals in approximately 160-200ms, with our signal processing pipeline optimized for minimal latency. The total execution time (including exchange API response) typically ranges from 1-3 seconds, depending on the specific exchange's response times and current network conditions. Our infrastructure continuously monitors and optimizes for the fastest possible signal-to-execution times."
        },
        {
          question: "Can I backtest my strategies?",
          answer: "Currently, Botli focuses on live signal execution rather than backtesting. We recommend testing strategies on TradingView's paper trading feature first, then starting with small position sizes on Botli to validate performance before scaling up. WARNING: Past performance results do not guarantee future profits. All trading involves substantial risk of loss."
        },
        {
          question: "What happens if a trade fails?",
          answer: "Failed trades are logged with detailed error information. Common causes include insufficient balance, market volatility, or exchange issues. Botli provides real-time notifications about trade status and maintains comprehensive logs for troubleshooting."
        },
        {
          question: "Can I set stop losses and take profits?",
          answer: "Yes, Botli supports stop loss and take profit orders through your webhook signals. You can include these parameters in your TradingView alerts or configure them in your bot settings. The platform will manage these orders according to your specifications."
        }
      ]
    },
    {
      title: "Pricing & Plans",
      icon: DollarSign,
      color: "text-primary",
      questions: [
        {
          question: "How much does Botli cost?",
          answer: "Botli offers multiple pricing tiers to accommodate different trading needs. We have a free tier for beginners and paid plans with additional features like multiple bots, advanced analytics, and priority support. Check our pricing page for current rates. NOTE: Software fees are separate from trading risks and potential losses."
        },
        {
          question: "Are there any hidden fees?",
          answer: "No, Botli has transparent pricing with no hidden fees. You only pay our subscription fee - we don't charge per trade or take a percentage of your profits. Your exchange will charge their normal trading fees separately."
        },
        {
          question: "Can I cancel my subscription anytime?",
          answer: "Yes, you can cancel your subscription at any time. Your bots will continue running until the end of your current billing period. We also offer a money-back guarantee for new users within the first 30 days."
        },
        {
          question: "Do you offer refunds?",
          answer: "We offer a 30-day money-back guarantee for new subscriptions. For cancellations, you retain access until the end of your current billing period. Refund requests are processed within 5-7 business days."
        }
      ]
    }
  ];

  const filteredCategories = faqCategories.map(category => ({
    ...category,
    questions: category.questions.filter(q =>
      q.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      q.answer.toLowerCase().includes(searchQuery.toLowerCase())
    )
  })).filter(category => category.questions.length > 0);

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="space-y-8">
          {/* Header */}
          <div className="text-center space-y-4">
            <h1 className="text-3xl font-bold">Frequently Asked Questions</h1>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Find quick answers to common questions about Botli's automated trading platform
            </p>
            
            {/* Important Risk Disclaimer */}
            <Card className="bg-muted/50 border-muted">
              <CardContent className="pt-6">
                <div className="text-center space-y-2">
                  <p className="text-sm font-semibold text-muted-foreground">IMPORTANT RISK DISCLOSURE</p>
                  <p className="text-xs text-muted-foreground leading-relaxed max-w-3xl mx-auto">
                    Botli is a software platform for executing trading signals. Trading cryptocurrency involves substantial risk of loss and is not suitable for all investors. Past performance does not guarantee future results. You should carefully consider your financial situation and risk tolerance before using automated trading software. Botli does not provide investment advice. Users are responsible for their own trading decisions and outcomes.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Search */}
          <Card>
            <CardContent className="pt-6">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                <Input
                  placeholder="Search frequently asked questions..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="hover:shadow-md transition-shadow cursor-pointer">
              <CardContent className="pt-6 text-center">
                <HelpCircle className="h-8 w-8 mx-auto mb-3 text-primary" />
                <h3 className="font-semibold mb-2">Getting Started Guide</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Step-by-step tutorial for new users
                </p>
                <Button variant="outline" size="sm">
                  View Guide
                </Button>
              </CardContent>
            </Card>

            <Card className="hover:shadow-md transition-shadow cursor-pointer">
              <CardContent className="pt-6 text-center">
                <Shield className="h-8 w-8 mx-auto mb-3 text-primary" />
                <h3 className="font-semibold mb-2">Security Information</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Learn about our security measures
                </p>
                <Button variant="outline" size="sm">
                  Read More
                </Button>
              </CardContent>
            </Card>

            <Card className="hover:shadow-md transition-shadow cursor-pointer">
              <CardContent className="pt-6 text-center">
                <Zap className="h-8 w-8 mx-auto mb-3 text-primary" />
                <h3 className="font-semibold mb-2">Contact Support</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Get personalized help from our team
                </p>
                <Button variant="outline" size="sm">
                  Email Support
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* FAQ Categories */}
          <div className="space-y-6">
            {filteredCategories.map((category, categoryIndex) => (
              <Card key={categoryIndex}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-3">
                    <category.icon className={`h-6 w-6 ${category.color}`} />
                    {category.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {category.questions.map((faq, faqIndex) => {
                      const globalIndex = categoryIndex * 100 + faqIndex;
                      const isOpen = openItems.includes(globalIndex);
                      
                      return (
                        <Collapsible key={faqIndex}>
                          <CollapsibleTrigger
                            onClick={() => toggleItem(globalIndex)}
                            className="flex w-full items-center justify-between rounded-lg border p-4 text-left hover:bg-muted/50 transition-colors"
                          >
                            <span className="font-semibold pr-4">{faq.question}</span>
                            {isOpen ? (
                              <ChevronUp className="h-4 w-4 flex-shrink-0" />
                            ) : (
                              <ChevronDown className="h-4 w-4 flex-shrink-0" />
                            )}
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <div className="px-4 pb-4 pt-2 text-sm text-muted-foreground leading-relaxed">
                              {faq.answer}
                            </div>
                          </CollapsibleContent>
                        </Collapsible>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* No Results */}
          {searchQuery && filteredCategories.length === 0 && (
            <Card>
              <CardContent className="pt-6 text-center">
                <HelpCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="font-semibold mb-2">No results found</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  We couldn't find any questions matching "{searchQuery}". Try different keywords or browse our categories above.
                </p>
                <Button onClick={() => setSearchQuery("")} variant="outline">
                  Clear Search
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Still Need Help */}
          <Card>
            <CardHeader>
              <CardTitle>Still Have Questions?</CardTitle>
              <p className="text-sm text-muted-foreground">
                Can't find what you're looking for? Our support team is here to help.
              </p>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h4 className="font-semibold mb-3">Contact Support</h4>
                  <div className="space-y-2 text-sm mb-4">
                    <div><strong>Email:</strong> support@botli.io</div>
                    <div><strong>Response Time:</strong> Within 24 hours</div>
                    <div><strong>Hours:</strong> Monday-Friday, 9AM-6PM EST</div>
                  </div>
                  <Button>Send Email</Button>
                </div>
                <div>
                  <h4 className="font-semibold mb-3">Additional Resources</h4>
                  <div className="space-y-2">
                    <Button variant="outline" size="sm" className="w-full justify-start">
                      📚 Documentation
                    </Button>
                    <Button variant="outline" size="sm" className="w-full justify-start">
                      🎥 Video Tutorials
                    </Button>
                    <Button variant="outline" size="sm" className="w-full justify-start">
                      🔧 Setup Guides
                    </Button>
                    <Button variant="outline" size="sm" className="w-full justify-start">
                      💬 Community Forum
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Popular Topics */}
          <Card>
            <CardHeader>
              <CardTitle>Popular Topics</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Button variant="ghost" size="sm" className="justify-start">
                  API Key Setup
                </Button>
                <Button variant="ghost" size="sm" className="justify-start">
                  TradingView Webhooks
                </Button>
                <Button variant="ghost" size="sm" className="justify-start">
                  Trading Strategies
                </Button>
                <Button variant="ghost" size="sm" className="justify-start">
                  Risk Management
                </Button>
                <Button variant="ghost" size="sm" className="justify-start">
                  Exchange Connection
                </Button>
                <Button variant="ghost" size="sm" className="justify-start">
                  Bot Configuration
                </Button>
                <Button variant="ghost" size="sm" className="justify-start">
                  Security Settings
                </Button>
                <Button variant="ghost" size="sm" className="justify-start">
                  Troubleshooting
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      <CFTCFooter />
    </div>
  );
}