import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CFTCFooter } from "@/components/cftc-footer";
import { Bot, BookOpen, HelpCircle, MessageSquare, Search, Zap } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useState } from "react";

export default function HelpCenterPage() {
  const [searchQuery, setSearchQuery] = useState("");

  const helpTopics = [
    {
      icon: Bot,
      title: "Getting Started with Trading Bots",
      description: "Learn how to create your first automated trading bot",
      articles: [
        "Creating Your First Bot",
        "Understanding Bot Strategies", 
        "Setting Up Exchange Connections",
        "Basic Risk Management"
      ]
    },
    {
      icon: Zap,
      title: "TradingView Integration",
      description: "Connect TradingView signals to your bots",
      articles: [
        "Webhook Setup Guide",
        "Signal Format Requirements",
        "Testing Your Webhooks",
        "Troubleshooting Connection Issues"
      ]
    },
    {
      icon: BookOpen,
      title: "Platform Features",
      description: "Explore all Botli capabilities",
      articles: [
        "Dashboard Overview",
        "Bot Performance Monitoring",
        "Signal History Analysis",
        "Account Settings"
      ]
    },
    {
      icon: HelpCircle,
      title: "Troubleshooting",
      description: "Common issues and solutions",
      articles: [
        "Bot Not Executing Trades",
        "Exchange API Errors",
        "Signal Reception Problems",
        "Account Access Issues"
      ]
    }
  ];

  const filteredTopics = helpTopics.filter(topic =>
    topic.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    topic.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
    topic.articles.some(article => article.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="space-y-8">
          {/* Header */}
          <div className="text-center space-y-4">
            <h1 className="text-3xl font-bold">Help Center</h1>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Find answers to your questions and learn how to make the most of Botli's automated trading platform.
            </p>
          </div>

          {/* Search */}
          <Card>
            <CardContent className="pt-6">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                <Input
                  placeholder="Search help articles..."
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
                <MessageSquare className="h-8 w-8 mx-auto mb-3 text-primary" />
                <h3 className="font-semibold mb-2">Contact Support</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Get personalized help from our support team
                </p>
                <Button variant="outline" size="sm">
                  support@botli.io
                </Button>
              </CardContent>
            </Card>

            <Card className="hover:shadow-md transition-shadow cursor-pointer">
              <CardContent className="pt-6 text-center">
                <BookOpen className="h-8 w-8 mx-auto mb-3 text-primary" />
                <h3 className="font-semibold mb-2">Documentation</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Comprehensive API and platform guides
                </p>
                <Button variant="outline" size="sm">
                  View Docs
                </Button>
              </CardContent>
            </Card>

            <Card className="hover:shadow-md transition-shadow cursor-pointer">
              <CardContent className="pt-6 text-center">
                <Bot className="h-8 w-8 mx-auto mb-3 text-primary" />
                <h3 className="font-semibold mb-2">Video Tutorials</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Step-by-step video guides and walkthroughs
                </p>
                <Button variant="outline" size="sm">
                  Watch Now
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Help Topics */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredTopics.map((topic, index) => (
              <Card key={index} className="hover:shadow-md transition-shadow">
                <CardHeader>
                  <CardTitle className="flex items-center gap-3">
                    <topic.icon className="h-6 w-6 text-primary" />
                    {topic.title}
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">{topic.description}</p>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {topic.articles.map((article, articleIndex) => (
                      <li key={articleIndex}>
                        <Button
                          variant="ghost"
                          className="w-full justify-start text-left h-auto p-2"
                          size="sm"
                        >
                          {article}
                        </Button>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Contact Section */}
          <Card>
            <CardHeader>
              <CardTitle>Still Need Help?</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h4 className="font-semibold mb-2">Email Support</h4>
                  <p className="text-sm text-muted-foreground mb-4">
                    Get detailed help via email with our support team
                  </p>
                  <div className="space-y-2 text-sm">
                    <div><strong>Email:</strong> support@botli.io</div>
                    <div><strong>Response Time:</strong> Within 24 hours</div>
                    <div><strong>Hours:</strong> Monday-Friday, 9AM-6PM EST</div>
                  </div>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Educational Resources</h4>
                  <p className="text-sm text-muted-foreground mb-4">
                    Learn more about automated trading and platform features
                  </p>
                  <div className="space-y-2">
                    <Button variant="outline" size="sm" className="w-full justify-start">
                      Trading Bot Best Practices
                    </Button>
                    <Button variant="outline" size="sm" className="w-full justify-start">
                      Risk Management Guide
                    </Button>
                    <Button variant="outline" size="sm" className="w-full justify-start">
                      Platform Security Features
                    </Button>
                  </div>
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