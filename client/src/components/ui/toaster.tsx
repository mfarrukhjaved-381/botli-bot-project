import * as React from "react"
import { useToast } from "@/hooks/use-toast"
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast"

export function Toaster() {
  const { toasts } = useToast()

  // Helper function to safely convert descriptions to strings
  const formatDescription = (description: any): string | null => {
    if (!description) return null;
    
    if (typeof description === 'string') {
      return description;
    }
    
    if (description instanceof Error) {
      return description.message || 'An error occurred';
    }
    
    if (typeof description === 'object') {
      try {
        // If it's a response object or has a message property
        if (description.message) {
          return description.message;
        }
        
        // Try to stringify (but handle circular references)
        return JSON.stringify(description) || 'Unknown error';
      } catch (e) {
        return 'Error displaying message';
      }
    }
    
    // If all else fails, convert to string
    return String(description);
  };

  return (
    <ToastProvider>
      {toasts.map(function ({ id, title, description, action, ...props }) {
        const formattedDescription = formatDescription(description);
        
        // Only pass valid props to the Toast component
        // Safely extract necessary properties with defaults (excluding key)
        const safeProps = {
          variant: props.variant || "default",
          className: props.className || "",
          open: props.open !== undefined ? props.open : true,
          onOpenChange: props.onOpenChange || undefined,
        };
        
        return (
          <Toast key={id} {...safeProps}>
            <div className="grid gap-1">
              {title && <ToastTitle>{title}</ToastTitle>}
              {formattedDescription && (
                <ToastDescription>{formattedDescription}</ToastDescription>
              )}
            </div>
            {action}
            <ToastClose />
          </Toast>
        )
      })}
      <ToastViewport />
    </ToastProvider>
  )
}
