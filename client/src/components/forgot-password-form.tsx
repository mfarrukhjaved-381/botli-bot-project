import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";

// Define schema for the forgot password form
const forgotPasswordSchema = z.object({
  email: z.string().min(1, "Email is required").email("Invalid email format"),
});

type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordForm() {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [requestSent, setRequestSent] = useState(false);
  const [resetLink, setResetLink] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const form = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  const handleSubmit = async (data: ForgotPasswordFormData) => {
    setIsSubmitting(true);
    
    try {
      // First try the direct password reset endpoint which uses Gmail directly
      try {
        console.log('Trying direct password reset endpoint...');
        const directResponse = await fetch('/api/direct-password-reset/request', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ email: data.email }),
        });
        
        const directResult = await directResponse.json();
        
        if (directResponse.ok) {
          console.log('Direct password reset request successful');
          
          // Store reset link for development mode
          if (directResult.resetLink) {
            setResetLink(directResult.resetLink);
            console.log('Development Mode - Reset Link:', directResult.resetLink);
          }
          
          // Show success message
          setRequestSent(true);
          return;
        } else {
          console.log('Direct password reset failed, trying original endpoint');
        }
      } catch (directError) {
        console.error('Error with direct password reset:', directError);
        console.log('Falling back to original password reset endpoint');
      }
      
      // Fall back to original password reset endpoint
      const response = await fetch('/api/password-reset/request-reset', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: data.email }),
      });
      
      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.message || 'Failed to request password reset');
      }
      
      // Check if we're in development mode and have a reset link in the response
      if (result.dev && result.dev.resetLink) {
        setResetLink(result.dev.resetLink);
        console.log('Development Mode - Reset Link:', result.dev.resetLink);
        
        // If there's a preview URL for the email (from Ethereal), show that too
        if (result.dev.previewUrl) {
          setPreviewUrl(result.dev.previewUrl);
          console.log('Development Mode - Email Preview URL:', result.dev.previewUrl);
        }
      }
      
      // Show success message and reset form
      setRequestSent(true);
      form.reset();
      
      // Close dialog after 3 seconds
      setTimeout(() => {
        setIsOpen(false);
        setRequestSent(false);
      }, 3000);
      
    } catch (error: any) {
      console.error("Password reset request error:", error);
      toast({
        title: "Request Failed",
        description: error.message || "An error occurred. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant="link"
          className="px-0 font-normal text-xs text-muted-foreground hover:text-primary"
        >
          Forgot password?
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{requestSent ? "Check Your Email" : "Reset Your Password"}</DialogTitle>
          <DialogDescription>
            {requestSent 
              ? "If your email is registered, you will receive a password reset link shortly."
              : "Enter your email address and we'll send you a link to reset your password."}
          </DialogDescription>
        </DialogHeader>
        
        {!requestSent ? (
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleSubmit)}
              className="space-y-4"
            >
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="Enter your email address"
                        {...field}
                        disabled={isSubmitting}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <div className="flex justify-end space-x-2 pt-4">
                <DialogClose asChild>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isSubmitting}
                  >
                    Cancel
                  </Button>
                </DialogClose>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    "Send Reset Link"
                  )}
                </Button>
              </div>
            </form>
          </Form>
        ) : (
          <div className="flex flex-col items-center gap-4 py-4">
            {/* Display reset link in development mode */}
            {resetLink && (
              <div className="w-full p-3 bg-muted rounded-md">
                <p className="text-xs mb-1 font-semibold">Development Mode - Reset Link:</p>
                <div className="relative">
                  <div className="max-w-full overflow-x-auto text-xs rounded border p-2 bg-background">
                    <a 
                      href={resetLink} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-primary hover:underline break-all"
                    >
                      {resetLink}
                    </a>
                  </div>
                </div>
              </div>
            )}
            
            {/* Display email preview link if available */}
            {previewUrl && (
              <div className="w-full p-3 bg-muted rounded-md">
                <p className="text-xs mb-1 font-semibold">Development Mode - Email Preview:</p>
                <div className="relative">
                  <div className="max-w-full overflow-x-auto text-xs rounded border p-2 bg-background">
                    <a 
                      href={previewUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-primary hover:underline break-all"
                    >
                      View Email Preview
                    </a>
                  </div>
                </div>
              </div>
            )}
            
            <Button
              onClick={() => {
                setIsOpen(false);
                setRequestSent(false);
                setResetLink(null);
                setPreviewUrl(null);
              }}
            >
              Close
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}