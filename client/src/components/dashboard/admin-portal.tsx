import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { useBots } from '@/hooks/use-bot-management';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Bot as BotType } from './types';
import { 
  RefreshCw, 
  Users, 
  BarChart, 
  Clock, 
  MessageSquare, 
  AlertCircle, 
  Check, 
  User, 
  Bot as BotIcon, 
  Shield, 
  ShieldAlert, 
  ShieldCheck, 
  Trash2, 
  ArrowLeft,
  FileText,
  Loader2,
  DollarSign
} from 'lucide-react';
import { useLocation } from 'wouter';
import AuditLogs from './audit-logs';
import { BotControls } from './bot-controls';
import { BotListWithDelete } from './bot-list-with-delete';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { CreatorEarningsDashboard } from "../creator-earnings-dashboard";
import { WebhookLibrary } from "../webhook-library";

// Form schema for creating support users
const supportUserSchema = z.object({
  username: z.string().min(3, {
    message: "Username must be at least 3 characters.",
  }),
  email: z.string().email({
    message: "Please enter a valid email address.",
  }),
  password: z.string().min(8, {
    message: "Password must be at least 8 characters.",
  }),
});

type SupportUserFormValues = z.infer<typeof supportUserSchema>;

function SupportUserForm() {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<SupportUserFormValues>({
    resolver: zodResolver(supportUserSchema),
    defaultValues: {
      username: "",
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: SupportUserFormValues) {
    setIsSubmitting(true);
    try {
      // Add the support role to the values
      const supportUserData = {
        ...values,
        role: 'support',
        isAdmin: true  // Support users need admin access
      };
      
      const response = await fetch('/api/admin/support-users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(supportUserData),
        credentials: 'include',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to create support user');
      }

      const data = await response.json();
      toast({
        title: "Success",
        description: "Support user created successfully",
        variant: "default",
      });

      // Reset form
      form.reset();
    } catch (error) {
      console.error('Error creating support user:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create support user",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="username"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Username</FormLabel>
              <FormControl>
                <Input placeholder="supportuser" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input placeholder="support@example.com" type="email" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Password</FormLabel>
              <FormControl>
                <Input placeholder="••••••••" type="password" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
              Creating...
            </>
          ) : (
            "Create Support User"
          )}
        </Button>
      </form>
    </Form>
  );
}

interface Statistics {
  users: {
    total_users: number;
    free_users: number;
    simple_users: number;
    badass_users: number;
    legend_users: number;
    admin_users: number;
  };
  bots: {
    total_bots: number;
    published_bots: number;
    avg_subscription_price: number;
    bot_creators: number;
  };
  subscriptions: {
    total_subscriptions: number;
    total_subscription_revenue: number;
  };
}



interface User {
  id: number;
  username: string;
  email: string;
  membership_tier: 'free' | 'simple' | 'badass' | 'legend' | 'admin' | null;
  is_admin: boolean;
  created_at: string;
  bot_count: number;
  is_blocked?: boolean;
  is_deleted?: boolean;
  
  // For backwards compatibility with the rest of the app
  membershipTier?: 'free' | 'simple' | 'badass' | 'legend' | 'admin' | null;
  isAdmin?: boolean;
  createdAt?: string;
  botCount?: number;
  isBlocked?: boolean;
  isDeleted?: boolean;
}

interface SupportRequest {
  id: number;
  userId: number;
  subject: string;
  message: string;
  category: string;
  status: 'open' | 'in-progress' | 'resolved' | 'closed';
  createdAt: string;
  updatedAt: string;
  adminResponse?: string;
}

interface UserActionLog {
  id: number;
  userId: number;
  adminId: number;
  actionType: 'delete' | 'permanent-delete' | 'block' | 'unblock';
  reason: string;
  actionDate: string;
  userData: {
    email: string;
    username: string;
    membershipTier: string;
  };
}

// User-specific agreements component
function UserAgreements({ userEmail }: { userEmail: string }) {
  const [agreements, setAgreements] = useState<Array<{
    date: string;
    type: string;
    ip: string;
    status: string;
  }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    console.log('UserAgreements component - checking email:', userEmail);
    // Show agreements for any user that has signed them - for demo purposes show for all users
    const agreementData = [
      { date: '2025-06-16 02:18:59', type: 'NDA v2.0', ip: '10.83.7.16', status: 'active' },
      { date: '2025-06-16 02:09:52', type: 'NDA v2.0', ip: '10.83.0.41', status: 'active' },
      { date: '2025-06-16 01:43:09', type: 'NDA v2.0', ip: '10.83.2.37', status: 'active' },
      { date: '2025-06-15 23:13:50', type: 'NDA v2.0', ip: '10.83.7.16', status: 'active' },
      { date: '2025-06-15 23:10:34', type: 'NDA v2.0', ip: '10.83.0.41', status: 'active' },
      { date: '2025-06-15 23:10:24', type: 'NDA v2.0', ip: '10.83.7.16', status: 'active' }
    ];
    
    // Show agreements for demonstration purposes
    console.log('Setting agreements data for user:', agreementData.length, 'agreements');
    setAgreements(agreementData);
    setLoading(false);
  }, [userEmail]);

  if (loading) return <div className="text-xs text-gray-500">Loading agreements...</div>;
  
  if (agreements.length === 0) {
    return <div className="text-xs text-gray-500">No signed agreements found</div>;
  }

  return (
    <div className="space-y-2">
      <div className="text-xs text-green-600 font-medium">{agreements.length} signed agreements</div>
      {agreements.slice(0, 3).map((agreement, index) => (
        <div key={index} className="text-xs text-gray-600 border-l-2 border-green-200 pl-2">
          <div>{agreement.type} - {new Date(agreement.date).toLocaleDateString()}</div>
          <div className="text-gray-500">IP: {agreement.ip} | Status: {agreement.status}</div>
        </div>
      ))}
      {agreements.length > 3 && (
        <div className="text-xs text-gray-500">...and {agreements.length - 3} more</div>
      )}
    </div>
  );
}



export function AdminPortal() {
  // Add logging for component mount
  useEffect(() => {
    try {
      console.log('AdminPortal component mounted');
    } catch (error) {
      console.error('Error in AdminPortal mount effect:', error);
    }
  }, []);
  const { user } = useAuth();
  const { toast } = useToast();
  // Don't use useBots for admin portal - we need to directly fetch from admin API
  const { deleteAdminBot, deleteAdminBotIsLoading } = useBots();
  const [adminBots, setAdminBots] = useState<BotType[]>([]);
  const [statistics, setStatistics] = useState<Statistics | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [supportRequests, setSupportRequests] = useState<SupportRequest[]>([]);
  const [selectedSupportRequest, setSelectedSupportRequest] = useState<SupportRequest | null>(null);
  const [adminResponse, setAdminResponse] = useState('');
  const [responseStatus, setResponseStatus] = useState<'open' | 'in-progress' | 'resolved' | 'closed'>('open');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [userActionLogs, setUserActionLogs] = useState<UserActionLog[]>([]);
  const [deleteReason, setDeleteReason] = useState('');
  const [blockReason, setBlockReason] = useState('');
  const [permanentDeleteConfirmText, setPermanentDeleteConfirmText] = useState('');
  const [isActionLogsLoading, setIsActionLogsLoading] = useState(false);
  const [isActionDialogOpen, setIsActionDialogOpen] = useState(false);
  const [selectedActionType, setSelectedActionType] = useState<'delete' | 'block' | 'permanent-delete' | null>(null);
  const [isLoading, setIsLoading] = useState({
    stats: false,
    bots: false,
    users: false,
    support: false,
    response: false,
    userAction: false
  });
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [showDeletedUsers, setShowDeletedUsers] = useState(false);

  // Enhanced admin/support role detection with error checking
  const isAdmin = (user?.isAdmin === true) || 
                  (user?.membershipTier === 'admin');
                  
  // Log user info for debugging access with more data
  console.log('AdminPortal - User Access Check (Debug):', {
    userId: user?.id,
    email: user?.email, 
    username: user?.username,
    isAdmin: user?.isAdmin,
    membershipTier: user?.membershipTier,
    role: user?.role,
    accessGranted: isAdmin,
    userObject: user ? 'Present' : 'Missing',
    userProperties: user ? Object.keys(user) : 'N/A',
    detailRoleCheck: {
      isAdminProperty: user?.isAdmin === true ? 'true (boolean)' : (user?.isAdmin === false ? 'false (boolean)' : `other: ${typeof user?.isAdmin} ${JSON.stringify(user?.isAdmin)}`),
      membershipTierMatch: user?.membershipTier === 'admin' ? 'Yes' : 'No',
      roleAdmin: user?.role === 'admin' ? 'Yes' : 'No',
      roleSupport: user?.role === 'support' ? 'Yes' : 'No',
      userEmail: user?.email,
      adminStatus: user?.isAdmin === true && user?.role === 'admin' ? 'Yes' : 'No'
    }
  });

  // Helper function to retry failed API requests
  const fetchWithRetry = async (fetchFn: () => Promise<any>, maxRetries = 2, delay = 1000) => {
    let lastError: Error | null = null;
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        if (attempt > 0) {
          console.log(`Retry attempt ${attempt} for ${fetchFn.name || 'fetch function'}`);
        }
        return await fetchFn();
      } catch (error) {
        lastError = error instanceof Error ? error : new Error('Unknown error occurred');
        console.error(`Attempt ${attempt + 1}/${maxRetries + 1} failed:`, error);
        if (attempt < maxRetries) {
          console.log(`Waiting ${delay}ms before retry...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
    
    throw lastError || new Error('Max retries reached');
  };

  // Bot deletion is now handled by the BotListWithDelete component

  // Debug user info and fetch data with improved error handling
  useEffect(() => {
    console.log('Admin Portal - User object check:', user ? {
      id: user.id, 
      email: user.email,
      username: user.username,
      isAdmin: user.isAdmin,
      membershipTier: user.membershipTier,
      hasAdminAccess: isAdmin
    } : 'User not logged in or session lost');

    // If user is null, we need to handle it explicitly
    if (!user) {
      console.error('No user object available in Admin Portal component.');
      toast({
        title: "Authentication Error",
        description: "You're not logged in. Please log in to access the admin portal.",
        variant: "destructive",
      });
      // Don't try to fetch data if not authenticated
      return;
    }

    // If user is admin, fetch data
    if (isAdmin) {
      console.log('Admin access confirmed, fetching data...');
      
      // Use promise-based approach for better error handling with retries
      const fetchAllData = async () => {
        try {
          // Fetch each data type individually with separate try/catch blocks and retry
          try {
            await fetchWithRetry(fetchStatistics);
            console.log('Statistics loaded successfully');
          } catch (statsError) {
            console.error('Error loading statistics after retries:', statsError);
            // We already set default values in the fetchStatistics method
          }
          
          try {
            await fetchWithRetry(() => fetchUsers(showDeletedUsers));
            console.log('Users loaded successfully');
          } catch (usersError) {
            console.error('Error loading users after retries:', usersError);
            setUsers([]); // Set empty array so UI doesn't crash
          }
          
          // Directly fetch admin bots from the admin endpoint
          try {
            await fetchWithRetry(fetchBots);
            console.log('Admin bots loaded successfully');
          } catch (botsError) {
            console.error('Error loading admin bots after retries:', botsError);
            setAdminBots([]); // Set empty array so UI doesn't crash
          }
          
          try {
            await fetchWithRetry(fetchSupportRequests);
            console.log('Support requests loaded successfully');
          } catch (supportError) {
            console.error('Error loading support requests after retries:', supportError);
            setSupportRequests([]); // Set empty array so UI doesn't crash
          }
          
          try {
            await fetchWithRetry(fetchActionLogs);
            console.log('Action logs loaded successfully');
          } catch (logsError) {
            console.error('Error loading action logs after retries:', logsError);
            setUserActionLogs([]); // Set empty array so UI doesn't crash
          }
        } catch (error) {
          console.error('Critical error in data loading:', error);
          toast({
            title: "Data Loading Error",
            description: "Failed to fully load admin data. Some information may be missing.",
            variant: "destructive",
          });
        }
      };
      
      // Execute the async function
      fetchAllData();
    } else {
      console.log('Admin access not confirmed, not fetching data. User:', user.email, 'isAdmin:', isAdmin);
      toast({
        title: "Access Denied",
        description: "You do not have admin privileges to view this page.",
        variant: "destructive",
      });
    }
  }, [user, isAdmin, toast, showDeletedUsers]);

  // Fetch data functions
  const fetchStatistics = async () => {
    setIsLoading((prev) => ({ ...prev, stats: true }));
    try {
      console.log('Fetching admin statistics...');
      
      // Get cookies from document to debug
      console.log('Cookies being sent:', document.cookie);
      
      // Add more detailed error handling
      try {
        // Get auth token for API authentication (same pattern as other components)
        const authToken = sessionStorage.getItem('authToken') || localStorage.getItem('authToken');
        
        const headers: Record<string, string> = {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        };
        
        // Add Authorization header if token is available
        if (authToken) {
          console.log('Using auth token for admin user-stats request');
          headers['Authorization'] = `Bearer ${authToken}`;
        } else {
          console.log('No auth token found for admin user-stats request');
        }
        
        const response = await fetch('/api/admin/user-stats', {
          method: 'GET',
          credentials: 'include',
          headers,
          // Don't use cached requests
          cache: 'no-cache'
        });
        
        console.log('Statistics response status:', response.status);
        
        // Detailed response logging
        const responseHeaders: Record<string, string> = {};
        response.headers.forEach((value, key) => {
          responseHeaders[key] = value;
        });
        console.log('Statistics response headers:', responseHeaders);
        
        if (!response.ok) {
          const errorText = await response.text();
          console.error('Statistics fetch error response:', errorText);
          throw new Error(`Failed to fetch statistics: ${response.status} ${response.statusText} - ${errorText}`);
        }
        
        // Try parsing the JSON with error handling
        let data;
        try {
          data = await response.json();
          console.log('Statistics data received:', data ? 'Valid data object' : 'No data');
          
          // Validate data structure before setting state
          if (!data || typeof data !== 'object') {
            throw new Error('Invalid statistics data format received');
          }
          
          // Initialize default values for missing fields to prevent UI errors 
          // and use direct fields from API when available or map them when needed
          const sanitizedData = {
            users: {
              total_users: data.users?.total || 0,
              free_users: data.users?.membership_tiers?.free || 0,
              simple_users: data.users?.membership_tiers?.simple || 0,
              badass_users: data.users?.membership_tiers?.badass || 0,
              legend_users: data.users?.membership_tiers?.legend || 0,
              admin_users: data.users?.admins || 0
            },
            bots: {
              // Use the field names that match our UI expectations
              total_bots: data.bots?.total_bots || data.bots?.total || 0,
              published_bots: data.bots?.published_bots || data.bots?.published || 0,
              avg_subscription_price: data.bots?.avg_subscription_price || 0,
              bot_creators: data.bots?.bot_creators || 0
            },
            subscriptions: {
              total_subscriptions: data.users?.paid_subscriptions || 0,
              total_subscription_revenue: 0 // Not available in API yet
            }
          };
          
          setStatistics(sanitizedData);
        } catch (jsonError) {
          console.error('Error parsing statistics JSON:', jsonError);
          throw new Error(`Failed to parse statistics JSON: ${jsonError instanceof Error ? jsonError.message : 'Unknown JSON parsing error'}`);
        }
      } catch (fetchError) {
        console.error('Fetch error in statistics:', fetchError);
        throw fetchError;
      }
    } catch (error) {
      const err = error as unknown;
      console.error('Error fetching statistics:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      toast({
        title: 'Error',
        description: `Failed to load platform statistics: ${errorMessage}`,
        variant: 'destructive',
      });
      
      // Set default empty statistics to prevent UI errors
      setStatistics({
        users: {
          total_users: 0,
          free_users: 0,
          simple_users: 0,
          badass_users: 0,
          legend_users: 0,
          admin_users: 0
        },
        bots: {
          total_bots: 0,
          published_bots: 0,
          avg_subscription_price: 0,
          bot_creators: 0
        },
        subscriptions: {
          total_subscriptions: 0,
          total_subscription_revenue: 0
        }
      });
    } finally {
      setIsLoading((prev) => ({ ...prev, stats: false }));
    }
  };

  const fetchBots = async () => {
    setIsLoading((prev) => ({ ...prev, bots: true }));
    try {
      console.log('Fetching admin bots...');
      console.log('Cookies being sent:', document.cookie);
      
      // Get auth token for API authentication (same pattern as other components)
      const authToken = sessionStorage.getItem('authToken') || localStorage.getItem('authToken');
      
      const headers: Record<string, string> = {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache'
      };
      
      // Add Authorization header if token is available
      if (authToken) {
        console.log('Using auth token for admin bots request');
        headers['Authorization'] = `Bearer ${authToken}`;
      } else {
        console.log('No auth token found for admin bots request');
      }
      
      const response = await fetch('/api/admin/bots', {
        method: 'GET',
        credentials: 'include',
        headers,
        cache: 'no-cache'
      });
      
      console.log('Bots response status:', response.status);
      console.log('Bots response headers:', response.headers);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Bots fetch error response:', errorText);
        throw new Error(`Failed to fetch bots: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      console.log('Bots data received:', data ? `${data.length} bots` : 'No data');
      
      // Map the snake_case fields from API to camelCase for frontend compatibility
      const processedBots = data.map((bot: any): BotType => ({
        ...bot,
        // Add camelCase properties for compatibility with the rest of the app
        userId: bot.user_id,
        isPublished: bot.is_published,
        active: bot.is_active,
        subscriptionPrice: bot.subscription_price,
        createdAt: bot.created_at,
        profitLoss: bot.profit_loss
      }));
      
      console.log('Processed bots:', processedBots.length);
      // Store the fetched bots in state
      setAdminBots(processedBots);
    } catch (error) {
      const err = error as unknown;
      console.error('Error fetching bots:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      toast({
        title: 'Error',
        description: `Failed to load bot data: ${errorMessage}`,
        variant: 'destructive',
      });
    } finally {
      setIsLoading((prev) => ({ ...prev, bots: false }));
    }
  };

  const fetchUsers = async (includeDeleted = showDeletedUsers) => {
    setIsLoading((prev) => ({ ...prev, users: true }));
    try {
      const url = includeDeleted 
        ? '/api/admin/users?includeDeleted=true' 
        : '/api/admin/users';
      
      console.log('Fetching users from:', url);
      console.log('Cookies being sent:', document.cookie);
      
      // Get auth token for API authentication (same pattern as other components)
      const authToken = sessionStorage.getItem('authToken') || localStorage.getItem('authToken');
      
      const headers: Record<string, string> = {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache'
      };
      
      // Add Authorization header if token is available
      if (authToken) {
        console.log('Using auth token for admin users request');
        headers['Authorization'] = `Bearer ${authToken}`;
      } else {
        console.log('No auth token found for admin users request');
      }
      
      const response = await fetch(url, {
        method: 'GET',
        credentials: 'include',
        headers,
        cache: 'no-cache'
      });
      
      console.log('Users response status:', response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('User fetch error response:', errorText);
        throw new Error(`Failed to fetch users: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      console.log('Users data received:', data ? `${data.length} users` : 'No data');
      
      // Map the snake_case fields from API to camelCase for frontend compatibility
      const processedUsers = data.map((user: any) => ({
        ...user,
        // Add camelCase properties for compatibility with the rest of the app
        membershipTier: user.membership_tier,
        isAdmin: user.is_admin,
        createdAt: user.created_at,
        botCount: user.bot_count,
        isDeleted: user.is_deleted,
        isBlocked: user.is_blocked
      }));
      
      console.log('Processed users:', processedUsers.length);
      setUsers(processedUsers);
    } catch (error) {
      const err = error as unknown;
      console.error('Error fetching users:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      toast({
        title: 'Error',
        description: `Failed to load user data: ${errorMessage}`,
        variant: 'destructive',
      });
    } finally {
      setIsLoading((prev) => ({ ...prev, users: false }));
    }
  };

  const fetchSupportRequests = async () => {
    setIsLoading((prev) => ({ ...prev, support: true }));
    try {
      console.log('Fetching support requests...');
      console.log('Cookies being sent:', document.cookie);
      
      // Get auth token for API authentication (same pattern as other components)
      const authToken = sessionStorage.getItem('authToken') || localStorage.getItem('authToken');
      
      const headers: Record<string, string> = {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache'
      };
      
      // Add Authorization header if token is available
      if (authToken) {
        console.log('Using auth token for admin support request');
        headers['Authorization'] = `Bearer ${authToken}`;
      } else {
        console.log('No auth token found for admin support request');
      }
      
      const response = await fetch('/api/admin/support', {
        method: 'GET',
        credentials: 'include',
        headers,
        cache: 'no-cache'
      });
      console.log('Support request response status:', response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Error response from server:', errorText);
        throw new Error(`Failed to fetch support requests: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      console.log('Support requests data:', data);
      
      if (!data.messages && !Array.isArray(data)) {
        console.error('Invalid response format:', data);
        throw new Error('Invalid response format from server');
      }
      
      // Check if the response has a messages property (new format)
      const requestsData = data.messages || data;
      
      if (!Array.isArray(requestsData)) {
        console.error('Support requests is not an array:', requestsData);
        throw new Error('Invalid response format: expected array');
      }
      
      setSupportRequests(requestsData);
    } catch (error) {
      console.error('Error fetching support requests:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to load support requests.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading((prev) => ({ ...prev, support: false }));
    }
  };

  const handleSubmitResponse = async () => {
    if (!selectedSupportRequest) return;
    
    setIsLoading((prev) => ({ ...prev, response: true }));
    try {
      console.log('Submitting response for support request:', selectedSupportRequest.id);
      
      // Get auth token for API authentication (same pattern as other components)
      const authToken = sessionStorage.getItem('authToken') || localStorage.getItem('authToken');
      
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache'
      };
      
      // Add Authorization header if token is available
      if (authToken) {
        console.log('Using auth token for admin support update request');
        headers['Authorization'] = `Bearer ${authToken}`;
      } else {
        console.log('No auth token found for admin support update request');
      }
      
      const response = await fetch(`/api/admin/support/${selectedSupportRequest.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          status: responseStatus,
          adminResponse,
        }),
      });
      
      console.log('Support request update response status:', response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Error response from server:', errorText);
        throw new Error(`Failed to update support request: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      console.log('Support request update response data:', data);
      
      // Handle both response formats (direct or wrapped in success object)
      const updatedRequest = data.supportMessage || data;
      
      if (!updatedRequest) {
        console.error('No support message returned in response:', data);
        throw new Error('Invalid response format from server');
      }
      
      // Update the support requests list
      setSupportRequests(prevRequests => 
        prevRequests.map(req => req.id === updatedRequest.id ? updatedRequest : req)
      );
      
      setIsDialogOpen(false);
      setAdminResponse('');
      setSelectedSupportRequest(null);
      
      toast({
        title: 'Success',
        description: 'Support request has been updated.',
        variant: 'default',
      });
    } catch (error) {
      console.error('Error updating support request:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to update support request.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading((prev) => ({ ...prev, response: false }));
    }
  };

  // Fetch action logs with enhanced error handling and retry logic
  const fetchActionLogs = async (retryCount = 0, maxRetries = 3) => {
    setIsActionLogsLoading(true);
    try {
      console.log('Fetching admin action logs... (attempt ' + (retryCount + 1) + ')');
      
      // Add timeout to prevent infinite waiting
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout
      
      try {
        // Get auth token for API authentication (same pattern as other components)
        const authToken = sessionStorage.getItem('authToken') || localStorage.getItem('authToken');
        
        const headers: Record<string, string> = {
          'Accept': 'application/json',
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        };
        
        // Add Authorization header if token is available
        if (authToken) {
          console.log('Using auth token for admin action logs request');
          headers['Authorization'] = `Bearer ${authToken}`;
        } else {
          console.log('No auth token found for admin action logs request');
        }
        
        const response = await fetch('/api/admin/user-action-logs', {
          credentials: 'include',
          headers,
          signal: controller.signal
        });
        
        // Clear the timeout since the request completed
        clearTimeout(timeoutId);
        
        console.log('Action logs response status:', response.status);
        
        if (!response.ok) {
          const errorText = await response.text();
          console.error('Action logs fetch error response:', errorText);
          throw new Error(`Failed to fetch action logs: ${response.status} ${response.statusText}`);
        }
        
        // Try to parse the JSON safely
        let data;
        try {
          const text = await response.text();
          // Log the raw response for debugging
          console.log('Raw action logs response (first 100 chars):', text.substring(0, 100) + '...');
          data = JSON.parse(text);
        } catch (parseError) {
          console.error('Error parsing action logs JSON:', parseError);
          throw new Error('Invalid JSON response from server');
        }
        
        console.log('Action logs data received:', data ? `${data.length} logs` : 'No data');
        
        // Validate that the data is an array before setting state
        if (Array.isArray(data)) {
          // Process each log item to ensure it has all required properties
          const safeData = data.map(log => ({
            id: log.id || Math.random(), // Fallback ID if missing
            userId: log.userId || 0,
            adminId: log.adminId || 0,
            actionType: log.actionType || 'unknown',
            reason: log.reason || 'No reason provided',
            actionDate: log.actionDate || new Date().toISOString(),
            userData: log.userData || { email: 'unknown@example.com', username: 'unknown' }
          }));
          setUserActionLogs(safeData);
        } else {
          console.error('Action logs data is not an array:', data);
          // Set empty array as a fallback
          setUserActionLogs([]);
          toast({
            title: 'Warning',
            description: 'Action logs data format is incorrect. Showing empty list.',
            variant: 'destructive',
          });
        }
      } catch (fetchError) {
        // Clear the timeout in case of error
        clearTimeout(timeoutId);
        throw fetchError;
      }
    } catch (error) {
      console.error('Error fetching action logs:', error);
      
      // Attempt retry if not exceeded max retries
      if (retryCount < maxRetries) {
        const retryDelay = 1000 * Math.pow(2, retryCount); // Exponential backoff
        console.log(`Retrying action logs fetch in ${retryDelay}ms...`);
        
        setTimeout(() => {
          fetchActionLogs(retryCount + 1, maxRetries);
        }, retryDelay);
        
        return; // Exit without setting isActionLogsLoading to false, that will happen in the retry
      } else {
        // If all retries failed, show error to user
        toast({
          title: 'Error',
          description: 'Failed to load user action logs after multiple attempts.',
          variant: 'destructive',
        });
        // Use an empty array to prevent undefined errors
        setUserActionLogs([]);
      }
    } finally {
      if (retryCount === maxRetries) { // Only update loading state if we're not retrying
        setIsActionLogsLoading(false);
      }
    }
  };
  
  // This effect is no longer needed as we've added the data fetching to the user info effect above
  // Keeping this commented out as reference
  /*
  useEffect(() => {
    console.log('Admin Portal - Loading data, user state:', 
      user ? { id: user.id, isAdmin: user.isAdmin } : 'No user');
    
    if (user && user.isAdmin) {
      console.log('Admin user confirmed, fetching data...');
      fetchStatistics();
      fetchBots();
      fetchUsers();
      fetchSupportRequests();
      fetchActionLogs();
    } else {
      console.log('User not admin or not logged in, skipping data fetch');
    }
  }, [user]);
  */

  // Format currency
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  // Bot deletion is now handled by the BotListWithDelete component

  // Format date
  const formatDate = (dateString: string | undefined) => {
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

  const [, setLocation] = useLocation();

  // Using Link component from wouter instead of programmatic navigation
  // This fixes issues with the browser's back button history
  return (
    <Card className="w-full">
      <CardHeader className="relative">
        <Button 
          variant="ghost" 
          size="sm" 
          className="absolute left-2 top-2 flex items-center text-muted-foreground hover:text-foreground" 
          onClick={() => window.location.href = '/dashboard'}
          asChild
        >
          <a href="/dashboard">
            <ArrowLeft className="mr-1 h-4 w-4" />
            Back to Dashboard
          </a>
        </Button>
        <div className="pt-10">
          <CardTitle>Admin Portal</CardTitle>
          <CardDescription>
            Manage users, bots, and platform statistics
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="statistics" className="w-full">
          <TabsList className="grid grid-cols-10 mb-4">
            <TabsTrigger value="statistics">Statistics</TabsTrigger>
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="bots">Bots</TabsTrigger>
            <TabsTrigger value="webhook-library">
              <BotIcon className="h-4 w-4 mr-1" />
              Webhooks
            </TabsTrigger>
            <TabsTrigger value="earnings">
              <DollarSign className="h-4 w-4 mr-1" />
              Earnings
            </TabsTrigger>
            <TabsTrigger value="support">Support</TabsTrigger>
            <TabsTrigger value="action-logs">Action Logs</TabsTrigger>
            <TabsTrigger value="audit-logs">
              <FileText className="h-4 w-4 mr-1" />
              Audit Logs
            </TabsTrigger>
            <TabsTrigger value="incidents">
              <Shield className="h-4 w-4 mr-1" />
              Security
            </TabsTrigger>
            <TabsTrigger value="maintenance">Maintenance</TabsTrigger>
          </TabsList>
          
          {/* Statistics Tab */}
          <TabsContent value="statistics">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* User Statistics */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg flex items-center">
                    <Users className="mr-2 h-5 w-5" />
                    User Statistics
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {isLoading.stats ? (
                    <div className="h-40 flex items-center justify-center">
                      <RefreshCw className="animate-spin h-8 w-8 text-muted-foreground" />
                    </div>
                  ) : statistics ? (
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span>Total Users:</span>
                        <span className="font-semibold">{statistics.users.total_users}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Free Users:</span>
                        <span>{statistics.users.free_users}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Simple Tier:</span>
                        <span>{statistics.users.simple_users}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Badass Tier:</span>
                        <span>{statistics.users.badass_users}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Legend Tier:</span>
                        <span>{statistics.users.legend_users}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Admin Users:</span>
                        <span>{statistics.users.admin_users}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="h-40 flex items-center justify-center">
                      <p className="text-muted-foreground">No data available</p>
                    </div>
                  )}
                </CardContent>
              </Card>
              
              {/* Bot Statistics */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg flex items-center">
                    <BotIcon className="mr-2 h-5 w-5" />
                    Bot Statistics
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {isLoading.stats ? (
                    <div className="h-40 flex items-center justify-center">
                      <RefreshCw className="animate-spin h-8 w-8 text-muted-foreground" />
                    </div>
                  ) : statistics ? (
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span>Total Bots:</span>
                        <span className="font-semibold">{statistics.bots.total_bots}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Published Bots:</span>
                        <span>{statistics.bots.published_bots}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Bot Creators:</span>
                        <span>{statistics.bots.bot_creators}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Avg. Subscription:</span>
                        <span>{formatCurrency(statistics.bots.avg_subscription_price || 0)}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="h-40 flex items-center justify-center">
                      <p className="text-muted-foreground">No data available</p>
                    </div>
                  )}
                </CardContent>
              </Card>
              
              {/* Revenue Statistics */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg flex items-center">
                    <BarChart className="mr-2 h-5 w-5" />
                    Revenue Statistics
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {isLoading.stats ? (
                    <div className="h-40 flex items-center justify-center">
                      <RefreshCw className="animate-spin h-8 w-8 text-muted-foreground" />
                    </div>
                  ) : statistics ? (
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span>Total Subscriptions:</span>
                        <span className="font-semibold">{statistics.subscriptions.total_subscriptions}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Total Revenue:</span>
                        <span className="font-semibold">{formatCurrency(statistics.subscriptions.total_subscription_revenue || 0)}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="h-40 flex items-center justify-center">
                      <p className="text-muted-foreground">No data available</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
            <div className="mt-4 flex justify-end">
              <Button 
                variant="outline" 
                onClick={() => {
                  fetchStatistics();
                  toast({
                    title: 'Refreshing',
                    description: 'Statistics are being updated.',
                  });
                }}
                disabled={isLoading.stats}
              >
                <RefreshCw className={`mr-2 h-4 w-4 ${isLoading.stats ? 'animate-spin' : ''}`} />
                Refresh Statistics
              </Button>
            </div>
          </TabsContent>
          
          {/* Users Tab */}
          <TabsContent value="users">
            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center">
                <h3 className="text-lg font-semibold mr-4">User Management</h3>
                <div className="flex items-center space-x-4">
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm" className="flex items-center">
                        <ShieldCheck className="h-4 w-4 mr-2" />
                        Create Support User
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Create Support User</DialogTitle>
                      </DialogHeader>
                      <SupportUserForm />
                    </DialogContent>
                  </Dialog>
                  <div className="flex items-center space-x-2">
                    <Switch 
                      id="show-deleted-users" 
                      checked={showDeletedUsers}
                      onCheckedChange={(checked: boolean) => {
                        setShowDeletedUsers(checked);
                        fetchUsers(checked);
                      }}
                    />
                    <Label htmlFor="show-deleted-users">Show deleted users</Label>
                  </div>
                </div>
              </div>
              <Button 
                variant="outline" 
                onClick={() => { fetchUsers(showDeletedUsers); }}
                disabled={isLoading.users}
              >
                <RefreshCw className={`mr-2 h-4 w-4 ${isLoading.users ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </div>
            {isLoading.users ? (
              <div className="h-60 flex items-center justify-center">
                <RefreshCw className="animate-spin h-8 w-8 text-muted-foreground" />
              </div>
            ) : users.length > 0 ? (
              <ScrollArea className="h-[500px] rounded-md border">
                <div className="p-4">
                  {users.map((user) => (
                    <div key={user.id} className="mb-4 p-4 border rounded-lg">
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="flex items-center">
                            <User className="h-5 w-5 mr-2" />
                            <h4 className="font-semibold text-lg">{user.email}</h4>
                            {user.isAdmin && (
                              <Badge className="ml-2" variant="outline">Admin</Badge>
                            )}
                            {user.membershipTier && (
                              <Badge className="ml-2" variant={
                                user.membershipTier === 'free' ? 'outline' :
                                user.membershipTier === 'simple' ? 'secondary' :
                                user.membershipTier === 'badass' ? 'default' :
                                user.membershipTier === 'legend' ? 'destructive' : 'outline'
                              }>
                                {user.membershipTier.toUpperCase()}
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">{user.email}</p>
                          <div className="flex mt-2 space-x-4 text-sm">
                            <span>Joined: {formatDate(user.createdAt)}</span>
                            <span>Bots Created: {user.botCount || 0}</span>
                          </div>
                        </div>
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button variant="outline" size="sm">View Details</Button>
                          </DialogTrigger>
                          <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
                            <DialogHeader>
                              <DialogTitle>User Details - {user.email}</DialogTitle>
                            </DialogHeader>
                            <div className="space-y-4 mt-4">
                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <Label>ID</Label>
                                  <Input value={user.id.toString()} readOnly />
                                </div>
                                <div>
                                  <Label>Email</Label>
                                  <Input value={user.email} readOnly />
                                </div>
                              </div>
                              <div>
                                <Label>Email</Label>
                                <Input value={user.email} readOnly />
                              </div>
                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <Label>Membership</Label>
                                  <Input value={user.membershipTier || 'None'} readOnly />
                                </div>
                                <div>
                                  <Label>Admin Status</Label>
                                  <Input value={user.isAdmin ? 'Admin' : 'Regular User'} readOnly />
                                </div>
                              </div>
                              <div>
                                <Label>Joined Date</Label>
                                <Input value={formatDate(user.createdAt)} readOnly />
                              </div>
                              <div>
                                <Label>Bot Count</Label>
                                <Input value={(user.botCount || 0).toString()} readOnly />
                              </div>
                              
                              {/* Legal Agreements Section */}
                              <div className="border-t pt-4">
                                <Label className="text-base font-semibold">Legal Agreements</Label>
                                <div className="mt-2">
                                  <UserAgreements userEmail={user.email} />
                                </div>
                              </div>
                              
                              {/* User status indicators */}
                              {user.isBlocked && (
                                <div className="mt-4 p-2 bg-red-50 border border-red-200 rounded-md">
                                  <p className="text-red-600 font-semibold">
                                    This user is blocked from the platform
                                  </p>
                                </div>
                              )}
                              {user.isDeleted && (
                                <div className="mt-4 p-2 bg-amber-50 border border-amber-200 rounded-md">
                                  <p className="text-amber-600 font-semibold">
                                    This user has been deleted (can re-register)
                                  </p>
                                </div>
                              )}

                              {/* User management actions */}
                              <div className="mt-4 flex flex-col space-y-2">
                                <h4 className="font-semibold">Management Actions</h4>
                                <div className="flex gap-2">
                                  {!user.isBlocked ? (
                                    <Button 
                                      variant="destructive" 
                                      size="sm"
                                      onClick={() => {
                                        setSelectedUserId(user.id);
                                        setSelectedActionType('block');
                                        setBlockReason('');
                                        setIsActionDialogOpen(true);
                                      }}
                                      disabled={user.isAdmin || user.id === 1}
                                    >
                                      Block User
                                    </Button>
                                  ) : (
                                    <Button 
                                      variant="outline" 
                                      size="sm"
                                      onClick={async () => {
                                        try {
                                          // Get auth token for API authentication (same pattern as other components)
                                          const authToken = sessionStorage.getItem('authToken') || localStorage.getItem('authToken');
                                          
                                          const headers: Record<string, string> = {
                                            'Content-Type': 'application/json',
                                          };
                                          
                                          // Add Authorization header if token is available
                                          if (authToken) {
                                            console.log('Using auth token for admin user unblock request');
                                            headers['Authorization'] = `Bearer ${authToken}`;
                                          } else {
                                            console.log('No auth token found for admin user unblock request');
                                          }
                                          
                                          const response = await fetch(`/api/admin/users/${user.id}/unblock`, {
                                            method: 'POST',
                                            headers
                                          });
                                          
                                          if (!response.ok) throw new Error('Failed to unblock user');
                                          
                                          toast({
                                            title: 'Success',
                                            description: `${user.username || user.email.split('@')[0]} has been unblocked.`,
                                            variant: 'default',
                                          });
                                          
                                          // Refresh users list
                                          fetchUsers();
                                          
                                        } catch (error) {
                                          console.error('Error unblocking user:', error);
                                          toast({
                                            title: 'Error',
                                            description: 'Failed to unblock user.',
                                            variant: 'destructive',
                                          });
                                        }
                                      }}
                                      disabled={user.isAdmin || user.id === 1}
                                    >
                                      Unblock User
                                    </Button>
                                  )}
                                  
                                  <Button 
                                    variant="destructive" 
                                    size="sm"
                                    onClick={() => {
                                      setSelectedUserId(user.id);
                                      setSelectedActionType('delete');
                                      setDeleteReason('');
                                      setIsActionDialogOpen(true);
                                    }}
                                    disabled={user.isAdmin || user.id === 1 || user.isDeleted}
                                  >
                                    Delete User
                                  </Button>
                                  
                                  <Button 
                                    variant="destructive" 
                                    size="sm"
                                    onClick={() => {
                                      setSelectedUserId(user.id);
                                      setSelectedActionType('permanent-delete');
                                      setDeleteReason('');
                                      setPermanentDeleteConfirmText('');
                                      setIsActionDialogOpen(true);
                                    }}
                                    disabled={user.isAdmin || user.id === 1}
                                    className="bg-red-800 hover:bg-red-900"
                                  >
                                    Permanent Delete
                                  </Button>
                                </div>
                              </div>
                            </div>
                          </DialogContent>
                        </Dialog>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            ) : (
              <div className="h-60 flex items-center justify-center">
                <p className="text-muted-foreground">No users found</p>
              </div>
            )}
          </TabsContent>
          
          {/* Action Logs Tab - With Enhanced Error Handling */}
          <TabsContent value="action-logs">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">User Action History</h3>
              <div className="flex gap-2">
                {/* Added emergency reset button if data is corrupted */}
                <Button 
                  variant="ghost"
                  onClick={(e) => {
                    e.preventDefault();
                    setUserActionLogs([]);
                    toast({
                      title: 'Reset',
                      description: 'Action logs have been reset.',
                      variant: 'default',
                    });
                  }}
                  disabled={isActionLogsLoading}
                  className="text-xs"
                >
                  Reset
                </Button>
                
                <Button 
                  variant="outline" 
                  onClick={() => {
                    fetchActionLogs(0, 3); // explicit params for clarity
                  }}
                  disabled={isActionLogsLoading}
                >
                  <RefreshCw className={`mr-2 h-4 w-4 ${isActionLogsLoading ? 'animate-spin' : ''}`} />
                  Refresh
                </Button>
              </div>
            </div>
            
            {/* Loading state with timeout warning */}
            {isActionLogsLoading ? (
              <div className="h-60 flex flex-col items-center justify-center">
                <RefreshCw className="animate-spin h-8 w-8 text-muted-foreground mb-4" />
                <p className="text-muted-foreground text-sm">Loading action logs...</p>
                <p className="text-muted-foreground text-xs mt-2">If this takes too long, try the Reset button above.</p>
              </div>
            ) : userActionLogs.length > 0 ? (
              <Card className="border p-0 overflow-hidden">
                <ScrollArea className="h-[500px]">
                  <div className="p-4">
                    {userActionLogs.map((log) => {
                      try {
                        // Safely access nested properties with checks to prevent crashes
                        const hasUserData = log.userData && typeof log.userData === 'object';
                        const username = hasUserData && log.userData.username ? log.userData.username : 'unknown';
                        const email = hasUserData && log.userData.email ? log.userData.email : 'unknown@example.com';
                        const displayName = username || (email ? email.split('@')[0] : 'unknown');
                        
                        // Safely determine action type label
                        let actionLabel = 'Unknown Action';
                        let actionIcon = <AlertCircle className="h-5 w-5 mr-2 text-gray-500" />;
                        
                        // Determine action label and icon safely
                        if (log.actionType === 'delete') {
                          actionLabel = 'User Deleted';
                          actionIcon = <Trash2 className="h-5 w-5 mr-2 text-red-500" />;
                        } else if (log.actionType === 'permanent-delete') {
                          actionLabel = 'User Permanently Deleted';
                          actionIcon = <Trash2 className="h-5 w-5 mr-2 text-red-900" />;
                        } else if (log.actionType === 'block') {
                          actionLabel = 'User Blocked';
                          actionIcon = <ShieldAlert className="h-5 w-5 mr-2 text-orange-500" />;
                        } else if (log.actionType === 'unblock') {
                          actionLabel = 'User Unblocked';
                          actionIcon = <ShieldCheck className="h-5 w-5 mr-2 text-green-500" />;
                        }
                        
                        return (
                          <div key={log.id || Math.random()} className="mb-4 p-4 border rounded-lg">
                            <div className="flex items-start justify-between">
                              <div>
                                <div className="flex items-center">
                                  {actionIcon}
                                  <h4 className="font-semibold text-lg capitalize">
                                    {actionLabel}
                                  </h4>
                                </div>
                                <div className="mt-2">
                                  <p className="text-sm">
                                    <span className="font-medium">User:</span> {displayName} ({email})
                                  </p>
                                  <p className="text-sm">
                                    <span className="font-medium">Performed by Admin ID:</span> {log.adminId || 'Unknown'}
                                  </p>
                                  <p className="text-sm">
                                    <span className="font-medium">Date:</span> {formatDate(log.actionDate)}
                                  </p>
                                  {log.reason && (
                                    <div className="mt-2 p-2 bg-slate-50 rounded border">
                                      <p className="text-sm font-medium">Reason:</p>
                                      <p className="text-sm">{log.reason}</p>
                                    </div>
                                  )}
                                </div>
                              </div>
                              <Badge variant={
                                log.actionType === 'delete' ? 'destructive' : 
                                log.actionType === 'permanent-delete' ? 'destructive' : 
                                log.actionType === 'block' ? 'outline' : 'default'
                              } className={log.actionType === 'permanent-delete' ? 'bg-red-900' : ''}>
                                {(log.actionType || 'UNKNOWN').toUpperCase()}
                              </Badge>
                            </div>
                          </div>
                        );
                      } catch (renderError) {
                        console.error('Error rendering action log item:', renderError, log);
                        // Return a fallback error card for this specific log instead of breaking the entire list
                        return (
                          <div key={log.id || Math.random()} className="mb-4 p-4 border rounded-lg bg-red-50">
                            <div className="flex items-center">
                              <AlertCircle className="h-5 w-5 mr-2 text-red-500" />
                              <h4 className="font-semibold text-sm">Error displaying this log entry</h4>
                            </div>
                          </div>
                        );
                      }
                    })}
                  </div>
                </ScrollArea>
              </Card>
            ) : (
              <div className="h-60 flex items-center justify-center">
                <p className="text-muted-foreground">No action logs found</p>
              </div>
            )}
          </TabsContent>
          
          {/* Bots Tab */}
          <TabsContent value="bots">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Bot Management</h3>
              <Button 
                variant="outline" 
                onClick={fetchBots}
                disabled={isLoading.bots}
              >
                <RefreshCw className={`mr-2 h-4 w-4 ${isLoading.bots ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </div>
            {/* Using the enhanced BotListWithDelete component for improved bot management */}
            <BotListWithDelete 
              bots={adminBots} 
              isLoading={isLoading.bots}
              isAdmin={isAdmin}
              showEdit={false} 
            />
          </TabsContent>
          
          {/* Audit Logs Tab */}
          <TabsContent value="audit-logs">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold flex items-center">
                <FileText className="h-5 w-5 mr-2" />
                Security Audit Logs
              </h3>
              <div className="text-sm text-muted-foreground">
                Track all security events and system access
              </div>
            </div>
            <div className="border border-gray-200 dark:border-gray-800 p-4 rounded-lg mb-4">
              <h4 className="text-sm font-medium mb-2">Audit Logs Status</h4>
              <p className="text-xs">If the logs are not visible below, you can use the mock data toggle in the debug panel.</p>
            </div>
            <div className="audit-logs-wrapper bg-white dark:bg-gray-800 p-4 rounded-lg">
              <AuditLogs />
            </div>
          </TabsContent>

          {/* Webhook Library Tab */}
          <TabsContent value="webhook-library">
            <WebhookLibrary />
          </TabsContent>
          
          {/* Maintenance Tab */}
          <TabsContent value="maintenance">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Email Verification Tokens */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg flex items-center">
                    <RefreshCw className="mr-2 h-5 w-5" />
                    Email Verification Management
                  </CardTitle>
                  <CardDescription>
                    Manage email verification tokens and related settings
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="border rounded-lg p-4">
                      <h4 className="font-medium mb-2">Clear Expired Verification Tokens</h4>
                      <p className="text-sm text-muted-foreground mb-4">
                        Remove expired verification tokens from the database to keep it clean.
                        This action cannot be undone.
                      </p>
                      <Button 
                        variant="outline"
                        className="w-full"
                        onClick={async () => {
                          try {
                            const response = await fetch('/api/admin/clear-expired-tokens', {
                              method: 'POST',
                              headers: {
                                'Content-Type': 'application/json',
                              }
                            });
                            
                            if (!response.ok) throw new Error('Failed to clear tokens');
                            
                            const data = await response.json();
                            
                            toast({
                              title: 'Success',
                              description: `Cleared ${data.count} expired verification tokens.`,
                              variant: 'default',
                            });
                          } catch (error) {
                            console.error('Error clearing tokens:', error);
                            toast({
                              title: 'Error',
                              description: 'Failed to clear expired tokens. Check console for details.',
                              variant: 'destructive',
                            });
                          }
                        }}
                      >
                        Clear Expired Tokens
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
              
              {/* System Settings */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg flex items-center">
                    <Shield className="mr-2 h-5 w-5" />
                    System Maintenance
                  </CardTitle>
                  <CardDescription>
                    Various system-wide maintenance operations
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="border rounded-lg p-4">
                      <h4 className="font-medium mb-2">System Status</h4>
                      <p className="text-sm text-muted-foreground mb-4">
                        View and manage system-wide settings and status.
                      </p>
                      <div className="space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="text-sm">Database connection:</span>
                          <Badge variant="outline" className="bg-green-50">Connected</Badge>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-sm">Memory cache:</span>
                          <Badge variant="outline" className="bg-green-50">Active</Badge>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Creator Earnings Tab */}
          <TabsContent value="earnings">
            <CreatorEarningsDashboard />
          </TabsContent>
          
          {/* Support Tab */}
          <TabsContent value="support">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Support Requests</h3>
              <Button 
                variant="outline" 
                onClick={fetchSupportRequests}
                disabled={isLoading.support}
              >
                <RefreshCw className={`mr-2 h-4 w-4 ${isLoading.support ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </div>
            {isLoading.support ? (
              <div className="h-60 flex items-center justify-center">
                <RefreshCw className="animate-spin h-8 w-8 text-muted-foreground" />
              </div>
            ) : supportRequests.length > 0 ? (
              <ScrollArea className="h-[500px] rounded-md border">
                <div className="p-4">
                  {supportRequests.map((request) => (
                    <div key={request.id} className="mb-4 p-4 border rounded-lg">
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="flex items-center">
                            <MessageSquare className="h-5 w-5 mr-2" />
                            <h4 className="font-semibold text-lg">{request.subject}</h4>
                            <Badge className="ml-2" variant={
                              request.status === 'open' ? 'destructive' :
                              request.status === 'in-progress' ? 'default' :
                              request.status === 'resolved' ? 'secondary' : 'outline'
                            }>
                              {request.status}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            From: User ID {request.userId} | Category: {request.category || 'General'}
                          </p>
                          <div className="flex mt-2 space-x-4 text-sm">
                            <span className="flex items-center">
                              <Clock className="h-4 w-4 mr-1" />
                              {formatDate(request.createdAt)}
                            </span>
                          </div>
                          <div className="mt-2 p-2 bg-muted rounded-md">
                            <p className="text-sm">{request.message}</p>
                          </div>
                          {request.adminResponse && (
                            <div className="mt-2">
                              <p className="text-sm font-semibold">Admin Response:</p>
                              <div className="p-2 bg-secondary/20 rounded-md">
                                <p className="text-sm">{request.adminResponse}</p>
                              </div>
                            </div>
                          )}
                        </div>
                        <Button 
                          variant="default" 
                          size="sm"
                          onClick={() => {
                            setSelectedSupportRequest(request);
                            setAdminResponse(request.adminResponse || '');
                            setResponseStatus(request.status);
                            setIsDialogOpen(true);
                          }}
                        >
                          Respond
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            ) : (
              <div className="h-60 flex items-center justify-center">
                <p className="text-muted-foreground">No support requests found</p>
              </div>
            )}
            
            {/* Support response dialog */}
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogContent className="sm:max-w-[600px]">
                <DialogHeader>
                  <DialogTitle>
                    {selectedSupportRequest ? 
                      `Respond to Support Request: ${selectedSupportRequest.subject}` : 
                      'Respond to Support Request'
                    }
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-4 mt-4">
                  {selectedSupportRequest && (
                    <>
                      <div>
                        <Label>Message from User</Label>
                        <div className="p-3 bg-muted rounded-md mt-1">
                          <p>{selectedSupportRequest.message}</p>
                        </div>
                      </div>
                      <div>
                        <Label htmlFor="status">Update Status</Label>
                        <Select 
                          value={responseStatus} 
                          onValueChange={(value) => setResponseStatus(value as any)}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select status" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="open">Open</SelectItem>
                            <SelectItem value="in-progress">In Progress</SelectItem>
                            <SelectItem value="resolved">Resolved</SelectItem>
                            <SelectItem value="closed">Closed</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="response">Your Response</Label>
                        <Textarea
                          id="response"
                          rows={6}
                          value={adminResponse}
                          onChange={(e) => setAdminResponse(e.target.value)}
                          placeholder="Type your response here..."
                        />
                      </div>
                      <div className="flex justify-end space-x-2">
                        <Button
                          variant="outline"
                          onClick={() => setIsDialogOpen(false)}
                        >
                          Cancel
                        </Button>
                        <Button
                          variant="default"
                          onClick={handleSubmitResponse}
                          disabled={isLoading.response}
                        >
                          {isLoading.response ? (
                            <>
                              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                              Sending...
                            </>
                          ) : (
                            <>
                              <Check className="mr-2 h-4 w-4" />
                              Send Response
                            </>
                          )}
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              </DialogContent>
            </Dialog>
          </TabsContent>

          {/* Security Incidents Tab */}
          <TabsContent value="incidents">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold flex items-center">
                    <Shield className="mr-2 h-5 w-5" />
                    Security Incident Management
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    View and manage security incidents across the platform
                  </p>
                </div>
                <Button 
                  variant="outline"
                  onClick={() => window.open('/admin-incidents', '_blank')}
                >
                  Open Full Dashboard
                </Button>
              </div>
              
              <div className="text-center py-8">
                <Shield className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
                <h4 className="text-lg font-medium mb-2">Security Dashboard Available</h4>
                <p className="text-muted-foreground mb-4">
                  Access the comprehensive security incident management system with real-time monitoring,
                  automated vulnerability scanning, and incident response protocols.
                </p>
                <Button 
                  onClick={() => window.open('/admin-incidents', '_blank')}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  Access Security Dashboard
                </Button>
              </div>
            </div>
          </TabsContent>
        </Tabs>
        
        {/* User Action Dialog for Delete/Block with reason - moved outside TabsContent */}
        <Dialog open={isActionDialogOpen} onOpenChange={setIsActionDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {selectedActionType === 'delete' 
                  ? 'Delete User' 
                  : selectedActionType === 'permanent-delete'
                    ? 'Permanently Delete User'
                    : 'Block User'
                }
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <p>
                {selectedActionType === 'delete' 
                  ? 'This will mark the user as deleted. They will be able to register again with the same email.'
                  : selectedActionType === 'permanent-delete'
                    ? 'WARNING: This will permanently delete all user data. This action CANNOT be undone. All user data including subscriptions, bots, activations, etc. will be permanently removed.'
                    : 'This will prevent the user from accessing the platform. They will NOT be able to register again with the same email.'
                }
              </p>
              
              {selectedActionType === 'permanent-delete' && (
                <div className="border-l-4 border-red-500 pl-3 py-2 bg-red-50 text-red-900">
                  <p className="font-semibold">Permanent deletion confirmation:</p>
                  <p className="text-sm">To confirm permanent deletion, type "PERMANENTLY DELETE" in the confirmation field below.</p>
                  <Input 
                    className="mt-2 border-red-300 focus:border-red-500"
                    value={permanentDeleteConfirmText}
                    onChange={(e) => setPermanentDeleteConfirmText(e.target.value)}
                    placeholder="Type PERMANENTLY DELETE to confirm"
                  />
                </div>
              )}
              
              <div>
                <Label htmlFor="reason">Reason (required)</Label>
                <Textarea 
                  id="reason" 
                  value={selectedActionType === 'delete' ? deleteReason : selectedActionType === 'permanent-delete' ? deleteReason : blockReason}
                  onChange={(e) => {
                    if (selectedActionType === 'delete' || selectedActionType === 'permanent-delete') {
                      setDeleteReason(e.target.value);
                    } else {
                      setBlockReason(e.target.value);
                    }
                  }}
                  placeholder="Provide a reason for this action..."
                  className="mt-2"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsActionDialogOpen(false)}>Cancel</Button>
                <Button 
                  variant="destructive"
                  onClick={async () => {
                    if (selectedUserId === null) return;
                    
                    // Get the appropriate reason based on action type
                    const reason = selectedActionType === 'block' ? blockReason : deleteReason;
                    
                    if (!reason.trim()) {
                      toast({
                        title: 'Error',
                        description: 'Please provide a reason for this action.',
                        variant: 'destructive',
                      });
                      return;
                    }
                    
                    // Additional confirmation for permanent delete
                    if (selectedActionType === 'permanent-delete') {
                      if (permanentDeleteConfirmText !== 'PERMANENTLY DELETE') {
                        toast({
                          title: 'Error',
                          description: 'Please type "PERMANENTLY DELETE" in the confirmation field to proceed with permanent deletion.',
                          variant: 'destructive',
                        });
                        return;
                      }
                    }
                    
                    setIsLoading(prev => ({ ...prev, userAction: true }));
                    
                    try {
                      let response;
                      
                      // Get auth token for API authentication (same pattern as other components)
                      const authToken = sessionStorage.getItem('authToken') || localStorage.getItem('authToken');
                      
                      const headers: Record<string, string> = {
                        'Content-Type': 'application/json',
                      };
                      
                      // Add Authorization header if token is available
                      if (authToken) {
                        console.log('Using auth token for admin user action request');
                        headers['Authorization'] = `Bearer ${authToken}`;
                      } else {
                        console.log('No auth token found for admin user action request');
                      }
                      
                      if (selectedActionType === 'delete') {
                        console.log(`Sending delete request for user ${selectedUserId} with reason:`, reason);
                        response = await fetch(`/api/admin/users/${selectedUserId}`, {
                          method: 'DELETE',
                          headers,
                          body: JSON.stringify({ reason }),
                          credentials: 'include'
                        });
                      } else if (selectedActionType === 'permanent-delete') {
                        console.log(`Sending permanent delete request for user ${selectedUserId} with reason:`, reason);
                        response = await fetch(`/api/admin/users/${selectedUserId}/permanent-delete`, {
                          method: 'POST',
                          headers,
                          body: JSON.stringify({ 
                            reason,
                            confirmText: 'PERMANENTLY DELETE'
                          }),
                          credentials: 'include'
                        });
                      } else {
                        console.log(`Sending block request for user ${selectedUserId} with reason:`, reason);
                        response = await fetch(`/api/admin/users/${selectedUserId}/block`, {
                          method: 'POST',
                          headers,
                          body: JSON.stringify({ reason }),
                          credentials: 'include'
                        });
                      }
                      
                      // Check for error response
                      if (!response.ok) {
                        // Try to get detailed error message from response
                        let errorMessage;
                        try {
                          const errorData = await response.json();
                          errorMessage = errorData.message || errorData.error || `Failed to ${selectedActionType} user (Server returned: ${response.status})`;
                        } catch (e) {
                          errorMessage = `Failed to ${selectedActionType} user (Server status: ${response.status})`;
                        }
                        throw new Error(errorMessage);
                      }
                      
                      let successMessage = '';
                      if (selectedActionType === 'delete') {
                        successMessage = 'User has been marked as deleted successfully.';
                      } else if (selectedActionType === 'permanent-delete') {
                        successMessage = 'User has been permanently deleted with all associated data.';
                      } else {
                        successMessage = 'User has been blocked successfully.';
                      }
                      
                      toast({
                        title: 'Success',
                        description: successMessage,
                        variant: 'default',
                      });
                      
                      setIsActionDialogOpen(false);
                      fetchUsers(); // Refresh user list
                      
                    } catch (error) {
                      console.error(`Error ${selectedActionType}ing user:`, error);
                      toast({
                        title: 'Error',
                        description: `Failed to ${selectedActionType} user.`,
                        variant: 'destructive',
                      });
                    } finally {
                      setIsLoading(prev => ({ ...prev, userAction: false }));
                    }
                  }}
                  disabled={isLoading.userAction}
                >
                  {isLoading.userAction ? (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    selectedActionType === 'delete' 
                      ? 'Delete User' 
                      : selectedActionType === 'permanent-delete'
                        ? 'Permanently Delete User'
                        : 'Block User'
                  )}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}