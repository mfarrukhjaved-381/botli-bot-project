import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TIMEZONE_OPTIONS, getBrowserTimezone } from "@shared/timezone-utils";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Clock } from "lucide-react";

export function TimezoneSelector() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedTimezone, setSelectedTimezone] = useState<string>("");

  // Get current user data to show current timezone
  const { data: user, refetch: refetchUser, isLoading: userLoading, error: userError } = useQuery({
    queryKey: ['/api/user'],
    staleTime: 30000, // Keep user data fresh for 30 seconds
    gcTime: 300000, // Cache user data for 5 minutes
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    retry: 1
  });

  const updateTimezoneMutation = useMutation({
    mutationFn: async (timezone: string) => {
      console.log('Attempting to update timezone to:', timezone);
      try {
        const response = await apiRequest('PATCH', '/api/user/timezone', { timezone });
        console.log('Timezone update response:', response);
        return response;
      } catch (error) {
        console.error('Timezone update failed:', error);
        throw error;
      }
    },
    onSuccess: async () => {
      toast({
        title: "Timezone Updated",
        description: "Your timezone preference has been saved. All timestamps will now display in your preferred timezone.",
      });
      
      // Comprehensive cache invalidation and refetch
      await queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      await refetchUser();
      queryClient.invalidateQueries({ queryKey: ['/api/webhook-signals'] });
      queryClient.invalidateQueries({ queryKey: ['/api/webhook-signals/historical'] });
      
      // Force a brief delay to ensure data propagation
      setTimeout(() => {
        refetchUser();
      }, 100);
      
      setSelectedTimezone(""); // Reset selection after successful save
    },
    onError: (error: any) => {
      console.error('Timezone update error:', error);
      toast({
        title: "Update Failed",
        description: error.message || "Failed to update timezone preference. Please try again.",
        variant: "destructive",
      });
    }
  });

  const handleSave = () => {
    if (selectedTimezone) {
      updateTimezoneMutation.mutate(selectedTimezone);
    }
  };

  const detectBrowserTimezone = () => {
    const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    setSelectedTimezone(browserTimezone);
    
    toast({
      title: "Browser Timezone Detected",
      description: `Set to ${TIMEZONE_OPTIONS.find(tz => tz.value === browserTimezone)?.label || browserTimezone}`,
    });
    
    console.log('Detected browser timezone:', browserTimezone);
  };

  // Get timezone from user data - be very explicit about the check
  const currentTimezone = user && user.timezone ? user.timezone : 'UTC';
  const currentTimezoneLabel = TIMEZONE_OPTIONS.find(tz => tz.value === currentTimezone)?.label || currentTimezone;
  

  
  if (userLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Timezone Settings</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center text-muted-foreground">
            Loading timezone settings...
          </div>
        </CardContent>
      </Card>
    );
  }
  
  if (userError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Timezone Settings</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center text-red-500">
            Error loading user data. Please refresh the page.
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-5 w-5" />
          Timezone Settings
        </CardTitle>
        <CardDescription>
          Choose your preferred timezone for displaying webhook times, API key expiration times, and other timestamps.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label>Current Timezone</Label>
          <div className="text-sm text-muted-foreground">
            {currentTimezoneLabel}
          </div>

        </div>

        <div className="space-y-2">
          <Label htmlFor="timezone-select">Select New Timezone</Label>
          <Select value={selectedTimezone} onValueChange={setSelectedTimezone}>
            <SelectTrigger>
              <SelectValue placeholder="Choose a timezone..." />
            </SelectTrigger>
            <SelectContent className="max-h-[300px]">
              {TIMEZONE_OPTIONS.map((tz) => (
                <SelectItem key={tz.value} value={tz.value}>
                  {tz.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex gap-2">
          <Button 
            onClick={detectBrowserTimezone} 
            variant="outline"
            className="flex-1"
          >
            Use Browser Timezone
          </Button>
          <Button 
            onClick={handleSave}
            disabled={!selectedTimezone || updateTimezoneMutation.isPending}
            className="flex-1"
          >
            {updateTimezoneMutation.isPending ? "Saving..." : "Save Timezone"}
          </Button>
        </div>

        <div className="text-xs text-muted-foreground">
          <strong>Note:</strong> This setting only affects how timestamps are displayed to you. 
          Other users will see timestamps in their own preferred timezone.
        </div>
      </CardContent>
    </Card>
  );
}