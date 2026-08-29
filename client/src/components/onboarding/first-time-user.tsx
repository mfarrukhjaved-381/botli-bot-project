import { Button } from "@/components/ui/button";
import Education from "@/components/dashboard/education";

interface FirstTimeUserProps {
  onComplete: () => void;
}

export default function FirstTimeUser({ onComplete }: FirstTimeUserProps) {
  return (
    <div className="max-w-[85%] mx-auto">
      <div className="bg-card/30 backdrop-blur-sm border border-border/50 rounded-lg p-6 mb-6">
        <h2 className="text-2xl font-semibold mb-2">Welcome to Botli!</h2>
        <p className="text-muted-foreground mb-4">
          Before you start trading, please take a moment to read through our educational resources. 
          This information will help you make informed decisions about using automated trading tools.
        </p>
        <p className="text-sm text-muted-foreground">
          Once you've reviewed the material, click "Continue" below.
        </p>
      </div>

      <Education />

      <div className="fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-t border-border/50 p-4">
        <div className="max-w-[85%] mx-auto flex justify-between items-center">
          <p className="text-sm text-muted-foreground">
            Remember: All trading involves risk. Make sure you understand the tools before using them.
          </p>
          <Button onClick={onComplete}>
            Continue
          </Button>
        </div>
      </div>
    </div>
  );
}