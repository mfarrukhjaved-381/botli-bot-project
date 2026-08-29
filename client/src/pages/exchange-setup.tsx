import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CFTCFooter } from "@/components/cftc-footer";
import { Shield, Key, Settings, AlertTriangle, CheckCircle, ExternalLink } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function ExchangeSetupPage() {
  const exchanges = [
    {
      name: "Coinbase Advanced",
      logo: "🏦",
      difficulty: "Beginner",
      features: ["High liquidity", "Regulated US exchange", "Advanced API"],
      limitations: ["US residents only", "Limited perpetual pairs", "Newer derivatives platform"]
    },
    {
      name: "Binance",
      logo: "🟡",
      difficulty: "Intermediate", 
      features: ["Largest exchange", "Low fees", "Many trading pairs"],
      limitations: ["Not available in US", "Complex interface", "Regulatory concerns"]
    },
    {
      name: "Kraken",
      logo: "🐙",
      difficulty: "Intermediate",
      features: ["Security focused", "Regulated", "Margin trading"],
      limitations: ["Lower liquidity", "Limited US states", "Higher spreads"]
    },
    {
      name: "Bybit",
      logo: "⚡",
      difficulty: "Advanced",
      features: ["Derivatives focus", "High leverage", "Fast execution"],
      limitations: ["Restricted regions", "High risk", "Complex products"]
    }
  ];

  const securitySteps = [
    {
      title: "Enable Two-Factor Authentication",
      description: "Secure your exchange account with 2FA before creating API keys",
      priority: "Critical"
    },
    {
      title: "Create API Keys with Limited Permissions",
      description: "Only enable 'Trade' permissions, never enable 'Withdraw' permissions",
      priority: "Critical"
    },
    {
      title: "Whitelist IP Addresses",
      description: "Restrict API access to specific IP addresses when possible",
      priority: "High"
    },
    {
      title: "Set Trading Limits",
      description: "Configure daily/monthly trading limits on your exchange account",
      priority: "High"
    },
    {
      title: "Regular Key Rotation",
      description: "Rotate API keys regularly (monthly recommended)",
      priority: "Medium"
    }
  ];

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "Critical": return "bg-red-100 text-red-800";
      case "High": return "bg-orange-100 text-orange-800";
      case "Medium": return "bg-yellow-100 text-yellow-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case "Beginner": return "bg-green-100 text-green-800";
      case "Intermediate": return "bg-yellow-100 text-yellow-800";
      case "Advanced": return "bg-red-100 text-red-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="space-y-8">
          {/* Header */}
          <div className="text-center space-y-4">
            <h1 className="text-3xl font-bold">Exchange Configuration Guide</h1>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Secure setup and configuration of cryptocurrency exchange API connections for automated trading
            </p>
          </div>

          {/* Security Warning */}
          <Alert className="border-red-200">
            <Shield className="h-4 w-4" />
            <AlertTitle>Security Critical</AlertTitle>
            <AlertDescription>
              Proper API key configuration is essential for account security. Never share your API keys or enable withdrawal permissions for trading bots.
            </AlertDescription>
          </Alert>

          {/* Exchange Selection */}
          <Card>
            <CardHeader>
              <CardTitle>Supported Exchanges</CardTitle>
              <p className="text-sm text-muted-foreground">
                Choose the exchange that best fits your trading needs and location
              </p>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {exchanges.map((exchange, index) => (
                  <Card key={index} className="relative">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="text-2xl">{exchange.logo}</span>
                          <div>
                            <h3 className="font-semibold">{exchange.name}</h3>
                            <Badge className={getDifficultyColor(exchange.difficulty)}>
                              {exchange.difficulty}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div>
                        <h4 className="font-semibold text-sm mb-2 text-green-700">Features</h4>
                        <ul className="text-xs space-y-1">
                          {exchange.features.map((feature, idx) => (
                            <li key={idx} className="flex items-center gap-2">
                              <CheckCircle className="h-3 w-3 text-green-600" />
                              {feature}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h4 className="font-semibold text-sm mb-2 text-orange-700">Limitations</h4>
                        <ul className="text-xs space-y-1">
                          {exchange.limitations.map((limitation, idx) => (
                            <li key={idx} className="flex items-center gap-2">
                              <AlertTriangle className="h-3 w-3 text-orange-600" />
                              {limitation}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <Button className="w-full" size="sm">
                        Setup {exchange.name}
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Setup Process */}
          <Tabs defaultValue="security" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="security">Security Setup</TabsTrigger>
              <TabsTrigger value="api-keys">API Keys</TabsTrigger>
              <TabsTrigger value="permissions">Permissions</TabsTrigger>
              <TabsTrigger value="testing">Testing</TabsTrigger>
            </TabsList>

            <TabsContent value="security" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Exchange Account Security</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Essential security measures before creating API keys
                  </p>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {securitySteps.map((step, index) => (
                      <div key={index} className="flex items-start gap-4 p-4 border rounded-lg">
                        <div className="bg-primary text-primary-foreground rounded-full w-8 h-8 flex items-center justify-center text-sm font-semibold flex-shrink-0">
                          {index + 1}
                        </div>
                        <div className="flex-grow">
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="font-semibold">{step.title}</h4>
                            <Badge className={getPriorityColor(step.priority)}>
                              {step.priority}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">{step.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="api-keys" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>API Key Creation</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Step-by-step guide for creating secure API keys
                  </p>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <h4 className="font-semibold mb-3">Required Information</h4>
                      <ul className="space-y-2 text-sm">
                        <li className="flex items-center gap-2">
                          <Key className="h-4 w-4 text-blue-600" />
                          API Key (Public)
                        </li>
                        <li className="flex items-center gap-2">
                          <Key className="h-4 w-4 text-blue-600" />
                          API Secret (Private)
                        </li>
                        <li className="flex items-center gap-2">
                          <Key className="h-4 w-4 text-blue-600" />
                          Passphrase (Some exchanges)
                        </li>
                      </ul>
                    </div>
                    <div>
                      <h4 className="font-semibold mb-3">Security Checklist</h4>
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-sm">
                          <div className="w-4 h-4 border rounded"></div>
                          <span>Trading permissions only</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm">
                          <div className="w-4 h-4 border rounded"></div>
                          <span>No withdrawal permissions</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm">
                          <div className="w-4 h-4 border rounded"></div>
                          <span>IP address restrictions enabled</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm">
                          <div className="w-4 h-4 border rounded"></div>
                          <span>API key label set to "Botli"</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <Alert>
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>Important Security Note</AlertTitle>
                    <AlertDescription>
                      Store your API secret securely. Botli encrypts all API credentials, but you should never share them with anyone else.
                    </AlertDescription>
                  </Alert>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="permissions" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>API Permissions Configuration</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Recommended permission settings for each exchange
                  </p>
                </CardHeader>
                <CardContent>
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-4">
                        <h4 className="font-semibold text-green-700">✅ Required Permissions</h4>
                        <ul className="space-y-2 text-sm">
                          <li className="flex items-center gap-2">
                            <CheckCircle className="h-4 w-4 text-green-600" />
                            View Account Information
                          </li>
                          <li className="flex items-center gap-2">
                            <CheckCircle className="h-4 w-4 text-green-600" />
                            View Balances
                          </li>
                          <li className="flex items-center gap-2">
                            <CheckCircle className="h-4 w-4 text-green-600" />
                            Place Orders (Spot Trading)
                          </li>
                          <li className="flex items-center gap-2">
                            <CheckCircle className="h-4 w-4 text-green-600" />
                            Cancel Orders
                          </li>
                          <li className="flex items-center gap-2">
                            <CheckCircle className="h-4 w-4 text-green-600" />
                            View Order History
                          </li>
                        </ul>
                      </div>
                      <div className="space-y-4">
                        <h4 className="font-semibold text-red-700">❌ Forbidden Permissions</h4>
                        <ul className="space-y-2 text-sm">
                          <li className="flex items-center gap-2">
                            <AlertTriangle className="h-4 w-4 text-red-600" />
                            Withdraw Funds
                          </li>
                          <li className="flex items-center gap-2">
                            <AlertTriangle className="h-4 w-4 text-red-600" />
                            Deposit Addresses
                          </li>
                          <li className="flex items-center gap-2">
                            <AlertTriangle className="h-4 w-4 text-red-600" />
                            Margin/Futures Trading
                          </li>
                          <li className="flex items-center gap-2">
                            <AlertTriangle className="h-4 w-4 text-red-600" />
                            Sub-account Management
                          </li>
                          <li className="flex items-center gap-2">
                            <AlertTriangle className="h-4 w-4 text-red-600" />
                            API Key Management
                          </li>
                        </ul>
                      </div>
                    </div>

                    <Alert className="border-blue-200">
                      <Settings className="h-4 w-4" />
                      <AlertTitle>Trading Limits</AlertTitle>
                      <AlertDescription>
                        Consider setting daily trading limits on your exchange account to prevent unexpected large trades.
                      </AlertDescription>
                    </Alert>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="testing" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Connection Testing</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Verify your API connection before live trading
                  </p>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="text-center p-4 border rounded-lg">
                      <div className="bg-blue-50 rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-3">
                        <Settings className="h-6 w-6 text-blue-600" />
                      </div>
                      <h4 className="font-semibold mb-2">1. Connection Test</h4>
                      <p className="text-sm text-muted-foreground">
                        Verify API credentials are valid
                      </p>
                    </div>
                    <div className="text-center p-4 border rounded-lg">
                      <div className="bg-green-50 rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-3">
                        <CheckCircle className="h-6 w-6 text-green-600" />
                      </div>
                      <h4 className="font-semibold mb-2">2. Balance Check</h4>
                      <p className="text-sm text-muted-foreground">
                        Confirm account balances load correctly
                      </p>
                    </div>
                    <div className="text-center p-4 border rounded-lg">
                      <div className="bg-purple-50 rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-3">
                        <AlertTriangle className="h-6 w-6 text-purple-600" />
                      </div>
                      <h4 className="font-semibold mb-2">3. Test Trade</h4>
                      <p className="text-sm text-muted-foreground">
                        Place a small test order to verify functionality
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h4 className="font-semibold">Testing Checklist</h4>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-sm">
                        <div className="w-4 h-4 border rounded"></div>
                        <span>API connection established successfully</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <div className="w-4 h-4 border rounded"></div>
                        <span>Account information retrieval working</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <div className="w-4 h-4 border rounded"></div>
                        <span>Balance information displays correctly</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <div className="w-4 h-4 border rounded"></div>
                        <span>Test order placement successful</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <div className="w-4 h-4 border rounded"></div>
                        <span>Order cancellation working properly</span>
                      </div>
                    </div>
                  </div>

                  <Alert>
                    <CheckCircle className="h-4 w-4" />
                    <AlertTitle>Ready for Live Trading</AlertTitle>
                    <AlertDescription>
                      Once all tests pass, your exchange is ready for automated trading. Start with small positions to verify everything works as expected.
                    </AlertDescription>
                  </Alert>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {/* Support Resources */}
          <Card>
            <CardHeader>
              <CardTitle>Additional Resources</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="text-center p-4 border rounded-lg">
                  <ExternalLink className="h-8 w-8 mx-auto mb-3 text-blue-600" />
                  <h4 className="font-semibold mb-2">Exchange Documentation</h4>
                  <p className="text-sm text-muted-foreground mb-4">
                    Official API documentation from exchanges
                  </p>
                  <Button variant="outline" size="sm">
                    View Links
                  </Button>
                </div>
                <div className="text-center p-4 border rounded-lg">
                  <Shield className="h-8 w-8 mx-auto mb-3 text-green-600" />
                  <h4 className="font-semibold mb-2">Security Best Practices</h4>
                  <p className="text-sm text-muted-foreground mb-4">
                    Comprehensive security guidelines
                  </p>
                  <Button variant="outline" size="sm">
                    Read Guide
                  </Button>
                </div>
                <div className="text-center p-4 border rounded-lg">
                  <Settings className="h-8 w-8 mx-auto mb-3 text-purple-600" />
                  <h4 className="font-semibold mb-2">Support</h4>
                  <p className="text-sm text-muted-foreground mb-4">
                    Get help with exchange setup
                  </p>
                  <Button variant="outline" size="sm">
                    Contact Support
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      <CFTCFooter />
    </div>
  );
}