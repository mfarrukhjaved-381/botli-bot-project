import { createContext, ReactNode, useContext, useEffect, useState, useCallback, useRef } from "react";
import { Bot } from "@/components/dashboard/types";
import { useToast } from "./use-toast";
import { useAuth } from "./use-auth";
import { useNotificationSounds } from "./use-notification-sounds";

// Trading Signal Interface
export interface TradingSignal {
  id: string;
  createdAt: string;
  botId: number;
  source: 'tradingview' | 'easybot' | 'test';
  pair: string;
  action: 'buy' | 'sell';
  price: number;
  quantity: number | null;
  expires: string | null;
  status: 'pending' | 'executed' | 'expired' | 'canceled';
  executedAt: string | null;
  profitLoss: number | null;
  message: string | null;
  botName: string | null;
  strategy: string | null;
  interval: string | null;
  // Performance metrics
  webhookReceived: boolean;
  webhookReceivedAt: string | null;
  webhookProcessingTime: number | null;
  signalProcessed: boolean;
  signalProcessedAt: string | null;
  signalProcessingTime: number | null;
  apiSignalSent: boolean;
  apiSignalSentAt: string | null;
  apiSignalTime: number | null;
  exchangeOrderId: string | null;
  exchangeName: string | null;
  exchangeConfirmed: boolean; 
  exchangeConfirmedAt: string | null;
  exchangeResponseTime: number | null;
  timeToSend: number | null;
  timeToExecute: number | null;
  timeToComplete: number | null;
  accountBalance: number | null;
  errorMessage: string | null;
}

// Market Data Interface
interface MarketData {
  symbol: string;
  price: string;
  timestamp: number;
  volume: number;
  high24h: string;
  low24h: string;
  change24h: string;
}

// Trade Execution Interface
interface TradeExecution {
  orderId: string;
  status: string;
  symbol: string;
  side: 'buy' | 'sell';
  price: string;
  quantity: number;
  timestamp: number;
  fees: string;
  total: string;
}

// Trading Context Type
interface TradingContextType {
  // Signal Management
  signals: TradingSignal[];
  activeSignals: TradingSignal[];
  historicalSignals: TradingSignal[];
  sendSignal: (signal: Omit<TradingSignal, 'id' | 'createdAt' | 'status' | 'executedAt' | 'profitLoss'>) => void;
  executeSignal: (signalId: string) => void;
  cancelSignal: (signalId: string) => void;
  shareSignalToMarketplace: (signalId: string) => Promise<void>;
  
  // WebSocket Connection
  isConnected: boolean;
  error: Error | null;
  
  // Market Data
  marketData: Record<string, MarketData>;
  
  // Trade Execution
  sendTrade: (trade: {
    symbol: string;
    side: 'buy' | 'sell';
    price: number;
    quantity: number;
  }) => void;
  
  // WebSocket Management
  connect: () => void;
  disconnect: () => void;
  reconnect: () => void;
}

const TradingContext = createContext<TradingContextType | null>(null);

export function TradingProvider({ children }: { children: ReactNode }) {
  // Signal state
  const [signals, setSignals] = useState<TradingSignal[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  
  // WebSocket state
  const [isConnected, setIsConnected] = useState(false);
  const [marketData, setMarketData] = useState<Record<string, MarketData>>({});
  const [error, setError] = useState<Error | null>(null);
  // Legacy WebSocket refs - now handled by WebSocketProvider
  
  // Dependencies
  const { toast } = useToast();
  const { user } = useAuth();
  const { playSound } = useNotificationSounds();

  // Load initial signals once on mount
  useEffect(() => {
    const loadInitialSignals = async () => {
      try {
        setIsLoadingHistory(true);
        
        const response = await fetch('/api/webhook-signals/recent');
        
        if (response.ok) {
          const data = await response.json();
          console.log('Initial signals loaded:', data.length);
          setSignals(data);
        }
      } catch (error) {
        console.error('Error loading initial signals:', error);
      } finally {
        setIsLoadingHistory(false);
      }
    };

    loadInitialSignals();
  }, []);

  // WebSocket functionality handled by WebSocketProvider context

  // Signal management functions - now handled via REST API
  const sendSignal = useCallback((signal: Omit<TradingSignal, 'id' | 'createdAt' | 'status' | 'executedAt' | 'profitLoss'>) => {
    console.log('Signal sending via REST API:', signal);
    // Implementation would send signal via REST API to backend
  }, []);

  const executeSignal = useCallback((signalId: string) => {
    setSignals(prev => prev.map(signal => 
      signal.id === signalId 
        ? { ...signal, status: 'executed' as const, executedAt: new Date().toISOString() }
        : signal
    ));
  }, []);

  const cancelSignal = useCallback((signalId: string) => {
    setSignals(prev => prev.map(signal => 
      signal.id === signalId 
        ? { ...signal, status: 'canceled' as const }
        : signal
    ));
  }, []);

  const shareSignalToMarketplace = useCallback(async (signalId: string) => {
    try {
      const response = await fetch(`/api/signals/${signalId}/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (response.ok) {
        toast({
          title: "Signal Shared",
          description: "Signal has been shared to the marketplace",
        });
      }
    } catch (error) {
      console.error('Error sharing signal:', error);
      toast({
        title: "Error",
        description: "Failed to share signal",
        variant: "destructive",
      });
    }
  }, [toast]);

  // Trade execution - now handled via REST API
  const sendTrade = useCallback((trade: {
    symbol: string;
    side: 'buy' | 'sell';
    price: number;
    quantity: number;
  }) => {
    console.log('Trade sending via REST API:', trade);
    // Implementation would send trade via REST API to backend
  }, []);

  // Computed values
  const activeSignals = signals.filter(signal => 
    signal.status === 'pending' || signal.status === 'executed'
  );
  
  const historicalSignals = signals.filter(signal => 
    signal.status === 'expired' || signal.status === 'canceled'
  );

  const value: TradingContextType = {
    // Signal Management
    signals,
    activeSignals,
    historicalSignals,
    sendSignal,
    executeSignal,
    cancelSignal,
    shareSignalToMarketplace,
    
    // WebSocket Connection
    isConnected,
    error,
    
    // Market Data
    marketData,
    
    // Trade Execution
    sendTrade,
    
    // WebSocket Management - handled by WebSocketProvider
    connect: () => console.log('Connect handled by WebSocketProvider'),
    disconnect: () => console.log('Disconnect handled by WebSocketProvider'),
    reconnect: () => console.log('Reconnect handled by WebSocketProvider')
  };

  return (
    <TradingContext.Provider value={value}>
      {children}
    </TradingContext.Provider>
  );
}

export function useTrading() {
  const context = useContext(TradingContext);
  if (!context) {
    throw new Error('useTrading must be used within a TradingProvider');
  }
  return context;
}

// Legacy exports for backward compatibility
export function useTradingSignals() {
  const { signals, activeSignals, historicalSignals, sendSignal, executeSignal, cancelSignal, shareSignalToMarketplace, isConnected, error } = useTrading();
  return { signals, activeSignals, historicalSignals, sendSignal, executeSignal, cancelSignal, shareSignalToMarketplace, isConnected, error };
}

export function useTradingSocket() {
  const { marketData, isConnected, sendTrade } = useTrading();
  return { marketData, isConnected, sendTrade };
}

export function useWebSocket() {
  const { isConnected, connect, disconnect, reconnect } = useTrading();
  return { isConnected, connect, disconnect, reconnect };
}