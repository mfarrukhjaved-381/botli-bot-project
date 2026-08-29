import { CFTCComplianceDisclaimer } from "@/components/cftc-compliance-disclaimer";
import { CFTCFooter } from "@/components/cftc-footer";
import { Shield, AlertTriangle, Scale, FileText } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function LegalDisclaimersPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="space-y-8">
          <div className="text-center">
            <h1 className="text-3xl font-bold mb-4">Legal Disclaimers</h1>
            <p className="text-muted-foreground">Effective Date: June 15, 2025</p>
            <p className="text-sm text-muted-foreground font-semibold mt-2">
              Comprehensive Legal Notices and Regulatory Compliance Information
            </p>
          </div>

          <Alert className="border-muted bg-muted/50">
            <Shield className="h-5 w-5 text-muted-foreground" />
            <AlertTitle className="text-foreground">IMPORTANT LEGAL NOTICE</AlertTitle>
            <AlertDescription className="text-muted-foreground">
              Please read all disclaimers carefully. By using Botli, you acknowledge understanding and acceptance of these legal terms.
            </AlertDescription>
          </Alert>

          <CFTCComplianceDisclaimer variant="full" />

          <div className="prose prose-sm max-w-none space-y-8">
            <section>
              <h2 className="text-xl font-semibold mb-4 flex items-center">
                <Scale className="h-5 w-5 text-primary mr-2" />
                General Legal Disclaimers
              </h2>
              
              <div className="space-y-4">
                <div className="bg-muted/50 border border-muted rounded-lg p-4">
                  <h3 className="font-semibold text-foreground mb-2">No Investment Advice</h3>
                  <p className="text-sm text-muted-foreground">
                    Botli and its operators do not provide investment advice, financial planning, or portfolio management services. 
                    All content is for educational and informational purposes only. We are not licensed investment advisors, 
                    financial planners, or registered investment advisors (RIA).
                  </p>
                </div>
                
                <div className="bg-muted/50 border border-muted rounded-lg p-4">
                  <h3 className="font-semibold text-foreground mb-2">Trading Risk Disclaimer</h3>
                  <p className="text-sm text-muted-foreground">
                    Cryptocurrency trading involves substantial risk of loss. Past performance does not guarantee future results. 
                    Market conditions can change rapidly, and automated trading strategies may not perform as expected. 
                    Only trade with funds you can afford to lose entirely.
                  </p>
                </div>
                
                <div className="bg-muted/50 border border-muted rounded-lg p-4">
                  <h3 className="font-semibold text-foreground mb-2">Technology Limitations</h3>
                  <p className="text-sm text-muted-foreground">
                    Our platform relies on third-party services, APIs, and internet connectivity. Technical failures, 
                    outages, or connectivity issues may affect platform performance. We cannot guarantee uninterrupted service 
                    or error-free operation.
                  </p>
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-4 flex items-center">
                <FileText className="h-5 w-5 text-primary mr-2" />
                Regulatory Compliance Disclaimers
              </h2>
              
              <div className="bg-muted/50 border border-muted rounded-lg p-6">
                <h3 className="font-semibold text-foreground mb-3">CFTC Rule 4.14(a)(8) Compliance</h3>
                <div className="text-sm text-muted-foreground space-y-2">
                  <p><strong>Educational Platform Status:</strong> Botli operates as an educational platform under CFTC Rule 4.14(a)(8) exemption for platforms serving fewer than 15 users.</p>
                  <p><strong>Not a CTA:</strong> We are not registered as a Commodity Trading Advisor (CTA) with the Commodity Futures Trading Commission (CFTC).</p>
                  <p><strong>No Pooled Funds:</strong> We do not operate commodity pools or solicit funds for trading purposes.</p>
                  <p><strong>User Control:</strong> Users maintain complete control of their trading accounts and funds at all times.</p>
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-4">Limitation of Liability</h2>
              <div className="bg-muted/50 border border-muted rounded-lg p-4">
                <div className="text-sm text-muted-foreground space-y-3">
                  <p><strong>Maximum Liability:</strong> Our total liability for any claims shall not exceed the amount paid by you for platform access in the 12 months preceding the claim.</p>
                  <p><strong>Excluded Damages:</strong> We shall not be liable for indirect, incidental, special, consequential, or punitive damages, including but not limited to:</p>
                  <ul className="list-disc pl-6 space-y-1">
                    <li>Trading losses or missed opportunities</li>
                    <li>Business interruption or lost profits</li>
                    <li>Data loss or corruption</li>
                    <li>Third-party service failures</li>
                    <li>Market volatility impacts</li>
                  </ul>
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-4">Third-Party Disclaimers</h2>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="bg-muted/50 border border-muted rounded-lg p-4">
                  <h3 className="font-semibold text-foreground mb-2">Exchange Integration</h3>
                  <p className="text-sm text-muted-foreground">
                    We integrate with cryptocurrency exchanges via their APIs. We are not responsible for exchange outages, 
                    API changes, trading restrictions, or security breaches at third-party exchanges.
                  </p>
                </div>
                
                <div className="bg-muted/50 border border-muted rounded-lg p-4">
                  <h3 className="font-semibold text-foreground mb-2">TradingView Signals</h3>
                  <p className="text-sm text-muted-foreground">
                    Trading signals from TradingView are third-party content. We do not verify signal accuracy or 
                    endorse specific trading strategies. Users are responsible for evaluating all signals independently.
                  </p>
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-4">Intellectual Property</h2>
              <div className="bg-muted/50 border border-muted rounded-lg p-4">
                <div className="text-sm text-muted-foreground space-y-2">
                  <p><strong>Platform Ownership:</strong> Botli platform, code, and proprietary algorithms are owned by us and protected by intellectual property laws.</p>
                  <p><strong>User Content:</strong> You retain ownership of your trading strategies and configurations. By using our platform, you grant us a license to process this data for platform operation.</p>
                  <p><strong>Restrictions:</strong> Users may not reverse engineer, copy, or redistribute our proprietary systems or algorithms.</p>
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-4">Data and Privacy</h2>
              <div className="bg-muted/50 border border-muted rounded-lg p-4">
                <div className="text-sm text-muted-foreground space-y-2">
                  <p><strong>Data Processing:</strong> We process trading data, performance metrics, and user information as described in our Privacy Policy.</p>
                  <p><strong>Security Measures:</strong> While we implement robust security measures, we cannot guarantee absolute security against all threats.</p>
                  <p><strong>Data Retention:</strong> Trading data is retained for regulatory compliance purposes as required by commodity trading regulations.</p>
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-4">Jurisdictional Limitations</h2>
              <div className="bg-muted/50 border border-muted rounded-lg p-4">
                <div className="text-sm text-muted-foreground space-y-2">
                  <p><strong>Restricted Jurisdictions:</strong> Our services may not be available in all jurisdictions. Users are responsible for compliance with local laws.</p>
                  <p><strong>Regulatory Changes:</strong> Cryptocurrency regulations vary by jurisdiction and may change. Users must stay informed about applicable laws.</p>
                  <p><strong>Governing Law:</strong> These disclaimers are governed by the laws of the United States and applicable federal regulations.</p>
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-4">Force Majeure</h2>
              <div className="bg-muted/50 border border-muted rounded-lg p-4">
                <p className="text-sm text-muted-foreground">
                  We shall not be liable for any delay or failure in performance due to events beyond our reasonable control, 
                  including but not limited to acts of God, natural disasters, war, terrorism, government actions, 
                  internet outages, or third-party service failures.
                </p>
              </div>
            </section>

            <section className="bg-muted/50 border-2 border-muted rounded-lg p-6">
              <h2 className="text-xl font-semibold mb-4 text-foreground flex items-center">
                <AlertTriangle className="h-5 w-5 mr-2 text-primary" />
                Important User Acknowledgments
              </h2>
              <div className="text-sm text-muted-foreground space-y-2">
                <p><strong>Educational Purpose:</strong> You understand this platform is for educational purposes only.</p>
                <p><strong>Risk Acceptance:</strong> You acknowledge the substantial risks involved in cryptocurrency trading.</p>
                <p><strong>No Guarantees:</strong> You understand that no profits or protection against losses are guaranteed.</p>
                <p><strong>Independent Decisions:</strong> You acknowledge that all trading decisions are made independently.</p>
                <p><strong>Regulatory Compliance:</strong> You agree to comply with all applicable laws in your jurisdiction.</p>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-4">Updates and Modifications</h2>
              <p className="text-sm">
                These disclaimers may be updated periodically to reflect changes in our services, regulatory requirements, 
                or legal obligations. Material changes will be communicated via email or platform notification. 
                Continued use of the platform after changes constitutes acceptance of updated terms.
              </p>
            </section>


          </div>
        </div>
      </div>
      <CFTCFooter />
    </div>
  );
}