import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CFTCFooter } from "@/components/cftc-footer";
import { Code, Database, Webhook, Key, ArrowRight, Copy, CheckCircle } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";

export default function DocumentationPage() {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const copyToClipboard = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(id);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const webhookExample = `{
  "botId": 123,
  "action": "buy",
  "pair": "BTCUSD",
  "price": 45000,
  "quantity": 0.1,
  "strategy": "momentum",
  "timestamp": "2025-06-15T10:30:00Z"
}`;

  const pythonExample = `import requests
import hmac
import hashlib
import time

API_KEY = "your_api_key"
API_SECRET = "your_api_secret"
BASE_URL = "https://api.botli.io/v1"

def make_request(method, endpoint, data=None):
    timestamp = str(int(time.time()))
    signature = hmac.new(
        API_SECRET.encode(),
        f"{timestamp}{method}{endpoint}".encode(),
        hashlib.sha256
    ).hexdigest()
    
    headers = {
        "X-API-Key": API_KEY,
        "X-Timestamp": timestamp,
        "X-Signature": signature,
        "Content-Type": "application/json"
    }
    
    return requests.request(method, f"{BASE_URL}{endpoint}", 
                          headers=headers, json=data)

# Get bot status
response = make_request("GET", "/bots/123/status")
print(response.json())`;

  const curlExample = `curl -X POST https://api.botli.io/v1/bots \\
  -H "X-API-Key: your_api_key" \\
  -H "X-Timestamp: 1640995200" \\
  -H "X-Signature: your_signature" \\
  -H "Content-Type: application/json" \\
  -d '{
    "name": "My Trading Bot",
    "strategy": "momentum",
    "exchanges": ["coinbase"],
    "pairs": ["BTCUSD", "ETHUSD"]
  }'`;

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="space-y-8">
          {/* Header */}
          <div className="text-center space-y-4">
            <h1 className="text-3xl font-bold">API Documentation</h1>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Complete reference for integrating with Botli's trading automation platform
            </p>
          </div>

          {/* Quick Start */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ArrowRight className="h-5 w-5 text-primary" />
                Quick Start Guide
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="text-center">
                  <div className="bg-muted/50 rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-3">
                    <Key className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="font-semibold mb-2">1. Get API Keys</h3>
                  <p className="text-sm text-muted-foreground">
                    Generate your API credentials in the dashboard
                  </p>
                </div>
                <div className="text-center">
                  <div className="bg-muted/50 rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-3">
                    <Code className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="font-semibold mb-2">2. Make API Calls</h3>
                  <p className="text-sm text-muted-foreground">
                    Use our REST API to manage bots and signals
                  </p>
                </div>
                <div className="text-center">
                  <div className="bg-muted/50 rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-3">
                    <Webhook className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="font-semibold mb-2">3. Setup Webhooks</h3>
                  <p className="text-sm text-muted-foreground">
                    Connect TradingView signals to your bots
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* API Reference */}
          <Tabs defaultValue="authentication" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="authentication">Authentication</TabsTrigger>
              <TabsTrigger value="endpoints">Endpoints</TabsTrigger>
              <TabsTrigger value="webhooks">Webhooks</TabsTrigger>
              <TabsTrigger value="examples">Examples</TabsTrigger>
            </TabsList>

            <TabsContent value="authentication" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>API Authentication</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    All API requests require proper authentication using API keys and signatures
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <h4 className="font-semibold mb-2">Required Headers</h4>
                    <div className="bg-muted rounded-lg p-4 space-y-2 text-sm font-mono">
                      <div><span className="text-primary">X-API-Key:</span> your_api_key</div>
                      <div><span className="text-primary">X-Timestamp:</span> unix_timestamp</div>
                      <div><span className="text-primary">X-Signature:</span> hmac_sha256_signature</div>
                      <div><span className="text-primary">Content-Type:</span> application/json</div>
                    </div>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-2">Signature Generation</h4>
                    <p className="text-sm text-muted-foreground mb-2">
                      Create HMAC-SHA256 signature using: timestamp + method + endpoint
                    </p>
                    <div className="bg-muted rounded-lg p-4 text-sm font-mono">
                      signature = HMAC-SHA256(api_secret, timestamp + method + endpoint)
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="endpoints" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Database className="h-5 w-5 text-primary" />
                      Bot Management
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <div>
                          <div className="font-mono text-sm">GET /bots</div>
                          <div className="text-xs text-muted-foreground">List all bots</div>
                        </div>
                        <Badge variant="secondary">GET</Badge>
                      </div>
                      <div className="flex justify-between items-center">
                        <div>
                          <div className="font-mono text-sm">POST /bots</div>
                          <div className="text-xs text-muted-foreground">Create new bot</div>
                        </div>
                        <Badge variant="default">POST</Badge>
                      </div>
                      <div className="flex justify-between items-center">
                        <div>
                          <div className="font-mono text-sm">GET /bots/{id}</div>
                          <div className="text-xs text-muted-foreground">Get bot details</div>
                        </div>
                        <Badge variant="secondary">GET</Badge>
                      </div>
                      <div className="flex justify-between items-center">
                        <div>
                          <div className="font-mono text-sm">PUT /bots/{id}</div>
                          <div className="text-xs text-muted-foreground">Update bot</div>
                        </div>
                        <Badge variant="outline">PUT</Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Webhook className="h-5 w-5 text-primary" />
                      Signal Processing
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <div>
                          <div className="font-mono text-sm">GET /signals</div>
                          <div className="text-xs text-muted-foreground">Get signal history</div>
                        </div>
                        <Badge variant="secondary">GET</Badge>
                      </div>
                      <div className="flex justify-between items-center">
                        <div>
                          <div className="font-mono text-sm">POST /webhook/{key}</div>
                          <div className="text-xs text-muted-foreground">Receive webhook signal</div>
                        </div>
                        <Badge variant="default">POST</Badge>
                      </div>
                      <div className="flex justify-between items-center">
                        <div>
                          <div className="font-mono text-sm">GET /signals/{id}</div>
                          <div className="text-xs text-muted-foreground">Get signal details</div>
                        </div>
                        <Badge variant="secondary">GET</Badge>
                      </div>
                      <div className="flex justify-between items-center">
                        <div>
                          <div className="font-mono text-sm">GET /performance</div>
                          <div className="text-xs text-muted-foreground">Bot performance metrics</div>
                        </div>
                        <Badge variant="secondary">GET</Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="webhooks" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Webhook Configuration</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Setup TradingView webhooks to send signals directly to your bots
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <h4 className="font-semibold mb-2">Webhook URL Format</h4>
                    <div className="bg-muted rounded-lg p-4 text-sm font-mono flex items-center justify-between">
                      <span>https://botli.io/webhook/your_webhook_key</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => copyToClipboard("https://botli.io/webhook/your_webhook_key", "webhook-url")}
                      >
                        {copiedCode === "webhook-url" ? (
                          <CheckCircle className="h-4 w-4 text-primary" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-2">Signal Payload Example</h4>
                    <div className="bg-muted rounded-lg p-4 text-sm font-mono relative">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="absolute top-2 right-2"
                        onClick={() => copyToClipboard(webhookExample, "webhook-payload")}
                      >
                        {copiedCode === "webhook-payload" ? (
                          <CheckCircle className="h-4 w-4 text-primary" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </Button>
                      <pre className="whitespace-pre-wrap">{webhookExample}</pre>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="examples" className="space-y-4">
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Python Example</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="bg-muted rounded-lg p-4 text-sm font-mono relative">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="absolute top-2 right-2"
                        onClick={() => copyToClipboard(pythonExample, "python-example")}
                      >
                        {copiedCode === "python-example" ? (
                          <CheckCircle className="h-4 w-4 text-primary" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </Button>
                      <pre className="whitespace-pre-wrap">{pythonExample}</pre>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>cURL Example</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="bg-muted rounded-lg p-4 text-sm font-mono relative">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="absolute top-2 right-2"
                        onClick={() => copyToClipboard(curlExample, "curl-example")}
                      >
                        {copiedCode === "curl-example" ? (
                          <CheckCircle className="h-4 w-4 text-primary" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </Button>
                      <pre className="whitespace-pre-wrap">{curlExample}</pre>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>

          {/* Rate Limits & Error Codes */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Rate Limits</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span>API Requests</span>
                    <span className="font-mono">1000/hour</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Webhook Signals</span>
                    <span className="font-mono">100/minute</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Bot Creation</span>
                    <span className="font-mono">10/day</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Common Error Codes</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span>401 Unauthorized</span>
                    <span>Invalid API key</span>
                  </div>
                  <div className="flex justify-between">
                    <span>403 Forbidden</span>
                    <span>Insufficient permissions</span>
                  </div>
                  <div className="flex justify-between">
                    <span>429 Too Many Requests</span>
                    <span>Rate limit exceeded</span>
                  </div>
                  <div className="flex justify-between">
                    <span>422 Validation Error</span>
                    <span>Invalid request data</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
      <CFTCFooter />
    </div>
  );
}