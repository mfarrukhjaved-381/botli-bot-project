import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { AlertTriangle, Shield } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface NDAModalProps {
  isOpen: boolean;
  onAccept: () => void;
}

export function NDAModal({ isOpen, onAccept }: NDAModalProps) {
  const [hasRead, setHasRead] = useState(false);
  const [isAccepting, setIsAccepting] = useState(false);
  const { toast } = useToast();

  const handleAccept = async () => {
    if (!hasRead) {
      toast({
        title: "Confirmation Required",
        description: "Please confirm you have read and understood the NDA terms.",
        variant: "destructive",
      });
      return;
    }

    setIsAccepting(true);
    try {
      const response = await apiRequest("POST", "/api/user/accept-nda", { ndaVersion: "1.0" });
      
      if (response.ok) {
        toast({
          title: "NDA Accepted",
          description: "You have successfully accepted the Non-Disclosure Agreement.",
        });
        
        // Update session storage for cross-context sync
        localStorage.setItem('botli_nda_accepted', JSON.stringify({
          accepted: true,
          timestamp: Date.now(),
          version: "1.0"
        }));
        
        // Broadcast to other windows
        localStorage.setItem('botli_session_sync', Date.now().toString());
        
        onAccept();
      } else {
        throw new Error(`Server responded with status ${response.status}`);
      }
    } catch (error: any) {
      console.error("NDA acceptance error:", error);
      
      // Handle authentication errors specifically
      if (error.message?.includes('401') || error.message?.includes('Authentication')) {
        toast({
          title: "Authentication Required",
          description: "Please log in again to accept the NDA.",
          variant: "destructive",
        });
        
        // Redirect to login after a delay
        setTimeout(() => {
          window.location.href = '/auth';
        }, 2000);
      } else {
        toast({
          title: "Error",
          description: "Failed to accept NDA. Please try again.",
          variant: "destructive",
        });
      }
    } finally {
      setIsAccepting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogContent className="max-w-4xl h-[90vh] flex flex-col p-0">
        <DialogHeader className="p-6 pb-4 flex-shrink-0">
          <div className="flex items-center gap-3">
            <Shield className="h-6 w-6 text-primary" />
            <DialogTitle className="text-xl">
              Non-Disclosure Agreement
            </DialogTitle>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <AlertTriangle className="h-4 w-4" />
            <span>Required for platform access</span>
          </div>
        </DialogHeader>

        <ScrollArea className="px-6 flex-1 overflow-y-auto">
          <div className="space-y-6 text-sm leading-relaxed">
            {/* Header */}
            <div className="border rounded-lg p-4 bg-muted/50">
              <h3 className="font-semibold mb-2">Botli Platform Non-Disclosure Agreement</h3>
              <p className="text-xs text-muted-foreground">
                Effective Date: {new Date().toLocaleDateString()}<br />
                Creator and Platform Owner: Justin Brown
              </p>
            </div>

            {/* Main Agreement */}
            <div className="space-y-4">
              <section>
                <h4 className="font-semibold text-foreground mb-2">1. Confidential Information</h4>
                <p>
                  You acknowledge that through your use of the Botli platform, you will have access to highly confidential and proprietary information including but not limited to:
                </p>
                <ul className="list-disc pl-6 mt-2 space-y-1">
                  <li>Source code, algorithms, and software architecture</li>
                  <li>Trading strategies, signal processing methodologies, and bot configurations</li>
                  <li>Database schemas, API designs, and system integrations</li>
                  <li>Business models, pricing strategies, and competitive advantages</li>
                  <li>User interface designs, workflow processes, and platform functionality</li>
                  <li>Technical documentation, system specifications, and implementation details</li>
                </ul>
              </section>

              <section>
                <h4 className="font-semibold text-foreground mb-2">2. Non-Competition and Non-Development</h4>
                <p>
                  You expressly agree and warrant that you are NOT currently:
                </p>
                <ul className="list-disc pl-6 mt-2 space-y-1">
                  <li>Developing, planning, or involved in creating a competing trading bot platform</li>
                  <li>Working for or consulting with any cryptocurrency trading platform competitor</li>
                  <li>Reverse engineering or attempting to replicate similar trading technologies</li>
                  <li>Planning to create derivative works based on Botli's concepts or architecture</li>
                </ul>
                <p className="mt-2 font-medium">
                  You further agree NOT to engage in any such activities for a period of 24 months following your last access to the Botli platform.
                </p>
              </section>

              <section>
                <h4 className="font-semibold text-foreground mb-2">3. Intellectual Property Protection</h4>
                <p>
                  You acknowledge that ALL aspects of the Botli platform, including but not limited to its unique architecture, innovative trading algorithms, user experience design, and overall concept, are the exclusive intellectual property of Justin Brown. You agree to:
                </p>
                <ul className="list-disc pl-6 mt-2 space-y-1">
                  <li>Respect all copyright, trademark, and patent rights</li>
                  <li>Not copy, modify, distribute, or create derivative works</li>
                  <li>Not attempt to decompile, reverse engineer, or extract source code</li>
                  <li>Not use any learned methodologies for competing purposes</li>
                </ul>
              </section>

              <section>
                <h4 className="font-semibold text-foreground mb-2">4. Strict Confidentiality Obligations</h4>
                <p>
                  You agree to maintain absolute confidentiality regarding ALL information accessed through Botli. This includes:
                </p>
                <ul className="list-disc pl-6 mt-2 space-y-1">
                  <li>Not disclosing technical details, methodologies, or system designs to third parties</li>
                  <li>Not discussing platform architecture or implementation strategies publicly</li>
                  <li>Not sharing screenshots, code snippets, or system documentation</li>
                  <li>Not using any knowledge gained for competitive intelligence purposes</li>
                </ul>
              </section>

              <section>
                <h4 className="font-semibold text-foreground mb-2">5. Legal Remedies and Enforcement</h4>
                <p>
                  You understand that violation of this agreement would cause irreparable harm to Justin Brown and Botli. Therefore, you agree that:
                </p>
                <ul className="list-disc pl-6 mt-2 space-y-1">
                  <li>Monetary damages alone would be insufficient remedy for breach</li>
                  <li>Justin Brown is entitled to immediate injunctive relief without posting bond</li>
                  <li>You are liable for all attorney fees and costs incurred in enforcement</li>
                  <li>Liquidated damages of $500,000 per breach may be assessed</li>
                </ul>
              </section>

              <section>
                <h4 className="font-semibold text-foreground mb-2">6. Governing Law and Jurisdiction</h4>
                <p>
                  This agreement is governed by applicable state and federal laws. Any disputes shall be resolved through binding arbitration, with the prevailing party entitled to attorney fees and costs.
                </p>
              </section>

              <section>
                <h4 className="font-semibold text-foreground mb-2">7. Acknowledgment of Understanding</h4>
                <p className="font-medium">
                  By accepting this NDA, you confirm that you have read, understood, and agree to be legally bound by all terms. You acknowledge that you are entering this agreement voluntarily and with full understanding of its implications.
                </p>
              </section>
            </div>

            {/* Footer Warning */}
            <div className="border rounded-lg p-4 bg-destructive/10 border-destructive/20">
              <div className="flex items-center gap-2 text-destructive font-medium mb-2">
                <AlertTriangle className="h-4 w-4" />
                Important Legal Notice
              </div>
              <p className="text-xs text-destructive/80">
                This is a legally binding agreement. Violation may result in immediate account termination, 
                legal action, and significant financial penalties. If you cannot agree to these terms, 
                you must immediately discontinue use of the Botli platform.
              </p>
            </div>
          </div>
        </ScrollArea>

        <div className="p-6 pt-4 border-t space-y-4 flex-shrink-0 bg-background">
          <div className="flex items-start space-x-3">
            <Checkbox 
              id="nda-read" 
              checked={hasRead} 
              onCheckedChange={(checked) => setHasRead(checked === true)}
              className="mt-1"
            />
            <label 
              htmlFor="nda-read" 
              className="text-sm font-medium leading-relaxed cursor-pointer"
            >
              I have read, understood, and agree to be legally bound by this Non-Disclosure Agreement
            </label>
          </div>
          
          <div className="flex justify-end pt-2">
            <Button 
              onClick={handleAccept}
              disabled={!hasRead || isAccepting}
              className="min-w-32 bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isAccepting ? "Processing..." : "Accept NDA"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}