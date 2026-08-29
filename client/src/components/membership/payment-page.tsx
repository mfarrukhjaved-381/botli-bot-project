import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { CreditCard, ArrowLeft, AlertTriangle, CheckCircle, Loader2 } from "lucide-react";
import { membershipDetails, membershipTiers } from "@shared/schema";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";

export default function PaymentPage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  
  // Simply store the tier key directly (simple, badass, legend)
  const [selectedTierKey, setSelectedTierKey] = useState<string>("simple");
  const [paymentMethod, setPaymentMethod] = useState<"card" | "apple">("card");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPaymentComplete, setIsPaymentComplete] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  // Get params from URL
  const urlParams = new URLSearchParams(window.location.search);
  const tierFromUrl = urlParams.get('tier');
  const isOnboarding = urlParams.get('from') === 'onboarding';
  
  // Set the tier from URL if available
  useEffect(() => {
    if (tierFromUrl) {
      // Find the key that matches this tier value
      const foundKey = Object.entries(membershipTiers)
        .find(([_, value]) => value === tierFromUrl)?.[0];
      
      if (foundKey) {
        setSelectedTierKey(foundKey);
      }
    }
  }, [tierFromUrl]);
  
  // Get the plan details - safely access with a default fallback
  const plan = membershipDetails[selectedTierKey as keyof typeof membershipDetails] || membershipDetails.simple;
  
  // Handle payment - super simplified version without toast dependency
  const handlePayment = () => {
    // Check if user is authenticated
    if (!user) {
      // Show error message
      setErrorMessage("Please log in to subscribe to a membership plan.");
      
      // Store the selected tier in session storage
      sessionStorage.setItem("selectedMembershipTier", selectedTierKey);
      
      // Redirect to auth page after a short delay
      setTimeout(() => {
        navigate("/auth");
      }, 1000);
      return;
    }
    
    // Clear any error message
    setErrorMessage(null);
    
    // Start payment processing
    setIsProcessing(true);
    
    // Simulate a delay for payment processing
    setTimeout(() => {
      // Set payment as complete
      setIsPaymentComplete(true);
      
      // Generate a mock transaction ID
      const mockTransactionId = `txn_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      
      // Store the membership tier in localStorage
      localStorage.setItem("membershipTier", selectedTierKey);
      localStorage.setItem("membershipPurchaseDate", new Date().toISOString());
      localStorage.setItem("membershipTransactionId", mockTransactionId);
      
      setIsProcessing(false);
    }, 1500);
  };

  return (
    <div className="container max-w-4xl mx-auto p-6 space-y-8">
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => {
            if (isOnboarding) {
              navigate('/membership/onboarding');
            } else {
              navigate('/?tab=membership');
            }
          }}
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h1 className="text-3xl font-bold">Complete Your {isOnboarding ? 'Setup' : 'Upgrade'}</h1>
      </div>

      {/* Membership Tier Selection */}
      <div className="grid grid-cols-3 gap-4">
        {Object.entries(membershipDetails)
          .filter(([tier]) => tier !== 'free')
          .map(([key, details]) => (
            <Card
              key={key}
              className={`p-6 cursor-pointer transition-all ${
                selectedTierKey === key
                  ? "border-primary ring-2 ring-primary"
                  : "hover:border-primary/50"
              }`}
              onClick={() => setSelectedTierKey(key)}
            >
              <div className="text-center">
                <h3 className="font-bold text-xl mb-2">{details.name}</h3>
                <div className="text-3xl font-bold text-primary">
                  ${details.price}
                  <span className="text-sm text-muted-foreground">/month</span>
                </div>
              </div>
            </Card>
          ))}
      </div>

      <Card className="mt-8 p-6">
        <div className="space-y-6">
          <div className="space-y-2">
            <h2 className="text-xl font-bold">Subscription Summary</h2>
            <div className="text-sm text-muted-foreground">
              <p>{plan.name} Plan</p>
            </div>
          </div>

          <div className="border-t pt-4">
            <div className="flex justify-between items-center">
              <span>Monthly Price</span>
              <span className="text-2xl font-bold">
                ${plan.price}
                <span className="text-sm text-muted-foreground">/month</span>
              </span>
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Payment Method</h3>

            <RadioGroup
              defaultValue="card"
              onValueChange={(value) => setPaymentMethod(value as "card" | "apple")}
              className="grid grid-cols-2 gap-4"
            >
              <div>
                <RadioGroupItem
                  value="card"
                  id="card"
                  className="peer sr-only"
                />
                <Label
                  htmlFor="card"
                  className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-transparent p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary"
                >
                  <CreditCard className="mb-3 h-6 w-6" />
                  Credit Card
                </Label>
              </div>

              <div>
                <RadioGroupItem
                  value="apple"
                  id="apple"
                  className="peer sr-only"
                />
                <Label
                  htmlFor="apple"
                  className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-transparent p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary"
                >
                  <svg className="mb-3 h-6 w-6" viewBox="0 0 24 24">
                    <path
                      fill="currentColor"
                      d="M17.05 20.28c-.98.95-2.05.88-3.08.41-1.09-.47-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.41C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.53 4.08M13 7.19c-.06-2.37 1.91-4.38 4.24-4.19.14 2.37-1.99 4.42-4.24 4.19"
                    />
                  </svg>
                  Apple Pay
                </Label>
              </div>
            </RadioGroup>

            <div className="space-y-4">
              {isPaymentComplete ? (
                <div className="flex flex-col items-center py-6 text-center">
                  <CheckCircle className="h-12 w-12 text-green-500 mb-4" />
                  <h3 className="text-xl font-medium mb-2">Payment Successful!</h3>
                  <div className="bg-green-50 dark:bg-green-950/20 p-2 px-4 rounded-full mb-4">
                    <span className="text-green-700 dark:text-green-400 font-medium">${plan.price}/month - {plan.name} Plan</span>
                  </div>
                  <p className="text-muted-foreground mb-4 max-w-md">
                    Your subscription to the {plan.name} Plan has been activated.
                    All features are now available for your account.
                  </p>
                  <Button 
                    className="mt-4"
                    onClick={() => navigate('/')}
                  >
                    Go to Dashboard
                  </Button>
                </div>
              ) : (
                <>
                  <div className="rounded-md border border-yellow-400/40 bg-yellow-400/5 p-4 text-sm">
                    <div className="flex items-center gap-2 font-medium text-yellow-600 dark:text-yellow-400">
                      <AlertTriangle className="h-4 w-4" />
                      Important Membership Terms:
                    </div>
                    <ul className="list-disc pl-5 mt-2 space-y-1 text-muted-foreground">
                      <li>No Guarantees of Performance: Trading involves significant risks, and past performance does not guarantee future results.</li>
                      <li>No Refunds or Reimbursements: We are not responsible for financial losses incurred due to the use of our software.</li>
                      <li>Compliance and User Responsibility: Users are solely responsible for ensuring that their use of the Service complies with all applicable laws and regulations in their jurisdiction.</li>
                    </ul>
                    <p className="mt-2 text-muted-foreground">By proceeding with payment, you acknowledge that you have read and agree to our full Terms of Service.</p>
                  </div>
                  
                  <Button 
                    className="w-full" 
                    size="lg"
                    onClick={handlePayment}
                    disabled={isProcessing}
                  >
                    {isProcessing ? (
                      <span className="flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Processing...
                      </span>
                    ) : (
                      `Pay $${plan.price} monthly`
                    )}
                  </Button>
                  <p className="text-center text-sm text-muted-foreground">
                    Secure payment powered by Stripe
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}