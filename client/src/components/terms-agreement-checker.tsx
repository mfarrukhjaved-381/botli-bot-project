import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import TermsAgreementModal from "./terms-agreement-modal";

// Current terms of service version - MUST match the version in TermsAgreementModal
const CURRENT_TERMS_VERSION = "2.0"; // Updated for SaaS conversion

interface TermsAgreementCheckerProps {
  children: React.ReactNode;
}

/**
 * This component checks if the user has agreed to the terms of service.
 * If not, it shows the terms agreement modal.
 */
export function TermsAgreementChecker({ children }: TermsAgreementCheckerProps) {
  const { user, isLoading, isAuthenticated } = useAuth();
  const [showTermsModal, setShowTermsModal] = useState(false);
  
  // Check if the user needs to agree to terms when user data loads
  useEffect(() => {
    // Check localStorage first for any previous agreement (even for non-authenticated users)
    const generalAgreementKey = `botli_terms_v${CURRENT_TERMS_VERSION}_agreed`;
    const hasAgreedGenerally = localStorage.getItem(generalAgreementKey) === "agreed";
    
    if (hasAgreedGenerally) {
      console.log("General terms agreement found in localStorage - skipping modal");
      return;
    }
    
    // Only show terms modal for authenticated users
    if (!isLoading && isAuthenticated && user) {
      // Skip terms agreement for admin users - they have full system access
      if (user.isAdmin || user.role === 'admin') {
        console.log("Admin user - skipping terms agreement modal");
        // Set agreement flags so modal doesn't appear in other windows
        const agreementKey = `botli_terms_v${CURRENT_TERMS_VERSION}_user_${user.id}`;
        localStorage.setItem(agreementKey, "agreed");
        localStorage.setItem(generalAgreementKey, "agreed");
        return;
      }
      
      // More specific key that includes version to prevent confusion
      const agreementKey = `botli_terms_v${CURRENT_TERMS_VERSION}_user_${user.id}`;
      const hasAgreedLocally = localStorage.getItem(agreementKey) === "agreed";
      
      // If the user has already agreed locally to this specific version, don't show the modal
      if (hasAgreedLocally) {
        console.log("Terms agreement found in localStorage - skipping modal");
        return;
      }
      
      // Check if the user needs to agree based on server data
      const needsToAgree = !user.agreedToTerms || user.termsVersion !== CURRENT_TERMS_VERSION;
      
      if (needsToAgree) {
        console.log("User needs to agree to terms - showing modal");
        setShowTermsModal(true);
      } else {
        // User has agreed according to server, record this in localStorage to prevent future prompts
        console.log("User has agreed on server - recording in localStorage");
        localStorage.setItem(agreementKey, "agreed");
        localStorage.setItem(generalAgreementKey, "agreed"); // Also set general agreement
      }
    }
  }, [user, isLoading, isAuthenticated]);
  
  return (
    <>
      {children}
      
      {isAuthenticated && (
        <TermsAgreementModal
          open={showTermsModal}
          onOpenChange={setShowTermsModal}
          currentTermsVersion={CURRENT_TERMS_VERSION}
        />
      )}
    </>
  );
}

export default TermsAgreementChecker;