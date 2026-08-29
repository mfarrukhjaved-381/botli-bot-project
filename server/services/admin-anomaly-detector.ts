import { db } from "../db";
import { auditLogs, users } from "@shared/schema";
import { eq, and, gte, desc, sql } from "drizzle-orm";

/**
 * Admin Activity Anomaly Detection Service
 * 
 * Monitors admin and support user activity for suspicious patterns
 * and automatically flags potential security incidents.
 */

export interface AnomalyAlert {
  id: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  type: string;
  description: string;
  userId: number;
  userEmail: string;
  detectedAt: Date;
  evidence: Record<string, any>;
  recommendations: string[];
}

export interface AdminActivityPattern {
  userId: number;
  userEmail: string;
  role: string;
  totalActions: number;
  timespan: string;
  actionTypes: Record<string, number>;
  unusualActivity: boolean;
  riskScore: number;
}

class AdminAnomalyDetector {
  private alertThresholds = {
    maxActionsPerHour: 100,
    maxFailuresPerHour: 10,
    maxDifferentIPsPerDay: 5,
    suspiciousActionTypes: [
      'USER_DELETED',
      'ADMIN_PRIVILEGE_GRANTED',
      'PAYMENT_OVERRIDE',
      'DATA_EXPORT',
      'BULK_DELETE',
      'SYSTEM_CONFIG_CHANGE'
    ]
  };

  private baselineHours = 168; // 7 days for baseline
  private analysisWindow = 24; // 24 hours for current analysis

  /**
   * Run comprehensive anomaly detection on admin activities
   */
  async detectAnomalies(): Promise<AnomalyAlert[]> {
    const alerts: AnomalyAlert[] = [];
    
    // Get all admin and support users
    const adminUsers = await db
      .select()
      .from(users)
      .where(sql`role IN ('admin', 'support')`);

    for (const admin of adminUsers) {
      const userAlerts = await this.analyzeUserActivity(admin);
      alerts.push(...userAlerts);
    }

    // Cross-user pattern analysis
    const crossUserAlerts = await this.analyzeCrossUserPatterns();
    alerts.push(...crossUserAlerts);

    return alerts;
  }

  /**
   * Analyze individual admin user activity for anomalies
   */
  private async analyzeUserActivity(admin: any): Promise<AnomalyAlert[]> {
    const alerts: AnomalyAlert[] = [];
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    // Get recent activity (24 hours)
    const recentActivity = await db
      .select()
      .from(auditLogs)
      .where(and(
        eq(auditLogs.userId, admin.id),
        gte(auditLogs.createdAt, oneDayAgo)
      ))
      .orderBy(desc(auditLogs.createdAt));

    // Get baseline activity (past week excluding last 24 hours)
    const baselineActivity = await db
      .select()
      .from(auditLogs)
      .where(and(
        eq(auditLogs.userId, admin.id),
        gte(auditLogs.createdAt, oneWeekAgo),
        sql`created_at < ${oneDayAgo}`
      ));

    // 1. Volume Anomaly Detection
    const volumeAlert = this.detectVolumeAnomalies(admin, recentActivity, baselineActivity);
    if (volumeAlert) alerts.push(volumeAlert);

    // 2. Time Pattern Anomaly Detection
    const timeAlert = this.detectTimePatternAnomalies(admin, recentActivity);
    if (timeAlert) alerts.push(timeAlert);

    // 3. Action Type Anomaly Detection
    const actionAlert = this.detectActionTypeAnomalies(admin, recentActivity, baselineActivity);
    if (actionAlert) alerts.push(actionAlert);

    // 4. Geographic/IP Anomaly Detection
    const ipAlert = this.detectIPAnomalies(admin, recentActivity);
    if (ipAlert) alerts.push(ipAlert);

    // 5. Failure Rate Anomaly Detection
    const failureAlert = this.detectFailureRateAnomalies(admin, recentActivity);
    if (failureAlert) alerts.push(failureAlert);

    return alerts;
  }

  /**
   * Detect unusual activity volume compared to baseline
   */
  private detectVolumeAnomalies(admin: any, recent: any[], baseline: any[]): AnomalyAlert | null {
    const recentCount = recent.length;
    const avgBaseline = baseline.length / 7; // Daily average
    const threshold = avgBaseline * 3; // 3x normal activity

    if (recentCount > threshold && recentCount > this.alertThresholds.maxActionsPerHour) {
      return {
        id: `vol_${admin.id}_${Date.now()}`,
        severity: recentCount > threshold * 2 ? 'CRITICAL' : 'HIGH',
        type: 'VOLUME_ANOMALY',
        description: `Admin user ${admin.email} performed ${recentCount} actions in 24h (baseline: ${Math.round(avgBaseline)}/day)`,
        userId: admin.id,
        userEmail: admin.email,
        detectedAt: new Date(),
        evidence: {
          recentCount,
          baselineAverage: avgBaseline,
          threshold,
          timeWindow: '24 hours'
        },
        recommendations: [
          'Review admin activity logs for unusual patterns',
          'Verify admin account has not been compromised',
          'Check if bulk operations were authorized'
        ]
      };
    }

    return null;
  }

  /**
   * Detect unusual time patterns (e.g., activity during off-hours)
   */
  private detectTimePatternAnomalies(admin: any, recent: any[]): AnomalyAlert | null {
    const offHoursActivity = recent.filter(log => {
      const hour = new Date(log.createdAt).getHours();
      return hour < 6 || hour > 22; // Before 6 AM or after 10 PM
    });

    if (offHoursActivity.length > 5) {
      return {
        id: `time_${admin.id}_${Date.now()}`,
        severity: 'MEDIUM',
        type: 'TIME_PATTERN_ANOMALY',
        description: `Admin user ${admin.email} had ${offHoursActivity.length} actions during off-hours`,
        userId: admin.id,
        userEmail: admin.email,
        detectedAt: new Date(),
        evidence: {
          offHoursCount: offHoursActivity.length,
          totalActivity: recent.length,
          offHoursActions: offHoursActivity.map(log => ({
            action: log.action,
            time: log.createdAt,
            ip: log.ipAddress
          }))
        },
        recommendations: [
          'Verify off-hours activity was authorized',
          'Check if admin was working remotely as planned',
          'Review specific actions performed during off-hours'
        ]
      };
    }

    return null;
  }

  /**
   * Detect suspicious action types
   */
  private detectActionTypeAnomalies(admin: any, recent: any[], baseline: any[]): AnomalyAlert | null {
    const suspiciousActions = recent.filter(log => 
      this.alertThresholds.suspiciousActionTypes.includes(log.action)
    );

    const recentActionCounts = this.countActionTypes(recent);
    const baselineActionCounts = this.countActionTypes(baseline);

    // Check for new action types not seen in baseline
    const newActionTypes = Object.keys(recentActionCounts).filter(action => 
      !baselineActionCounts[action] && this.alertThresholds.suspiciousActionTypes.includes(action)
    );

    if (suspiciousActions.length > 3 || newActionTypes.length > 0) {
      return {
        id: `action_${admin.id}_${Date.now()}`,
        severity: suspiciousActions.length > 5 ? 'CRITICAL' : 'HIGH',
        type: 'SUSPICIOUS_ACTION_ANOMALY',
        description: `Admin user ${admin.email} performed ${suspiciousActions.length} suspicious actions`,
        userId: admin.id,
        userEmail: admin.email,
        detectedAt: new Date(),
        evidence: {
          suspiciousActions: suspiciousActions.map(log => ({
            action: log.action,
            details: log.details,
            time: log.createdAt,
            ip: log.ipAddress
          })),
          newActionTypes,
          actionCounts: recentActionCounts
        },
        recommendations: [
          'Immediately verify these actions were authorized',
          'Review admin privileges and access levels',
          'Consider temporarily suspending account pending investigation'
        ]
      };
    }

    return null;
  }

  /**
   * Detect IP address anomalies
   */
  private detectIPAnomalies(admin: any, recent: any[]): AnomalyAlert | null {
    const uniqueIPs = new Set(recent.map(log => log.ipAddress).filter(ip => ip));
    
    if (uniqueIPs.size > this.alertThresholds.maxDifferentIPsPerDay) {
      return {
        id: `ip_${admin.id}_${Date.now()}`,
        severity: uniqueIPs.size > 8 ? 'HIGH' : 'MEDIUM',
        type: 'IP_ANOMALY',
        description: `Admin user ${admin.email} accessed from ${uniqueIPs.size} different IP addresses`,
        userId: admin.id,
        userEmail: admin.email,
        detectedAt: new Date(),
        evidence: {
          uniqueIPCount: uniqueIPs.size,
          ipAddresses: Array.from(uniqueIPs),
          threshold: this.alertThresholds.maxDifferentIPsPerDay
        },
        recommendations: [
          'Verify all IP addresses are legitimate',
          'Check for VPN or proxy usage',
          'Consider implementing IP whitelisting for admin accounts'
        ]
      };
    }

    return null;
  }

  /**
   * Detect unusual failure rates
   */
  private detectFailureRateAnomalies(admin: any, recent: any[]): AnomalyAlert | null {
    const failures = recent.filter(log => log.outcome === 'FAILURE');
    
    if (failures.length > this.alertThresholds.maxFailuresPerHour) {
      return {
        id: `fail_${admin.id}_${Date.now()}`,
        severity: failures.length > 20 ? 'HIGH' : 'MEDIUM',
        type: 'FAILURE_RATE_ANOMALY',
        description: `Admin user ${admin.email} had ${failures.length} failed actions in 24h`,
        userId: admin.id,
        userEmail: admin.email,
        detectedAt: new Date(),
        evidence: {
          failureCount: failures.length,
          totalActions: recent.length,
          failureRate: (failures.length / recent.length * 100).toFixed(2) + '%',
          failedActions: failures.map(log => ({
            action: log.action,
            details: log.details,
            time: log.createdAt
          }))
        },
        recommendations: [
          'Investigate cause of repeated failures',
          'Check if account is being brute-forced',
          'Review system access and permissions'
        ]
      };
    }

    return null;
  }

  /**
   * Analyze patterns across multiple admin users
   */
  private async analyzeCrossUserPatterns(): Promise<AnomalyAlert[]> {
    const alerts: AnomalyAlert[] = [];
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    // Get all admin activity in last 24 hours
    const allAdminActivity = await db
      .select({
        userId: auditLogs.userId,
        userEmail: users.email,
        action: auditLogs.action,
        createdAt: auditLogs.createdAt,
        ipAddress: auditLogs.ipAddress
      })
      .from(auditLogs)
      .innerJoin(users, eq(auditLogs.userId, users.id))
      .where(and(
        gte(auditLogs.createdAt, oneDayAgo),
        sql`users.role IN ('admin', 'support')`
      ));

    // Detect coordinated activity
    const coordinatedAlert = this.detectCoordinatedActivity(allAdminActivity);
    if (coordinatedAlert) alerts.push(coordinatedAlert);

    // Detect privilege escalation patterns
    const privilegeAlert = this.detectPrivilegeEscalation(allAdminActivity);
    if (privilegeAlert) alerts.push(privilegeAlert);

    return alerts;
  }

  /**
   * Detect coordinated suspicious activity across multiple admins
   */
  private detectCoordinatedActivity(activity: any[]): AnomalyAlert | null {
    const suspiciousActions = activity.filter(log => 
      this.alertThresholds.suspiciousActionTypes.includes(log.action)
    );

    if (suspiciousActions.length > 5) {
      const uniqueUsers = new Set(suspiciousActions.map(log => log.userId));
      
      if (uniqueUsers.size > 1) {
        return {
          id: `coord_${Date.now()}`,
          severity: 'CRITICAL',
          type: 'COORDINATED_ACTIVITY',
          description: `${uniqueUsers.size} admin users performed ${suspiciousActions.length} suspicious actions within 24h`,
          userId: 0, // Cross-user alert
          userEmail: 'system',
          detectedAt: new Date(),
          evidence: {
            involvedUsers: Array.from(uniqueUsers),
            suspiciousActionCount: suspiciousActions.length,
            actions: suspiciousActions.map(log => ({
              userId: log.userId,
              userEmail: log.userEmail,
              action: log.action,
              time: log.createdAt
            }))
          },
          recommendations: [
            'IMMEDIATE: Investigate potential coordinated attack',
            'Review all admin account activities',
            'Consider temporary admin privilege suspension',
            'Check for compromised admin accounts'
          ]
        };
      }
    }

    return null;
  }

  /**
   * Detect privilege escalation patterns
   */
  private detectPrivilegeEscalation(activity: any[]): AnomalyAlert | null {
    const privilegeActions = activity.filter(log => 
      log.action.includes('PRIVILEGE') || log.action.includes('ROLE') || log.action.includes('ADMIN')
    );

    if (privilegeActions.length > 3) {
      return {
        id: `priv_${Date.now()}`,
        severity: 'HIGH',
        type: 'PRIVILEGE_ESCALATION',
        description: `${privilegeActions.length} privilege-related actions detected across admin users`,
        userId: 0,
        userEmail: 'system',
        detectedAt: new Date(),
        evidence: {
          privilegeActions: privilegeActions.map(log => ({
            userId: log.userId,
            userEmail: log.userEmail,
            action: log.action,
            time: log.createdAt
          }))
        },
        recommendations: [
          'Review all privilege changes immediately',
          'Verify authorization for role modifications',
          'Audit current admin user permissions'
        ]
      };
    }

    return null;
  }

  /**
   * Helper method to count action types
   */
  private countActionTypes(logs: any[]): Record<string, number> {
    return logs.reduce((counts, log) => {
      counts[log.action] = (counts[log.action] || 0) + 1;
      return counts;
    }, {});
  }

  /**
   * Generate admin activity summary report
   */
  async generateActivityReport(): Promise<AdminActivityPattern[]> {
    const adminUsers = await db
      .select()
      .from(users)
      .where(sql`role IN ('admin', 'support')`);

    const patterns: AdminActivityPattern[] = [];
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    for (const admin of adminUsers) {
      const activity = await db
        .select()
        .from(auditLogs)
        .where(and(
          eq(auditLogs.userId, admin.id),
          gte(auditLogs.createdAt, oneDayAgo)
        ));

      const actionTypes = this.countActionTypes(activity);
      const riskScore = this.calculateRiskScore(activity, actionTypes);

      patterns.push({
        userId: admin.id,
        userEmail: admin.email,
        role: admin.role,
        totalActions: activity.length,
        timespan: '24 hours',
        actionTypes,
        unusualActivity: riskScore > 50,
        riskScore
      });
    }

    return patterns;
  }

  /**
   * Calculate risk score based on activity patterns
   */
  private calculateRiskScore(activity: any[], actionTypes: Record<string, number>): number {
    let score = 0;

    // Base activity volume (normalized to 0-20)
    score += Math.min(activity.length / 10, 20);

    // Suspicious action types (0-30)
    const suspiciousCount = Object.keys(actionTypes)
      .filter(action => this.alertThresholds.suspiciousActionTypes.includes(action))
      .reduce((sum, action) => sum + actionTypes[action], 0);
    score += Math.min(suspiciousCount * 5, 30);

    // Failure rate (0-25)
    const failures = activity.filter(log => log.outcome === 'FAILURE');
    const failureRate = failures.length / Math.max(activity.length, 1);
    score += failureRate * 25;

    // Off-hours activity (0-15)
    const offHours = activity.filter(log => {
      const hour = new Date(log.createdAt).getHours();
      return hour < 6 || hour > 22;
    });
    score += Math.min((offHours.length / Math.max(activity.length, 1)) * 15, 15);

    // IP diversity (0-10)
    const uniqueIPs = new Set(activity.map(log => log.ipAddress));
    score += Math.min(uniqueIPs.size * 2, 10);

    return Math.min(Math.round(score), 100);
  }
}

export const adminAnomalyDetector = new AdminAnomalyDetector();