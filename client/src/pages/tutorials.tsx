import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CFTCFooter } from "@/components/cftc-footer";
import { Play, Clock, Star, Users, TrendingUp, Shield, Zap, BookOpen } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function TutorialsPage() {
  const tutorialCategories = [
    {
      title: "Beginner Tutorials",
      description: "Start your automated trading journey",
      icon: BookOpen,
      color: "text-primary",
      bgColor: "bg-muted/50",
      tutorials: [
        {
          title: "Creating Your First Trading Bot",
          duration: "15 min",
          difficulty: "Beginner",
          views: "12.3k",
          rating: 4.9,
          description: "Step-by-step guide to setting up your first automated trading bot"
        },
        {
          title: "Understanding Bot Strategies",
          duration: "20 min", 
          difficulty: "Beginner",
          views: "8.7k",
          rating: 4.8,
          description: "Learn the fundamentals of different trading strategies"
        },
        {
          title: "Platform Overview & Navigation",
          duration: "10 min",
          difficulty: "Beginner", 
          views: "15.2k",
          rating: 4.9,
          description: "Complete walkthrough of the Botli dashboard"
        }
      ]
    },
    {
      title: "Advanced Strategies",
      description: "Sophisticated trading techniques",
      icon: TrendingUp,
      color: "text-primary",
      bgColor: "bg-muted/50",
      tutorials: [
        {
          title: "Multi-Exchange Arbitrage Bots",
          duration: "35 min",
          difficulty: "Advanced",
          views: "5.4k",
          rating: 4.7,
          description: "Implement arbitrage strategies across multiple exchanges"
        },
        {
          title: "Dynamic Risk Management",
          duration: "25 min",
          difficulty: "Advanced",
          views: "6.8k",
          rating: 4.8,
          description: "Advanced position sizing and risk control techniques"
        },
        {
          title: "Custom Signal Processing",
          duration: "40 min",
          difficulty: "Advanced",
          views: "3.9k",
          rating: 4.6,
          description: "Build custom signal filters and processing logic"
        }
      ]
    },
    {
      title: "Technical Setup",
      description: "Configuration and integration guides",
      icon: Zap,
      color: "text-primary",
      bgColor: "bg-muted/50",
      tutorials: [
        {
          title: "TradingView Webhook Integration",
          duration: "18 min",
          difficulty: "Intermediate",
          views: "9.1k",
          rating: 4.9,
          description: "Connect TradingView alerts to your trading bots"
        },
        {
          title: "Exchange API Configuration",
          duration: "22 min",
          difficulty: "Intermediate",
          views: "7.3k",
          rating: 4.7,
          description: "Secure setup of exchange API connections"
        },
        {
          title: "Monitoring & Alerting Setup",
          duration: "16 min",
          difficulty: "Intermediate",
          views: "4.6k",
          rating: 4.8,
          description: "Configure notifications and performance monitoring"
        }
      ]
    },
    {
      title: "Security & Best Practices",
      description: "Keep your trading secure",
      icon: Shield,
      color: "text-primary",
      bgColor: "bg-muted/50",
      tutorials: [
        {
          title: "API Key Security Guidelines",
          duration: "12 min",
          difficulty: "Beginner",
          views: "11.5k",
          rating: 4.9,
          description: "Essential security practices for API management"
        },
        {
          title: "Risk Management Fundamentals",
          duration: "28 min",
          difficulty: "Intermediate",
          views: "8.9k",
          rating: 4.8,
          description: "Protect your capital with proper risk controls"
        },
        {
          title: "Compliance & Regulatory Considerations",
          duration: "20 min",
          difficulty: "Intermediate",
          views: "3.2k",
          rating: 4.6,
          description: "Understanding trading regulations and compliance"
        }
      ]
    }
  ];

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case "Beginner": return "bg-muted text-muted-foreground";
      case "Intermediate": return "bg-muted text-muted-foreground";
      case "Advanced": return "bg-muted text-muted-foreground";
      default: return "bg-muted text-muted-foreground";
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="space-y-8">
          {/* Header */}
          <div className="text-center space-y-4">
            <h1 className="text-3xl font-bold">Trading Bot Tutorials</h1>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Master automated trading with our comprehensive video tutorials and step-by-step guides
            </p>
          </div>

          {/* Learning Path Overview */}
          <Card>
            <CardHeader>
              <CardTitle>Recommended Learning Path</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="text-center">
                  <div className="bg-green-50 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-3">
                    <BookOpen className="h-8 w-8 text-green-600" />
                  </div>
                  <h3 className="font-semibold mb-2">1. Basics</h3>
                  <p className="text-sm text-muted-foreground">
                    Platform overview and first bot creation
                  </p>
                </div>
                <div className="text-center">
                  <div className="bg-blue-50 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-3">
                    <Zap className="h-8 w-8 text-blue-600" />
                  </div>
                  <h3 className="font-semibold mb-2">2. Setup</h3>
                  <p className="text-sm text-muted-foreground">
                    Configure exchanges and webhooks
                  </p>
                </div>
                <div className="text-center">
                  <div className="bg-purple-50 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-3">
                    <TrendingUp className="h-8 w-8 text-purple-600" />
                  </div>
                  <h3 className="font-semibold mb-2">3. Strategies</h3>
                  <p className="text-sm text-muted-foreground">
                    Learn different trading approaches
                  </p>
                </div>
                <div className="text-center">
                  <div className="bg-red-50 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-3">
                    <Shield className="h-8 w-8 text-red-600" />
                  </div>
                  <h3 className="font-semibold mb-2">4. Security</h3>
                  <p className="text-sm text-muted-foreground">
                    Risk management and security
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Tutorial Categories */}
          <Tabs defaultValue="all" className="w-full">
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="all">All Tutorials</TabsTrigger>
              <TabsTrigger value="beginner">Beginner</TabsTrigger>
              <TabsTrigger value="intermediate">Intermediate</TabsTrigger>
              <TabsTrigger value="advanced">Advanced</TabsTrigger>
              <TabsTrigger value="popular">Most Popular</TabsTrigger>
            </TabsList>

            <TabsContent value="all" className="space-y-8">
              {tutorialCategories.map((category, categoryIndex) => (
                <div key={categoryIndex}>
                  <div className="flex items-center gap-3 mb-6">
                    <div className={`${category.bgColor} rounded-lg p-3`}>
                      <category.icon className={`h-6 w-6 ${category.color}`} />
                    </div>
                    <div>
                      <h2 className="text-xl font-semibold">{category.title}</h2>
                      <p className="text-sm text-muted-foreground">{category.description}</p>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {category.tutorials.map((tutorial, tutorialIndex) => (
                      <Card key={tutorialIndex} className="hover:shadow-md transition-shadow cursor-pointer">
                        <CardHeader className="pb-3">
                          <div className="flex items-start justify-between">
                            <Badge className={getDifficultyColor(tutorial.difficulty)}>
                              {tutorial.difficulty}
                            </Badge>
                            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                              {tutorial.rating}
                            </div>
                          </div>
                          <CardTitle className="text-base leading-tight">
                            {tutorial.title}
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <p className="text-sm text-muted-foreground">
                            {tutorial.description}
                          </p>
                          
                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <div className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {tutorial.duration}
                            </div>
                            <div className="flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              {tutorial.views} views
                            </div>
                          </div>
                          
                          <Button className="w-full" size="sm">
                            <Play className="h-4 w-4 mr-2" />
                            Watch Tutorial
                          </Button>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              ))}
            </TabsContent>

            <TabsContent value="beginner" className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {tutorialCategories.flatMap(cat => cat.tutorials)
                  .filter(tutorial => tutorial.difficulty === "Beginner")
                  .map((tutorial, index) => (
                    <Card key={index} className="hover:shadow-md transition-shadow cursor-pointer">
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between">
                          <Badge className={getDifficultyColor(tutorial.difficulty)}>
                            {tutorial.difficulty}
                          </Badge>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                            {tutorial.rating}
                          </div>
                        </div>
                        <CardTitle className="text-base leading-tight">
                          {tutorial.title}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <p className="text-sm text-muted-foreground">
                          {tutorial.description}
                        </p>
                        
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {tutorial.duration}
                          </div>
                          <div className="flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {tutorial.views} views
                          </div>
                        </div>
                        
                        <Button className="w-full" size="sm">
                          <Play className="h-4 w-4 mr-2" />
                          Watch Tutorial
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
              </div>
            </TabsContent>

            <TabsContent value="intermediate" className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {tutorialCategories.flatMap(cat => cat.tutorials)
                  .filter(tutorial => tutorial.difficulty === "Intermediate")
                  .map((tutorial, index) => (
                    <Card key={index} className="hover:shadow-md transition-shadow cursor-pointer">
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between">
                          <Badge className={getDifficultyColor(tutorial.difficulty)}>
                            {tutorial.difficulty}
                          </Badge>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                            {tutorial.rating}
                          </div>
                        </div>
                        <CardTitle className="text-base leading-tight">
                          {tutorial.title}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <p className="text-sm text-muted-foreground">
                          {tutorial.description}
                        </p>
                        
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {tutorial.duration}
                          </div>
                          <div className="flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {tutorial.views} views
                          </div>
                        </div>
                        
                        <Button className="w-full" size="sm">
                          <Play className="h-4 w-4 mr-2" />
                          Watch Tutorial
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
              </div>
            </TabsContent>

            <TabsContent value="advanced" className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {tutorialCategories.flatMap(cat => cat.tutorials)
                  .filter(tutorial => tutorial.difficulty === "Advanced")
                  .map((tutorial, index) => (
                    <Card key={index} className="hover:shadow-md transition-shadow cursor-pointer">
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between">
                          <Badge className={getDifficultyColor(tutorial.difficulty)}>
                            {tutorial.difficulty}
                          </Badge>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                            {tutorial.rating}
                          </div>
                        </div>
                        <CardTitle className="text-base leading-tight">
                          {tutorial.title}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <p className="text-sm text-muted-foreground">
                          {tutorial.description}
                        </p>
                        
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {tutorial.duration}
                          </div>
                          <div className="flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {tutorial.views} views
                          </div>
                        </div>
                        
                        <Button className="w-full" size="sm">
                          <Play className="h-4 w-4 mr-2" />
                          Watch Tutorial
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
              </div>
            </TabsContent>

            <TabsContent value="popular" className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {tutorialCategories.flatMap(cat => cat.tutorials)
                  .sort((a, b) => parseFloat(b.views.replace('k', '')) - parseFloat(a.views.replace('k', '')))
                  .slice(0, 6)
                  .map((tutorial, index) => (
                    <Card key={index} className="hover:shadow-md transition-shadow cursor-pointer">
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between">
                          <Badge className={getDifficultyColor(tutorial.difficulty)}>
                            {tutorial.difficulty}
                          </Badge>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                            {tutorial.rating}
                          </div>
                        </div>
                        <CardTitle className="text-base leading-tight">
                          {tutorial.title}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <p className="text-sm text-muted-foreground">
                          {tutorial.description}
                        </p>
                        
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {tutorial.duration}
                          </div>
                          <div className="flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {tutorial.views} views
                          </div>
                        </div>
                        
                        <Button className="w-full" size="sm">
                          <Play className="h-4 w-4 mr-2" />
                          Watch Tutorial
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
              </div>
            </TabsContent>
          </Tabs>

          {/* Additional Resources */}
          <Card>
            <CardHeader>
              <CardTitle>Additional Learning Resources</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="text-center">
                  <BookOpen className="h-8 w-8 mx-auto mb-3 text-blue-600" />
                  <h3 className="font-semibold mb-2">Documentation</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Complete API reference and guides
                  </p>
                  <Button variant="outline" size="sm">
                    View Docs
                  </Button>
                </div>
                <div className="text-center">
                  <Users className="h-8 w-8 mx-auto mb-3 text-green-600" />
                  <h3 className="font-semibold mb-2">Community</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Connect with other traders and share strategies
                  </p>
                  <Button variant="outline" size="sm">
                    Join Community
                  </Button>
                </div>
                <div className="text-center">
                  <Zap className="h-8 w-8 mx-auto mb-3 text-purple-600" />
                  <h3 className="font-semibold mb-2">Live Support</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Get personalized help from our team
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