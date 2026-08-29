import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { membershipTiers, membershipDetails } from "@shared/schema";
import { Check, Zap, Crown, Rocket } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "wouter";

export default function Membership() {
  const { user } = useAuth();

  const features = {
    [membershipTiers.SIMPLE]: [
      "1 copy trading bot",
      "1 exchange connection",
      "100 trades per day",
      "API access",
      "Real-time portfolio tracking",
      "Email support",
    ],
    [membershipTiers.BADASS]: [
      "2 copy trading bots",
      "2 exchange connections", 
      "200 trades per day (100 per bot)",
      "API access",
      "Real-time portfolio tracking",
      "Email support",
    ],
    [membershipTiers.LEGEND]: [
      "5 copy trading bots",
      "5 exchange connections",
      "500 trades per day (100 per bot)",
      "API access",
      "Real-time portfolio tracking",
      "Email support",
    ],
  };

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

  const pulseAnimation = {
    scale: [1, 1.02, 1],
    transition: {
      duration: 2,
      repeat: Infinity,
    },
  };

  const glowAnimation = {
    boxShadow: [
      "0 0 0 0 rgba(var(--primary), 0.2)",
      "0 0 20px 10px rgba(var(--primary), 0.2)",
      "0 0 0 0 rgba(var(--primary), 0.2)",
    ],
    transition: {
      duration: 2,
      repeat: Infinity,
    },
  };

  return (
    <div className="container max-w-5xl mx-auto space-y-8">
      <div className="text-center">
        <motion.h1 
          className="text-3xl font-bold bg-gradient-to-r from-primary to-primary/50 bg-clip-text text-transparent"
          animate={{ scale: [1, 1.02, 1] }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          Upgrade Your Trading Experience
        </motion.h1>
        <p className="text-muted-foreground mt-2">
          Choose the plan that fits your bot requirements
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {Object.entries(membershipDetails)
          .filter(([tier]) => tier !== 'free')
          .map(([tier, details]) => (
            <motion.div
              key={tier}
              whileHover={{ scale: 1.02 }}
              animate={tier === membershipTiers.BADASS ? pulseAnimation : {}}
            >
              <Card 
                className={`relative h-full ${
                  user?.membershipTier === tier 
                    ? 'border-primary' 
                    : tier === membershipTiers.BADASS 
                      ? 'border-purple-500/50' 
                      : ''
                }`}
              >
                {user?.membershipTier === tier && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground px-3 py-1 rounded-full text-sm">
                    Current Plan
                  </div>
                )}
                {tier === membershipTiers.BADASS && (
                  <motion.div
                    className="absolute -top-3 left-1/2 -translate-x-1/2 bg-purple-500 text-white px-3 py-1 rounded-full text-sm"
                    animate={glowAnimation}
                  >
                    Most Popular
                  </motion.div>
                )}
                <CardHeader>
                  <CardTitle>
                    <div className="space-y-2">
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
                        <h3 className="text-2xl font-bold">{details.name}</h3>
                      </div>
                      <div className="text-3xl font-bold">
                        ${details.price}
                        <span className="text-lg text-muted-foreground font-normal">/month</span>
                      </div>
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <ul className="space-y-2">
                    {features[tier as keyof typeof features].map((feature) => (
                      <li key={feature} className="flex items-center gap-2">
                        <motion.div
                          whileHover={{ scale: 1.2 }}
                          className="text-primary"
                        >
                          <Check className="h-4 w-4" />
                        </motion.div>
                        <span className="text-sm">{feature}</span>
                      </li>
                    ))}
                  </ul>
                  {user?.membershipTier === tier ? (
                    <Button variant="outline" className="w-full" disabled>
                      Current Plan
                    </Button>
                  ) : (
                    <Link href={`/membership/payment-stripe?tier=${tier}`}>
                      <Button 
                        className={`w-full ${
                          tier === membershipTiers.BADASS 
                            ? 'bg-purple-500 hover:bg-purple-600' 
                            : ''
                        }`}
                      >
                        Upgrade Now
                      </Button>
                    </Link>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          ))}
      </div>

      <div className="mt-8 text-center text-sm text-muted-foreground">
        <p>All plans include API access, real-time portfolio tracking, and email support.</p>
        <p>Each bot supports one exchange connection with 100 trades per day.</p>
      </div>
    </div>
  );
}