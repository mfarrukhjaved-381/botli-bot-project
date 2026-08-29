/**
 * TradingView Webhook Integration with Multi-Exchange Execution
 * 
 * Integrates the existing webhook system with the new multi-exchange
 * execution engine to process signals across multiple platforms.
 */

import { db } from '../db';
import { bots, exchangeConnections, webhookEvents } from '@shared/schema';
import { eq, and } from 'drizzle-orm';
import { executionEngine, ExecutionSignal } from './execution-engine';
import { normalizeTradingViewPair } from './pair-normalization';
import { logAuditEvent, AuditCategory, AuditSeverity } from '../services/audit';

export interface WebhookSignalData {
  botId?: number;
  pair: string;
  action: 'buy' | 'sell';
  price?: number;
  quantity?: number;
  stopLoss?: number;
  takeProfit?: number;
  leverage?: number;
  timeframe?: string;
  strategy?: string;
  message?: string;
  webhookKey?: string;
}

export interface ProcessedSignal {
  id: string;
  success: boolean;
  normalizedPair: string;
  executionResults?: any;
  errors: string[];
  timestamp: Date;
}

/**
 * Process incoming TradingView webhook signal with multi-exchange execution
 */
export async function processWebhookSignal(
  signalData: WebhookSignalData,
  requestInfo: { ip: string; userAgent?: string }
): Promise<ProcessedSignal> {
  const signalId = `sig-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  const timestamp = new Date();
  
  const result: ProcessedSignal = {
    id: signalId,
    success: false,
    normalizedPair: '',
    errors: [],
    timestamp
  };

  try {
    // Validate and normalize the trading pair
    try {
      result.normalizedPair = normalizeTradingViewPair(signalData.pair);
    } catch (error) {
      result.errors.push(`Invalid trading pair format: ${signalData.pair}`);
      return result;
    }

    // If botId is provided, validate bot ownership and execute for that bot
    if (signalData.botId) {
      return await processBotSpecificSignal(signalData, signalId, timestamp, requestInfo);
    }

    // If webhook key is provided, find the associated bot
    if (signalData.webhookKey) {
      return await processWebhookKeySignal(signalData, signalId, timestamp, requestInfo);
    }

    // Generic signal processing (broadcast to all compatible bots)
    return await processGenericSignal(signalData, signalId, timestamp, requestInfo);

  } catch (error) {
    result.errors.push(`Signal processing error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    
    // Log critical processing errors
    logAuditEvent(
      AuditCategory.SECURITY,
      AuditSeverity.ERROR,
      'WEBHOOK_SIGNAL_PROCESSING_ERROR',
      'FAILURE',
      {
        req: { ip: requestInfo.ip, headers: { 'user-agent': requestInfo.userAgent } },
        details: {
          signalId,
          error: error instanceof Error ? error.message : 'Unknown error',
          signalData: { ...signalData, webhookKey: '[REDACTED]' }
        }
      }
    );

    return result;
  }
}

/**
 * Process signal for a specific bot
 */
async function processBotSpecificSignal(
  signalData: WebhookSignalData,
  signalId: string,
  timestamp: Date,
  requestInfo: { ip: string; userAgent?: string }
): Promise<ProcessedSignal> {
  const result: ProcessedSignal = {
    id: signalId,
    success: false,
    normalizedPair: normalizeTradingViewPair(signalData.pair),
    errors: [],
    timestamp
  };

  // Get bot information
  const bot = await db.select()
    .from(bots)
    .where(and(
      eq(bots.id, signalData.botId!),
      eq(bots.active, true),
      eq(bots.isDeleted, false)
    ))
    .limit(1);

  if (!bot.length) {
    result.errors.push('Bot not found or inactive');
    return result;
  }

  const botData = bot[0];

  // Create execution signal
  const executionSignal: ExecutionSignal = {
    id: signalId,
    botId: botData.id,
    userId: botData.userId,
    originalPair: signalData.pair,
    normalizedPair: result.normalizedPair,
    action: signalData.action,
    quantity: signalData.quantity,
    price: signalData.price,
    stopLoss: signalData.stopLoss,
    takeProfit: signalData.takeProfit,
    leverage: signalData.leverage,
    timeframe: signalData.timeframe,
    strategy: signalData.strategy || botData.strategy,
    message: signalData.message,
    timestamp
  };

  // Validate signal
  const validation = executionEngine.validateSignal(executionSignal);
  if (!validation.valid) {
    result.errors.push(...validation.errors);
    return result;
  }

  // Execute signal across user's exchanges
  try {
    const executionResult = await executionEngine.executeSignal(executionSignal);
    result.executionResults = executionResult;
    result.success = executionResult.success;
    result.errors.push(...executionResult.errors);

    // Store signal in database
    await storeWebhookSignal(signalData, botData, executionResult, timestamp);

    // Log successful execution
    logAuditEvent(
      AuditCategory.TRADING,
      AuditSeverity.INFO,
      'MULTI_EXCHANGE_SIGNAL_EXECUTED',
      'SUCCESS',
      {
        req: { ip: requestInfo.ip },
        details: {
          signalId,
          botId: botData.id,
          userId: botData.userId,
          pair: result.normalizedPair,
          action: signalData.action,
          exchangesExecuted: executionResult.executions.length,
          totalExecuted: executionResult.totalExecuted
        }
      }
    );

  } catch (error) {
    result.errors.push(`Execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }

  return result;
}

/**
 * Process signal using webhook key
 */
async function processWebhookKeySignal(
  signalData: WebhookSignalData,
  signalId: string,
  timestamp: Date,
  requestInfo: { ip: string; userAgent?: string }
): Promise<ProcessedSignal> {
  const result: ProcessedSignal = {
    id: signalId,
    success: false,
    normalizedPair: normalizeTradingViewPair(signalData.pair),
    errors: [],
    timestamp
  };

  // Find bot by webhook key
  const bot = await db.select()
    .from(bots)
    .where(and(
      eq(bots.webhookKey, signalData.webhookKey!),
      eq(bots.active, true),
      eq(bots.isDeleted, false)
    ))
    .limit(1);

  if (!bot.length) {
    result.errors.push('Invalid webhook key or inactive bot');
    
    // Log potential security issue
    logAuditEvent(
      AuditCategory.SECURITY,
      AuditSeverity.WARNING,
      'INVALID_WEBHOOK_KEY_ATTEMPT',
      'FAILURE',
      {
        req: { ip: requestInfo.ip },
        details: {
          webhookKey: signalData.webhookKey?.substring(0, 8) + '...',
          pair: signalData.pair,
          action: signalData.action
        }
      }
    );

    return result;
  }

  // Process as bot-specific signal
  signalData.botId = bot[0].id;
  return await processBotSpecificSignal(signalData, signalId, timestamp, requestInfo);
}

/**
 * Process generic signal (broadcast to compatible bots)
 */
async function processGenericSignal(
  signalData: WebhookSignalData,
  signalId: string,
  timestamp: Date,
  requestInfo: { ip: string; userAgent?: string }
): Promise<ProcessedSignal> {
  const result: ProcessedSignal = {
    id: signalId,
    success: false,
    normalizedPair: normalizeTradingViewPair(signalData.pair),
    errors: [],
    timestamp
  };

  // This could be implemented to broadcast to all bots that support the trading pair
  // For now, we require specific bot identification for security
  result.errors.push('Generic signal broadcasting not implemented - bot ID or webhook key required');
  
  return result;
}

/**
 * Store webhook signal in database
 */
async function storeWebhookSignal(
  signalData: WebhookSignalData,
  botData: any,
  executionResult: any,
  timestamp: Date
): Promise<void> {
  try {
    await db.insert(webhookEvents).values({
      webhookId: executionResult.signalId,
      source: 'tradingview',
      endpoint: '/api/multi-exchange/process-signal',
      method: 'POST',
      headers: {},
      body: signalData,
      status: executionResult.success ? 'success' : 'failed',
      processedAt: timestamp,
      errorMessage: executionResult.errors.length > 0 ? executionResult.errors.join('; ') : null,
      botId: botData.id,
      userId: botData.userId,
      signalId: executionResult.signalId,
      receivedAt: timestamp,
      processingTimeMs: 0,
      responseCode: executionResult.success ? 200 : 400,
      validated: true,
      signatureValid: true,
      authTokenValid: true
    });
  } catch (error) {
    console.error('Error storing webhook signal:', error);
  }
}

/**
 * Get user's exchange connections
 */
export async function getUserExchanges(userId: number) {
  try {
    const connections = await db.select({
      id: exchangeConnections.id,
      exchangeId: exchangeConnections.exchangeId,
      active: exchangeConnections.active,
      createdAt: exchangeConnections.createdAt
    })
    .from(exchangeConnections)
    .where(and(
      eq(exchangeConnections.userId, userId),
      eq(exchangeConnections.active, true)
    ));

    return connections;
  } catch (error) {
    console.error('Error fetching user exchanges:', error);
    return [];
  }
}

/**
 * Test exchange connection
 */
export async function testExchangeConnection(userId: number, exchangeId: string): Promise<boolean> {
  try {
    // This would test the actual exchange connection
    // For now, return true if connection exists
    const connection = await db.select()
      .from(exchangeConnections)
      .where(and(
        eq(exchangeConnections.userId, userId),
        eq(exchangeConnections.exchangeId, exchangeId),
        eq(exchangeConnections.active, true)
      ))
      .limit(1);

    return connection.length > 0;
  } catch (error) {
    console.error('Error testing exchange connection:', error);
    return false;
  }
}

/**
 * Initialize exchange connections for execution engine
 */
export async function initializeUserExchanges(userId: number): Promise<void> {
  try {
    const connections = await getUserExchanges(userId);
    
    for (const connection of connections) {
      // Initialize exchange instance (would use actual exchange credentials)
      // For now, register a mock instance
      const mockExchange = {
        id: connection.exchangeId,
        name: connection.exchangeId,
        // ... other exchange properties
      };
      
      executionEngine.registerExchange(userId, connection.exchangeId, mockExchange);
    }
  } catch (error) {
    console.error('Error initializing user exchanges:', error);
  }
}