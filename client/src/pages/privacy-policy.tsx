import { CFTCComplianceDisclaimer } from "@/components/cftc-compliance-disclaimer";
import { CFTCFooter } from "@/components/cftc-footer";

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="space-y-8">
          <div className="text-center">
            <h1 className="text-3xl font-bold mb-4">Privacy Policy</h1>
            <p className="text-muted-foreground">Effective Date: June 15, 2025</p>
          </div>

          <CFTCComplianceDisclaimer variant="compact" />

          <div className="prose prose-sm max-w-none space-y-6">
            <section>
              <h2 className="text-xl font-semibold mb-3">1. Information We Collect</h2>
              <h3 className="text-lg font-medium mb-2">Account Information</h3>
              <ul className="list-disc pl-6 space-y-1">
                <li>Email address for account creation and authentication</li>
                <li>Username and password for platform access</li>
                <li>Two-factor authentication settings and preferences</li>
              </ul>
              
              <h3 className="text-lg font-medium mb-2 mt-4">Trading Data</h3>
              <ul className="list-disc pl-6 space-y-1">
                <li>Exchange API credentials (encrypted and securely stored)</li>
                <li>Trading bot configurations and strategies</li>
                <li>Trading signals and webhook data</li>
                <li>Performance metrics and trading history</li>
              </ul>

              <h3 className="text-lg font-medium mb-2 mt-4">Technical Information</h3>
              <ul className="list-disc pl-6 space-y-1">
                <li>IP addresses and device information</li>
                <li>Browser type and operating system</li>
                <li>Session data and authentication tokens</li>
                <li>Platform usage analytics and error logs</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">2. How We Use Your Information</h2>
              <ul className="list-disc pl-6 space-y-2">
                <li><strong>Platform Operation:</strong> Provide educational trading tools and maintain platform functionality</li>
                <li><strong>Security:</strong> Protect your account through authentication and fraud prevention</li>
                <li><strong>Communication:</strong> Send important updates, security alerts, and educational content</li>
                <li><strong>Improvement:</strong> Analyze platform usage to enhance user experience and features</li>
                <li><strong>Compliance:</strong> Meet regulatory requirements under CFTC Rule 4.14(a)(8)</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">3. Information Sharing</h2>
              <p className="mb-3">We do not sell, trade, or rent your personal information. We may share information only in these limited circumstances:</p>
              <ul className="list-disc pl-6 space-y-2">
                <li><strong>With Your Consent:</strong> When you explicitly authorize information sharing</li>
                <li><strong>Service Providers:</strong> Third-party services that help operate our platform (cloud hosting, email services)</li>
                <li><strong>Legal Requirements:</strong> When required by law, court order, or regulatory request</li>
                <li><strong>Security:</strong> To prevent fraud, abuse, or protect user safety</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">4. Data Security</h2>
              <div className="bg-muted/50 border border-muted rounded-lg p-4 mb-4">
                <h3 className="font-semibold text-foreground mb-2">Security Measures:</h3>
                <ul className="list-disc pl-6 space-y-1 text-muted-foreground">
                  <li>AES-256 encryption for sensitive data</li>
                  <li>Secure HTTPS connections for all communications</li>
                  <li>Multi-factor authentication requirements</li>
                  <li>Regular security audits and monitoring</li>
                  <li>Encrypted API credential storage</li>
                </ul>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">5. Data Retention</h2>
              <ul className="list-disc pl-6 space-y-2">
                <li><strong>Account Data:</strong> Retained while your account is active and for 7 years after closure</li>
                <li><strong>Trading Data:</strong> Kept for regulatory compliance (7 years minimum)</li>
                <li><strong>Technical Logs:</strong> Stored for 90 days for security and troubleshooting</li>
                <li><strong>Communications:</strong> Email records retained for 3 years</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">6. Your Rights</h2>
              <p className="mb-3">You have the following rights regarding your personal information:</p>
              <ul className="list-disc pl-6 space-y-2">
                <li><strong>Access:</strong> Request a copy of your personal data</li>
                <li><strong>Correction:</strong> Update or correct inaccurate information</li>
                <li><strong>Deletion:</strong> Request deletion of your data (subject to regulatory requirements)</li>
                <li><strong>Portability:</strong> Receive your data in a portable format</li>
                <li><strong>Restriction:</strong> Limit how we process your information</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">7. Cookies and Tracking</h2>
              <p className="mb-3">We use cookies and similar technologies for:</p>
              <ul className="list-disc pl-6 space-y-2">
                <li>Authentication and session management</li>
                <li>Security and fraud prevention</li>
                <li>Platform functionality and user preferences</li>
                <li>Analytics to improve our services</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">8. Third-Party Services</h2>
              <p className="mb-3">Our platform integrates with:</p>
              <ul className="list-disc pl-6 space-y-2">
                <li><strong>Cryptocurrency Exchanges:</strong> For trading execution (your API keys)</li>
                <li><strong>TradingView:</strong> For receiving trading signals via webhooks</li>
                <li><strong>AWS Services:</strong> For secure cloud hosting and data storage</li>
                <li><strong>Email Services:</strong> For account notifications and 2FA</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">9. Regulatory Compliance</h2>
              <p>
                As an educational platform operating under CFTC Rule 4.14(a)(8), we maintain records as required by 
                commodity trading regulations. This includes preserving trading data and communications for regulatory 
                examination purposes.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">10. International Transfers</h2>
              <p>
                Your data may be processed in the United States and other countries where our service providers operate. 
                We ensure appropriate safeguards are in place for international data transfers.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">11. Updates to This Policy</h2>
              <p>
                We may update this Privacy Policy to reflect changes in our practices or legal requirements. 
                We will notify you of material changes via email or platform notification.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">12. Contact Us</h2>
              <p>
                For privacy-related questions or to exercise your rights, contact us at: 
                <a href="mailto:privacy@botli.io" className="text-blue-600 hover:text-blue-800 ml-1">
                  privacy@botli.io
                </a>
              </p>
              <p className="mt-2">
                For general support: 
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