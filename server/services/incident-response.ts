/**
 * Incident Response Management System
 * 
 * Provides automated incident detection, classification, escalation, and response
 * coordination for the BINGBOT platform security infrastructure.
 */

import express from 'express';
import { Request, Response } from 'express';
import { sendIncidentNotification, sendEscalationNotification, sendResolutionNotification } from './email-fixed';

// Simple logging function for incident response
function incidentLog(entry: any) {
  const timestamp = new Date().toISOString();
  console.log(`[INCIDENT-RESPONSE] ${timestamp}:`, JSON.stringify(entry));
}

interface SecurityIncident {
  id: string;
  timestamp: Date;
  type: 'vulnerability' | 'breach' | 'attack' | 'configuration' | 'compliance';
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'detected' | 'investigating' | 'contained' | 'resolved' | 'escalated';
  title: string;
  description: string;
  source: string;
  affectedSystems: string[];
  indicators: string[];
  timeline: IncidentTimelineEntry[];
  responseActions: ResponseAction[];
  assignedTo?: string;
  escalationLevel: number;
  businessImpact: 'none' | 'low' | 'medium' | 'high' | 'critical';
  containmentStatus: 'none' | 'partial' | 'complete';
  recoveryStatus: 'none' | 'in-progress' | 'complete';
  lessonsLearned?: string[];
  postIncidentReport?: string;
}

interface IncidentTimelineEntry {
  timestamp: Date;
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
  deadline?: Date;
  completedAt?: Date;
  notes?: string;
}

interface EscalationRule {
  severity: string;
  timeThreshold: number; // minutes
  escalationLevel: number;
  notificationTargets: string[];
  autoActions: string[];
}

interface IncidentMetrics {
  totalIncidents: number;
  activeIncidents: number;
  resolvedIncidents: number;
  criticalIncidents: number;
  meanTimeToDetection: number;
  meanTimeToResponse: number;
  meanTimeToResolution: number;
  incidentsByType: Record<string, number>;
  incidentsBySeverity: Record<string, number>;
}

class IncidentResponseManager {
  private incidents: SecurityIncident[] = [];
  private escalationRules: EscalationRule[] = [];
  private responseTeam: string[] = ['security-team', 'devops-team', 'management'];
  private autoResponseEnabled = true;

  constructor() {
    this.initializeEscalationRules();
    this.startPeriodicChecks();
  }

  /**
   * Initialize default escalation rules
   */
  private initializeEscalationRules(): void {
    this.escalationRules = [
      {
        severity: 'critical',
        timeThreshold: 15, // 15 minutes
        escalationLevel: 1,
        notificationTargets: ['security-team', 'cto', 'incident-commander'],
        autoActions: ['isolate-affected-systems', 'enable-emergency-mode']
      },
      {
        severity: 'high',
        timeThreshold: 30, // 30 minutes
        escalationLevel: 1,
        notificationTargets: ['security-team', 'devops-lead'],
        autoActions: ['increase-monitoring', 'backup-critical-data']
      },
      {
        severity: 'medium',
        timeThreshold: 120, // 2 hours
        escalationLevel: 1,
        notificationTargets: ['security-team'],
        autoActions: ['document-incident', 'schedule-review']
      },
      {
        severity: 'low',
        timeThreshold: 480, // 8 hours
        escalationLevel: 1,
        notificationTargets: ['security-team'],
        autoActions: ['create-ticket', 'log-for-analysis']
      }
    ];
  }

  /**
   * Create a new security incident
   */
  public createIncident(incidentData: Partial<SecurityIncident>): SecurityIncident {
    const incident: SecurityIncident = {
      id: `inc-${Date.now()}`,
      timestamp: new Date(),
      type: incidentData.type || 'vulnerability',
      severity: incidentData.severity || 'medium',
      status: 'detected',
      title: incidentData.title || 'Security Incident Detected',
      description: incidentData.description || 'Automated security incident detection',
      source: incidentData.source || 'vulnerability-scanner',
      affectedSystems: incidentData.affectedSystems || [],
      indicators: incidentData.indicators || [],
      timeline: [{
        timestamp: new Date(),
        action: 'Incident detected and created',
        performer: 'system',
        details: 'Automated incident creation based on security alert',
        category: 'detection'
      }],
      responseActions: [],
      escalationLevel: 0,
      businessImpact: incidentData.businessImpact || 'low',
      containmentStatus: 'none',
      recoveryStatus: 'none'
    };

    this.incidents.push(incident);
    
    // Trigger immediate response
    this.triggerImmediateResponse(incident);
    
    // Log incident creation
    incidentLog({
      action: 'incident_created',
      incidentId: incident.id,
      severity: incident.severity,
      type: incident.type,
      title: incident.title
    });

    return incident;
  }

  /**
   * Trigger immediate automated response
   */
  private triggerImmediateResponse(incident: SecurityIncident): void {
    // Add initial response actions based on severity
    const responseActions = this.generateResponseActions(incident);
    incident.responseActions.push(...responseActions);

    // Execute automated actions
    this.executeAutomatedActions(incident);

    // Send notifications
    this.sendNotifications(incident);

    // Start escalation timer
    this.startEscalationTimer(incident);
  }

  /**
   * Generate response actions based on incident type and severity
   */
  private generateResponseActions(incident: SecurityIncident): ResponseAction[] {
    const actions: ResponseAction[] = [];

    // Critical incident actions
    if (incident.severity === 'critical') {
      actions.push({
        id: `action-${Date.now()}-1`,
        type: 'manual',
        priority: 'immediate',
        status: 'pending',
        action: 'Activate incident response team',
        deadline: new Date(Date.now() + 5 * 60 * 1000) // 5 minutes
      });

      actions.push({
        id: `action-${Date.now()}-2`,
        type: 'manual',
        priority: 'immediate',
        status: 'pending',
        action: 'Implement containment measures',
        deadline: new Date(Date.now() + 15 * 60 * 1000) // 15 minutes
      });
    }

    // High severity actions
    if (incident.severity === 'high' || incident.severity === 'critical') {
      actions.push({
        id: `action-${Date.now()}-3`,
        type: 'automated',
        priority: 'urgent',
        status: 'pending',
        action: 'Increase security monitoring',
        deadline: new Date(Date.now() + 10 * 60 * 1000) // 10 minutes
      });

      actions.push({
        id: `action-${Date.now()}-4`,
        type: 'manual',
        priority: 'urgent',
        status: 'pending',
        action: 'Conduct forensic analysis',
        deadline: new Date(Date.now() + 60 * 60 * 1000) // 1 hour
      });
    }

    // General response actions
    actions.push({
      id: `action-${Date.now()}-5`,
      type: 'automated',
      priority: 'normal',
      status: 'pending',
      action: 'Document incident details',
      deadline: new Date(Date.now() + 30 * 60 * 1000) // 30 minutes
    });

    return actions;
  }

  /**
   * Execute automated response actions
   */
  private executeAutomatedActions(incident: SecurityIncident): void {
    const automatedActions = incident.responseActions.filter(action => action.type === 'automated');

    automatedActions.forEach(action => {
      try {
        switch (action.action) {
          case 'Increase security monitoring':
            this.increaseSecurityMonitoring();
            action.status = 'completed';
            action.completedAt = new Date();
            break;

          case 'Document incident details':
            this.documentIncidentDetails(incident);
            action.status = 'completed';
            action.completedAt = new Date();
            break;

          case 'Enable rate limiting':
            this.enableEnhancedRateLimiting();
            action.status = 'completed';
            action.completedAt = new Date();
            break;

          default:
            action.status = 'pending';
            action.notes = 'Automated action not implemented';
        }

        // Log action completion
        this.addTimelineEntry(incident, 'containment', 'system', `Automated action completed: ${action.action}`);

      } catch (error) {
        action.status = 'failed';
        action.notes = `Automation failed: ${error}`;
        
        incidentLog({
          action: 'automated_action_failed',
          incidentId: incident.id,
          actionId: action.id,
          error: String(error)
        });
      }
    });
  }

  /**
   * Send incident notifications
   */
  private async sendNotifications(incident: SecurityIncident): Promise<void> {
    const rule = this.escalationRules.find(r => r.severity === incident.severity);
    
    if (rule) {
      // Send email notification for new incident
      try {
        await sendIncidentNotification(incident, 'new');
      } catch (error) {
        console.error(`Failed to send email notification for incident ${incident.id}:`, error);
      }
      
      rule.notificationTargets.forEach(target => {
        this.sendNotification(incident, target);
      });
    }

    // Log notification
    this.addTimelineEntry(incident, 'communication', 'system', 'Incident notifications sent to response team');
  }

  /**
   * Send notification to specific target
   */
  private sendNotification(incident: SecurityIncident, target: string): void {
    incidentLog({
      action: 'notification_sent',
      incidentId: incident.id,
      target,
      severity: incident.severity,
      title: incident.title,
      message: `Security incident ${incident.id} requires attention: ${incident.description}`
    });

    // In production, this would integrate with email, Slack, PagerDuty, etc.
    console.log(`🚨 SECURITY ALERT: ${target} - Incident ${incident.id} (${incident.severity}): ${incident.title}`);
  }

  /**
   * Start escalation timer for incident
   */
  private startEscalationTimer(incident: SecurityIncident): void {
    const rule = this.escalationRules.find(r => r.severity === incident.severity);
    
    if (rule) {
      setTimeout(() => {
        this.checkEscalation(incident.id);
      }, rule.timeThreshold * 60 * 1000);
    }
  }

  /**
   * Check if incident needs escalation
   */
  private checkEscalation(incidentId: string): void {
    const incident = this.incidents.find(i => i.id === incidentId);
    
    if (!incident || incident.status === 'resolved') {
      return;
    }

    // Escalate if still active
    if (incident.status !== 'resolved') {
      this.escalateIncident(incident);
    }
  }

  /**
   * Escalate incident to higher level
   */
  private async escalateIncident(incident: SecurityIncident): Promise<void> {
    incident.escalationLevel++;
    incident.status = 'escalated';

    this.addTimelineEntry(incident, 'communication', 'system', `Incident escalated to level ${incident.escalationLevel}`);

    // Send email escalation notification
    try {
      await sendEscalationNotification(incident);
    } catch (error) {
      console.error(`Failed to send escalation email for incident ${incident.id}:`, error);
    }

    // Send escalation notifications
    this.sendNotification(incident, 'management');
    this.sendNotification(incident, 'incident-commander');

    incidentLog({
      action: 'incident_escalated',
      incidentId: incident.id,
      escalationLevel: incident.escalationLevel,
      reason: 'Time threshold exceeded'
    });
  }

  /**
   * Update incident status
   */
  public updateIncident(incidentId: string, updates: Partial<SecurityIncident>): SecurityIncident | null {
    const incident = this.incidents.find(i => i.id === incidentId);
    
    if (!incident) {
      return null;
    }

    // Track status changes
    const oldStatus = incident.status;
    
    Object.assign(incident, updates);

    // Add timeline entry for status change
    if (updates.status && updates.status !== oldStatus) {
      this.addTimelineEntry(incident, 'investigation', 'operator', `Status changed from ${oldStatus} to ${updates.status}`);
    }

    incidentLog({
      action: 'incident_updated',
      incidentId: incident.id,
      updates,
      oldStatus
    });

    return incident;
  }

  /**
   * Add entry to incident timeline
   */
  public addTimelineEntry(incident: SecurityIncident, category: IncidentTimelineEntry['category'], performer: string, details: string): void {
    incident.timeline.push({
      timestamp: new Date(),
      action: details,
      performer,
      details,
      category
    });
  }

  /**
   * Resolve incident
   */
  public async resolveIncident(incidentId: string, resolution: string, lessonsLearned?: string[]): Promise<SecurityIncident | null> {
    const incident = this.incidents.find(i => i.id === incidentId);
    
    if (!incident) {
      return null;
    }

    incident.status = 'resolved';
    incident.containmentStatus = 'complete';
    incident.recoveryStatus = 'complete';
    incident.lessonsLearned = lessonsLearned;

    // Mark all pending actions as completed or cancelled
    incident.responseActions.forEach(action => {
      if (action.status === 'pending' || action.status === 'in-progress') {
        action.status = 'completed';
        action.completedAt = new Date();
        action.notes = 'Completed as part of incident resolution';
      }
    });

    this.addTimelineEntry(incident, 'recovery', 'operator', `Incident resolved: ${resolution}`);

    // Send email resolution notification
    try {
      await sendResolutionNotification(incident);
    } catch (error) {
      console.error(`Failed to send resolution email for incident ${incident.id}:`, error);
    }

    incidentLog({
      action: 'incident_resolved',
      incidentId: incident.id,
      resolution,
      lessonsLearned
    });

    return incident;
  }

  /**
   * Get incident metrics
   */
  public getIncidentMetrics(): IncidentMetrics {
    const now = Date.now();
    const resolvedIncidents = this.incidents.filter(i => i.status === 'resolved');

    // Calculate mean times
    const detectionTimes = resolvedIncidents.map(i => {
      const detection = i.timeline.find(t => t.category === 'detection');
      return detection ? detection.timestamp.getTime() - i.timestamp.getTime() : 0;
    });

    const responseTimes = resolvedIncidents.map(i => {
      const response = i.timeline.find(t => t.category === 'containment');
      return response ? response.timestamp.getTime() - i.timestamp.getTime() : 0;
    });

    const resolutionTimes = resolvedIncidents.map(i => {
      const resolution = i.timeline.find(t => t.category === 'recovery');
      return resolution ? resolution.timestamp.getTime() - i.timestamp.getTime() : 0;
    });

    return {
      totalIncidents: this.incidents.length,
      activeIncidents: this.incidents.filter(i => i.status !== 'resolved').length,
      resolvedIncidents: resolvedIncidents.length,
      criticalIncidents: this.incidents.filter(i => i.severity === 'critical').length,
      meanTimeToDetection: detectionTimes.length ? detectionTimes.reduce((a, b) => a + b, 0) / detectionTimes.length / 1000 / 60 : 0,
      meanTimeToResponse: responseTimes.length ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length / 1000 / 60 : 0,
      meanTimeToResolution: resolutionTimes.length ? resolutionTimes.reduce((a, b) => a + b, 0) / resolutionTimes.length / 1000 / 60 : 0,
      incidentsByType: this.getIncidentCountsByField('type'),
      incidentsBySeverity: this.getIncidentCountsByField('severity')
    };
  }

  /**
   * Get incident counts by field
   */
  private getIncidentCountsByField(field: keyof SecurityIncident): Record<string, number> {
    const counts: Record<string, number> = {};
    
    this.incidents.forEach(incident => {
      const value = incident[field] as string;
      counts[value] = (counts[value] || 0) + 1;
    });

    return counts;
  }

  /**
   * Get all incidents
   */
  public getIncidents(filters?: {
    status?: string;
    severity?: string;
    type?: string;
    limit?: number;
  }): SecurityIncident[] {
    let filteredIncidents = this.incidents;

    if (filters) {
      if (filters.status) {
        filteredIncidents = filteredIncidents.filter(i => i.status === filters.status);
      }
      if (filters.severity) {
        filteredIncidents = filteredIncidents.filter(i => i.severity === filters.severity);
      }
      if (filters.type) {
        filteredIncidents = filteredIncidents.filter(i => i.type === filters.type);
      }
    }

    // Sort by timestamp (newest first)
    filteredIncidents.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    if (filters?.limit) {
      return filteredIncidents.slice(0, filters.limit);
    }

    return filteredIncidents;
  }

  /**
   * Get incident by ID
   */
  public getIncident(incidentId: string): SecurityIncident | null {
    return this.incidents.find(i => i.id === incidentId) || null;
  }

  // Automated response helper methods
  private increaseSecurityMonitoring(): void {
    console.log('🔍 Enhanced security monitoring activated');
    // In production: increase log levels, enable additional monitoring
  }

  private documentIncidentDetails(incident: SecurityIncident): void {
    console.log(`📋 Incident ${incident.id} documented with details`);
    // In production: create detailed incident documentation
  }

  private enableEnhancedRateLimiting(): void {
    console.log('🛡️ Enhanced rate limiting activated');
    // In production: apply stricter rate limits
  }

  /**
   * Start periodic checks for incident management
   */
  private startPeriodicChecks(): void {
    setInterval(() => {
      this.performPeriodicChecks();
    }, 5 * 60 * 1000); // Check every 5 minutes
  }

  /**
   * Perform periodic maintenance checks
   */
  private performPeriodicChecks(): void {
    // Check for stale incidents
    const staleIncidents = this.incidents.filter(incident => {
      const age = Date.now() - incident.timestamp.getTime();
      return incident.status !== 'resolved' && age > 24 * 60 * 60 * 1000; // 24 hours
    });

    staleIncidents.forEach(incident => {
      this.addTimelineEntry(incident, 'investigation', 'system', 'Incident marked as stale - requires review');
      incidentLog({
        action: 'incident_marked_stale',
        incidentId: incident.id,
        age: Date.now() - incident.timestamp.getTime()
      });
    });
  }
}

// Export singleton instance
export const incidentResponseManager = new IncidentResponseManager();

/**
 * Register incident response routes
 */
export function registerIncidentResponseRoutes(app: express.Application): void {
  // Get incident dashboard
  app.get('/api/incidents/dashboard', (req: Request, res: Response) => {
    try {
      const metrics = incidentResponseManager.getIncidentMetrics();
      const activeIncidents = incidentResponseManager.getIncidents({ status: 'detected' });
      const recentIncidents = incidentResponseManager.getIncidents({ limit: 10 });

      res.json({
        metrics,
        activeIncidents,
        recentIncidents
      });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch incident dashboard' });
    }
  });

  // Get all incidents
  app.get('/api/incidents', (req: Request, res: Response) => {
    try {
      const { status, severity, type, limit } = req.query;
      const incidents = incidentResponseManager.getIncidents({
        status: status as string,
        severity: severity as string,
        type: type as string,
        limit: limit ? parseInt(limit as string) : undefined
      });

      res.json(incidents);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch incidents' });
    }
  });

  // Get specific incident
  app.get('/api/incidents/:id', (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const incident = incidentResponseManager.getIncident(id);

      if (!incident) {
        return res.status(404).json({ error: 'Incident not found' });
      }

      res.json(incident);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch incident' });
    }
  });

  // Create new incident
  app.post('/api/incidents', (req: Request, res: Response) => {
    try {
      const incident = incidentResponseManager.createIncident(req.body);
      res.status(201).json(incident);
    } catch (error) {
      res.status(500).json({ error: 'Failed to create incident' });
    }
  });

  // Update incident
  app.patch('/api/incidents/:id', (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const incident = incidentResponseManager.updateIncident(id, req.body);

      if (!incident) {
        return res.status(404).json({ error: 'Incident not found' });
      }

      res.json(incident);
    } catch (error) {
      res.status(500).json({ error: 'Failed to update incident' });
    }
  });

  // Resolve incident
  app.post('/api/incidents/:id/resolve', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { resolution, lessonsLearned } = req.body;

      const incident = await incidentResponseManager.resolveIncident(id, resolution, lessonsLearned);

      if (!incident) {
        return res.status(404).json({ error: 'Incident not found' });
      }

      res.json(incident);
    } catch (error) {
      res.status(500).json({ error: 'Failed to resolve incident' });
    }
  });

  // Add timeline entry
  app.post('/api/incidents/:id/timeline', (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { category, performer, details } = req.body;

      const incident = incidentResponseManager.getIncident(id);
      if (!incident) {
        return res.status(404).json({ error: 'Incident not found' });
      }

      incidentResponseManager.addTimelineEntry(incident, category, performer, details);
      res.json(incident);
    } catch (error) {
      res.status(500).json({ error: 'Failed to add timeline entry' });
    }
  });
}