// Special route for broadcasting test signals to all WebSocket clients

import { Express, Request, Response } from 'express';
import WebSocket from 'ws';
import crypto from 'crypto';

export function registerBroadcastRoutes(app: Express, wss: WebSocket.Server) {
  console.log('Registering broadcast routes with WebSocket server');
  // Special API endpoint to broadcast a test signal to all WebSocket clients
  app.post('/api/broadcast-test-signal', async (req, res) => {
    try {
      // Create a timestamp for this test
      const timestamp = new Date();
      const signalId = `debug-${timestamp.getTime()}`;
      
      // Extract signal data from request or use defaults
      const { symbol = 'BTCUSDT', action = 'buy', price = 55000 } = req.body;
      
      // Create a simple test signal with complete structure
      // Create a realistic test signal with complete configuration data
      const testSignal = {
        id: signalId,
        createdAt: timestamp.toISOString(),
        botId: 999, // Special botId for test signals
        botName: "Bitcoin Strategy Bot", // Real bot name for display
        source: 'test',
        pair: symbol,
        formattedPair: symbol.slice(0, -4) + "/" + symbol.slice(-4), // Format as BTC/USDT
        action: action,
        price: price,
        quantity: 0.1,
        expires: new Date(timestamp.getTime() + 3600000).toISOString(), // 1 hour expiry
        status: 'pending',
        executedAt: null,
        profitLoss: null,
        message: action === 'buy' ? 'Test buy signal triggered' : 'Test sell signal triggered',
        strategy: 'trend', // Using an actual strategy type
        strategyConfig: {
          trendEma: 20,
          takeProfitPct: 3.5,
          stopLossPct: 2.0,
          breakEvenPct: 1.0,
          breakEvenBars: 5
        },
        interval: '1h',
        // Performance metrics
        webhookReceived: true,
        webhookReceivedAt: timestamp.toISOString(),
        webhookProcessingTime: 10,
        signalProcessed: false,
        signalProcessedAt: null,
        signalProcessingTime: null,
        apiSignalSent: false,
        apiSignalSentAt: null,
        apiSignalTime: null,
        exchangeOrderId: null,
        exchangeConfirmed: false,
        exchangeConfirmedAt: null,
        exchangeResponseTime: null,
        timeToSend: 10,
        timeToExecute: null,
        timeToComplete: null,
        accountBalance: "$5,234.21",
        errorMessage: null
      };
      
      // Log the test signal
      console.log('Broadcasting test signal to all WebSocket clients:', testSignal);
      
      // Add to in-memory signals array if available
      if (app.get('tradingSignals')) {
        const tradingSignals = app.get('tradingSignals');
        tradingSignals.push(testSignal);
      }
      
      // Store signal in database for persistence
      try {
        // Get storage instance
        const storage = app.get('storage');
        if (storage) {
          // Prepare signal for database storage
          const dbSignal = {
            id: testSignal.id,
            botId: testSignal.botId,
            userId: req.user?.id || 1, // Default to user ID 1 if not authenticated
            source: testSignal.source,
            pair: testSignal.pair,
            action: testSignal.action,
            price: testSignal.price,
            quantity: testSignal.quantity,
            expires: new Date(testSignal.expires),
            status: testSignal.status,
            message: testSignal.message,
            strategy: testSignal.strategy,
            interval: testSignal.interval,
            webhookReceived: testSignal.webhookReceived,
            webhookReceivedAt: new Date(testSignal.webhookReceivedAt),
            webhookProcessingTime: testSignal.webhookProcessingTime,
            timeToSend: testSignal.timeToSend
          };
          
          // Save to database
          await storage.saveTradingSignal(dbSignal);
          console.log(`Test signal saved to database with ID: ${testSignal.id}`);
        }
      } catch (dbError) {
        console.error('Error saving test signal to database:', dbError);
        // Continue despite error - signal will still be sent via WebSocket
      }
      
      // Broadcast to ALL connected WebSocket clients without any filtering
      let broadcastCount = 0;
      wss.clients.forEach((client: WebSocket) => {
        if (client.readyState === WebSocket.OPEN) {
          console.log('Sending test signal to WebSocket client');
          client.send(JSON.stringify({
            type: 'signal',
            signal: testSignal,
            source: 'debug'
          }));
          broadcastCount++;
        }
      });
      
      return res.status(200).json({
        success: true,
        message: `Test signal broadcast to ${broadcastCount} connected clients`,
        signalId,
        clientCount: broadcastCount
      });
    } catch (error) {
      console.error('Error broadcasting test signal:', error);
      return res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error broadcasting test signal' 
      });
    }
  });

  // Special test webhook endpoint that doesn't require a valid webhook key
  app.post('/api/webhook/public-test', (req, res) => {
    try {
      const webhookReceivedTime = Date.now();
      const signal = req.body;
      
      console.log(`Received test webhook signal:`, signal);
      
      if (!signal) {
        return res.status(400).json({ error: 'Invalid webhook data' });
      }
      
      // Start measuring signal processing time
      const signalProcessingStartTime = Date.now();
      
      // Calculate the time to send (webhook reception)
      const timeToSend = signalProcessingStartTime - webhookReceivedTime;
      
      // Create a complete trading signal with realistic configuration data
      const tradingSignal = {
        id: `sig-${Date.now()}`,
        createdAt: new Date().toISOString(),
        botId: 999, // Special bot ID for test webhook
        botName: "TradingView Webhook Bot", // Actual bot name
        userId: 1, // Admin user ID
        source: signal.source || 'tradingview',
        pair: signal.symbol || signal.pair || 'BTCUSDT',
        formattedPair: (signal.symbol || signal.pair || 'BTCUSDT').slice(0, -4) + "/" + (signal.symbol || signal.pair || 'BTCUSDT').slice(-4),
        action: signal.action || 'buy',
        price: signal.price || 0,
        quantity: signal.quantity || null,
        expires: signal.expires ? new Date(signal.expires).toISOString() : null,
        status: 'pending',
        executedAt: null,
        profitLoss: null,
        message: signal.message || ((signal.action || 'buy') === 'buy' ? 'Webhook buy signal triggered' : 'Webhook sell signal triggered'),
        strategy: signal.strategy || 'momentum',
        strategyConfig: {
          interval: signal.interval || '1h',
          volumeThreshold: 10000,
          stopLossPct: 2.5,
          takeProfitPct: 5.0
        },
        interval: signal.interval || '1h',
        // Performance metrics
        webhookReceived: true,
        webhookReceivedAt: new Date(webhookReceivedTime).toISOString(),
        webhookProcessingTime: timeToSend,
        signalProcessed: false,
        signalProcessedAt: null,
        signalProcessingTime: null,
        apiSignalSent: false,
        apiSignalSentAt: null,
        apiSignalTime: null,
        exchangeOrderId: null,
        exchangeConfirmed: false,
        exchangeConfirmedAt: null,
        exchangeResponseTime: null,
        timeToSend: timeToSend,
        timeToExecute: null,
        timeToComplete: null,
        accountBalance: "$10,527.89",
        errorMessage: null
      };
      
      console.log('Broadcasting test signal to all WebSocket clients:', tradingSignal);
      
      // Add to in-memory signals array if available
      if (app.get('tradingSignals')) {
        const tradingSignals = app.get('tradingSignals');
        tradingSignals.push(tradingSignal);
      }
      
      // Broadcast to ALL connected WebSocket clients without any filtering
      wss.clients.forEach((client: WebSocket) => {
        if (client.readyState === WebSocket.OPEN) {
          console.log('Sending test signal to WebSocket client');
          client.send(JSON.stringify({
            type: 'signal',
            signal: tradingSignal,
            source: 'test_webhook'
          }));
        }
      });
      
      return res.status(200).json({ 
        success: true, 
        botId: 999, 
        signalId: tradingSignal.id 
      });
    } catch (error) {
      console.error('Error processing test webhook:', error);
      return res.status(500).json({ error: 'Internal server error processing webhook signal' });
    }
  });
}