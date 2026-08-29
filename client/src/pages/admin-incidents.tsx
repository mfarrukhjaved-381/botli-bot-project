import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Shield, AlertTriangle, CheckCircle, Clock, Activity, Users, FileText, TrendingUp } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useState } from "react";

interface SecurityIncident {
  id: string;
  timestamp: string;
  type: 'vulnerability' | 'breach' | 'attack' | 'configuration' | 'compliance';
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'detected' | 'investigating' | 'contained' | 'resolved' | 'escalated';
  title: string;
  description: string;
  source: string;
  affectedSystems: string[];
  indicators: string[];
  escalationLevel: number;
  businessImpact: 'none' | 'low' | 'medium' | 'high' | 'critical';
  timeline: TimelineEntry[];
  responseActions: ResponseAction[];
}

interface TimelineEntry {
  timestamp: string;
  action: string;
  performer: string;
  details: string;
  category: 'detection' | 'investigation' | 'containment' | 'eradication' | 'recovery' | 'communication';
}

interface ResponseAction {
  id: string;
  type: 'automated' | 'manual';
  priority: 'immediate' | 'urgent' | 'normal' | 'low';
  status: 'pending' | 'in-progress' | 'completed' | 'failed';
  action: string;
  assignedTo?: string;
  deadline?: string;
  completedAt?: string;
  notes?: string;
}

interface IncidentDashboard {
  metrics: {
    totalIncidents: number;
    activeIncidents: number;
    resolvedIncidents: number;
    criticalIncidents: number;
    meanTimeToDetection: number;
    meanTimeToResponse: number;
    meanTimeToResolution: number;
  };
  activeIncidents: SecurityIncident[];
  recentIncidents: SecurityIncident[];
}

function SeverityBadge({ severity }: { severity: string }) {
  const colors = {
    critical: 'bg-red-100 text-red-800 border-red-200',
    high: 'bg-orange-100 text-orange-800 border-orange-200',
    medium: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    low: 'bg-blue-100 text-blue-800 border-blue-200'
  };

  return (
    <Badge variant="outline" className={colors[severity as keyof typeof colors] || colors.low}>
      {severity.toUpperCase()}
    </Badge>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors = {
    detected: 'bg-red-100 text-red-800',
    investigating: 'bg-yellow-100 text-yellow-800',
    contained: 'bg-blue-100 text-blue-800',
    resolved: 'bg-green-100 text-green-800',
    escalated: 'bg-purple-100 text-purple-800'
  };

  return (
    <Badge className={colors[status as keyof typeof colors] || colors.detected}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </Badge>
  );
}

function IncidentDetailsDialog({ incident }: { incident: SecurityIncident }) {
  const [timelineNote, setTimelineNote] = useState("");
  const [performer, setPerformer] = useState("admin");

  const addTimelineMutation = useMutation({
    mutationFn: async (data: { category: string; performer: string; details: string }) => {
      return apiRequest('POST', `/api/incidents/${incident.id}/timeline`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/incidents/dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['/api/incidents'] });
      setTimelineNote("");
    }
  });

  const resolveIncidentMutation = useMutation({
    mutationFn: async (data: { resolution: string; lessonsLearned?: string[] }) => {
      return apiRequest('POST', `/api/incidents/${incident.id}/resolve`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/incidents/dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['/api/incidents'] });
    }
  });

  const handleAddTimelineEntry = () => {
    if (timelineNote.trim()) {
      addTimelineMutation.mutate({
        category: 'investigation',
        performer,
        details: timelineNote
      });
    }
  };

  const handleResolveIncident = () => {
    resolveIncidentMutation.mutate({
      resolution: `Incident resolved by admin at ${new Date().toISOString()}`
    });
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">View Details</Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            {incident.title}
          </DialogTitle>
          <DialogDescription>
            Incident ID: {incident.id} • Created: {new Date(incident.timestamp).toLocaleString()}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Incident Overview */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <Label className="text-sm text-muted-foreground">Severity</Label>
              <div className="mt-1">
                <SeverityBadge severity={incident.severity} />
              </div>
            </div>
            <div>
              <Label className="text-sm text-muted-foreground">Status</Label>
              <div className="mt-1">
                <StatusBadge status={incident.status} />
              </div>
            </div>
            <div>
              <Label className="text-sm text-muted-foreground">Type</Label>
              <p className="mt-1 capitalize">{incident.type}</p>
            </div>
            <div>
              <Label className="text-sm text-muted-foreground">Source</Label>
              <p className="mt-1">{incident.source}</p>
            </div>
          </div>

          <Separator />

          {/* Description */}
          <div>
            <Label className="text-sm font-medium">Description</Label>
            <p className="mt-1 text-sm">{incident.description}</p>
          </div>

          {/* Affected Systems */}
          {incident.affectedSystems.length > 0 && (
            <div>
              <Label className="text-sm font-medium">Affected Systems</Label>
              <div className="flex flex-wrap gap-1 mt-1">
                {incident.affectedSystems.map((system, index) => (
                  <Badge key={index} variant="outline" className="text-xs">
                    {system}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Indicators */}
          {incident.indicators.length > 0 && (
            <div>
              <Label className="text-sm font-medium">Indicators</Label>
              <ul className="mt-1 text-sm space-y-1">
                {incident.indicators.map((indicator, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <span className="text-muted-foreground">•</span>
                    {indicator}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <Separator />

          {/* Timeline */}
          <div>
            <Label className="text-sm font-medium mb-3 block">Incident Timeline</Label>
            <div className="space-y-3 max-h-60 overflow-y-auto">
              {incident.timeline.map((entry, index) => (
                <div key={index} className="flex gap-3 p-3 border rounded-lg">
                  <div className="flex-shrink-0">
                    <div className={`w-2 h-2 rounded-full mt-2 ${
                      entry.category === 'detection' ? 'bg-red-500' :
                      entry.category === 'investigation' ? 'bg-yellow-500' :
                      entry.category === 'containment' ? 'bg-blue-500' :
                      entry.category === 'recovery' ? 'bg-green-500' :
                      'bg-gray-500'
                    }`} />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">{entry.performer}</span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(entry.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">{entry.details}</p>
                    <Badge variant="outline" className="text-xs mt-1">
                      {entry.category}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>

            {/* Add Timeline Entry */}
            {incident.status !== 'resolved' && (
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <Label htmlFor="performer">Performer</Label>
                    <Input
                      id="performer"
                      value={performer}
                      onChange={(e) => setPerformer(e.target.value)}
                      placeholder="Your name"
                    />
                  </div>
                  <div className="col-span-3">
                    <Label htmlFor="timeline-note">Add Timeline Entry</Label>
                    <Input
                      id="timeline-note"
                      value={timelineNote}
                      onChange={(e) => setTimelineNote(e.target.value)}
                      placeholder="Describe the action taken..."
                    />
                  </div>
                </div>
                <Button onClick={handleAddTimelineEntry} disabled={addTimelineMutation.isPending}>
                  Add Entry
                </Button>
              </div>
            )}
          </div>

          {/* Response Actions */}
          {incident.responseActions.length > 0 && (
            <>
              <Separator />
              <div>
                <Label className="text-sm font-medium mb-3 block">Response Actions</Label>
                <div className="space-y-2">
                  {incident.responseActions.map((action) => (
                    <div key={action.id} className="flex items-center justify-between p-2 border rounded">
                      <div className="flex-1">
                        <span className="text-sm font-medium">{action.action}</span>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className="text-xs">
                            {action.type}
                          </Badge>
                          <Badge variant="outline" className="text-xs">
                            {action.priority}
                          </Badge>
                          {action.deadline && (
                            <span className="text-xs text-muted-foreground">
                              Due: {new Date(action.deadline).toLocaleString()}
                            </span>
                          )}
                        </div>
                      </div>
                      <StatusBadge status={action.status} />
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          {incident.status !== 'resolved' && (
            <Button 
              onClick={handleResolveIncident}
              disabled={resolveIncidentMutation.isPending}
              className="bg-green-600 hover:bg-green-700"
            >
              Mark as Resolved
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function AdminIncidents() {
  const { data: dashboard, isLoading } = useQuery({
    queryKey: ['/api/incidents/dashboard'],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const { data: allIncidents } = useQuery({
    queryKey: ['/api/incidents'],
  });

  if (isLoading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
        </div>
      </div>
    );
  }

  const dashboardData = dashboard as IncidentDashboard;
  const incidents = allIncidents as SecurityIncident[];

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Shield className="w-8 h-8 text-primary" />
            Security Incident Management
          </h1>
          <p className="text-muted-foreground mt-1">
            Monitor and manage security incidents across the platform
          </p>
        </div>
      </div>

      {/* Metrics Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Incidents</p>
                <p className="text-2xl font-bold">{dashboardData?.metrics.totalIncidents || 0}</p>
              </div>
              <FileText className="w-8 h-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Active</p>
                <p className="text-2xl font-bold text-orange-600">
                  {dashboardData?.metrics.activeIncidents || 0}
                </p>
              </div>
              <Activity className="w-8 h-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Critical</p>
                <p className="text-2xl font-bold text-red-600">
                  {dashboardData?.metrics.criticalIncidents || 0}
                </p>
              </div>
              <AlertTriangle className="w-8 h-8 text-red-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Resolved</p>
                <p className="text-2xl font-bold text-green-600">
                  {dashboardData?.metrics.resolvedIncidents || 0}
                </p>
              </div>
              <CheckCircle className="w-8 h-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Response Times */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            Response Metrics
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center">
              <p className="text-2xl font-bold text-blue-600">
                {Math.round(dashboardData?.metrics.meanTimeToDetection || 0)}m
              </p>
              <p className="text-sm text-muted-foreground">Mean Time to Detection</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-orange-600">
                {Math.round(dashboardData?.metrics.meanTimeToResponse || 0)}m
              </p>
              <p className="text-sm text-muted-foreground">Mean Time to Response</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-green-600">
                {Math.round(dashboardData?.metrics.meanTimeToResolution || 0)}m
              </p>
              <p className="text-sm text-muted-foreground">Mean Time to Resolution</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Incidents Table */}
      <Tabs defaultValue="active" className="space-y-4">
        <TabsList>
          <TabsTrigger value="active">Active Incidents</TabsTrigger>
          <TabsTrigger value="all">All Incidents</TabsTrigger>
        </TabsList>

        <TabsContent value="active">
          <Card>
            <CardHeader>
              <CardTitle>Active Security Incidents</CardTitle>
              <CardDescription>
                Incidents requiring immediate attention
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!dashboardData?.activeIncidents?.length ? (
                <div className="text-center py-8">
                  <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-4" />
                  <p className="text-lg font-medium text-green-600">No active incidents</p>
                  <p className="text-sm text-muted-foreground">
                    All incidents have been resolved
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {dashboardData.activeIncidents.map((incident) => (
                    <div key={incident.id} className="border rounded-lg p-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <h4 className="font-medium">{incident.title}</h4>
                          <p className="text-sm text-muted-foreground">{incident.description}</p>
                          <div className="flex items-center gap-2">
                            <SeverityBadge severity={incident.severity} />
                            <StatusBadge status={incident.status} />
                            <Badge variant="outline" className="text-xs">
                              {incident.type}
                            </Badge>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground">
                            {new Date(incident.timestamp).toLocaleString()}
                          </span>
                          <IncidentDetailsDialog incident={incident} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="all">
          <Card>
            <CardHeader>
              <CardTitle>All Security Incidents</CardTitle>
              <CardDescription>
                Complete incident history and tracking
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!incidents?.length ? (
                <div className="text-center py-8">
                  <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-lg font-medium">No incidents recorded</p>
                  <p className="text-sm text-muted-foreground">
                    Security incidents will appear here when detected
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {incidents.map((incident) => (
                    <div key={incident.id} className="border rounded-lg p-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <h4 className="font-medium">{incident.title}</h4>
                          <p className="text-sm text-muted-foreground">{incident.description}</p>
                          <div className="flex items-center gap-2">
                            <SeverityBadge severity={incident.severity} />
                            <StatusBadge status={incident.status} />
                            <Badge variant="outline" className="text-xs">
                              {incident.type}
                            </Badge>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground">
                            {new Date(incident.timestamp).toLocaleString()}
                          </span>
                          <IncidentDetailsDialog incident={incident} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}