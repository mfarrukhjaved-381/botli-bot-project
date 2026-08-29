import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Link, useLocation } from "wouter";
import { ArrowLeft, AlertTriangle, Shield } from "lucide-react";
import { membershipTiers, membershipDetails } from "@shared/schema";
import { motion } from "framer-motion";
import { Zap, Crown, Rocket } from "lucide-react";

interface MembershipOnboardingProps {
  selectedBotId?: number | null;
  onBack?: () => void;
}

export default function MembershipOnboarding({ selectedBotId, onBack }: MembershipOnboardingProps) {
  const [, navigate] = useLocation();

  const getMembershipIcon = (tier: string) => {
    switch (tier) {
      case membershipTiers.SIMPLE:
        return <Zap className="h-8 w-8 text-blue-500" />;
      case membershipTiers.BADASS:
        return <Rocket className="h-8 w-8 text-purple-500" />;
      case membershipTiers.LEGEND:
        return <Crown className="h-8 w-8 text-yellow-500" />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="absolute top-4 right-4">
        <Link href="/dashboard">
          <Button variant="outline">Go to Dashboard</Button>
        </Link>
      </div>
      <div className="container mx-auto p-4 pt-8">
        <div className="flex items-center gap-4 mb-8">
          <Button
            variant="outline"
            size="icon"
            onClick={() => {
              if (onBack) {
                onBack();
              } else {
                navigate("/onboarding");
              }
            }}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold mb-2">Choose Your Membership</h1>
            <p className="text-muted-foreground">
              Select a membership tier to complete your setup and start trading
            </p>
          </div>
        </div>

        <div className="grid gap-6 max-w-4xl mx-auto">
          <Alert className="border-yellow-400/50 bg-yellow-400/5">
            <AlertTriangle className="h-5 w-5 text-yellow-400" />
            <AlertDescription>
              Choose a membership tier that best suits your trading needs.
              You can always upgrade or downgrade your membership later.
            </AlertDescription>
          </Alert>

          <div className="grid gap-6 md:grid-cols-3">
            {Object.entries(membershipDetails)
              .filter(([tier]) => tier !== 'free')
              .map(([tier, details]) => (
                <motion.div
                  key={tier}
                  whileHover={{ scale: 1.02 }}
                  animate={tier === membershipTiers.BADASS ? {
                    scale: [1, 1.02, 1],
                    transition: { duration: 2, repeat: Infinity }
                  } : {}}
                >
                  <Card 
                    className={`relative h-full cursor-pointer hover:border-primary transition-all ${
                      tier === membershipTiers.BADASS ? 'border-purple-500/50' : ''
                    }`}
                    onClick={() => {
                      console.log("Selected tier:", tier);
                      console.log("Tier value:", membershipTiers[tier as keyof typeof membershipTiers]);
                      
                      // Use wouter's navigate instead of window.location to prevent page reload
                      navigate(`/membership/payment?tier=${tier}&tierValue=${membershipTiers[tier as keyof typeof membershipTiers]}&from=onboarding`);
                    }}
                  >
                    {tier === membershipTiers.BADASS && (
                      <motion.div
                        className="absolute -top-3 left-1/2 -translate-x-1/2 bg-purple-500 text-white px-3 py-1 rounded-full text-sm"
                        animate={{
                          boxShadow: [
                            "0 0 0 0 rgba(var(--primary), 0.2)",
                            "0 0 20px 10px rgba(var(--primary), 0.2)",
                            "0 0 0 0 rgba(var(--primary), 0.2)",
                          ],
                        }}
                        transition={{ duration: 2, repeat: Infinity }}
                      >
                        Most Popular
                      </motion.div>
                    )}
                    <CardContent className="pt-6">
                      <div className="space-y-4">
                        <div className="flex items-center gap-2">
                          <motion.div
                            animate={{
                              rotate: [0, 15, -15, 0],
                            }}
                            transition={{
                              duration: 2,
                              repeat: Infinity,
                              ease: "easeInOut",
                            }}
                          >
                            {getMembershipIcon(tier)}
                          </motion.div>
                          <div>
                            <h3 className="font-semibold">{details.name}</h3>
                            <p className="text-2xl font-bold">
                              ${details.price}
                              <span className="text-sm text-muted-foreground">/month</span>
                            </p>
                          </div>
                        </div>
                        <ul className="space-y-2 text-sm text-muted-foreground">
                          <li>• {details.maxBots} trading {details.maxBots === 1 ? 'bot' : 'bots'}</li>
                          <li>• {details.maxExchangeConnections} exchange {details.maxExchangeConnections === 1 ? 'connection' : 'connections'}</li>
                          <li>• {details.maxTradesPerDay} trades per day</li>
                          <li>• API access</li>
                          <li>• Real-time portfolio tracking</li>
                          <li>• Email support</li>
                        </ul>
                        <Button className="w-full">
                          Select {details.name}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
          </div>

          <Card>
            <CardContent className="py-6">
              <div className="flex items-center gap-4">
                <Shield className="h-6 w-6 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  All plans include access to the Botli platform, real-time market data, 
                  and basic trading features. You can upgrade, downgrade, or cancel your membership at any time.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
