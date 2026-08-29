import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { DollarSign, AlertTriangle, FileText, Users } from "lucide-react";

export interface BotCreatorEarningsDisclosureProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAccept: () => void;
  onReject: () => void;
}

export function BotCreatorEarningsDisclosure({
  open,
  onOpenChange,
  onAccept,
  onReject,
}: BotCreatorEarningsDisclosureProps) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [understandTerms, setUnderstandTerms] = useState(false);
  const [agreeToPolicy, setAgreeToPolicy] = useState(false);

  const canProceed = acknowledged && understandTerms && agreeToPolicy;

  const handleAccept = () => {
    if (canProceed) {
      onAccept();
      // Reset state for next time
      setAcknowledged(false);
      setUnderstandTerms(false);
      setAgreeToPolicy(false);
    }
  };

  const handleReject = () => {
    onReject();
    // Reset state
    setAcknowledged(false);
    setUnderstandTerms(false);
    setAgreeToPolicy(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-primary" />
            Bot Creator Earnings Disclosure
          </DialogTitle>
          <DialogDescription>
            Required reading before publishing your bot to the marketplace
          </DialogDescription>
        </DialogHeader>

        <Alert className="border-amber-200 bg-amber-50">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          <AlertTitle className="text-amber-800">Important Legal Notice</AlertTitle>
          <AlertDescription className="text-amber-700">
            You must read and acknowledge this earnings disclosure before publishing your bot to the Botli marketplace.
          </AlertDescription>
        </Alert>

        <ScrollArea className="h-96 w-full border rounded-md p-4">
          <div className="space-y-6 text-sm">
            <section>
              <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                Bot Creator Earnings Policy
              </h3>
              <p className="text-muted-foreground mb-4">
                <strong>Effective Date:</strong> June 22, 2025
              </p>
              
              <div className="space-y-4">
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <h4 className="font-semibold mb-2 text-green-800">Revenue Sharing Program</h4>
                  <p className="text-green-700 mb-2">
                    <strong>CREATOR EARNINGS:</strong> Bot creators earn 80% of subscription revenue generated 
                    by users who subscribe specifically to access their published bots.
                  </p>
                  <div className="bg-white rounded p-3 mt-2">
                    <p className="text-sm text-green-700 font-medium">Example Revenue Calculation:</p>
                    <ul className="text-xs text-green-600 mt-1 space-y-1">
                      <li>• User subscribes for $29/month to access your bot</li>
                      <li>• Creator receives: $23.20 (80% of $29)</li>
                      <li>• Botli retains: $5.80 (20% for platform costs)</li>
                      <li>• Monthly payouts via PayPal or bank transfer</li>
                    </ul>
                  </div>
                </div>

                <div className="bg-muted/50 rounded-lg p-4">
                  <h4 className="font-semibold mb-2">Revenue Sharing Details</h4>
                  <div className="space-y-2 text-sm text-muted-foreground">
                    <p><strong>Creator Share:</strong> 80% of direct bot subscription revenue</p>
                    <p><strong>Platform Fee:</strong> 20% (covers hosting, payment processing, support, infrastructure)</p>
                    <p><strong>Payment Schedule:</strong> Monthly payouts on the 15th of each month</p>
                    <p><strong>Minimum Payout:</strong> $25 minimum threshold for payment processing</p>
                    <p><strong>Payment Methods:</strong> PayPal, bank transfer (ACH/wire), or Stripe Express</p>
                  </div>
                </div>

                <div className="bg-muted/50 rounded-lg p-4">
                  <h4 className="font-semibold mb-2">Additional Revenue Opportunities</h4>
                  <ul className="list-disc pl-5 space-y-1 text-muted-foreground text-sm">
                    <li>Performance bonuses for top-performing bots</li>
                    <li>Featured placement earnings for exceptional strategies</li>
                    <li>Creator recognition and promotional benefits</li>
                    <li>Referral bonuses for bringing new users to the platform</li>
                  </ul>
                </div>

                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                  <h4 className="font-semibold mb-2 text-amber-800">Earnings Disclaimer</h4>
                  <p className="text-amber-700 text-sm">
                    <strong>IMPORTANT:</strong> While creators earn 80% of subscription revenue from their bots, 
                    earnings depend entirely on user adoption and bot performance. Publishing a bot does not 
                    guarantee subscribers or revenue. Success factors include bot performance, user satisfaction, 
                    market conditions, and competition from other creators.
                  </p>
                </div>
              </div>
            </section>

            <section>
              <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                Creator Responsibilities
              </h3>
              
              <div className="space-y-3">
                <div className="border-l-4 border-primary pl-3">
                  <h4 className="font-medium">Content Quality</h4>
                  <p className="text-sm text-muted-foreground">
                    You are responsible for ensuring your bot strategies are well-tested, properly documented, 
                    and include accurate performance metrics and risk disclosures.
                  </p>
                </div>
                
                <div className="border-l-4 border-primary pl-3">
                  <h4 className="font-medium">Performance Claims</h4>
                  <p className="text-sm text-muted-foreground">
                    All performance data must be accurate and verifiable. Misleading performance claims 
                    may result in bot removal and account suspension.
                  </p>
                </div>
                
                <div className="border-l-4 border-primary pl-3">
                  <h4 className="font-medium">User Support</h4>
                  <p className="text-sm text-muted-foreground">
                    Published bot creators may be contacted by users with questions about bot performance 
                    and are expected to provide reasonable support when possible.
                  </p>
                </div>
              </div>
            </section>

            <section>
              <h3 className="text-lg font-semibold mb-3">Legal Terms</h3>
              
              <div className="space-y-3 text-xs text-muted-foreground">
                <p>
                  <strong>Intellectual Property:</strong> You retain ownership of your bot strategies while 
                  granting Botli a license to distribute them through the marketplace.
                </p>
                
                <p>
                  <strong>Platform Changes:</strong> Botli reserves the right to modify marketplace terms, 
                  revenue sharing policies, and bot publication requirements with 30 days notice to creators.
                </p>
                
                <p>
                  <strong>Removal Rights:</strong> Botli may remove bots that violate terms of service, 
                  contain inaccurate information, or receive consistent negative user feedback.
                </p>
                
                <p>
                  <strong>Tax Responsibility:</strong> All earnings from bot marketplace revenue sharing are your 
                  responsibility to report and pay applicable taxes. Botli will provide 1099 tax forms for US 
                  creators earning $600+ annually. International creators are responsible for their own tax compliance.
                </p>
                
                <p>
                  <strong>Revenue Sharing Terms:</strong> The 80% creator revenue share is guaranteed for published 
                  bots. Botli will provide 30 days written notice of any changes to revenue sharing percentages, 
                  with existing bots grandfathered under current terms.
                </p>
              </div>
            </section>

            <section className="border-t pt-4">
              <h3 className="text-lg font-semibold mb-3">Contact Information</h3>
              <div className="text-sm space-y-1">
                <p><strong>Creator Support:</strong> creators@botli.io</p>
                <p><strong>Legal Questions:</strong> legal@botli.io</p>
                <p><strong>General Support:</strong> support@botli.io</p>
              </div>
            </section>
          </div>
        </ScrollArea>

        <div className="space-y-3">
          <div className="flex items-center space-x-2">
            <Checkbox 
              id="acknowledge" 
              checked={acknowledged}
              onCheckedChange={(checked) => setAcknowledged(checked as boolean)}
            />
            <Label htmlFor="acknowledge" className="text-sm">
              I acknowledge that I have read and understand the Bot Creator Earnings Disclosure
            </Label>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox 
              id="understand" 
              checked={understandTerms}
              onCheckedChange={(checked) => setUnderstandTerms(checked as boolean)}
            />
            <Label htmlFor="understand" className="text-sm">
              I understand the 80% revenue sharing model and that earnings depend on user subscriptions
            </Label>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox 
              id="agree" 
              checked={agreeToPolicy}
              onCheckedChange={(checked) => setAgreeToPolicy(checked as boolean)}
            />
            <Label htmlFor="agree" className="text-sm">
              I agree to the Creator Responsibilities and Legal Terms outlined above
            </Label>
          </div>
        </div>

        <DialogFooter className="flex justify-between">
          <Button type="button" variant="outline" onClick={handleReject}>
            Cancel Publishing
          </Button>
          <Button 
            type="button" 
            onClick={handleAccept}
            disabled={!canProceed}
            className={!canProceed ? "opacity-50 cursor-not-allowed" : ""}
          >
            Accept & Continue Publishing
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}