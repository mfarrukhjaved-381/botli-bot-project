import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CFTCFooter } from "@/components/cftc-footer";
import { Webhook, Copy, CheckCircle, ArrowRight, AlertTriangle, Settings, Zap } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";

export default function WebhookGuidePage() {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const copyToClipboard = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(id);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const webhookUrl = "https://botli.io/webhook/your_webhook_key_here";
  
  const basicPayload = `{
  "botId": {{strategy.order.id}},
  "action": "{{strategy.order.action}}",
  "pair": "{{ticker}}",
  "price": {{close}},
  "quantity": 0.1,
  "strategy": "momentum",
  "timestamp": "{{time}}"
}`;

  const advancedPayload = `{
  "botId": {{strategy.order.id}},
  "action": "{{strategy.order.action}}",
  "pair": "{{ticker}}",
  "price": {{close}},
  "quantity": {{strategy.position_size}},
  "strategy": "{{strategy.order.comment}}",
  "stopLoss": {{strategy.order.alert_message}},
  "takeProfit": {{strategy.order.alert_message}},
  "timeframe": "{{interval}}",
  "timestamp": "{{time}}",
  "signal": {
    "rsi": {{plot_01}},
    "macd": {{plot_02}},
    "volume": {{volume}}
  }
}`;

  const steps = [
    {
      number: 1,
      title: "Get Your Webhook Key",
      description: "Generate a unique webhook key from your bot settings",
      icon: Settings,
      color: "text-blue-600"
    },
    {
      number: 2,
      title: "Configure TradingView Alert",
      description: "Set up alerts in TradingView with webhook notifications",
      icon: Webhook,
      color: "text-green-600"
    },
    {
      number: 3,
      title: "Test Your Setup",
      description: "Verify signals are being received correctly",
      icon: Zap,
      color: "text-purple-600"
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="space-y-8">
          {/* Header */}
          <div className="text-center space-y-4">
            <h1 className="text-3xl font-bold">TradingView Webhook Setup</h1>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Connect TradingView alerts directly to your Botli trading automation system
            </p>
          </div>

          {/* Quick Setup Overview */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ArrowRight className="h-5 w-5 text-blue-600" />
                Quick Setup Guide
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {steps.map((step, index) => (
                  <div key={index} className="text-center">
                    <div className="bg-muted rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
                      <step.icon className={`h-8 w-8 ${step.color}`} />
                    </div>
                    <div className="bg-primary text-primary-foreground rounded-full w-8 h-8 flex items-center justify-center mx-auto mb-3 text-sm font-semibold">
                      {step.number}
                    </div>
                    <h3 className="font-semibold mb-2">{step.title}</h3>
                    <p className="text-sm text-muted-foreground">{step.description}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Step 1: Webhook URL Setup */}
          <Card>
            <CardHeader>
              <CardTitle>Step 1: Get Your Webhook URL</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Each trading bot has a unique webhook URL. You can find this in your bot settings page.
              </p>
              
              <div>
                <h4 className="font-semibold mb-2">Your Webhook URL Format:</h4>
                <div className="bg-muted rounded-lg p-4 text-sm font-mono flex items-center justify-between">
                  <span className="break-all">{webhookUrl}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copyToClipboard(webhookUrl, "webhook-url")}
                  >
                    {copiedCode === "webhook-url" ? (
                      <CheckCircle className="h-4 w-4 text-green-600" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>

              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Security Notice</AlertTitle>
                <AlertDescription>
                  Keep your webhook keys private. Anyone with access to this URL can send signals to your bot.
                </AlertDescription>
              </Alert>
            </CardContent>
          </Card>

          {/* Step 2: TradingView Alert Configuration */}
          <Card>
            <CardHeader>
              <CardTitle>Step 2: Configure TradingView Alerts</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h4 className="font-semibold mb-3">Alert Settings</h4>
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div><strong>Condition:</strong> Your trading strategy trigger</div>
                    <div><strong>Options:</strong> Once Per Bar Close</div>
                    <div><strong>Expiration:</strong> Open-ended</div>
                    <div><strong>Webhook URL:</strong> Your bot's webhook URL</div>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-semibold mb-3">Basic Message Format</h4>
                <div className="bg-muted rounded-lg p-4 text-sm font-mono relative">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="absolute top-2 right-2"
                    onClick={() => copyToClipboard(basicPayload, "basic-payload")}
                  >
                    {copiedCode === "basic-payload" ? (
                      <CheckCircle className="h-4 w-4 text-green-600" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                  <pre className="whitespace-pre-wrap">{basicPayload}</pre>
                </div>
              </div>

              <div>
                <h4 className="font-semibold mb-3">Advanced Message Format</h4>
                <p className="text-sm text-muted-foreground mb-3">
                  Include additional data like indicators, stop losses, and take profits:
                </p>
                <div className="bg-muted rounded-lg p-4 text-sm font-mono relative">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="absolute top-2 right-2"
                    onClick={() => copyToClipboard(advancedPayload, "advanced-payload")}
                  >
                    {copiedCode === "advanced-payload" ? (
                      <CheckCircle className="h-4 w-4 text-green-600" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                  <pre className="whitespace-pre-wrap">{advancedPayload}</pre>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Step 3: Testing */}
          <Card>
            <CardHeader>
              <CardTitle>Step 3: Test Your Webhook</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="font-semibold mb-3">Testing Methods</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="border rounded-lg p-4">
                    <h5 className="font-semibold mb-2">1. TradingView Test</h5>
                    <p className="text-sm text-muted-foreground mb-3">
                      Create a test alert and trigger it manually
                    </p>
                    <Badge variant="secondary">Recommended</Badge>
                  </div>
                  <div className="border rounded-lg p-4">
                    <h5 className="font-semibold mb-2">2. Manual cURL Test</h5>
                    <p className="text-sm text-muted-foreground mb-3">
                      Send test signals directly via command line
                    </p>
                    <Badge variant="outline">Advanced</Badge>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-semibold mb-3">Verification Checklist</h4>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm">
                    <div className="w-4 h-4 border rounded"></div>
                    <span>Webhook URL is correct and accessible</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <div className="w-4 h-4 border rounded"></div>
                    <span>Message format matches expected structure</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <div className="w-4 h-4 border rounded"></div>
                    <span>Bot receives and processes signals correctly</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <div className="w-4 h-4 border rounded"></div>
                    <span>Signal history shows successful reception</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Common Issues */}
          <Card>
            <CardHeader>
              <CardTitle>Troubleshooting Common Issues</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="border-l-4 border-red-200 pl-4">
                  <h4 className="font-semibold text-red-800 mb-2">Signals Not Received</h4>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>• Verify webhook URL is correct</li>
                    <li>• Check TradingView alert is active</li>
                    <li>• Ensure bot is running and not paused</li>
                    <li>• Confirm message format is valid JSON</li>
                  </ul>
                </div>
                
                <div className="border-l-4 border-yellow-200 pl-4">
                  <h4 className="font-semibold text-yellow-800 mb-2">Invalid Message Format</h4>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>• Check JSON syntax is correct</li>
                    <li>• Verify all required fields are present</li>
                    <li>• Ensure TradingView variables are properly formatted</li>
                    <li>• Test with simplified message first</li>
                  </ul>
                </div>
                
                <div className="border-l-4 border-blue-200 pl-4">
                  <h4 className="font-semibold text-blue-800 mb-2">Delayed Signal Processing</h4>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>• Check internet connection stability</li>
                    <li>• Verify exchange API status</li>
                    <li>• Review bot processing logs</li>
                    <li>• Consider server response times</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Best Practices */}
          <Card>
            <CardHeader>
              <CardTitle>Best Practices</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h4 className="font-semibold mb-3">Security</h4>
                  <ul className="text-sm text-muted-foreground space-y-2">
                    <li>• Keep webhook URLs private</li>
                    <li>• Rotate webhook keys regularly</li>
                    <li>• Monitor for unusual signal activity</li>
                    <li>• Use HTTPS endpoints only</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-3">Performance</h4>
                  <ul className="text-sm text-muted-foreground space-y-2">
                    <li>• Use "Once Per Bar Close" alerts</li>
                    <li>• Minimize message payload size</li>
                    <li>• Test with paper trading first</li>
                    <li>• Monitor signal processing times</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Need Help */}
          <Card>
            <CardHeader>
              <CardTitle>Need Additional Help?</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="text-center">
                  <h4 className="font-semibold mb-2">Video Tutorial</h4>
                  <p className="text-sm text-muted-foreground mb-4">
                    Watch our step-by-step webhook setup guide
                  </p>
                  <Button variant="outline">
                    Watch Video
                  </Button>
                </div>
                <div className="text-center">
                  <h4 className="font-semibold mb-2">Contact Support</h4>
                  <p className="text-sm text-muted-foreground mb-4">
                    Get personalized help with your webhook setup
                  </p>
                  <Button variant="outline">
                    Email Support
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