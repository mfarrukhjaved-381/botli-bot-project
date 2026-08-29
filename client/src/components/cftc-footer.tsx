import { Bot } from "lucide-react";
import { SoftwareServiceDisclaimer } from "./cftc-compliance-disclaimer";

export function SaaSFooter() {
  return CFTCFooter();
}

export function CFTCFooter() {
  return (
    <footer className="bg-muted/30 border-t mt-auto">
      <div className="max-w-none px-4 py-8 md:ml-44 lg:ml-48 mr-4">
        {/* Company Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center space-x-3 mb-2">
            <Bot className="h-6 w-6 text-primary" />
            <h3 className="text-lg font-bold">Botli</h3>
          </div>
          <p className="text-sm text-muted-foreground">Trading Signal Software Service</p>
        </div>

        {/* Compact Links */}
        <div className="text-center mb-6">
          <div className="flex flex-wrap justify-center gap-4 text-sm text-muted-foreground mb-4">
            <a href="/terms-of-service" className="hover:text-primary transition-colors">Terms</a>
            <a href="/privacy-policy" className="hover:text-primary transition-colors">Privacy</a>
            <a href="/software-license" className="hover:text-primary transition-colors">Software License</a>
            <a href="/help" className="hover:text-primary transition-colors">Help</a>
            <a href="/faq" className="hover:text-primary transition-colors">FAQ</a>
          </div>
          <div className="text-xs text-muted-foreground">
            <a href="mailto:support@botli.io" className="hover:text-primary transition-colors">support@botli.io</a>
            <span className="mx-2">•</span>
            <span>Mon-Fri 8AM-4PM PST</span>
          </div>
        </div>

        {/* Software Service Notice */}
        <div className="border-t pt-4 space-y-4">
          {/* Service Notice */}
          <div className="bg-muted/50 rounded-lg p-3 text-center">
            <p className="text-xs text-muted-foreground mb-1">
              <strong>Software-as-a-Service Platform</strong>
            </p>
            <p className="text-xs text-muted-foreground">
              Botli provides trading signal generation software. Users maintain complete control over their exchange accounts and execute all trades independently.
            </p>
          </div>
          
          <SoftwareServiceDisclaimer variant="footer" />
        </div>

        {/* Copyright */}
        <div className="border-t pt-4 text-center">
          <p className="text-xs text-muted-foreground mb-1">
            &copy; {new Date().getFullYear()} Botli. All rights reserved.
          </p>
          <p className="text-xs text-muted-foreground">
            <strong>Service Notice:</strong> Software license subscription for signal generation tools. All trading decisions remain with the user.
          </p>
        </div>
      </div>
    </footer>
  );
}