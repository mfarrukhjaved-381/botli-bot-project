import { CFTCComplianceDisclaimer } from "@/components/cftc-compliance-disclaimer";
import { CFTCFooter } from "@/components/cftc-footer";
import { AlertTriangle, TrendingDown, Clock, Zap } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function RiskDisclosurePage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="space-y-8">
          <div className="text-center">
            <h1 className="text-3xl font-bold mb-4">Risk Disclosure Statement</h1>
            <p className="text-muted-foreground">Effective Date: June 15, 2025</p>
            <p className="text-sm text-primary font-semibold mt-2">
              Required Reading for All Users - CFTC Rule 4.14(a)(8) Compliance
            </p>
          </div>

          <Alert className="border-muted bg-muted/50">
            <AlertTriangle className="h-5 w-5 text-primary" />
            <AlertTitle className="text-foreground">CRITICAL RISK WARNING</AlertTitle>
            <AlertDescription className="text-muted-foreground">
              <strong>CRYPTOCURRENCY TRADING INVOLVES SUBSTANTIAL RISK OF LOSS AND IS NOT SUITABLE FOR ALL INVESTORS.</strong>
              <br />
              You should never trade with money you cannot afford to lose entirely.
            </AlertDescription>
          </Alert>

          <CFTCComplianceDisclaimer variant="full" />

          <div className="prose prose-sm max-w-none space-y-8">
            <section>
              <h2 className="text-xl font-semibold mb-4 flex items-center">
                <TrendingDown className="h-5 w-5 text-primary mr-2" />
                Market Risk Factors
              </h2>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="bg-muted/50 border border-muted rounded-lg p-4">
                  <h3 className="font-semibold text-foreground mb-2">Price Volatility</h3>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>• Cryptocurrency prices can fluctuate dramatically</li>
                    <li>• 24/7 markets with no circuit breakers</li>
                    <li>• Rapid price movements can cause significant losses</li>
                    <li>• Market manipulation and "whale" activities</li>
                  </ul>
                </div>
                <div className="bg-muted/50 border border-muted rounded-lg p-4">
                  <h3 className="font-semibold text-foreground mb-2">Liquidity Risk</h3>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>• Low liquidity can amplify price movements</li>
                    <li>• Difficulty executing large trades</li>
                    <li>• Slippage during volatile periods</li>
                    <li>• Exchange outages during critical times</li>
                  </ul>
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-4 flex items-center">
                <Zap className="h-5 w-5 text-primary mr-2" />
                Automated Trading Risks
              </h2>
              <div className="space-y-4">
                <Alert className="border-muted bg-muted/50">
                  <AlertTriangle className="h-4 w-4 text-primary" />
                  <AlertDescription className="text-muted-foreground">
                    <strong>Automated Systems Risk:</strong> Trading bots can execute trades rapidly without human intervention, 
                    potentially amplifying both gains and losses in volatile market conditions.
                  </AlertDescription>
                </Alert>
                
                <div className="grid md:grid-cols-3 gap-4">
                  <div className="bg-muted/50 border border-muted rounded-lg p-4">
                    <h3 className="font-semibold text-foreground mb-2">Technical Failures</h3>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• Internet connectivity issues</li>
                      <li>• Exchange API failures</li>
                      <li>• Server downtime or crashes</li>
                      <li>• Software bugs or errors</li>
                    </ul>
                  </div>
                  
                  <div className="bg-muted/50 border border-muted rounded-lg p-4">
                    <h3 className="font-semibold text-foreground mb-2">Strategy Limitations</h3>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• Past performance ≠ future results</li>
                      <li>• Market conditions change</li>
                      <li>• Strategy may become obsolete</li>
                      <li>• Overfitting to historical data</li>
                    </ul>
                  </div>
                  
                  <div className="bg-muted/50 border border-muted rounded-lg p-4">
                    <h3 className="font-semibold text-foreground mb-2">Execution Risks</h3>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• Delayed order execution</li>
                      <li>• Partial fills and slippage</li>
                      <li>• Failed stop-loss orders</li>
                      <li>• Unexpected order rejections</li>
                    </ul>
                  </div>
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-4 flex items-center">
                <Clock className="h-5 w-5 text-primary mr-2" />
                Regulatory and Operational Risks
              </h2>
              <div className="space-y-4">
                <div className="bg-muted/50 border border-muted rounded-lg p-4">
                  <h3 className="font-semibold text-foreground mb-3">Regulatory Changes</h3>
                  <p className="text-sm text-muted-foreground mb-2">
                    Cryptocurrency regulations are evolving rapidly and may impact trading activities:
                  </p>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>• New government restrictions or bans</li>
                    <li>• Tax law changes affecting crypto trading</li>
                    <li>• Exchange compliance requirements</li>
                    <li>• Cross-border transaction limitations</li>
                  </ul>
                </div>
                
                <div className="bg-muted/50 border border-muted rounded-lg p-4">
                  <h3 className="font-semibold text-foreground mb-3">Security Risks</h3>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>• Exchange hacks and security breaches</li>
                    <li>• API key compromise or theft</li>
                    <li>• Phishing attacks and social engineering</li>
                    <li>• Loss of private keys or credentials</li>
                  </ul>
                </div>
              </div>
            </section>

            <section className="bg-muted/50 border-2 border-muted rounded-lg p-6">
              <h2 className="text-xl font-semibold mb-4 text-foreground">Important Disclaimers</h2>
              <div className="space-y-3 text-sm text-muted-foreground">
                <p><strong>No Investment Advice:</strong> Botli provides educational tools only. We are not investment advisors and do not provide financial advice.</p>
                <p><strong>Educational Purpose:</strong> All trading bots and signals are for educational and informational purposes only.</p>
                <p><strong>Past Performance:</strong> Historical results do not guarantee future performance. Markets can behave differently than expected.</p>
                <p><strong>Suitability:</strong> Cryptocurrency trading may not be suitable for your financial situation. Consult a qualified financial advisor.</p>
                <p><strong>User Responsibility:</strong> You are solely responsible for all trading decisions and their consequences.</p>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-4">Risk Management Guidelines</h2>
              <div className="bg-muted/50 border border-muted rounded-lg p-4">
                <h3 className="font-semibold text-foreground mb-3">Recommended Practices</h3>
                <ul className="text-sm text-muted-foreground space-y-2">
                  <li>• Never risk more than you can afford to lose completely</li>
                  <li>• Start with small position sizes while learning</li>
                  <li>• Use proper stop-loss orders to limit downside</li>
                  <li>• Diversify across multiple strategies and assets</li>
                  <li>• Monitor your positions regularly</li>
                  <li>• Keep detailed records for tax purposes</li>
                  <li>• Stay informed about market conditions and news</li>
                  <li>• Test strategies with paper trading first</li>
                </ul>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-4">CFTC Regulatory Notice</h2>
              <div className="bg-muted/50 border border-muted rounded-lg p-4">
                <p className="text-sm text-muted-foreground">
                  Botli operates under CFTC Rule 4.14(a)(8) exemption as an educational platform serving fewer than 15 users. 
                  We are not registered as a Commodity Trading Advisor (CTA) with the CFTC. This risk disclosure is provided 
                  in compliance with commodity trading regulations and educational platform requirements.
                </p>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-4">Acknowledgment</h2>
              <p className="text-sm">
                By using Botli, you acknowledge that you have read, understood, and agree to this Risk Disclosure Statement. 
                You understand the substantial risks involved in cryptocurrency trading and that losses can exceed your initial investment.
              </p>
              <p className="text-sm mt-2 font-semibold text-red-600">
                If you do not understand these risks or are not comfortable with the potential for significant losses, 
                do not use this platform for trading activities.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">Contact Information</h2>
              <p className="text-sm">
                For questions about these risks or our platform: 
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