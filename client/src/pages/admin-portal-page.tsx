import { ErrorBoundary } from '@/components/error-boundary';
import { AdminPortal } from '@/components/dashboard/admin-portal';
import { Shield } from 'lucide-react';

/**
 * Ultra-stable AdminPortalPage that uses a completely isolated implementation
 * with minimal dependencies to avoid common React issues.
 */
export default function AdminPortalPage() {
  console.log('AdminPortalPage rendered - using ultra-stable version');
  
  // Use a direct component mount with multiple safety layers
  try {
    return (
      <ErrorBoundary
        fallback={
          <div className="flex flex-col items-center justify-center min-h-screen gap-4">
            <Shield className="h-16 w-16 text-destructive" />
            <h1 className="text-2xl font-bold">Admin Portal Error</h1>
            <p className="text-muted-foreground text-center max-w-md">
              There was an error loading the admin portal. Please try again later or contact technical support.
            </p>
            <a href="/dashboard" className="text-primary hover:underline mt-4">
              Return to Dashboard
            </a>
          </div>
        }
      >
        <div id="admin-portal-container">
          <AdminPortal />
        </div>
      </ErrorBoundary>
    );
  } catch (error) {
    // Ultimate fallback if even the error boundary fails
    console.error("Critical admin portal error:", error);
    
    // Use direct DOM manipulation as last resort
    setTimeout(() => {
      const element = document.getElementById('root');
      if (element) {
        element.innerHTML = `
          <div class="flex flex-col items-center justify-center min-h-screen gap-4">
            <div class="text-red-500" style="font-size: 48px;">⚠️</div>
            <h1 class="text-2xl font-bold">Critical Admin Portal Error</h1>
            <p class="text-gray-500 text-center max-w-md">
              A critical error occurred while loading the admin portal.
            </p>
            <a href="/dashboard" class="text-blue-500 hover:underline mt-4">
              Return to Dashboard
            </a>
          </div>
        `;
      }
    }, 0);
    
    return null;
  }
}