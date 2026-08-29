import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertTriangle, Shield, Info } from "lucide-react";

interface SoftwareDisclaimerProps {
  variant?: 'full' | 'compact' | 'registration' | 'trading' | 'footer';
  className?: string;
}

export function CFTCComplianceDisclaimer({ variant = 'full', className = '' }: SoftwareDisclaimerProps) {
  return SoftwareServiceDisclaimer({ variant, className });
}

export function SoftwareServiceDisclaimer({ variant = 'full', className = '' }: SoftwareDisclaimerProps) {
  const disclaimers = {
    full: (
      <div className={`space-y-4 ${className}`}>
        <Alert className="border-muted bg-muted/50">
          <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          <AlertDescription className="text-sm text-foreground">
            <strong>SOFTWARE SERVICE NOTICE:</strong> Botli provides trading signal generation software as a subscription service. You maintain complete control over your exchange accounts and execute all trades independently. We never access your funds or trading accounts.
          </AlertDescription>
        </Alert>

        <Alert className="border-muted bg-muted/50">
          <Shield className="h-4 w-4 text-muted-foreground" />
          <AlertDescription className="text-sm text-foreground">
            <strong>USER RESPONSIBILITY:</strong> All trading decisions, risk management, and trade execution remain solely your responsibility. Our software generates signals for your consideration only. You should evaluate all signals based on your own analysis and risk tolerance.
          </AlertDescription>
        </Alert>

        <Alert className="border-muted bg-muted/50">
          <Info className="h-4 w-4 text-muted-foreground" />
          <AlertDescription className="text-sm text-foreground">
            <strong>SOFTWARE LICENSE:</strong> Monthly subscription provides access to signal generation tools and strategies. No investment advice, financial services, or fund management is offered. Users connect their own exchange API keys for signal delivery only.
          </AlertDescription>
        </Alert>
      </div>
    ),

    compact: (
      <Alert className={`border-muted bg-muted/50 ${className}`}>
        <AlertTriangle className="h-4 w-4 text-muted-foreground" />
        <AlertDescription className="text-xs text-foreground">
          <strong>Software Service:</strong> Botli provides signal generation software. Users connect their own exchanges and execute trades independently. We never access your funds.
        </AlertDescription>
      </Alert>
    ),

    registration: (
      <div className={`space-y-3 ${className}`}>
        <Alert className="border-green-500 bg-green-50">
          <AlertTriangle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-sm text-green-800">
            <strong>SOFTWARE SERVICE NOTICE:</strong> By creating an account, you acknowledge that Botli provides signal generation software only. You maintain complete control over your exchange accounts and make all trading decisions independently.
          </AlertDescription>
        </Alert>
        
        <div className="text-xs text-muted-foreground space-y-1">
          <p>• Software generates signals for your independent evaluation only</p>
          <p>• You connect and manage your own exchange accounts</p>
          <p>• All trading decisions and risk management remain your responsibility</p>
          <p>• We never access your funds or execute trades on your behalf</p>
        </div>
      </div>
    ),

    trading: (
      <Alert className={`border-muted bg-muted/50 ${className}`}>
        <AlertTriangle className="h-4 w-4 text-muted-foreground" />
        <AlertDescription className="text-sm text-foreground">
          <strong>TRADING RISK NOTICE:</strong> You are about to engage in cryptocurrency trading which involves substantial risk of loss. Market conditions can change rapidly. Past performance does not guarantee future results. Only invest what you can afford to lose.
        </AlertDescription>
      </Alert>
    ),

    footer: (
      <div className={`text-xs text-muted-foreground ${className}`}>
        <p className="mb-2">
          <strong>Software License:</strong> Botli provides signal generation software tools via monthly subscription. 
          Users maintain complete control over their exchange accounts and execute all trades independently.
        </p>
        <p>
          <strong>Service Terms:</strong> We never access user funds or execute trades. All trading decisions and risk management 
          remain solely with the user. Software signals are provided for user evaluation only.
        </p>
      </div>
    )
  };

  return disclaimers[variant];
}

// Additional compliance components
export function CFTCPerformanceDisclaimer({ className = '' }: { className?: string }) {
  return (
    <div className={`bg-muted/50 border border-muted rounded-md p-3 ${className}`}>
      <div className="text-xs text-foreground">
        <strong>HYPOTHETICAL OR SIMULATED PERFORMANCE DISCLAIMER:</strong> Hypothetical performance results have many inherent limitations. 
        No representation is being made that any account will or is likely to achieve profits or losses similar to those shown. 
        In fact, there are frequently sharp differences between hypothetical performance results and the actual results subsequently achieved by any particular trading program.
      </div>
    </div>
  );
}

export function CFTCRegistrationNotice({ className = '' }: { className?: string }) {
  return (
    <div className={`bg-muted/50 border border-muted rounded-md p-3 ${className}`}>
      <div className="text-xs text-foreground">
        <strong>REGULATORY NOTICE:</strong> Botli is a trading software platform and does not provide investment advice. 
        We are not a registered investment advisor or broker-dealer. Trading decisions are made solely by you based on your own analysis and risk tolerance.
      </div>
    </div>
  );
}