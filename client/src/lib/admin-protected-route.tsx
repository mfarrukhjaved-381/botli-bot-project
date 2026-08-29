import { useAuth } from "@/hooks/use-auth";
import { Loader2, ShieldAlert } from "lucide-react";
import { Redirect, Route } from "wouter";
import React from "react";
import { Button } from "@/components/ui/button";

// Special route protection for admin/support routes
export function AdminProtectedRoute({
  path,
  component: Component,
}: {
  path: string;
  component: React.ComponentType;
}) {
  const { user, isLoading } = useAuth();

  // Show loading spinner while authentication status is being determined
  if (isLoading) {
    return (
      <Route path={path}>
        <div className="flex items-center justify-center min-h-screen">
          <Loader2 className="h-8 w-8 animate-spin text-border" />
        </div>
      </Route>
    );
  }

  // If user is not logged in at all, redirect to auth page
  if (!user) {
    return (
      <Route path={path}>
        <Redirect to="/auth" />
      </Route>
    );
  }

  // Check if user has admin or support role - secure role-based authentication
  const isAdmin = user.isAdmin === true || 
                 user.role === 'admin' || 
                 user.role === 'support' || 
                 user.membershipTier === 'admin';
                 
  // Log user access details for debugging
  console.log('AdminProtectedRoute - Access check:', {
    userId: user.id,
    email: user.email,
    username: user.username,
    isAdmin: user.isAdmin,
    membershipTier: user.membershipTier,
    role: user.role,
    hasAccess: isAdmin
  });

  // If not admin, show access denied page
  if (!isAdmin) {
    return (
      <Route path={path}>
        <div className="flex flex-col items-center justify-center min-h-screen gap-4">
          <ShieldAlert className="h-16 w-16 text-destructive" />
          <h1 className="text-2xl font-bold">Access Denied</h1>
          <p className="text-muted-foreground text-center max-w-md">
            You do not have permission to access this page. 
            This area is restricted to admin and support staff only.
          </p>
          <Button 
            onClick={() => window.location.href = '/dashboard'}
            className="mt-4"
          >
            Return to Dashboard
          </Button>
        </div>
      </Route>
    );
  }

  // User is logged in and has admin access, render the component with comprehensive error handling
  try {
    // First try the normal React component render approach
    return (
      <Route path={path}>
        <div className="admin-protected-content" id="admin-protected-content">
          <Component />
        </div>
      </Route>
    );
  } catch (error) {
    console.error('Error rendering admin component:', error);
    
    // If React rendering fails, try a more direct approach with setTimeout
    // This helps avoid React's internal error handling mechanisms that might be causing issues
    setTimeout(() => {
      try {
        const container = document.getElementById('admin-protected-content');
        if (container) {
          // First, clear any existing content that might be causing issues
          container.innerHTML = '';
          
          // Create our fallback content
          const errorDiv = document.createElement('div');
          errorDiv.className = 'flex flex-col items-center justify-center min-h-screen gap-4';
          
          const icon = document.createElement('div');
          icon.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-destructive"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`;
          
          const title = document.createElement('h1');
          title.className = 'text-2xl font-bold';
          title.textContent = 'Component Error';
          
          const message = document.createElement('p');
          message.className = 'text-muted-foreground text-center max-w-md';
          message.textContent = `There was an error loading the admin component: ${error instanceof Error ? error.message : String(error)}`;
          
          const button = document.createElement('a');
          button.href = '/dashboard';
          button.className = 'px-4 py-2 bg-primary text-primary-foreground rounded-md mt-4 inline-block';
          button.textContent = 'Return to Dashboard';
          
          errorDiv.appendChild(icon);
          errorDiv.appendChild(title);
          errorDiv.appendChild(message);
          errorDiv.appendChild(button);
          
          container.appendChild(errorDiv);
        }
      } catch (fallbackError) {
        console.error('Even the fallback error handling failed:', fallbackError);
        // If all else fails, redirect to dashboard
        window.location.href = '/dashboard?error=admin-component-critical-failure';
      }
    }, 0);
    
    // Return empty div as placeholder until our setTimeout logic runs
    return (
      <Route path={path}>
        <div id="admin-protected-content" className="min-h-screen"></div>
      </Route>
    );
  }
}