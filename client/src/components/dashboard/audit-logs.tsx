import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { RefreshCwIcon, AlertTriangle, User, Clock } from 'lucide-react';
import { LoadingSpinner } from '@/components/ui/loading-spinner';

interface AdminActivity {
  userId: number;
  userEmail: string;
  role: string;
  actionsLast24h: number;
  actionsLast7d: number;
  lastActivity: string | null;
  suspiciousFlags: string[];
}

interface MonitoringReport {
  generatedAt: string;
  totalAdminUsers: number;
  activeAdmins: number;
  totalActions24h: number;
  totalActions7d: number;
  activities: AdminActivity[];
}

interface UserActivityDetail {
  action: string;
  outcome: string;
  details: string;
  ip_address: string;
  created_at: string;
}

export default function AuditLogs() {
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);

  // Fetch admin monitoring report
  const { data: monitoringReport, isLoading: reportLoading, error: reportError, refetch: refetchReport } = useQuery<MonitoringReport>({
    queryKey: ["/api/admin/monitoring/report"],
    retry: false,
  });

  // Fetch detailed user activity if a user is selected
  const { data: userActivity, isLoading: activityLoading } = useQuery<UserActivityDetail[]>({
    queryKey: ["/api/admin/monitoring/user", selectedUserId],
    enabled: selectedUserId !== null,
    retry: false,
  });

  const formatTimestamp = (timestamp: string) => {
    return new Date(timestamp).toLocaleString();
  };

  const renderSeverityBadge = (flags: string[]) => {
    if (flags.length === 0) {
      return <Badge variant="secondary">Normal</Badge>;
    }
    if (flags.some(f => f.includes('High Volume') || f.includes('Weekend') || f.includes('Off Hours'))) {
      return <Badge variant="destructive">Suspicious</Badge>;
    }
    return <Badge variant="outline">Warning</Badge>;
  };

  const renderOutcomeBadge = (outcome: string) => {
    if (outcome === 'SUCCESS') {
      return <Badge variant="default">Success</Badge>;
    }
    return <Badge variant="destructive">Failure</Badge>;
  };

  if (reportLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-center h-32">
            <LoadingSpinner size="lg" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (reportError) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col items-center justify-center h-32 text-center">
            <AlertTriangle className="h-8 w-8 text-amber-500 mb-2" />
            <p className="text-sm text-gray-600">Unable to load monitoring data</p>
            <Button variant="outline" size="sm" onClick={() => refetchReport()} className="mt-2">
              <RefreshCwIcon className="h-4 w-4 mr-2" />
              Retry
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex justify-between items-start mb-6">
          <div>
            <h3 className="text-lg font-semibold">Admin Activity Monitoring</h3>
            <p className="text-sm text-gray-500 mb-4">
              Regulatory compliance monitoring for admin and support users
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetchReport()}>
            <RefreshCwIcon className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>

        {/* Summary Stats */}
        {monitoringReport && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-blue-50 p-3 rounded-lg">
              <div className="flex items-center">
                <User className="h-4 w-4 text-blue-600 mr-2" />
                <span className="text-sm font-medium text-blue-900">Total Admin Users</span>
              </div>
              <p className="text-2xl font-bold text-blue-600">{monitoringReport.totalAdminUsers}</p>
            </div>
            <div className="bg-green-50 p-3 rounded-lg">
              <div className="flex items-center">
                <User className="h-4 w-4 text-green-600 mr-2" />
                <span className="text-sm font-medium text-green-900">Active Admins</span>
              </div>
              <p className="text-2xl font-bold text-green-600">{monitoringReport.activeAdmins}</p>
            </div>
            <div className="bg-orange-50 p-3 rounded-lg">
              <div className="flex items-center">
                <Clock className="h-4 w-4 text-orange-600 mr-2" />
                <span className="text-sm font-medium text-orange-900">Actions (24h)</span>
              </div>
              <p className="text-2xl font-bold text-orange-600">{monitoringReport.totalActions24h}</p>
            </div>
            <div className="bg-purple-50 p-3 rounded-lg">
              <div className="flex items-center">
                <Clock className="h-4 w-4 text-purple-600 mr-2" />
                <span className="text-sm font-medium text-purple-900">Actions (7d)</span>
              </div>
              <p className="text-2xl font-bold text-purple-600">{monitoringReport.totalActions7d}</p>
            </div>
          </div>
        )}

        {/* Admin Activity Table */}
        <div className="border rounded-md overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>24h Actions</TableHead>
                <TableHead>7d Actions</TableHead>
                <TableHead>Last Activity</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {monitoringReport?.activities.map((activity) => (
                <TableRow key={activity.userId}>
                  <TableCell className="font-medium">{activity.userEmail}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{activity.role}</Badge>
                  </TableCell>
                  <TableCell>{activity.actionsLast24h}</TableCell>
                  <TableCell>{activity.actionsLast7d}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {activity.lastActivity ? formatTimestamp(activity.lastActivity) : 'Never'}
                  </TableCell>
                  <TableCell>{renderSeverityBadge(activity.suspiciousFlags)}</TableCell>
                  <TableCell>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => setSelectedUserId(activity.userId)}
                    >
                      View Details
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* User Activity Detail Modal/Section */}
        {selectedUserId && (
          <div className="mt-6 border-t pt-6">
            <div className="flex justify-between items-center mb-4">
              <h4 className="text-md font-semibold">
                Detailed Activity for User ID: {selectedUserId}
              </h4>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => setSelectedUserId(null)}
              >
                Close
              </Button>
            </div>
            
            {activityLoading ? (
              <div className="flex items-center justify-center h-20">
                <div className="animate-spin w-6 h-6 border-4 border-primary border-t-transparent rounded-full" />
              </div>
            ) : userActivity && userActivity.length > 0 ? (
              <div className="border rounded-md overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Time</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Outcome</TableHead>
                      <TableHead>Details</TableHead>
                      <TableHead>IP Address</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {userActivity.map((detail, index) => (
                      <TableRow key={index}>
                        <TableCell className="font-mono text-xs">
                          {formatTimestamp(detail.created_at)}
                        </TableCell>
                        <TableCell>{detail.action}</TableCell>
                        <TableCell>{renderOutcomeBadge(detail.outcome)}</TableCell>
                        <TableCell className="max-w-xs truncate">{detail.details}</TableCell>
                        <TableCell className="font-mono text-xs">{detail.ip_address}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <p className="text-sm text-gray-500 text-center py-4">
                No detailed activity found for this user
              </p>
            )}
          </div>
        )}
        
        <div className="text-sm text-gray-500 mt-4 text-right">
          Report generated: {monitoringReport ? formatTimestamp(monitoringReport.generatedAt) : 'Loading...'}
        </div>
      </CardContent>
    </Card>
  );
}