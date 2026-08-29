import { Shield, Code, AlertTriangle, FileText } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { CFTCFooter } from "@/components/cftc-footer";

export default function SoftwareServiceAgreementPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="space-y-8">
          <div className="text-center">
            <h1 className="text-3xl font-bold mb-4">Software Service Agreement</h1>
            <p className="text-muted-foreground">Effective Date: June 25, 2025</p>
            <p className="text-sm text-muted-foreground font-semibold mt-2">
              Software-Only Service Terms and Conditions
            </p>
          </div>

          <Alert className="border-blue-200 bg-blue-50/50 dark:border-blue-800 dark:bg-blue-900/20">
            <Code className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <AlertTitle className="text-blue-800 dark:text-blue-200">SOFTWARE SERVICE NOTICE</AlertTitle>
            <AlertDescription className="text-blue-700 dark:text-blue-300">
              Botli is exclusively a software service provider. We do not manage funds, execute trades, or provide financial services.
            </AlertDescription>
          </Alert>

          <div className="prose prose-sm max-w-none dark:prose-invert">
            <h2 className="text-xl font-semibold mb-4">1. Nature of Service</h2>
            <p className="mb-4">
              Botli provides software tools and trading signal generation services only. Our platform:
            </p>
            <ul className="list-disc pl-6 mb-6 space-y-2">
              <li>Generates automated trading signals based on algorithmic analysis</li>
              <li>Provides software tools for strategy development and backtesting</li>
              <li>Delivers webhook notifications for integration with trading platforms</li>
              <li>Offers educational resources and documentation</li>
            </ul>

            <h2 className="text-xl font-semibold mb-4">2. User Responsibilities</h2>
            <p className="mb-4">
              Users maintain complete control and responsibility for:
            </p>
            <ul className="list-disc pl-6 mb-6 space-y-2">
              <li>All trading decisions and trade execution</li>
              <li>Exchange account management and API key security</li>
              <li>Risk management and position sizing</li>
              <li>Compliance with applicable laws and regulations</li>
              <li>Independent verification of all trading signals</li>
            </ul>

            <h2 className="text-xl font-semibold mb-4">3. No Financial Services</h2>
            <p className="mb-6">
              Botli explicitly does not:
            </p>
            <ul className="list-disc pl-6 mb-6 space-y-2">
              <li>Execute trades on behalf of users</li>
              <li>Manage, hold, or custody user funds</li>
              <li>Provide investment advice or financial planning services</li>
              <li>Act as a broker, dealer, or financial intermediary</li>
              <li>Guarantee trading results or performance</li>
            </ul>

            <h2 className="text-xl font-semibold mb-4">4. Software License</h2>
            <p className="mb-4">
              Subject to these terms, Botli grants you a limited, non-exclusive, non-transferable license to:
            </p>
            <ul className="list-disc pl-6 mb-6 space-y-2">
              <li>Access and use the Botli software platform</li>
              <li>Receive trading signals and notifications</li>
              <li>Use educational materials and documentation</li>
              <li>Integrate with supported exchange APIs (user-provided credentials)</li>
            </ul>

            <h2 className="text-xl font-semibold mb-4">5. Data and Privacy</h2>
            <p className="mb-6">
              We collect and process data solely to provide software services. Exchange API credentials remain under your control and are used only for authenticated API calls to retrieve account information and execute user-initiated actions.
            </p>

            <h2 className="text-xl font-semibold mb-4">6. Limitations and Disclaimers</h2>
            <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4 mb-6">
              <div className="flex items-start space-x-2">
                <AlertTriangle className="h-5 w-5 text-yellow-600 dark:text-yellow-400 mt-0.5" />
                <div>
                  <p className="font-semibold text-yellow-800 dark:text-yellow-200 mb-2">IMPORTANT DISCLAIMERS</p>
                  <ul className="list-disc pl-4 space-y-1 text-sm text-yellow-700 dark:text-yellow-300">
                    <li>Trading signals are algorithmic outputs, not investment advice</li>
                    <li>Past performance does not guarantee future results</li>
                    <li>All trading involves substantial risk of loss</li>
                    <li>Software may experience downtime or technical issues</li>
                    <li>No warranty is provided for software performance or accuracy</li>
                  </ul>
                </div>
              </div>
            </div>

            <h2 className="text-xl font-semibold mb-4">7. Intellectual Property</h2>
            <p className="mb-6">
              All software, algorithms, trading strategies, and documentation remain the intellectual property of Botli. Users may not reverse engineer, distribute, or create derivative works without explicit written permission.
            </p>

            <h2 className="text-xl font-semibold mb-4">8. Service Availability</h2>
            <p className="mb-6">
              We strive to maintain high service availability but cannot guarantee uninterrupted service. Scheduled maintenance and unexpected downtime may occur. Users should not rely solely on Botli for time-critical trading decisions.
            </p>

            <h2 className="text-xl font-semibold mb-4">9. Limitation of Liability</h2>
            <p className="mb-6">
              Botli's liability is limited to the software service fees paid. We are not liable for trading losses, missed opportunities, or any consequential damages arising from software use.
            </p>

            <h2 className="text-xl font-semibold mb-4">10. Termination</h2>
            <p className="mb-6">
              Either party may terminate this agreement at any time. Upon termination, your access to the software platform will cease, but these terms will continue to apply to prior use.
            </p>

            <h2 className="text-xl font-semibold mb-4">11. Governing Law</h2>
            <p className="mb-6">
              This agreement is governed by the laws of the jurisdiction where Botli operates, without regard to conflict of law principles.
            </p>

            <div className="bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-800 rounded-lg p-6 mt-8">
              <div className="flex items-start space-x-3">
                <FileText className="h-6 w-6 text-gray-600 dark:text-gray-400 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-gray-800 dark:text-gray-200 mb-2">Agreement Acceptance</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    By using Botli software services, you acknowledge that you have read, understood, and agree to be bound by this Software Service Agreement. This agreement constitutes the complete understanding between you and Botli regarding the software services provided.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <CFTCFooter />
    </div>
  );
}