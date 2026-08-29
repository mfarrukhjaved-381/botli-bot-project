import { useEffect } from 'react';
import { useLocation } from 'wouter';
import { useAuth } from './use-auth';

/**
 * Unified Authentication Manager
 * 
 * Ensures both preview window and expanded view maintain identical authentication state.
 * Synchronizes login/logout actions across all browser contexts.
 */
export function useUnifiedAuth() {
  const { user, isLoading, logoutMutation } = useAuth();
  const [, setLocation] = useLocation();

  // Listen for authentication state changes from other contexts (with debouncing to prevent loops)
  useEffect(() => {
    let logoutTimeout: NodeJS.Timeout;
    
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'botli_session_sync') {
        const value = e.newValue;
        if (value?.startsWith('logout-')) {
          // Debounce logout events to prevent infinite loops
          if (logoutTimeout) {
            clearTimeout(logoutTimeout);
          }
          
          logoutTimeout = setTimeout(() => {
            console.log('Unified auth: Logout detected from other context');
            if (user && !logoutMutation.isPending) {
              // Only trigger logout if not already in progress
              logoutMutation.mutate();
            }
          }, 500); // 500ms debounce
          
        } else if (value && !value.startsWith('logout-')) {
          // Another context logged in - refresh our auth state
          console.log('Unified auth: Login detected from other context');
          window.location.reload(); // Force refresh to sync state
        }
      }
    };

    // Listen for cross-context auth changes
    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      if (logoutTimeout) {
        clearTimeout(logoutTimeout);
      }
    };
  }, [user, logoutMutation]);

  // Force consistent behavior: redirect to auth if not authenticated
  useEffect(() => {
    if (!isLoading && !user) {
      const currentPath = window.location.pathname;
      if (currentPath !== '/auth' && !currentPath.startsWith('/auth')) {
        console.log('Unified auth: User not authenticated, redirecting to auth');
        setLocation('/auth');
      }
    }
  }, [user, isLoading, setLocation]);

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    logout: () => logoutMutation.mutate()
  };
}