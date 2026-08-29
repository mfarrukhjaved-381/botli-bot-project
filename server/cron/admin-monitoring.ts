import { adminAnomalyDetector } from "../services/admin-anomaly-detector";
// import { sendSecurityAlert } from "../services/email-service";
// import { auditLog } from "../middleware/audit-logger";

/**
 * Scheduled Admin Activity Monitoring
 * 
 * Runs periodic anomaly detection on admin and support user activities
 * and sends alerts for suspicious behavior patterns.
 */

class AdminMonitoringScheduler {
  private isRunning = false;
  private lastRunTime: Date | null = null;
  private alertHistory: Set<string> = new Set();

  /**
   * Start the admin monitoring scheduler
   */
  start() {
    // Run every 2 hours
    setInterval(async () => {
      await this.runAnomalyDetection();
    }, 2 * 60 * 60 * 1000);

    // Run immediately on startup
    setTimeout(() => this.runAnomalyDetection(), 30000); // 30 second delay for system startup

    console.log("🔍 Admin monitoring scheduler started - running every 2 hours");
  }

  /**
   * Execute anomaly detection and handle alerts
   */
  private async runAnomalyDetection() {
    if (this.isRunning) {
      console.log("🔍 Admin monitoring already running, skipping this cycle");
      return;
    }

    this.isRunning = true;
    const startTime = new Date();

    try {
      console.log("🔍 Starting admin activity anomaly detection...");

      // Run comprehensive anomaly detection
      const alerts = await adminAnomalyDetector.detectAnomalies();

      // Filter out duplicate alerts
      const newAlerts = alerts.filter(alert => !this.alertHistory.has(alert.id));
      
      if (newAlerts.length > 0) {
        console.log(`🚨 ADMIN ANOMALY DETECTION: Found ${newAlerts.length} new anomalies`);

        // Process each alert
        for (const alert of newAlerts) {
          await this.handleAlert(alert);
          this.alertHistory.add(alert.id);
        }

        // Generate summary report
        const report = await adminAnomalyDetector.generateActivityReport();
        await this.generateMonitoringReport(report, newAlerts);

      } else {
        console.log("✅ Admin monitoring: No anomalies detected");
      }

      // Clean up old alert history (keep last 1000 alerts)
      if (this.alertHistory.size > 1000) {
        const alertArray = Array.from(this.alertHistory);
        this.alertHistory = new Set(alertArray.slice(-1000));
      }

      this.lastRunTime = new Date();

    } catch (error) {
      console.error("❌ Admin monitoring error:", error);
      
      // Log monitoring system failure
      await auditLog({
        userId: 0,
        action: 'ADMIN_MONITORING_ERROR',
        outcome: 'FAILURE',
        details: `Admin monitoring failed: ${error}`,
        ipAddress: 'system'
      });

    } finally {
      this.isRunning = false;
      const duration = new Date().getTime() - startTime.getTime();
      console.log(`🔍 Admin monitoring completed in ${duration}ms`);
    }
  }

  /**
   * Handle individual anomaly alerts
   */
  private async handleAlert(alert: any) {
    const severity = alert.severity;
    const logLevel = severity === 'CRITICAL' ? 'CRITICAL' : severity === 'HIGH' ? 'WARNING' : 'INFO';

    // Log the anomaly
    await auditLog({
      userId: alert.userId || 0,
      action: 'ADMIN_ANOMALY_DETECTED',
      outcome: 'SUCCESS',
      details: `${alert.type}: ${alert.description}`,
      ipAddress: 'system'
    });

    console.log(`🚨 ${severity} ADMIN ANOMALY: ${alert.description}`);

    // Send immediate alerts for critical and high severity issues
    if (severity === 'CRITICAL' || severity === 'HIGH') {
      await this.sendSecurityAlert(alert);
    }

    // Additional automated responses based on alert type
    switch (alert.type) {
      case 'COORDINATED_ACTIVITY':
        await this.handleCoordinatedActivity(alert);
        break;
      
      case 'PRIVILEGE_ESCALATION':
        await this.handlePrivilegeEscalation(alert);
        break;
      
      case 'SUSPICIOUS_ACTION_ANOMALY':
        await this.handleSuspiciousActions(alert);
        break;
      
      case 'VOLUME_ANOMALY':
        await this.handleVolumeAnomaly(alert);
        break;
    }
  }

  /**
   * Handle coordinated activity alerts
   */
  private async handleCoordinatedActivity(alert: any) {
    console.log("🚨 CRITICAL: Coordinated admin activity detected - implementing emergency protocols");

    // Log critical security event
    await auditLog({
      userId: 0,
      action: 'COORDINATED_ADMIN_ATTACK_DETECTED',
      outcome: 'SUCCESS',
      details: `Coordinated activity involving ${alert.evidence.involvedUsers.length} admin users`,
      ipAddress: 'system'
    });

    // In a production system, you might:
    // - Temporarily disable affected admin accounts
    // - Force password resets
    // - Send immediate SMS/phone alerts
    // - Escalate to security team
  }

  /**
   * Handle privilege escalation alerts
   */
  private async handlePrivilegeEscalation(alert: any) {
    console.log("🚨 HIGH: Privilege escalation pattern detected");

    await auditLog({
      userId: 0,
      action: 'PRIVILEGE_ESCALATION_DETECTED',
      outcome: 'SUCCESS',
      details: `${alert.evidence.privilegeActions.length} privilege-related actions detected`,
      ipAddress: 'system'
    });
  }

  /**
   * Handle suspicious action alerts
   */
  private async handleSuspiciousActions(alert: any) {
    console.log(`🚨 ${alert.severity}: Suspicious admin actions detected for user ${alert.userEmail}`);

    await auditLog({
      userId: alert.userId,
      action: 'SUSPICIOUS_ADMIN_ACTIONS',
      outcome: 'SUCCESS',
      details: `${alert.evidence.suspiciousActions.length} suspicious actions detected`,
      ipAddress: 'system'
    });
  }

  /**
   * Handle volume anomaly alerts
   */
  private async handleVolumeAnomaly(alert: any) {
    console.log(`🚨 ${alert.severity}: Unusual activity volume for admin ${alert.userEmail}`);

    await auditLog({
      userId: alert.userId,
      action: 'ADMIN_VOLUME_ANOMALY',
      outcome: 'SUCCESS',
      details: `${alert.evidence.recentCount} actions in 24h (baseline: ${alert.evidence.baselineAverage})`,
      ipAddress: 'system'
    });
  }

  /**
   * Send security alert notifications
   */
  private async sendSecurityAlert(alert: any) {
    try {
      const alertEmail = {
        to: process.env.SECURITY_ALERT_EMAIL || process.env.ADMIN_EMAIL,
        subject: `🚨 ${alert.severity} Admin Security Alert - ${alert.type}`,
        html: this.generateAlertEmail(alert)
      };

      // In production, you would send this email
      // await sendSecurityAlert(alertEmail);
      
      console.log(`📧 Security alert email prepared for: ${alert.description}`);

    } catch (error) {
      console.error("Failed to send security alert:", error);
    }
  }

  /**
   * Generate alert email content
   */
  private generateAlertEmail(alert: any): string {
    return `
      <h2>🚨 Admin Security Alert</h2>
      
      <p><strong>Severity:</strong> ${alert.severity}</p>
      <p><strong>Type:</strong> ${alert.type}</p>
      <p><strong>Description:</strong> ${alert.description}</p>
      <p><strong>Detected At:</strong> ${alert.detectedAt.toISOString()}</p>
      
      ${alert.userId > 0 ? `
        <p><strong>User:</strong> ${alert.userEmail} (ID: ${alert.userId})</p>
      ` : ''}
      
      <h3>Evidence:</h3>
      <pre>${JSON.stringify(alert.evidence, null, 2)}</pre>
      
      <h3>Recommendations:</h3>
      <ul>
        ${alert.recommendations.map((rec: string) => `<li>${rec}</li>`).join('')}
      </ul>
      
      <p><em>This alert was generated by the BINGBOT Admin Monitoring System</em></p>
    `;
  }

  /**
   * Generate comprehensive monitoring report
   */
  private async generateMonitoringReport(patterns: any[], alerts: any[]) {
    const report = {
      timestamp: new Date().toISOString(),
      totalAdminUsers: patterns.length,
      activeUsers: patterns.filter(p => p.totalActions > 0).length,
      highRiskUsers: patterns.filter(p => p.riskScore > 70).length,
      totalAlerts: alerts.length,
      criticalAlerts: alerts.filter(a => a.severity === 'CRITICAL').length,
      highAlerts: alerts.filter(a => a.severity === 'HIGH').length,
      patterns: patterns.map(p => ({
        userEmail: p.userEmail,
        role: p.role,
        totalActions: p.totalActions,
        riskScore: p.riskScore,
        unusualActivity: p.unusualActivity
      })),
      alerts: alerts.map(a => ({
        severity: a.severity,
        type: a.type,
        userEmail: a.userEmail,
        description: a.description
      }))
    };

    console.log("📊 Admin Monitoring Report:", JSON.stringify(report, null, 2));

    // Log comprehensive report
    await auditLog({
      userId: 0,
      action: 'ADMIN_MONITORING_REPORT',
      outcome: 'SUCCESS',
      details: `Generated monitoring report: ${report.totalAlerts} alerts, ${report.highRiskUsers} high-risk users`,
      ipAddress: 'system'
    });
  }

  /**
   * Get monitoring status
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      lastRunTime: this.lastRunTime,
      alertHistorySize: this.alertHistory.size,
      nextRunEstimate: this.lastRunTime ? 
        new Date(this.lastRunTime.getTime() + 2 * 60 * 60 * 1000) : 
        new Date(Date.now() + 30000)
    };
  }

  /**
   * Manually trigger anomaly detection
   */
  async triggerManualScan() {
    console.log("🔍 Manual admin anomaly scan triggered");
    await this.runAnomalyDetection();
  }
}

export const adminMonitoringScheduler = new AdminMonitoringScheduler();