/**
 * Webhook Performance Monitoring Routes
 * 
 * Provides real-time performance metrics and monitoring for webhook processing
 */

import { Router } from 'express';
import { db } from '../db';
import { tradingSignals } from '@shared/schema';
import { sql, desc, gte } from 'drizzle-orm';
import { requireAuth } from '../middleware/unified-auth';

const router = Router();

/**
 * GET /api/webhook-performance/metrics
 * Get real-time webhook performance metrics
 */
router.get('/metrics', requireAuth, async (req, res) => {
  try {
    const timeRanges = {
      last5min: new Date(Date.now() - 5 * 60 * 1000),
      last1hour: new Date(Date.now() - 60 * 60 * 1000),
      last24hours: new Date(Date.now() - 24 * 60 * 60 * 1000)
    };

    // Get webhook processing metrics
    const webhookMetrics = await Promise.all([
      // Last 5 minutes
      db.select({
        count: sql<number>`count(*)`,
        avgProcessingTime: sql<number>`avg(processing_time_ms)`,
        maxProcessingTime: sql<number>`max(processing_time_ms)`,
        minProcessingTime: sql<number>`min(processing_time_ms)`
      }).from(webhookEvents)
        .where(gte(webhookEvents.processedAt, timeRanges.last5min)),
      
      // Last 1 hour
      db.select({
        count: sql<number>`count(*)`,
        avgProcessingTime: sql<number>`avg(processing_time_ms)`,
        maxProcessingTime: sql<number>`max(processing_time_ms)`,
        minProcessingTime: sql<number>`min(processing_time_ms)`
      }).from(webhookEvents)
        .where(gte(webhookEvents.processedAt, timeRanges.last1hour)),
      
      // Last 24 hours
      db.select({
        count: sql<number>`count(*)`,
        avgProcessingTime: sql<number>`avg(processing_time_ms)`,
        maxProcessingTime: sql<number>`max(processing_time_ms)`,
        minProcessingTime: sql<number>`min(processing_time_ms)`
      }).from(webhookEvents)
        .where(gte(webhookEvents.processedAt, timeRanges.last24hours))
    ]);

    // Get signal processing metrics
    const signalMetrics = await Promise.all([
      // Last 5 minutes
      db.select({
        count: sql<number>`count(*)`,
        successRate: sql<number>`(count(case when status = 'pending' or status = 'executed' then 1 end) * 100.0 / count(*))`
      }).from(tradingSignals)
        .where(gte(tradingSignals.createdAt, timeRanges.last5min)),
      
      // Last 1 hour
      db.select({
        count: sql<number>`count(*)`,
        successRate: sql<number>`(count(case when status = 'pending' or status = 'executed' then 1 end) * 100.0 / count(*))`
      }).from(tradingSignals)
        .where(gte(tradingSignals.createdAt, timeRanges.last1hour)),
      
      // Last 24 hours
      db.select({
        count: sql<number>`count(*)`,
        successRate: sql<number>`(count(case when status = 'pending' or status = 'executed' then 1 end) * 100.0 / count(*))`
      }).from(tradingSignals)
        .where(gte(tradingSignals.createdAt, timeRanges.last24hours))
    ]);

    // Get recent webhook response times
    const recentWebhooks = await db.select({
      processingTimeMs: webhookEvents.processingTimeMs,
      processedAt: webhookEvents.processedAt,
      status: webhookEvents.status
    }).from(webhookEvents)
      .where(gte(webhookEvents.processedAt, timeRanges.last1hour))
      .orderBy(desc(webhookEvents.processedAt))
      .limit(100);

    res.json({
      success: true,
      metrics: {
        webhooks: {
          last5min: webhookMetrics[0][0] || { count: 0, avgProcessingTime: 0, maxProcessingTime: 0, minProcessingTime: 0 },
          last1hour: webhookMetrics[1][0] || { count: 0, avgProcessingTime: 0, maxProcessingTime: 0, minProcessingTime: 0 },
          last24hours: webhookMetrics[2][0] || { count: 0, avgProcessingTime: 0, maxProcessingTime: 0, minProcessingTime: 0 }
        },
        signals: {
          last5min: signalMetrics[0][0] || { count: 0, successRate: 0 },
          last1hour: signalMetrics[1][0] || { count: 0, successRate: 0 },
          last24hours: signalMetrics[2][0] || { count: 0, successRate: 0 }
        },
        recentWebhooks: recentWebhooks
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Error fetching webhook performance metrics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch performance metrics'
    });
  }
});

/**
 * GET /api/webhook-performance/health
 * Get webhook system health status
 */
router.get('/health', async (req, res) => {
  try {
    const now = new Date();
    const last5min = new Date(now.getTime() - 5 * 60 * 1000);
    
    // Check recent webhook activity
    const recentActivity = await db.select({
      count: sql<number>`count(*)`
    }).from(webhookEvents)
      .where(gte(webhookEvents.processedAt, last5min));

    // Check for errors
    const recentErrors = await db.select({
      count: sql<number>`count(*)`
    }).from(webhookEvents)
      .where(and(
        gte(webhookEvents.processedAt, last5min),
        sql`status != 'success'`
      ));

    const activityCount = recentActivity[0]?.count || 0;
    const errorCount = recentErrors[0]?.count || 0;
    const errorRate = activityCount > 0 ? (errorCount / activityCount) * 100 : 0;

    // Determine health status
    let status = 'healthy';
    if (errorRate > 10) status = 'degraded';
    if (errorRate > 25) status = 'unhealthy';
    if (activityCount === 0) status = 'idle';

    res.json({
      success: true,
      health: {
        status,
        recentActivity: activityCount,
        recentErrors: errorCount,
        errorRate: Math.round(errorRate * 100) / 100,
        timestamp: now.toISOString()
      }
    });

  } catch (error) {
    console.error('Error checking webhook health:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to check webhook health',
      health: {
        status: 'error',
        timestamp: new Date().toISOString()
      }
    });
  }
});

/**
 * GET /api/webhook-performance/latency
 * Get detailed latency analysis
 */
router.get('/latency', requireAuth, async (req, res) => {
  try {
    const last1hour = new Date(Date.now() - 60 * 60 * 1000);
    
    // Get detailed timing data
    const latencyData = await db.select({
      processingTimeMs: webhookEvents.processingTimeMs,
      processedAt: webhookEvents.processedAt,
      responseCode: webhookEvents.responseCode,
      botId: webhookEvents.botId
    }).from(webhookEvents)
      .where(gte(webhookEvents.processedAt, last1hour))
      .orderBy(desc(webhookEvents.processedAt))
      .limit(500);

    // Calculate percentiles
    const times = latencyData
      .filter(d => d.processingTimeMs !== null)
      .map(d => d.processingTimeMs!)
      .sort((a, b) => a - b);

    const percentiles = {
      p50: times[Math.floor(times.length * 0.5)] || 0,
      p90: times[Math.floor(times.length * 0.9)] || 0,
      p95: times[Math.floor(times.length * 0.95)] || 0,
      p99: times[Math.floor(times.length * 0.99)] || 0
    };

    res.json({
      success: true,
      latency: {
        percentiles,
        average: times.length > 0 ? times.reduce((a, b) => a + b, 0) / times.length : 0,
        min: Math.min(...times) || 0,
        max: Math.max(...times) || 0,
        sampleSize: times.length,
        data: latencyData.slice(0, 100) // Return last 100 for charting
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Error fetching latency data:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch latency data'
    });
  }
});

export default router;