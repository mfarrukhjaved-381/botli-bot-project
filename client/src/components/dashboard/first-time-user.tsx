import { Button } from "@/components/ui/button";
import Education from "./education";

interface FirstTimeUserProps {
  onComplete: () => void;
}

export default function FirstTimeUser({ onComplete }: FirstTimeUserProps) {
  return (
    <div className="max-w-[85%] mx-auto">
      <div className="bg-card/30 backdrop-blur-sm border border-border/50 rounded-lg p-6 mb-6">
        <h2 className="text-2xl font-semibold mb-2">Welcome to Botli!</h2>
        <p className="text-muted-foreground">
          Before you start trading, please take a moment to read through our educational resources. 
          This information will help you make informed decisions about using automated trading tools.
        </p>
      </div>
      <Education />
    </div>
  );
}
