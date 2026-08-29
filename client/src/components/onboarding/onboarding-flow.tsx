import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import LandingPage from "@/components/onboarding/landing-page";
import FirstTimeUser from "@/components/onboarding/first-time-user";
import BotSelection from "@/components/onboarding/bot-selection";
import MembershipOnboarding from "@/pages/membership-onboarding";

export default function OnboardingFlow() {
  const [step, setStep] = useState(1);
  const [selectedBotId, setSelectedBotId] = useState<number | null>(null);
  const { user, isLoading } = useAuth();

  // Handle step completion
  const handleStepComplete = () => {
    if (step < 4) {
      setStep(step + 1);
    }
  };

  // Handle bot selection
  const handleBotSelected = (botId: number) => {
    setSelectedBotId(botId);
    setStep(4); // Go to membership
  };

  // Handle skipping bot selection
  const handleSkipBotSelection = () => {
    setSelectedBotId(null);
    setStep(4); // Go to membership
  };

  // Handle going back from membership to bot selection
  const handleBackFromMembership = () => {
    setStep(3); // Go back to bot selection
  };

  // If user is not logged in, show login prompt
  if (!user && !isLoading) {
    return (
      <div className="max-w-md mx-auto mt-10">
        <Card className="p-6 text-center">
          <h2 className="text-2xl font-semibold mb-4">Onboarding Guide</h2>
          <p className="text-muted-foreground mb-6">
            Please log in to start or continue your onboarding process.
          </p>
          <Button 
            onClick={() => window.location.href = "/auth"}
            className="w-full"
          >
            Log In
          </Button>
        </Card>
      </div>
    );
  }

  // Show loading state
  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  // Render appropriate component based on step
  switch (step) {
    case 1:
      return <LandingPage onComplete={handleStepComplete} />;
    case 2:
      return <FirstTimeUser onComplete={handleStepComplete} />;
    case 3:
      return <BotSelection onComplete={handleBotSelected} onSkip={handleSkipBotSelection} />;
    case 4:
      return <MembershipOnboarding selectedBotId={selectedBotId} onBack={handleBackFromMembership} />;
    default:
      return null;
  }
}