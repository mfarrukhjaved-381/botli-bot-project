import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Shield, FileText } from "lucide-react";
import { Link } from "wouter";

export default function NDAPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Header */}
        <div className="mb-8">
          <Link href="/auth">
            <Button variant="ghost" className="mb-4">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Registration
            </Button>
          </Link>
          <div className="flex items-center gap-3 mb-4">
            <Shield className="h-8 w-8 text-primary" />
            <h1 className="text-3xl font-bold">Non-Disclosure Agreement</h1>
          </div>
          <p className="text-muted-foreground">
            BINGBOT Trading Platform - Confidentiality and Proprietary Information Protection
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Botli Non-Disclosure Agreement
            </CardTitle>
          </CardHeader>
          <CardContent className="prose prose-sm max-w-none space-y-6">
            <div className="space-y-4">
              <p className="text-muted-foreground text-sm">
                <strong>Effective Date:</strong> January 1, 2025<br />
                <strong>Version:</strong> 1.0<br />
                <strong>Last Updated:</strong> January 1, 2025
              </p>
            </div>

            <section className="space-y-4">
              <h2 className="text-xl font-semibold">1. Purpose and Scope</h2>
              <p>
                This Non-Disclosure Agreement ("Agreement") is entered into between Botli ("Company") and the user ("Recipient") 
                to protect confidential and proprietary information related to trading strategies, algorithms, market analysis, 
                and other intellectual property disclosed through the Botli platform.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-semibold">2. Definition of Confidential Information</h2>
              <p>
                "Confidential Information" includes, but is not limited to:
              </p>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li>Trading algorithms, strategies, and signal generation methodologies</li>
                <li>Market analysis techniques and proprietary indicators</li>
                <li>Software architecture, source code, and technical implementations</li>
                <li>User data, trading patterns, and performance metrics</li>
                <li>Business processes, marketing strategies, and operational procedures</li>
                <li>Financial information, pricing models, and revenue data</li>
                <li>Any information marked as confidential or that would reasonably be considered confidential</li>
              </ul>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-semibold">3. Obligations of the Recipient</h2>
              <p>The Recipient agrees to:</p>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li>Maintain strict confidentiality of all Confidential Information</li>
                <li>Use Confidential Information solely for personal trading purposes on the platform</li>
                <li>Not disclose, reproduce, or distribute any Confidential Information to third parties</li>
                <li>Not reverse engineer, decompile, or attempt to derive source code or algorithms</li>
                <li>Not use Confidential Information to develop competing products or services</li>
                <li>Implement reasonable security measures to protect Confidential Information</li>
                <li>Promptly notify Company of any unauthorized disclosure or use</li>
              </ul>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-semibold">4. Exceptions</h2>
              <p>
                This Agreement does not apply to information that:
              </p>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li>Is publicly available through no breach of this Agreement</li>
                <li>Was known to Recipient prior to disclosure by Company</li>
                <li>Is independently developed without use of Confidential Information</li>
                <li>Is required to be disclosed by law or court order (with prior notice to Company)</li>
              </ul>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-semibold">5. Intellectual Property Rights</h2>
              <p>
                All Confidential Information remains the exclusive property of Botli. No license or rights are granted 
                to the Recipient except as expressly set forth in this Agreement. The Recipient acknowledges that 
                unauthorized use or disclosure may cause irreparable harm to the Company.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-semibold">6. Term and Termination</h2>
              <p>
                This Agreement becomes effective upon acceptance and continues indefinitely. The obligations of confidentiality 
                survive termination of this Agreement and the Recipient's use of the platform. Upon termination, the Recipient 
                must cease all use of Confidential Information and delete or return any materials containing such information.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-semibold">7. Remedies</h2>
              <p>
                The Recipient acknowledges that breach of this Agreement may cause irreparable harm for which monetary damages 
                would be inadequate. Therefore, the Company is entitled to seek injunctive relief, specific performance, 
                and other equitable remedies, in addition to monetary damages and attorney's fees.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-semibold">8. Governing Law and Jurisdiction</h2>
              <p>
                This Agreement is governed by the laws of the jurisdiction where Botli operates. Any disputes arising 
                from this Agreement shall be resolved through binding arbitration or in the courts of competent jurisdiction.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-semibold">9. Miscellaneous</h2>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li>This Agreement constitutes the entire agreement regarding confidentiality</li>
                <li>Modifications must be in writing and signed by both parties</li>
                <li>If any provision is unenforceable, the remainder remains in effect</li>
                <li>Waiver of any breach does not waive future breaches</li>
                <li>This Agreement is binding upon successors and assigns</li>
              </ul>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-semibold">10. Contact Information</h2>
              <p>
                For questions regarding this Agreement, please contact:<br />
                <strong>Email:</strong> support@botli.io<br />
                <strong>Subject:</strong> NDA Inquiry
              </p>
            </section>

            <div className="mt-8 p-4 bg-muted/50 rounded-lg">
              <p className="text-sm text-muted-foreground">
                <strong>Important:</strong> By checking the NDA acceptance box during registration, you acknowledge that you have 
                read, understood, and agree to be legally bound by all terms and conditions of this Non-Disclosure Agreement. 
                This Agreement is essential for protecting the proprietary trading technologies and intellectual property that 
                make BINGBOT's services possible.
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="mt-8 text-center">
          <Link href="/auth">
            <Button>
              Return to Registration
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}