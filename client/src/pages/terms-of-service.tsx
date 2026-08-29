import { CFTCComplianceDisclaimer } from "@/components/cftc-compliance-disclaimer";
import { CFTCFooter } from "@/components/cftc-footer";

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="space-y-8">
          <div className="text-center">
            <h1 className="text-3xl font-bold mb-4">Terms of Service</h1>
            <p className="text-muted-foreground">Effective Date: June 15, 2025</p>
          </div>

          <CFTCComplianceDisclaimer variant="full" />

          <div className="prose prose-sm max-w-none space-y-6">
            <section>
              <h2 className="text-xl font-semibold mb-3">1. Acceptance of Terms</h2>
              <p>
                By accessing or using Botli ("Platform", "Service"), you agree to be bound by these Terms of Service ("Terms"). 
                If you do not agree to these Terms, do not use the Platform.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">2. Platform Description</h2>
              <p>
                Botli is an educational cryptocurrency trading platform that provides algorithmic trading tools, signals, 
                and educational resources. We operate under CFTC Rule 4.14(a)(8) exemption as an educational platform serving 
                fewer than 15 users.
              </p>
              <p className="font-semibold text-muted-foreground">
                IMPORTANT: Botli provides educational tools only. We do not provide investment advice, financial planning, 
                or asset management services. We are not a registered Commodity Trading Advisor (CTA) or investment advisor.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">3. Educational Purpose Only</h2>
              <ul className="list-disc pl-6 space-y-2">
                <li>All trading bots and signals are provided for educational and informational purposes only</li>
                <li>No investment advice or financial services are offered through this platform</li>
                <li>Users maintain complete control of their funds at all times</li>
                <li>Botli does not custody funds or execute trades directly</li>
                <li>Past performance does not guarantee future results</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">4. User Responsibilities</h2>
              <ul className="list-disc pl-6 space-y-2">
                <li>You are solely responsible for all trading decisions and their consequences</li>
                <li>You must conduct your own research and due diligence before making any trades</li>
                <li>You are responsible for securing your exchange API keys and credentials</li>
                <li>You must comply with all applicable laws and regulations in your jurisdiction</li>
                <li>You acknowledge that cryptocurrency trading involves substantial risk of loss</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">5. Risk Warnings</h2>
              <div className="bg-muted/50 border border-muted rounded-lg p-4 mb-4">
                <p className="font-semibold text-foreground mb-2">HIGH RISK WARNING:</p>
                <ul className="list-disc pl-6 space-y-1 text-muted-foreground">
                  <li>Cryptocurrency trading involves substantial risk of loss</li>
                  <li>You should never trade with money you cannot afford to lose</li>
                  <li>Market conditions can change rapidly and unpredictably</li>
                  <li>Technical issues may prevent trades from executing as intended</li>
                  <li>No guarantee of profits or protection against losses is implied</li>
                </ul>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">6. Prohibited Uses</h2>
              <ul className="list-disc pl-6 space-y-2">
                <li>Using the platform for any illegal activities</li>
                <li>Attempting to manipulate or harm the platform's functionality</li>
                <li>Sharing your account credentials with third parties</li>
                <li>Using the platform to provide investment advice to others</li>
                <li>Misrepresenting the nature of Botli's services</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">7. Disclaimers</h2>
              <p>
                THE PLATFORM IS PROVIDED "AS IS" WITHOUT WARRANTIES OF ANY KIND. BOTLI DISCLAIMS ALL WARRANTIES, 
                EXPRESS OR IMPLIED, INCLUDING WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, 
                AND NON-INFRINGEMENT.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">8. Limitation of Liability</h2>
              <p>
                BOTLI SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, OR CONSEQUENTIAL DAMAGES, 
                INCLUDING BUT NOT LIMITED TO TRADING LOSSES, LOST PROFITS, OR DATA LOSS.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">9. Regulatory Compliance</h2>
              <p>
                Botli operates under CFTC Rule 4.14(a)(8) exemption for educational platforms with fewer than 15 users. 
                We are not registered with the CFTC as a Commodity Trading Advisor and do not provide investment advisory services.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">10. Modifications</h2>
              <p>
                We reserve the right to modify these Terms at any time. Continued use of the platform after changes 
                constitutes acceptance of the modified Terms.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">11. Contact Information</h2>
              <p>
                For questions about these Terms, contact us at: 
                <a href="mailto:support@botli.io" className="text-blue-600 hover:text-blue-800 ml-1">
                  support@botli.io
                </a>
              </p>
            </section>
          </div>
        </div>
      </div>
      <CFTCFooter />
    </div>
  );
}