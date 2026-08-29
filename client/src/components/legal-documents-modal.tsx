import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Shield, Code, AlertTriangle, FileText, Eye, Scale } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface LegalDocumentsModalProps {
  trigger: React.ReactNode;
  defaultTab?: "nda" | "software" | "terms" | "privacy";
}

export function LegalDocumentsModal({ trigger, defaultTab = "nda" }: LegalDocumentsModalProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger}
      </DialogTrigger>
      <DialogContent className="max-w-4xl h-[90vh] flex flex-col p-0">
        <DialogHeader className="p-6 pb-0">
          <DialogTitle>Legal Documents</DialogTitle>
          <DialogDescription>
            Review our legal agreements and policies
          </DialogDescription>
        </DialogHeader>
        <Tabs defaultValue={defaultTab} className="flex-1 flex flex-col overflow-hidden">
          <TabsList className="grid w-full grid-cols-4 mx-6 mb-4 shrink-0">
            <TabsTrigger value="nda" className="text-xs">NDA</TabsTrigger>
            <TabsTrigger value="software" className="text-xs">Software Agreement</TabsTrigger>
            <TabsTrigger value="terms" className="text-xs">Terms of Service</TabsTrigger>
            <TabsTrigger value="privacy" className="text-xs">Privacy Policy</TabsTrigger>
          </TabsList>
          
          <ScrollArea className="flex-1 min-h-0 px-6 pb-6">
            <TabsContent value="nda" className="mt-0">
              <div className="space-y-6">
                <div className="text-center">
                  <h2 className="text-2xl font-bold mb-2">Non-Disclosure Agreement</h2>
                  <p className="text-sm text-muted-foreground">Effective Date: June 25, 2025</p>
                </div>

                <Alert className="border-muted bg-muted/50">
                  <Shield className="h-4 w-4 text-muted-foreground" />
                  <AlertTitle className="text-foreground">Confidentiality Protection</AlertTitle>
                  <AlertDescription className="text-muted-foreground">
                    This agreement protects Botli's proprietary trading strategies and intellectual property.
                  </AlertDescription>
                </Alert>

                <div className="prose prose-sm max-w-none dark:prose-invert">
                  <h3 className="text-lg font-semibold mb-3">1. Confidential Information</h3>
                  <p className="mb-4">
                    You acknowledge that Botli trading strategies, algorithms, code, and methodologies constitute valuable trade secrets and confidential information.
                  </p>

                  <h3 className="text-lg font-semibold mb-3">2. Non-Disclosure Obligations</h3>
                  <ul className="list-disc pl-6 mb-4 space-y-1">
                    <li>You will not disclose, share, or reverse-engineer any Botli trading strategies</li>
                    <li>You will not copy, reproduce, or distribute proprietary algorithms or code</li>
                    <li>You will not use confidential information for competing services</li>
                    <li>You will protect all proprietary information with reasonable security measures</li>
                  </ul>

                  <h3 className="text-lg font-semibold mb-3">3. Duration and Remedies</h3>
                  <p className="mb-4">
                    This agreement remains in effect indefinitely. Breach may result in immediate account termination and legal action for damages and injunctive relief.
                  </p>

                  <h3 className="text-lg font-semibold mb-3">4. Permitted Use</h3>
                  <p className="mb-4">
                    You may use Botli services solely for personal trading activities in accordance with our terms of service.
                  </p>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="software" className="mt-0">
              <div className="space-y-6">
                <div className="text-center">
                  <h2 className="text-2xl font-bold mb-2">Software Service Agreement</h2>
                  <p className="text-sm text-muted-foreground">Effective Date: June 25, 2025</p>
                </div>

                <Alert className="border-muted bg-muted/50">
                  <Code className="h-4 w-4 text-muted-foreground" />
                  <AlertTitle className="text-foreground">Software-Only Service</AlertTitle>
                  <AlertDescription className="text-muted-foreground">
                    Botli provides software tools and trading signals only. No financial services are offered.
                  </AlertDescription>
                </Alert>

                <div className="prose prose-sm max-w-none dark:prose-invert">
                  <h3 className="text-lg font-semibold mb-3">1. Nature of Service</h3>
                  <p className="mb-4">Botli provides:</p>
                  <ul className="list-disc pl-6 mb-4 space-y-1">
                    <li>Automated trading signal generation software</li>
                    <li>Strategy development and backtesting tools</li>
                    <li>Webhook notifications for trading platforms</li>
                    <li>Educational resources and documentation</li>
                  </ul>

                  <h3 className="text-lg font-semibold mb-3">2. User Responsibilities</h3>
                  <p className="mb-4">You maintain complete control over:</p>
                  <ul className="list-disc pl-6 mb-4 space-y-1">
                    <li>All trading decisions and trade execution</li>
                    <li>Exchange account management and API security</li>
                    <li>Risk management and position sizing</li>
                    <li>Compliance with applicable laws</li>
                  </ul>

                  <h3 className="text-lg font-semibold mb-3">3. No Financial Services</h3>
                  <p className="mb-4">Botli does not:</p>
                  <ul className="list-disc pl-6 mb-4 space-y-1">
                    <li>Execute trades or manage funds</li>
                    <li>Provide investment advice</li>
                    <li>Act as a financial intermediary</li>
                    <li>Guarantee trading results</li>
                  </ul>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="terms" className="mt-0">
              <div className="space-y-6">
                <div className="text-center">
                  <h2 className="text-2xl font-bold mb-2">Terms of Service</h2>
                  <p className="text-sm text-muted-foreground">Effective Date: June 25, 2025</p>
                </div>

                <Alert className="border-muted bg-muted/50">
                  <Scale className="h-4 w-4 text-muted-foreground" />
                  <AlertTitle className="text-foreground">Service Terms</AlertTitle>
                  <AlertDescription className="text-muted-foreground">
                    By using Botli, you agree to these terms and conditions.
                  </AlertDescription>
                </Alert>

                <div className="prose prose-sm max-w-none dark:prose-invert">
                  <h3 className="text-lg font-semibold mb-3">1. Acceptance of Terms</h3>
                  <p className="mb-4">
                    By accessing Botli, you agree to be bound by these Terms of Service. If you disagree with any part, discontinue use immediately.
                  </p>

                  <h3 className="text-lg font-semibold mb-3">2. Platform Description</h3>
                  <p className="mb-4">
                    Botli is an educational cryptocurrency trading platform providing algorithmic tools, signals, and resources for educational purposes.
                  </p>

                  <h3 className="text-lg font-semibold mb-3">3. User Obligations</h3>
                  <ul className="list-disc pl-6 mb-4 space-y-1">
                    <li>Provide accurate account information</li>
                    <li>Maintain account security and confidentiality</li>
                    <li>Use services in compliance with applicable laws</li>
                    <li>Not engage in prohibited activities or abuse</li>
                  </ul>

                  <h3 className="text-lg font-semibold mb-3">4. Risk Acknowledgment</h3>
                  <p className="mb-4">
                    Cryptocurrency trading involves substantial risk. Past performance does not guarantee future results. Only trade with funds you can afford to lose.
                  </p>

                  <h3 className="text-lg font-semibold mb-3">5. Limitation of Liability</h3>
                  <p className="mb-4">
                    Botli's liability is limited to service fees paid. We are not liable for trading losses or consequential damages.
                  </p>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="privacy" className="mt-0">
              <div className="space-y-6">
                <div className="text-center">
                  <h2 className="text-2xl font-bold mb-2">Privacy Policy</h2>
                  <p className="text-sm text-muted-foreground">Effective Date: June 25, 2025</p>
                </div>

                <Alert className="border-muted bg-muted/50">
                  <Eye className="h-4 w-4 text-muted-foreground" />
                  <AlertTitle className="text-foreground">Data Protection</AlertTitle>
                  <AlertDescription className="text-muted-foreground">
                    We protect your personal information and respect your privacy rights.
                  </AlertDescription>
                </Alert>

                <div className="prose prose-sm max-w-none dark:prose-invert">
                  <h3 className="text-lg font-semibold mb-3">1. Information We Collect</h3>
                  <ul className="list-disc pl-6 mb-4 space-y-1">
                    <li>Account information (email, username, preferences)</li>
                    <li>Usage data (platform interactions, performance metrics)</li>
                    <li>Technical data (IP address, browser information)</li>
                    <li>Trading data (signals, bot configurations, results)</li>
                  </ul>

                  <h3 className="text-lg font-semibold mb-3">2. How We Use Information</h3>
                  <ul className="list-disc pl-6 mb-4 space-y-1">
                    <li>Provide and improve Botli services</li>
                    <li>Process payments and manage subscriptions</li>
                    <li>Send service updates and notifications</li>
                    <li>Ensure platform security and prevent abuse</li>
                  </ul>

                  <h3 className="text-lg font-semibold mb-3">3. Information Sharing</h3>
                  <p className="mb-4">
                    We do not sell personal information. We may share data with service providers for platform operations, legal compliance, or with your explicit consent.
                  </p>

                  <h3 className="text-lg font-semibold mb-3">4. Data Security</h3>
                  <p className="mb-4">
                    We implement industry-standard security measures including encryption, secure authentication, and regular security audits to protect your data.
                  </p>

                  <h3 className="text-lg font-semibold mb-3">5. Your Rights</h3>
                  <ul className="list-disc pl-6 mb-4 space-y-1">
                    <li>Access and review your personal information</li>
                    <li>Request corrections or updates to data</li>
                    <li>Delete your account and associated data</li>
                    <li>Opt out of non-essential communications</li>
                  </ul>

                  <h3 className="text-lg font-semibold mb-3">6. Contact Information</h3>
                  <p className="mb-4">
                    For privacy questions or requests, contact us at privacy@botli.io or through our support system.
                  </p>
                </div>
              </div>
            </TabsContent>
          </ScrollArea>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}