import { Bot, Copy, PlusCircle, Clock } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface LandingPageProps {
  onComplete?: () => void;
}

export default function LandingPage({ onComplete }: LandingPageProps) {
  const handleDashboardClick = () => {
    // Set onboarding as completed to avoid redirect
    localStorage.setItem("botli_onboarding_completed", "true");
    // Navigate to dashboard
    window.location.href = "/dashboard";
  };
  
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="absolute top-4 right-4">
        <Button variant="outline" onClick={handleDashboardClick}>Take me to dashboard</Button>
      </div>
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="text-center mb-8">
          <div className="flex justify-center mb-6">
            <Bot className="h-24 w-24 text-primary" />
          </div>
          <h1 className="text-4xl font-bold mb-4">Welcome to Botli</h1>
          <p className="text-xl text-muted-foreground mb-12">
            Choose how you'd like to start your trading journey
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            <Card className="p-6 hover:border-primary transition-colors cursor-pointer">
              <Link href="/exchange-selection" className="block h-full">
                <CardContent className="p-0 text-center h-full flex flex-col">
                  <Copy className="h-12 w-12 mx-auto mb-4 text-primary" />
                  <h2 className="text-2xl font-semibold mb-2">Copy a Bot</h2>
                  <p className="text-muted-foreground flex-grow">
                    Choose from our marketplace of proven trading bots. Copy successful strategies and start trading immediately.
                  </p>
                  <Button className="mt-6 w-full">
                    Browse Marketplace
                  </Button>
                </CardContent>
              </Link>
            </Card>

            {/* Create a Bot Card with Coming Soon overlay */}
            <div className="relative">
              <Card className="p-6 transition-colors cursor-not-allowed opacity-80">
                <div className="block h-full">
                  <CardContent className="p-0 text-center h-full flex flex-col">
                    <PlusCircle className="h-12 w-12 mx-auto mb-4 text-muted" />
                    <h2 className="text-2xl font-semibold mb-2 text-muted-foreground">Create a Bot</h2>
                    <p className="text-muted-foreground flex-grow">
                      Build your own custom trading bot. Design your strategy and optimize for your trading style.
                    </p>
                    <Button disabled className="mt-6 w-full bg-muted text-muted-foreground hover:bg-muted">
                      Start Creating
                    </Button>
                  </CardContent>
                </div>
              </Card>
              
              {/* Coming Soon Overlay */}
              <div className="absolute inset-0 flex items-center justify-center bg-black/30 rounded-lg">
                <div className="bg-background/95 rounded-lg px-6 py-4 shadow-xl transform rotate-0 flex items-center gap-2">
                  <Clock className="h-5 w-5 text-primary" />
                  <span className="text-xl font-bold text-primary">COMING SOON</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}