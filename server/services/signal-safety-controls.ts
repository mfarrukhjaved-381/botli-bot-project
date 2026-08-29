/**
 * Signal Processing Safety Controls
 * 
 * Implements safety mechanisms to prevent conflicting trades and ensure clean execution:
 * 1. Latest Signal Only - Process only the most recent signal per bot/pair
 * 2. Signal Deduplication - Prevent duplicate signal processing
 * 3. Bot-specific Isolation - Ensure signals only affect their target bot
 */

import { db } from '../db';
import { tradingSignalsQueue, bots } from '@shared/schema';
import { eq, and, desc, sql, gt } from 'drizzle-orm';

export interface GroupedSignal {
  botId: number;
  pair: string;
  latestSignal: any;
  discardedCount: number;
  discardedSignals: any[];
}

export class SignalSafetyControls {
  
  /**
   * Group signals by bot and pair, keeping only the latest signal per group
   * This prevents conflicting trades and ensures clean execution
   */
  async getLatestSignalsOnly(pendingSignals: any[]): Promise<GroupedSignal[]> {
    const signalGroups = new Map<string, any[]>();
    
    // Group signals by bot+pair combination
    for (const signal of pendingSignals) {
      const signalData = signal.signalData || signal;
      const botId = signalData.botId || signal.botId;
      const pair = signalData.pair || signal.pair || 'UNKNOWN';
      
      const groupKey = `${botId}-${pair}`;
      
      if (!signalGroups.has(groupKey)) {
        signalGroups.set(groupKey, []);
      }
      signalGroups.get(groupKey)!.push(signal);
    }
    
    const latestSignals: GroupedSignal[] = [];
    
    // For each group, keep only the latest signal
    for (const [groupKey, signals] of [...signalGroups.entries()]) {
      // Sort by timestamp (newest first)
      signals.sort((a: any, b: any) => {
        const timeA = a.receivedAt || a.createdAt || new Date(0);
        const timeB = b.receivedAt || b.createdAt || new Date(0);
        return new Date(timeB).getTime() - new Date(timeA).getTime();
      });
      
      const latestSignal = signals[0];
      const discardedSignals = signals.slice(1);
      const [botId, pair] = groupKey.split('-');
      
      latestSignals.push({
        botId: parseInt(botId),
        pair,
        latestSignal,
        discardedCount: discardedSignals.length,
        discardedSignals
      });
    }
    
    return latestSignals;
  }
  
  /**
   * Mark older signals as superseded to maintain audit trail
   */
  async markSupersededSignals(discardedSignals: any[]): Promise<void> {
    if (discardedSignals.length === 0) return;
    
    try {
      const signalIds = discardedSignals
        .map(s => s.id)
        .filter(id => id != null);
      
      if (signalIds.length > 0) {
        await db
          .update(tradingSignalsQueue)
          .set({
            status: 'superseded',
            processedAt: new Date(),
            errorMessage: 'Superseded by newer signal for same bot/pair'
          })
          .where(sql`id = ANY(${signalIds})`);
      }
    } catch (error) {
      console.error('Error marking superseded signals:', error);
    }
  }
  
  /**
   * Process signals with latest-only safety control
   */
  async processWithLatestOnlyControl(pendingSignals: any[]): Promise<{
    toProcess: any[];
    superseded: any[];
    summary: {
      totalSignals: number;
      toProcess: number;
      superseded: number;
      groups: number;
    }
  }> {
    const groupedSignals = await this.getLatestSignalsOnly(pendingSignals);
    
    const toProcess: any[] = [];
    const superseded: any[] = [];
    
    for (const group of groupedSignals) {
      toProcess.push(group.latestSignal);
      superseded.push(...group.discardedSignals);
    }
    
    // Mark superseded signals in database
    if (superseded.length > 0) {
      await this.markSupersededSignals(superseded);
    }
    
    return {
      toProcess,
      superseded,
      summary: {
        totalSignals: pendingSignals.length,
        toProcess: toProcess.length,
        superseded: superseded.length,
        groups: groupedSignals.length
      }
    };
  }
  
  /**
   * Get signal processing statistics
   */
  async getProcessingStats(): Promise<{
    pending: number;
    superseded: number;
    processed: number;
    errors: number;
  }> {
    try {
      const stats = await db
        .select({
          status: tradingSignalsQueue.status,
          count: sql<number>`count(*)`
        })
        .from(tradingSignalsQueue)
        .groupBy(tradingSignalsQueue.status);
      
      const result = {
        pending: 0,
        superseded: 0,
        processed: 0,
        errors: 0
      };
      
      for (const stat of stats) {
        switch (stat.status) {
          case 'pending':
          case 'queued':
            result.pending += Number(stat.count);
            break;
          case 'superseded':
            result.superseded += Number(stat.count);
            break;
          case 'processed':
            result.processed += Number(stat.count);
            break;
          case 'error':
            result.errors += Number(stat.count);
            break;
        }
      }
      
      return result;
    } catch (error) {
      console.error('Error getting processing stats:', error);
      return { pending: 0, superseded: 0, processed: 0, errors: 0 };
    }
  }
  
  /**
   * Clean up old superseded signals (optional - for database maintenance)
   */
  async cleanupOldSupersededSignals(olderThanDays: number = 7): Promise<number> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);
      
      const result = await db
        .delete(tradingSignalsQueue)
        .where(and(
          eq(tradingSignalsQueue.status, 'superseded'),
          sql`${tradingSignalsQueue.processedAt} < ${cutoffDate}`
        ))
        .returning({ id: tradingSignalsQueue.id });
      
      return result.length;
    } catch (error) {
      console.error('Error cleaning up superseded signals:', error);
      return 0;
    }
  }
}

export const signalSafetyControls = new SignalSafetyControls();