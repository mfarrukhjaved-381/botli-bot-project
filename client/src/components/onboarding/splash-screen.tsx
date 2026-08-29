import { motion } from "framer-motion";
import { Bot, TrendingUp, Shield, Brain } from "lucide-react";
import { Button } from "@/components/ui/button";

interface SplashScreenProps {
  onComplete: () => void;
}

export default function SplashScreen({ onComplete }: SplashScreenProps) {
  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.5
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 }
  };

  const iconVariants = {
    hidden: { scale: 0, rotate: -180 },
    show: { 
      scale: 1, 
      rotate: 0,
      transition: { type: "spring", stiffness: 200, damping: 20 }
    }
  };

  return (
    <motion.div 
      className="fixed inset-0 bg-background/95 backdrop-blur-sm z-50 flex items-center justify-center"
      initial="hidden"
      animate="show"
      variants={containerVariants}
    >
      <div className="max-w-2xl mx-auto text-center space-y-8 p-8">
        <motion.div variants={itemVariants} className="space-y-4">
          <motion.div variants={iconVariants} className="mx-auto w-fit">
            <Bot className="h-16 w-16 text-primary" />
          </motion.div>
          <h1 className="text-4xl font-bold tracking-tight">
            Welcome to EasyBot
          </h1>
          <p className="text-xl text-muted-foreground">
            Your journey to smarter trading starts here
          </p>
        </motion.div>

        <motion.div 
          variants={itemVariants} 
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          <div className="flex flex-col items-center gap-2 p-4">
            <motion.div variants={iconVariants}>
              <Shield className="h-8 w-8 text-primary" />
            </motion.div>
            <h3 className="font-medium">Risk-Aware</h3>
            <p className="text-sm text-muted-foreground">
              Trade with confidence using our risk management tools
            </p>
          </div>

          <div className="flex flex-col items-center gap-2 p-4">
            <motion.div variants={iconVariants}>
              <Brain className="h-8 w-8 text-primary" />
            </motion.div>
            <h3 className="font-medium">Data-Driven</h3>
            <p className="text-sm text-muted-foreground">
              Make informed decisions with comprehensive analytics
            </p>
          </div>

          <div className="flex flex-col items-center gap-2 p-4">
            <motion.div variants={iconVariants}>
              <TrendingUp className="h-8 w-8 text-primary" />
            </motion.div>
            <h3 className="font-medium">Performance Tracking</h3>
            <p className="text-sm text-muted-foreground">
              Monitor your strategies with our Bot/BnH ratio
            </p>
          </div>
        </motion.div>

        <motion.div variants={itemVariants}>
          <Button 
            size="lg"
            onClick={onComplete}
            className="mt-8"
          >
            Get Started
          </Button>
        </motion.div>
      </div>
    </motion.div>
  );
}
