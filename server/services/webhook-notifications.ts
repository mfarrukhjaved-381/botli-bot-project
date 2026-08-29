/**
 * WebSocket Notification Service for Webhook Signals
 * Provides real-time toast notifications for optimized webhook endpoints
 */

import { WebSocket } from 'ws';

// Global WebSocket server reference
let globalWss: any = null;

// Set WebSocket server reference
export function setWebSocketServer(wss: any) {
  globalWss = wss;
}

// Broadcast signal to all connected WebSocket clients
export function broadcastSignal(signal: any, source: string = 'webhook') {
  if (!globalWss || !globalWss.clients) {
    return;
  }

  const message = JSON.stringify({
    type: 'signal',
    signal: signal,
    source: source,
    timestamp: new Date().toISOString()
  });

  let broadcastCount = 0;
  globalWss.clients.forEach((client: WebSocket) => {
    if (client.readyState === WebSocket.OPEN) {
      try {
        client.send(message);
        broadcastCount++;
      } catch (error) {
        console.error('WebSocket send error:', error);
      }
    }
  });

  console.log(`📡 Broadcasted signal to ${broadcastCount} WebSocket clients`);
  return broadcastCount;
}

// Get WebSocket server instance
export function getWebSocketServer() {
  return globalWss;
}