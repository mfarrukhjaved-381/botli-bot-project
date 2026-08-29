/**
 * Multi-Exchange Execution Engine
 * 
 * Provides abstracted trading execution logic that normalizes TradingView signals
 * across multiple cryptocurrency exchanges with unified interface.
 */

import { 
  normalizeTradingViewPair, 
  getNormalizedPair, 
  getExchangeSymbol, 
  getPairLimits,
  isPairSupported 
} from './pair-normalization';

export interface ExecutionSignal {
  id: string;
  botId: number;
  userId: number;
  originalPair: string;        // Raw TradingView format (BTCUSD, BTC-USD, etc.)
  normalizedPair: string;      // Normalized format (BTC/USD)
  action: 'buy' | 'sell';
  quantity?: number;
  price?: number;
  stopLoss?: number;
  takeProfit?: number;
  leverage?: number;
  timeframe?: string;
  strategy?: string;
  message?: string;
  timestamp: Date;
}

export interface ExchangeExecution {
  exchangeId: string;
  symbol: string;              // Exchange-specific symbol format
  side: 'buy' | 'sell';
  amount: number;
  price?: number;
  type: 'market' | 'limit' | 'stop';
  params?: any;
}

export interface ExecutionResult {
  success: boolean;
  signalId: string;
  executions: {
    exchangeId: string;
    orderId?: string;
    status: 'pending' | 'filled' | 'partial' | 'rejected' | 'error';
    executedAmount?: number;
    executedPrice?: number;
    fees?: number;
    error?: string;
  }[];
  totalExecuted: number;
  averagePrice?: number;
  totalFees: number;
  errors: string[];
}

export class MultiExchangeExecutionEngine {
  private activeExchanges: Map<string, any> = new Map();
  private userExchangeMap: Map<number, string[]> = new Map();

  /**
   * Register exchange connection for a user
   */
  registerExchange(userId: number, exchangeId: string, exchangeInstance: any): void {
    this.activeExchanges.set(`${userId}-${exchangeId}`, exchangeInstance);
    
    const userExchanges = this.userExchangeMap.get(userId) || [];
    if (!userExchanges.includes(exchangeId)) {
      userExchanges.push(exchangeId);
      this.userExchangeMap.set(userId, userExchanges);
    }
  }

  /**
   * Get user's active exchanges
   */
  getUserExchanges(userId: number): string[] {
    return this.userExchangeMap.get(userId) || [];
  }

  /**
   * Process TradingView signal and execute across configured exchanges
   */
  async executeSignal(signal: ExecutionSignal): Promise<ExecutionResult> {
    const result: ExecutionResult = {
      success: false,
      signalId: signal.id,
      executions: [],
      totalExecuted: 0,
      totalFees: 0,
      errors: []
    };

    try {
      // Normalize the trading pair
      signal.normalizedPair = normalizeTradingViewPair(signal.originalPair);
      
      // Get normalized pair information
      const pairInfo = getNormalizedPair(signal.normalizedPair);
      if (!pairInfo) {
        result.errors.push(`Unsupported trading pair: ${signal.originalPair}`);
        return result;
      }

      // Get user's configured exchanges
      const userExchanges = this.getUserExchanges(signal.userId);
      if (userExchanges.length === 0) {
        result.errors.push('No exchange connections configured');
        return result;
      }

      // Prepare executions for each exchange
      const executions: ExchangeExecution[] = [];
      
      for (const exchangeId of userExchanges) {
        // Check if pair is supported on this exchange
        if (!isPairSupported(signal.normalizedPair, exchangeId)) {
          result.errors.push(`Pair ${signal.normalizedPair} not supported on ${exchangeId}`);
          continue;
        }

        // Get exchange-specific symbol
        const exchangeSymbol = getExchangeSymbol(signal.normalizedPair, exchangeId);
        if (!exchangeSymbol) {
          result.errors.push(`Cannot map ${signal.normalizedPair} to ${exchangeId} format`);
          continue;
        }

        // Calculate execution amount
        const amount = await this.calculateExecutionAmount(
          signal, 
          exchangeId, 
          signal.normalizedPair
        );

        if (amount <= 0) {
          result.errors.push(`Invalid execution amount for ${exchangeId}`);
          continue;
        }

        executions.push({
          exchangeId,
          symbol: exchangeSymbol,
          side: signal.action,
          amount,
          price: signal.price,
          type: signal.price ? 'limit' : 'market',
          params: this.buildExecutionParams(signal, exchangeId)
        });
      }

      // Execute trades on all configured exchanges
      const executionPromises = executions.map(execution => 
        this.executeOnExchange(execution, signal.userId)
      );

      const executionResults = await Promise.allSettled(executionPromises);
      
      // Process results
      let totalExecuted = 0;
      let totalFees = 0;
      const prices: number[] = [];

      executionResults.forEach((executionResult, index) => {
        const execution = executions[index];
        
        if (executionResult.status === 'fulfilled') {
          const orderResult = executionResult.value;
          result.executions.push({
            exchangeId: execution.exchangeId,
            orderId: orderResult.id,
            status: orderResult.status,
            executedAmount: orderResult.filled || 0,
            executedPrice: orderResult.average || orderResult.price,
            fees: orderResult.fee?.cost || 0
          });

          if (orderResult.filled) {
            totalExecuted += orderResult.filled;
            totalFees += orderResult.fee?.cost || 0;
            
            if (orderResult.average || orderResult.price) {
              prices.push(orderResult.average || orderResult.price);
            }
          }
        } else {
          result.executions.push({
            exchangeId: execution.exchangeId,
            status: 'error',
            error: executionResult.reason?.message || 'Unknown execution error'
          });
          result.errors.push(`${execution.exchangeId}: ${executionResult.reason?.message}`);
        }
      });

      result.totalExecuted = totalExecuted;
      result.totalFees = totalFees;
      result.averagePrice = prices.length > 0 ? 
        prices.reduce((sum, price) => sum + price, 0) / prices.length : undefined;
      
      result.success = result.executions.some(exec => exec.status === 'filled' || exec.status === 'partial');

    } catch (error) {
      result.errors.push(`Execution engine error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return result;
  }

  /**
   * Calculate execution amount based on strategy and risk management
   */
  private async calculateExecutionAmount(
    signal: ExecutionSignal, 
    exchangeId: string, 
    normalizedPair: string
  ): Promise<number> {
    // Get pair limits for this exchange
    const limits = getPairLimits(normalizedPair, exchangeId);
    if (!limits) {
      return 0;
    }

    // If quantity is specified in signal, use it (with validation)
    if (signal.quantity && signal.quantity > 0) {
      const amount = Math.max(limits.limits.amount.min, 
        Math.min(signal.quantity, limits.limits.amount.max));
      return Number(amount.toFixed(limits.precision.amount));
    }

    // Default calculation based on account balance and risk management
    // This would integrate with portfolio management in production
    const defaultAmount = limits.limits.amount.min * 10; // Conservative default
    return Number(defaultAmount.toFixed(limits.precision.amount));
  }

  /**
   * Build exchange-specific execution parameters
   */
  private buildExecutionParams(signal: ExecutionSignal, exchangeId: string): any {
    const params: any = {};

    // Add stop loss if specified
    if (signal.stopLoss) {
      params.stopLoss = signal.stopLoss;
    }

    // Add take profit if specified
    if (signal.takeProfit) {
      params.takeProfit = signal.takeProfit;
    }

    // Add leverage for derivatives exchanges (none currently supported)
    if (signal.leverage && ['bybit'].includes(exchangeId)) {
      params.leverage = signal.leverage;
    }

    // Add exchange-specific parameters
    switch (exchangeId) {
      case 'coinbase':
        params.time_in_force = 'GTC'; // Good Till Canceled
        break;
      case 'kraken':
        params.validate = false; // Skip validation for speed
        break;
      case 'bitstamp':
        params.time_in_force = 'GTC';
        break;
      case 'gemini':
        params.time_in_force = 'gtc';
        break;
    }

    return params;
  }

  /**
   * Execute trade on specific exchange
   */
  private async executeOnExchange(execution: ExchangeExecution, userId: number): Promise<any> {
    const exchangeInstance = this.activeExchanges.get(`${userId}-${execution.exchangeId}`);
    if (!exchangeInstance) {
      throw new Error(`Exchange ${execution.exchangeId} not configured for user ${userId}`);
    }

    // Execute the order using CCXT unified interface
    const orderParams = {
      ...execution.params,
      symbol: execution.symbol,
      type: execution.type,
      side: execution.side,
      amount: execution.amount
    };

    if (execution.price && execution.type === 'limit') {
      orderParams.price = execution.price;
    }

    console.log(`Executing ${execution.side} order on ${execution.exchangeId}:`, orderParams);

    // This would be the actual exchange API call
    // return await exchangeInstance.createOrder(
    //   execution.symbol,
    //   execution.type,
    //   execution.side,
    //   execution.amount,
    //   execution.price,
    //   execution.params
    // );

    // Mock response for development
    return {
      id: `${execution.exchangeId}-${Date.now()}`,
      symbol: execution.symbol,
      type: execution.type,
      side: execution.side,
      amount: execution.amount,
      price: execution.price,
      filled: execution.amount * 0.95, // Simulate partial fill
      average: execution.price || 50000,
      status: 'filled',
      fee: {
        cost: execution.amount * 0.001,
        currency: 'USD'
      }
    };
  }

  /**
   * Get execution status for a signal
   */
  async getExecutionStatus(signalId: string): Promise<ExecutionResult | null> {
    // This would query the database for stored execution results
    // Implementation depends on your storage strategy
    return null;
  }

  /**
   * Cancel pending orders for a signal
   */
  async cancelSignalOrders(signalId: string, userId: number): Promise<boolean> {
    // Implementation for canceling orders across exchanges
    return true;
  }

  /**
   * Validate signal before execution
   */
  validateSignal(signal: ExecutionSignal): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Basic validation
    if (!signal.originalPair) {
      errors.push('Trading pair is required');
    }

    if (!['buy', 'sell'].includes(signal.action)) {
      errors.push('Invalid action: must be buy or sell');
    }

    if (signal.quantity && signal.quantity <= 0) {
      errors.push('Quantity must be positive');
    }

    if (signal.price && signal.price <= 0) {
      errors.push('Price must be positive');
    }

    // Validate pair normalization
    try {
      normalizeTradingViewPair(signal.originalPair);
    } catch (error) {
      errors.push(`Cannot normalize trading pair: ${signal.originalPair}`);
    }

    return { valid: errors.length === 0, errors };
  }
}

// Global execution engine instance
export const executionEngine = new MultiExchangeExecutionEngine();