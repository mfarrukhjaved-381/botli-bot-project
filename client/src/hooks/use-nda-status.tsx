import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./use-auth";
import { useEffect, useState } from "react";

export function useNDAStatus() {
  const { user } = useAuth();
  const [ndaOverride, setNdaOverride] = useState<boolean | null>(null);
  
  // Listen for NDA acceptance in other windows
  useEffect(() => {
    const handleSessionSync = () => {
      const storedNDA = localStorage.getItem('botli_nda_accepted');
      if (storedNDA) {
        try {
          const ndaData = JSON.parse(storedNDA);
          if (ndaData.accepted && Date.now() - ndaData.timestamp < 3600000) { // 1 hour
            setNdaOverride(true);
          }
        } catch (e) {
          console.warn('Failed to parse NDA storage data');
        }
      }
    };

    // Check on mount
    handleSessionSync();

    // Listen for storage changes
    window.addEventListener('storage', (e) => {
      if (e.key === 'botli_session_sync' || e.key === 'botli_nda_accepted') {
        handleSessionSync();
      }
    });

    return () => {
      window.removeEventListener('storage', handleSessionSync);
    };
  }, []);
  
  const query = useQuery({
    queryKey: ["/api/user"],
    enabled: !!user,
    refetchOnWindowFocus: true,
    staleTime: 0,
    select: (data: any) => ({
      needsNDA: !!user && !data?.ndaAccepted && !ndaOverride,
      ndaAccepted: data?.ndaAccepted || ndaOverride || false,
      ndaAcceptedAt: data?.ndaAcceptedAt,
      ndaVersion: data?.ndaVersion
    })
  });

  return query;
}