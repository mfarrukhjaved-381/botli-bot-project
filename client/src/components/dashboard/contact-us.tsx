import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { MessageCircle, RefreshCw, Clock, AlertCircle } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";

// Support message type
interface SupportMessage {
  id: number;
  userId: number;
  subject: string;
  message: string;
  isRead: boolean;
  adminResponse: string | null;
  responseUserId: number | null;
  createdAt: string;
  respondedAt: string | null;
  status: 'open' | 'in-progress' | 'resolved' | 'closed';
}

export default function ContactUs() {
  const [activeTab, setActiveTab] = useState<string>("message");
  const [message, setMessage] = useState<string>("");
  const [subject, setSubject] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState<boolean>(false);
  const [userMessages, setUserMessages] = useState<SupportMessage[]>([]);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const handleSendMessage = async () => {
    if (!user) {
      toast({
        title: "Authentication Required",
        description: "Please log in to send a support message. Your message cannot be processed until you're logged in.",
        variant: "destructive",
      });
      return;
    }
    
    if (!message.trim()) {
      toast({
        title: "Message Required",
        description: "Please enter a message to send",
        variant: "destructive",
      });
      return;
    }

    if (!subject.trim()) {
      toast({
        title: "Subject Required",
        description: "Please enter a subject for your message",
        variant: "destructive",
      });
      return;
    }

    console.log('Sending support message for user ID:', user.id);
    setIsLoading(true);
    
    try {
      console.log('Sending support message with subject:', subject);
      console.log('Message body length:', message.length);
      
      // Create fetch options with all needed headers and proper TypeScript types
      const fetchOptions: RequestInit = {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          "X-Requested-With": "XMLHttpRequest" // For CORS handling
        },
        credentials: "include" as RequestCredentials, // Explicitly cast for TypeScript
        body: JSON.stringify({
          subject,
          message,
        }),
      };
      
      console.log('Request options:', fetchOptions);
      console.log('Using URL: /api/support/send-message');
      const response = await fetch("/api/support/send-message", fetchOptions);
      
      console.log('Support message response received:', {
        status: response.status,
        statusText: response.statusText,
        contentType: response.headers.get('content-type'),
        corsOrigin: response.headers.get('access-control-allow-origin')
      });

      console.log('Support message response status:', response.status);
      
      // Handle non-success status codes
      if (!response.ok) {
        let errorMessage = `Failed to send message: ${response.status} ${response.statusText}`;
        
        try {
          // Try to parse error as JSON first
          const contentType = response.headers.get('content-type');
          if (contentType && contentType.includes('application/json')) {
            const errorData = await response.json();
            if (errorData.message) {
              errorMessage = errorData.message;
            }
          } else {
            // If not JSON, get as text
            const errorText = await response.text();
            console.error('Error response from server:', errorText);
            if (errorText && errorText.length < 200) {
              errorMessage = errorText;
            }
          }
        } catch (parseError) {
          console.error('Error parsing error response:', parseError);
        }
        
        throw new Error(errorMessage);
      }

      const data = await response.json();
      console.log('Support message response data:', data);

      if (!data.success) {
        throw new Error(data.message || "Failed to send message");
      }

      toast({
        title: "Message sent",
        description: "Your message has been sent to the admin team",
      });

      // Clear the form
      setSubject("");
      setMessage("");
      
      // Refresh support messages if there's a query for them
      queryClient.invalidateQueries({ queryKey: ["/api/support/user-messages"] });
      
      // After sending a message, fetch user messages again to show the new one
      setTimeout(() => {
        fetchUserMessages();
      }, 500);
    } catch (error) {
      console.error('Error details:', error);
      toast({
        title: "Error sending message",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // AI chat functionality removed

  // Function to fetch user's support messages
  const fetchUserMessages = async () => {
    if (!user) {
      console.log('No user found, cannot fetch messages');
      setUserMessages([]);
      setIsLoadingMessages(false);
      return;
    }
    
    console.log('User authenticated, attempting to fetch messages for user ID:', user.id);
    setIsLoadingMessages(true);
    
    try {
      console.log('Fetching user support messages with credentials included...');
      // Fix TypeScript errors with explicit type and proper credentials value
      const fetchOptions: RequestInit = {
        method: 'GET',
        headers: {
          "Accept": "application/json",
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest" // Add this header for CORS requests
        },
        credentials: "include" as RequestCredentials // Explicitly cast to RequestCredentials type
      };
      
      console.log('Fetch options:', fetchOptions);
      const response = await fetch('/api/support/user-messages', fetchOptions);
      
      console.log('User messages response status:', response.status);
      console.log('User messages response headers:', {
        contentType: response.headers.get('content-type'),
        cors: response.headers.get('access-control-allow-origin')
      });
      
      if (!response.ok) {
        if (response.status === 401) {
          toast({
            title: 'Authentication Required',
            description: 'Please log in to view your support messages.',
            variant: 'default',
          });
          setUserMessages([]);
          return;
        }
        
        let errorMessage = `Failed to fetch user messages: ${response.status} ${response.statusText}`;
        
        try {
          // Try to parse error as JSON first
          const contentType = response.headers.get('content-type');
          if (contentType && contentType.includes('application/json')) {
            const errorData = await response.json();
            if (errorData.message) {
              errorMessage = errorData.message;
            }
          } else {
            // If not JSON, get as text
            const errorText = await response.text();
            console.error('Error response from server:', errorText);
            if (errorText && errorText.length < 200) {
              errorMessage = errorText;
            }
          }
        } catch (parseError) {
          console.error('Error parsing error response:', parseError);
        }
        
        throw new Error(errorMessage);
      }
      
      const data = await response.json();
      console.log('User messages data:', data);
      
      if (!data.success) {
        throw new Error(data.message || 'Failed to fetch messages');
      }
      
      // Get the messages array properly from the response
      const messagesData = data.messages || [];
      
      if (!Array.isArray(messagesData)) {
        console.error('User messages is not an array:', messagesData);
        throw new Error('Invalid response format: expected array of messages');
      }
      
      setUserMessages(messagesData);
    } catch (error) {
      console.error('Error fetching user messages:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to load your messages.',
        variant: 'destructive',
      });
    } finally {
      setIsLoadingMessages(false);
    }
  };
  
  // Format date string for display
  const formatDate = (dateString: string | null | undefined) => {
    if (!dateString) return 'N/A';
    
    const options: Intl.DateTimeFormatOptions = {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    };
    
    return new Date(dateString).toLocaleDateString('en-US', options);
  };
  
  // Get status badge styling based on status
  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'open':
        return 'secondary';
      case 'in-progress':
        return 'default';
      case 'resolved':
        return 'success';
      case 'closed':
        return 'destructive';
      default:
        return 'outline';
    }
  };
  
  // Load user messages when the component mounts or user changes
  useEffect(() => {
    if (user) {
      fetchUserMessages();
    }
  }, [user]);

  return (
    <div className="container mx-auto p-4 max-w-4xl">
      <h1 className="text-3xl font-bold mb-6">Contact Us</h1>
      
      {!user && (
        <Alert className="mb-6" variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Authentication Required</AlertTitle>
          <AlertDescription>
            You need to be logged in to send messages or view your message history. 
            Some features on this page are limited until you log in.
          </AlertDescription>
        </Alert>
      )}
      
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3 mb-6">
          <TabsTrigger value="message" className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4" />
            <span>New Message</span>
          </TabsTrigger>
          <TabsTrigger value="history" className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            <span>Message History</span>
          </TabsTrigger>
          <TabsTrigger value="support" className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4" />
            <span>Support Info</span>
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value="message">
          <Card>
            <CardHeader>
              <CardTitle>Send Message to Admin Team</CardTitle>
              <CardDescription>
                Our team will respond to your message as soon as possible.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="subject">Subject</Label>
                  <Input
                    id="subject"
                    placeholder="Enter the subject of your message"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="message">Message</Label>
                  <Textarea
                    id="message"
                    placeholder="Type your message here..."
                    className="min-h-[150px]"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                  />
                </div>
                
                <Button 
                  className="w-full" 
                  onClick={handleSendMessage}
                  disabled={isLoading}
                >
                  {isLoading ? "Sending..." : "Send Message"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle>My Support Messages</CardTitle>
              <CardDescription>
                View your message history and admin responses
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="mb-4 flex justify-end">
                <Button 
                  variant="outline" 
                  onClick={fetchUserMessages}
                  disabled={isLoadingMessages}
                  className="flex items-center gap-2"
                >
                  <RefreshCw className={`h-4 w-4 ${isLoadingMessages ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </Button>
              </div>
              
              {isLoadingMessages ? (
                <div className="h-60 flex items-center justify-center">
                  <RefreshCw className="animate-spin h-8 w-8 text-muted-foreground" />
                </div>
              ) : userMessages.length > 0 ? (
                <ScrollArea className="h-[500px]">
                  <div className="space-y-4">
                    {userMessages.map((msg) => (
                      <div key={msg.id} className="p-4 border rounded-lg">
                        <div className="flex items-center justify-between mb-2">
                          <h3 className="font-semibold text-lg">{msg.subject}</h3>
                          <Badge variant={getStatusBadgeVariant(msg.status) as any}>
                            {msg.status === 'open' ? 'Open' : 
                            msg.status === 'in-progress' ? 'In Progress' : 
                            msg.status === 'resolved' ? 'Resolved' : 
                            msg.status === 'closed' ? 'Closed' : msg.status}
                          </Badge>
                        </div>
                        
                        <div className="mb-2 text-sm text-muted-foreground">
                          <span>Sent: {formatDate(msg.createdAt)}</span>
                        </div>
                        
                        <div className="p-3 bg-muted rounded-md mb-4">
                          <p className="whitespace-pre-wrap">{msg.message}</p>
                        </div>
                        
                        {msg.adminResponse && (
                          <div>
                            <div className="flex items-center mb-2">
                              <h4 className="font-medium">Admin Response</h4>
                              <span className="text-sm text-muted-foreground ml-2">
                                ({formatDate(msg.respondedAt)})
                              </span>
                            </div>
                            <div className="p-3 bg-secondary/20 rounded-md">
                              <p className="whitespace-pre-wrap">{msg.adminResponse}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  <MessageCircle className="mx-auto h-12 w-12 mb-4 opacity-20" />
                  <p>You haven't sent any support messages yet.</p>
                  <p className="mt-2">Go to the "New Message" tab to contact our support team.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* AI Assistant completely removed */}
      </Tabs>
    </div>
  );
}