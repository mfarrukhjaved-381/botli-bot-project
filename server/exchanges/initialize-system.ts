/**
 * Multi-Exchange System Initialization
 * 
 * Automatically initializes the multi-exchange system with seed data
 * and starts the trading manager for seamless TradingView integration.
 */

import { seedExchangeData } from "./seed-exchanges";
import { tradingManager } from "./trading-manager";
import { db } from "../db";
import { exchanges } from "@shared/schema";

let isInitialized = false;

export async function initializeMultiExchangeSystem(): Promise<void> {
  if (isInitialized) {
    console.log('📊 Multi-exchange system already initialized');
    return;
  }

  try {
    console.log('🔄 Initializing multi-exchange trading system...');

    // 1. Check if exchanges exist, if not seed them
    const existingExchanges = await db.select().from(exchanges).limit(1);
    
    if (existingExchanges.length === 0) {
      console.log('📊 Seeding exchange data for first time setup...');
      await seedExchangeData();
    } else {
      console.log('📊 Exchange data already exists, skipping seed');
    }

    // 2. Initialize trading manager
    console.log('🚀 Starting multi-exchange trading manager...');
    // Trading manager initializes automatically via constructor

    isInitialized = true;
    console.log('✅ Multi-exchange system initialized successfully');
    console.log('🔗 System ready for TradingView webhook signals');

  } catch (error) {
    console.error('❌ Failed to initialize multi-exchange system:', error);
    throw error;
  }
}

// Auto-initialize when module is imported
initializeMultiExchangeSystem().catch(console.error);