import { createCoinbaseAPI, CoinbaseAPI } from './coinbase-api';
import { Bot } from '@shared/schema';
import { log } from '../vite';

export interface TradingSignal {
  id: string;
  botId: number;
  pair: string;
  action: 'buy' | 'sell';
  price: number;
  quantity?: number;
  strategy?: string;
  timestamp: string;
}

export interface ExecutionResult {
  success: boolean;
  orderId?: string;
  error?: string;
  executedQuantity?: number;
  executedPrice?: number;
  fees?: number;
  exchange?: string;
}

export class TradingExecutionService {
  private coinbaseAPI: CoinbaseAPI | null;

  constructor() {
    this.coinbaseAPI = createCoinbaseAPI();
  }

  async executeSignal(signal: TradingSignal, bot: Bot): Promise<ExecutionResult> {
    try {
      log(`Executing trading signal: ${signal.action} ${signal.pair} for bot ${bot.name}`);

      // Check if Coinbase API is available
      if (!this.coinbaseAPI) {
        return {
          success: false,
          error: 'Coinbase API not available - credentials not configured',
          orderId: `mock-${Date.now()}`,
          exchange: 'coinbase'
        };
      }

      // Convert pair format from "BTC/USD" to "BTC-USD"
      const productId = CoinbaseAPI.convertPairFormat(signal.pair);

      // Get account information to determine available balance
      const accounts = await this.coinbaseAPI.getAccounts();
      
      let availableBalance = 0;
      let balanceCurrency = '';

      if (signal.action === 'buy') {
        // For buy orders, we need USD balance
        const usdAccount = accounts.find(acc => acc.currency === 'USD');
        if (!usdAccount) {
          throw new Error('USD account not found');
        }
        availableBalance = parseFloat(usdAccount.available_balance.value);
        balanceCurrency = 'USD';
      } else {
        // For sell orders, we need the base currency balance (e.g., BTC)
        const baseCurrency = signal.pair.split('/')[0];
        const baseAccount = accounts.find(acc => acc.currency === baseCurrency);
        if (!baseAccount) {
          throw new Error(`${baseCurrency} account not found`);
        }
        availableBalance = parseFloat(baseAccount.available_balance.value);
        balanceCurrency = baseCurrency;
      }

      log(`Available balance: ${availableBalance} ${balanceCurrency}`);

      // Calculate position size based on bot configuration
      const positionSize = this.calculatePositionSize(
        bot,
        availableBalance,
        signal.action,
        signal.price
      );

      log(`Calculated position size: ${JSON.stringify(positionSize)}`);

      // Create the order request
      const orderRequest = {
        client_order_id: `${signal.id}-${Date.now()}`,
        product_id: productId,
        side: signal.action,
        order_configuration: {
          market_market_ioc: positionSize
        }
      };

      log(`Sending order to Coinbase: ${JSON.stringify(orderRequest)}`);

      // Execute the order
      const orderResponse = await this.coinbaseAPI!.createOrder(orderRequest);

      log(`Order response: ${JSON.stringify(orderResponse)}`);

      return {
        success: true,
        orderId: orderResponse.order_id || orderResponse.success_response?.order_id,
        executedQuantity: parseFloat(positionSize.base_size || positionSize.quote_size || '0'),
        executedPrice: signal.price,
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      log(`Trading execution error: ${errorMessage}`);
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  private calculatePositionSize(
    bot: Bot,
    availableBalance: number,
    orderType: 'buy' | 'sell',
    price?: number
  ): { quote_size?: string; base_size?: string } {
    const config = bot.config;
    
    // Default to 10% if no configuration is set
    let percentage = 10;
    let dollarAmount = 0;

    if (config.positionSizeType === 'percent' && config.positionSizeValue) {
      percentage = Math.min(config.positionSizeValue, config.maxPositionPercent || 95);
    } else if (config.positionSizeType === 'dollar' && config.positionSizeValue) {
      dollarAmount = config.positionSizeValue;
      // Convert dollar amount to percentage of available balance for safety check
      percentage = Math.min((dollarAmount / availableBalance) * 100, 95);
    } else if (config.investmentAmount) {
      // Legacy support for investmentAmount
      dollarAmount = config.investmentAmount;
      percentage = Math.min((dollarAmount / availableBalance) * 100, 95);
    }

    // Use Coinbase API helper method with safety cap at 95%
    return CoinbaseAPI.calculatePositionSize(
      availableBalance,
      percentage,
      orderType,
      price
    );
  }

  async getAccountBalances(): Promise<any[]> {
    try {
      if (!this.coinbaseAPI) {
        return [];
      }
      const accounts = await this.coinbaseAPI.getAccounts();
      return accounts.map(account => ({
        currency: account.currency,
        available: parseFloat(account.available_balance.value),
        hold: parseFloat(account.hold.value),
        total: parseFloat(account.available_balance.value) + parseFloat(account.hold.value)
      }));
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      log(`Error fetching account balances: ${errorMessage}`);
      throw error;
    }
  }

  async validateCredentials(): Promise<boolean> {
    try {
      if (!this.coinbaseAPI) {
        return false;
      }
      await this.coinbaseAPI.getAccounts();
      return true;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      log(`Coinbase credentials validation failed: ${errorMessage}`);
      return false;
    }
  }
}

export const tradingExecutionService = new TradingExecutionService();