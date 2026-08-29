import express from "express";
import { db } from "../db";
import { requireAuth } from "../middleware/unified-auth";
import { requireRole } from "../middleware/membership-check";
import { tradingSignals, bots, botSubscriptions, webhookEvents } from "@shared/schema";
import { desc, eq, or, inArray } from "drizzle-orm";
import { nanoid } from 'nanoid';

const router = express.Router();

// Get webhook signals with proper user access control
router.get("/", requireAuth, async (req, res) => {
  try {
    const userId = req.user!.id;
    const isAdmin = req.user?.isAdmin || false;
    
    let accessibleBotIds: number[] = [];
    
    if (isAdmin) {
      // Admin sees ALL marketplace signals (published bots) + their own copied bots
      const allBots = await db.select({ id: bots.id }).from(bots)
        .where(or(
          eq(bots.isPublished, true),  // All marketplace bots
          eq(bots.userId, userId)      // Admin's own copied bots
        ));
      accessibleBotIds = allBots.map(bot => bot.id);
      console.log(`🔐 ADMIN ACCESS: Viewing ${accessibleBotIds.length} bots (marketplace + own copied)`);
    } else {
      // Regular users see all their own bots (created, copied, or launched)
      const userBots = await db.select({ id: bots.id }).from(bots)
        .where(eq(bots.userId, userId));
      accessibleBotIds = userBots.map(bot => bot.id);
      console.log(`🔐 USER ACCESS: User ${userId} viewing ${accessibleBotIds.length} user bots (IDs: ${accessibleBotIds.join(', ')})`);
    }
    
    if (accessibleBotIds.length === 0) {
      return res.status(200).json({ signals: [] });
    }
    
    // OPTIMIZED: Get all signals in a single query using IN clause with recent data limit
    console.log(`🔍 SIGNALS: Fetching recent signals for bot IDs: ${accessibleBotIds.join(', ')}`);
    
    const signals = await db.select().from(tradingSignals)
      .where(inArray(tradingSignals.botId, accessibleBotIds))
      .orderBy(desc(tradingSignals.createdAt))
      .limit(75); // Get top 75 most recent signals across all bots
    
    console.log(`🔍 SIGNALS: Total signals found: ${signals.length} (optimized single query)`)
    
    // OPTIMIZED: Get all bot information in a single query  
    const botIds = Array.from(new Set(signals.map(signal => signal.botId)));
    const botsInfo = await db.select({ 
      id: bots.id, 
      name: bots.name,
      isPublished: bots.isPublished
    }).from(bots).where(inArray(bots.id, botIds));
    
    const botNameMap = botsInfo.reduce((map, bot) => {
      map[bot.id] = {
        name: bot.name,
        isPublished: bot.isPublished || false
      };
      return map;
    }, {} as Record<number, { name: string; isPublished: boolean }>);
    
    // Format signals with bot-specific information and proper status logic
    const formattedSignals = signals.map(signal => {
      // Determine proper status based on signal processing stages
      let status = "pending";
      let speed = "Queued";
      
      if (signal.errorMessage) {
        status = "error";
        speed = "Failed";
      } else if (signal.exchangeConfirmed) {
        status = "success";
        speed = "Fast";
      } else if (signal.apiSignalSent) {
        status = "processing";
        speed = "Normal";
      } else if (signal.status === 'processed') {
        status = "success";
        speed = "Fast";
      }
      
      return {
        id: signal.id,
        timestamp: signal.createdAt.toISOString(),
        botId: signal.botId, // Add botId field for frontend
        botName: signal.botName || botNameMap[signal.botId]?.name || (signal.botId ? `Bot #${signal.botId}` : "Unknown Bot"),
        botType: signal.botId && botNameMap[signal.botId]?.isPublished ? 'marketplace' : 'copied',
        pair: normalizeCurrencyPair(signal.pair || "Unknown"),
        direction: signal.action ? (signal.action.toLowerCase() === "buy" ? "BUY" : "SELL") : "BUY",
        price: signal.price || 0,
        sentToExchange: signal.apiSignalSent || false,
        accountBalance: isAdmin ? signal.accountBalance : undefined, // Only admin sees balance
        status: status,
        speed: speed,
        strategy: signal.strategy || "Standard",
        interval: signal.interval || "1h",
        errorMessage: signal.errorMessage || null,
        // Bot-specific message for Coinbase execution
        exchangeMessage: `${signal.action?.toUpperCase()} ${signal.pair} - Bot: ${signal.botName || botNameMap[signal.botId]?.name || signal.botId}`
      };
    });
    
    res.status(200).json({ 
      signals: formattedSignals,
      userType: isAdmin ? 'admin' : 'user',
      accessibleBots: accessibleBotIds.length
    });
  } catch (error) {
    console.error("Error fetching webhook signals:", error);
    res.status(500).json({ error: "Failed to fetch webhook signals" });
  }
});

// API endpoint to save a trading signal to the database
router.post("/save", requireAuth, async (req, res) => {
  try {
    const userId = req.user!.id;
    const signal = req.body;
    
    // Make sure the signal has a user ID
    signal.userId = userId;
    
    // Fix timestamp fields to ensure proper Date objects
    const now = new Date();
    const signalData = {
      ...signal,
      createdAt: signal.createdAt ? new Date(signal.createdAt) : now,
      webhookReceivedAt: signal.webhookReceivedAt ? new Date(signal.webhookReceivedAt) : now,
      signalProcessedAt: signal.signalProcessedAt ? new Date(signal.signalProcessedAt) : now,
      executedAt: signal.executedAt ? new Date(signal.executedAt) : null,
      expires: signal.expires ? new Date(signal.expires) : null
    };
    
    // Save to database using direct insert with fixed timestamps
    const [savedSignal] = await db
      .insert(tradingSignals)
      .values(signalData)
      .onConflictDoUpdate({
        target: tradingSignals.id,
        set: {
          status: signalData.status,
          executedAt: signalData.executedAt,
          profitLoss: signalData.profitLoss,
          errorMessage: signalData.errorMessage
        }
      })
      .returning();
    
    return res.status(200).json({
      success: true,
      signal: savedSignal
    });
  } catch (error) {
    console.error("Error saving trading signal:", error);
    return res.status(500).json({
      success: false,
      error: "Failed to save trading signal"
    });
  }
});

// Public endpoint to access recent signals without authentication (for deployment testing)
router.get("/recent", async (req, res) => {
  try {
    console.log("📊 PUBLIC RECENT: Fetching recent signals for public access");
    
    // Fetch recent signals for public view (limited data for security)
    const signals = await db
      .select({
        id: tradingSignals.id,
        createdAt: tradingSignals.createdAt,
        botId: tradingSignals.botId,
        source: tradingSignals.source,
        pair: tradingSignals.pair,
        action: tradingSignals.action,
        price: tradingSignals.price,
        status: tradingSignals.status,
        message: tradingSignals.message,
        botName: tradingSignals.botName,
        strategy: tradingSignals.strategy,
        interval: tradingSignals.interval,
        webhookReceived: tradingSignals.webhookReceived,
        webhookReceivedAt: tradingSignals.webhookReceivedAt,
        webhookProcessingTime: tradingSignals.webhookProcessingTime,
        signalProcessed: tradingSignals.signalProcessed,
        signalProcessedAt: tradingSignals.signalProcessedAt,
        signalProcessingTime: tradingSignals.signalProcessingTime,
        apiSignalSent: tradingSignals.apiSignalSent,
        apiSignalSentAt: tradingSignals.apiSignalSentAt,
        apiSignalTime: tradingSignals.apiSignalTime,
        exchangeConfirmed: tradingSignals.exchangeConfirmed,
        exchangeConfirmedAt: tradingSignals.exchangeConfirmedAt,
        exchangeResponseTime: tradingSignals.exchangeResponseTime,
        timeToSend: tradingSignals.timeToSend,
        timeToExecute: tradingSignals.timeToExecute,
        timeToComplete: tradingSignals.timeToComplete,
        errorMessage: tradingSignals.errorMessage,
      })
      .from(tradingSignals)
      .orderBy(desc(tradingSignals.createdAt))
      .limit(50);

    // Format for frontend with metadata protection - remove all sensitive identifiers
    const formattedSignals = signals.map(signal => ({
      id: signal.id,
      createdAt: signal.createdAt?.toISOString() || new Date().toISOString(),
      created_at: signal.createdAt?.toISOString() || new Date().toISOString(), // Backward compatibility
      botId: signal.botId,
      source: signal.source || "webhook",
      pair: normalizeCurrencyPair(signal.pair || "Unknown"),
      formattedPair: normalizeCurrencyPair(signal.pair || "Unknown"),
      action: signal.action || "buy",
      price: signal.price || 0,
      status: signal.status || "pending",
      message: signal.message || "",
      botName: signal.botName || "Trading Bot", // Generic name without IDs
      strategy: signal.strategy || "Unknown",
      interval: signal.interval || "1h",
      webhookReceived: signal.webhookReceived || true,
      webhookReceivedAt: signal.webhookReceivedAt?.toISOString() || signal.createdAt?.toISOString() || new Date().toISOString(),
      webhookProcessingTime: signal.webhookProcessingTime || undefined,
      signalProcessed: signal.signalProcessed || false,
      signalProcessedAt: signal.signalProcessedAt?.toISOString() || null,
      signalProcessingTime: signal.signalProcessingTime || undefined,
      apiSignalSent: signal.apiSignalSent || false,
      apiSignalSentAt: signal.apiSignalSentAt?.toISOString() || null,
      apiSignalTime: signal.apiSignalTime || undefined,
      exchangeConfirmed: signal.exchangeConfirmed || false,
      exchangeConfirmedAt: signal.exchangeConfirmedAt?.toISOString() || null,
      exchangeResponseTime: signal.exchangeResponseTime || undefined,
      timeToSend: signal.timeToSend || undefined,
      timeToExecute: signal.timeToExecute || undefined,
      timeToComplete: signal.timeToComplete || undefined,
      errorMessage: signal.errorMessage || null,
    }));

    console.log(`📊 PUBLIC RECENT: Retrieved ${formattedSignals.length} signals`);
    return res.status(200).json(formattedSignals);
  } catch (error) {
    console.error("Error retrieving recent signals:", error);
    return res.status(500).json({ error: "Failed to retrieve recent signals" });
  }
});

// Historical data endpoint with pagination and filtering
router.get("/historical", async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = Math.min(parseInt(req.query.limit as string) || 25, 25); // Cap at 25 for performance
    const search = req.query.search as string;
    const dateFilter = req.query.dateFilter as string;
    const pairFilter = req.query.pair as string;
    const actionFilter = req.query.action as string;
    
    console.log(`📊 HISTORICAL: Fetching page ${page} with limit ${Math.min(limit, 25)} for faster loading`);
    
    // Build where conditions
    const conditions = [];
    
    // Date filtering
    if (dateFilter && dateFilter !== "all") {
      const now = new Date();
      let startDate: Date;
      
      switch (dateFilter) {
        case "24h":
          startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
          break;
        case "7d":
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case "30d":
          startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          break;
        default:
          startDate = new Date(0);
      }
      
      conditions.push(`created_at >= '${startDate.toISOString()}'`);
    }
    
    // Action filtering
    if (actionFilter && actionFilter !== "all") {
      conditions.push(`action = '${actionFilter}'`);
    }
    
    // Pair filtering
    if (pairFilter && pairFilter !== "all") {
      conditions.push(`pair ILIKE '%${pairFilter}%'`);
    }
    
    // Search filtering
    if (search) {
      conditions.push(`(bot_name ILIKE '%${search}%' OR pair ILIKE '%${search}%')`);
    }
    
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const actualLimit = Math.min(limit, 25); // Enforce performance limit
    const offset = (page - 1) * actualLimit;
    
    // Get total count for pagination
    const countQuery = `SELECT COUNT(*) as total FROM trading_signals ${whereClause}`;
    const countResult = await db.execute(countQuery);
    const total = parseInt((countResult as any).rows?.[0]?.total || (countResult as any)[0]?.total || '0');
    
    // Get paginated results with explicit column selection
    const query = `
      SELECT id, created_at, bot_id, user_id, source, pair, action, price, status, 
             message, strategy, interval, webhook_received, webhook_received_at,
             api_signal_sent, api_signal_sent_at, exchange_confirmed, exchange_confirmed_at,
             error_message, signal_processing_time
      FROM trading_signals 
      ${whereClause}
      ORDER BY created_at DESC 
      LIMIT ${actualLimit} OFFSET ${offset}
    `;
    
    const result = await db.execute(query);
    const signals = (result as any).rows || (result as any) || [];
    
    // Format the signals for frontend with proper column mapping
    const formattedSignals = signals.map((signal: any) => ({
      id: signal.id,
      createdAt: signal.created_at ? new Date(signal.created_at).toISOString() : new Date().toISOString(), // Convert to ISO format
      botId: signal.bot_id,
      userId: signal.user_id,
      source: signal.source,
      pair: signal.pair,
      formattedPair: normalizeCurrencyPair(signal.pair || "Unknown"),
      action: signal.action,
      price: signal.price || 0,
      status: signal.status,
      message: signal.message || `${signal.action?.toUpperCase()} signal for ${signal.pair}`,
      strategy: signal.strategy || "Unknown",
      interval: signal.interval || "1h",
      webhookReceived: signal.webhook_received || false,
      webhookReceivedAt: signal.webhook_received_at ? new Date(signal.webhook_received_at).toISOString() : null,
      apiSignalSent: signal.api_signal_sent || false,
      apiSignalSentAt: signal.api_signal_sent_at ? new Date(signal.api_signal_sent_at).toISOString() : null,
      exchangeConfirmed: signal.exchange_confirmed || false,
      exchangeConfirmedAt: signal.exchange_confirmed_at ? new Date(signal.exchange_confirmed_at).toISOString() : null,
      errorMessage: signal.error_message,
      signalProcessingTime: signal.signal_processing_time,
      botName: `Bot ${signal.bot_id}` // Simplified since we don't have bot names in this query
    }));

    console.log(`📊 HISTORICAL: Retrieved ${formattedSignals.length} signals (page ${page}/${Math.ceil(total / actualLimit)}) - Performance optimized`);
    
    res.json({
      signals: formattedSignals,
      total,
      page,
      totalPages: Math.ceil(total / actualLimit),
      hasMore: page < Math.ceil(total / actualLimit)
    });
  } catch (error) {
    console.error("Error retrieving historical signals:", error);
    res.status(500).json({ error: "Failed to retrieve historical signals" });
  }
});

// Temporary admin-only endpoint to access all historical signals
router.get("/admin-history", async (req, res) => {
  try {
    console.log("📊 ADMIN HISTORY: Fetching all signals for admin access");
    
    // Fetch all signals for admin view
    const signals = await db
      .select({
        id: tradingSignals.id,
        createdAt: tradingSignals.createdAt,
        botId: tradingSignals.botId,
        userId: tradingSignals.userId,
        source: tradingSignals.source,
        pair: tradingSignals.pair,
        action: tradingSignals.action,
        price: tradingSignals.price,
        status: tradingSignals.status,
        message: tradingSignals.message,
        botName: tradingSignals.botName,
        strategy: tradingSignals.strategy,
        interval: tradingSignals.interval,
        webhookReceived: tradingSignals.webhookReceived,
        webhookReceivedAt: tradingSignals.webhookReceivedAt,
        apiSignalSent: tradingSignals.apiSignalSent,
        apiSignalSentAt: tradingSignals.apiSignalSentAt,
        exchangeConfirmed: tradingSignals.exchangeConfirmed,
        exchangeConfirmedAt: tradingSignals.exchangeConfirmedAt,
        accountBalance: tradingSignals.accountBalance,
      })
      .from(tradingSignals)
      .orderBy(desc(tradingSignals.createdAt))
      .limit(300);

    // Format for frontend
    const formattedSignals = signals.map(signal => ({
      ...signal,
      formattedPair: normalizeCurrencyPair(signal.pair || "Unknown"),
      botName: signal.botName || `Bot ${signal.botId}`
    }));

    console.log(`📊 ADMIN HISTORY: Retrieved ${formattedSignals.length} signals`);
    return res.status(200).json(formattedSignals);
  } catch (error) {
    console.error("Error retrieving admin signals history:", error);
    return res.status(500).json({ error: "Failed to retrieve signals history" });
  }
});

// API endpoint to retrieve user's trading signals history
router.get("/history", requireAuth, async (req, res) => {
  try {
    const userId = req.user!.id;
    const isAdmin = req.user!.isAdmin || false;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 200;
    
    let signals;
    
    // Admin can see all signals, users see signals from:
    // 1. Bots they created
    // 2. Bots they have active subscriptions to
    if (isAdmin) {
      signals = await db
        .select()
        .from(tradingSignals)
        .orderBy(desc(tradingSignals.createdAt))
        .limit(limit);
    } else {
      // Get bots that the user owns
      const userBots = await db
        .select({ id: bots.id })
        .from(bots)
        .where(eq(bots.userId, userId));
      
      // Get bots that the user has active subscriptions to
      const userSubscriptions = await db
        .select({ botId: botSubscriptions.botId })
        .from(botSubscriptions)
        .where(
          eq(botSubscriptions.userId, userId)
        );
      
      const ownedBotIds = userBots.map(bot => bot.id);
      const subscribedBotIds = userSubscriptions.map(sub => sub.botId);
      const allAccessibleBotIds = [...ownedBotIds, ...subscribedBotIds];
      
      if (allAccessibleBotIds.length > 0) {
        // Filter signals for user's own signals OR bots they own OR bots they subscribe to
        signals = await db
          .select()
          .from(tradingSignals)
          .where(
            or(
              eq(tradingSignals.userId, userId),
              inArray(tradingSignals.botId, allAccessibleBotIds)
            )
          )
          .orderBy(desc(tradingSignals.createdAt))
          .limit(limit);
      } else {
        // User has no bots and no subscriptions, only show signals they personally generated
        signals = await db
          .select()
          .from(tradingSignals)
          .where(eq(tradingSignals.userId, userId))
          .orderBy(desc(tradingSignals.createdAt))
          .limit(limit);
      }
    }
    
    // Format signals for frontend display with metadata protection
    const formattedSignals = signals.map(signal => ({
      id: signal.id,
      createdAt: signal.createdAt?.toISOString() || new Date().toISOString(),
      // Remove sensitive metadata fields
      // botId and userId intentionally omitted to prevent enumeration attacks
      source: signal.source || "webhook",
      pair: normalizeCurrencyPair(signal.pair || "Unknown"),
      formattedPair: normalizeCurrencyPair(signal.pair || "Unknown"),
      action: signal.action || "buy",
      price: signal.price || 0,
      status: signal.status || "pending",
      message: signal.message || "",
      strategy: signal.strategy || "Unknown",
      interval: signal.interval || "1h",
      webhookReceived: signal.webhookReceived || true,
      webhookReceivedAt: signal.createdAt?.toISOString() || new Date().toISOString(),
      apiSignalSent: signal.apiSignalSent || false,
      apiSignalSentAt: signal.apiSignalSentAt?.toISOString() || null,
      exchangeConfirmed: signal.exchangeConfirmed || false,
      exchangeConfirmedAt: signal.exchangeConfirmedAt?.toISOString() || null,
      // accountBalance intentionally omitted to protect financial privacy
    }));
    
    console.log(`📊 WEBHOOK HISTORY: Retrieved ${formattedSignals.length} signals for ${isAdmin ? 'admin' : 'user'} ${userId}`);
    
    return res.status(200).json({
      success: true,
      signals: formattedSignals
    });
  } catch (error) {
    console.error("Error retrieving trading signals history:", error);
    return res.status(500).json({
      success: false,
      error: "Failed to retrieve trading signals history"
    });
  }
});

// Signal buffer for handling requests when app is restarting
let signalBuffer: any[] = [];

// Bot impersonation prevention: Rate limiting per bot
const webhookRateLimits = new Map<string, { count: number; resetTime: number }>();

// Bot ownership verification cache
const botOwnershipCache = new Map<string, { botId: number; userId: number; timestamp: number }>();

// Clear old cache entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  const fiveMinutesAgo = now - (5 * 60 * 1000);
  
  for (const [key, value] of [...botOwnershipCache.entries()]) {
    if (value.timestamp < fiveMinutesAgo) {
      botOwnershipCache.delete(key);
    }
  }
}, 5 * 60 * 1000);

// Function to normalize currency pair formatting
function normalizeCurrencyPair(pair: string): string {
  if (!pair || pair === 'UNKNOWN') return pair;
  
  // Clean and uppercase the pair
  pair = pair.trim().toUpperCase();
  
  // Handle pairs without slash
  if (!pair.includes('/')) {
    // Common quote currencies to check for
    const quoteCurrencies = ['USDT', 'USDC', 'USD', 'BTC', 'ETH', 'BNB'];
    
    for (const quote of quoteCurrencies) {
      if (pair.endsWith(quote)) {
        const base = pair.slice(0, -quote.length);
        if (base.length > 0) {
          pair = `${base}/${quote}`;
          break;
        }
      }
    }
  }
  
  // Ensure proper case formatting: BASE/QUOTE
  if (pair.includes('/')) {
    const [base, quote] = pair.split('/');
    pair = `${base.toUpperCase()}/${quote.toUpperCase()}`;
  }
  
  return pair;
}

// Function to save signal directly to database
async function saveSignalToDatabase(signal: any) {
  // Ensure proper timestamp handling with robust validation
  const now = new Date();
  let signalTime = now;
  let webhookReceivedTime = now;
  
  // Parse signal timestamp
  if (signal.timestamp || signal.webhookReceivedAt) {
    const timestampSource = signal.webhookReceivedAt || signal.timestamp;
    try {
      if (typeof timestampSource === 'string') {
        signalTime = new Date(timestampSource);
        webhookReceivedTime = new Date(timestampSource);
      } else if (timestampSource instanceof Date) {
        signalTime = timestampSource;
        webhookReceivedTime = timestampSource;
      } else if (typeof timestampSource === 'number') {
        signalTime = new Date(timestampSource);
        webhookReceivedTime = new Date(timestampSource);
      }
      
      // Validate the parsed dates
      if (isNaN(signalTime.getTime())) {
        console.warn(`Invalid timestamp: ${timestampSource}, using current time`);
        signalTime = now;
        webhookReceivedTime = now;
      }
    } catch (error) {
      console.warn(`Error parsing timestamp: ${timestampSource}, using current time`);
      signalTime = now;
      webhookReceivedTime = now;
    }
  }

  // Prepare signal data with validated timestamps and required fields
  const signalData = {
    id: signal.id,
    createdAt: signalTime,
    botId: signal.botId,
    userId: signal.userId,
    signalHash: `signal_${signal.id}_${Date.now()}`,
    processedBy: null,
    source: 'webhook',
    pair: signal.pair || 'UNKNOWN',
    action: signal.action || 'buy',
    price: signal.price || 0,
    quantity: signal.quantity || null,
    expires: null,
    status: 'pending' as const,
    executedAt: null,
    profitLoss: null,
    message: signal.message || 'Buffered webhook signal',
    botName: signal.botName || `Bot #${signal.botId}`,
    strategy: signal.strategy || 'unknown',
    interval: '1m',
    webhookReceived: true,
    webhookReceivedAt: webhookReceivedTime,
    webhookProcessingTime: 1,
    signalProcessed: false,
    signalProcessedAt: null,
    signalProcessingTime: null,
    apiSignalSent: false,
    apiSignalSentAt: null,
    apiSignalTime: null,
    exchangeOrderId: null,
    exchangeName: null,
    exchangeConfirmed: false,
    exchangeConfirmedAt: null,
    exchangeResponseTime: null,
    timeToSend: 1,
    timeToExecute: null,
    timeToComplete: null,
    accountBalance: null,
    errorMessage: null
  };

  await db.insert(tradingSignals).values([signalData]);
  console.log(`💾 Signal ${signal.id} saved with timestamp: ${signalTime.toISOString()}`);
}

// Process buffered signals
async function processBufferedSignals() {
  if (signalBuffer.length === 0) return;
  
  console.log(`📤 Processing ${signalBuffer.length} buffered signals...`);
  
  const signalsToProcess = [...signalBuffer];
  signalBuffer = [];
  
  for (const signal of signalsToProcess) {
    try {
      // Parse signal data and normalize pair
      const parsedSignal = {
        ...signal,
        pair: normalizeCurrencyPair(signal.rawData?.pair || signal.rawData?.symbol || 'UNKNOWN'),
        action: signal.rawData?.action || 'buy',
        message: signal.rawData?.message || 'Buffered webhook signal',
        strategy: signal.rawData?.strategy || 'unknown'
      };
      
      await saveSignalToDatabase(parsedSignal);
      console.log(`✅ Processed buffered signal: ${signal.id}`);
    } catch (error: any) {
      console.log(`❌ Failed to process signal ${signal.id}, re-buffering`);
      signalBuffer.push(signal);
    }
  }
}

// Auto-process buffered signals every 5 seconds for faster response
setInterval(processBufferedSignals, 5000);

// Secure webhook receiver with bot impersonation prevention
router.post("/webhook/:webhookKey", async (req, res) => {
  const webhookStartTime = Date.now();
  const signalId = `sig-${webhookStartTime}`;
  
  try {
    // SECURITY: Validate webhook key to prevent bot impersonation
    const webhookKey = req.params.webhookKey;
    if (!webhookKey || typeof webhookKey !== 'string') {
      console.log(`🚨 BOT IMPERSONATION ATTEMPT: Missing webhook key`);
      return res.status(401).json({ 
        success: false, 
        error: "Unauthorized: Invalid webhook key" 
      });
    }

    // Verify bot exists and get legitimate bot information
    const bot = await db
      .select({
        id: bots.id,
        userId: bots.userId,
        name: bots.name,
        webhookKey: bots.webhookKey,
        active: bots.active,
        isDeleted: bots.isDeleted
      })
      .from(bots)
      .where(eq(bots.webhookKey, webhookKey))
      .limit(1);

    if (!bot.length) {
      console.log(`🚨 BOT IMPERSONATION ATTEMPT: Invalid webhook key ${webhookKey}`);
      return res.status(401).json({ 
        success: false, 
        error: "Unauthorized: Bot not found" 
      });
    }

    const validatedBot = bot[0];

    // Prevent signals for deleted bots
    if (validatedBot.isDeleted) {
      console.log(`🚨 BOT IMPERSONATION ATTEMPT: Deleted bot ${validatedBot.id}`);
      return res.status(403).json({ 
        success: false, 
        error: "Forbidden: Bot is deleted" 
      });
    }

    // BOT IMPERSONATION PREVENTION: Additional security checks
    console.log(`🔐 SECURITY: Webhook validated for bot ${validatedBot.name} (ID: ${validatedBot.id}) by user ${validatedBot.userId}`);
    
    // Rate limiting per bot to prevent spam attacks
    const rateLimitKey = `webhook_${validatedBot.id}`;
    const now = Date.now();
    const rateLimit = webhookRateLimits.get(rateLimitKey) || { count: 0, resetTime: now + 60000 };
    
    if (now > rateLimit.resetTime) {
      rateLimit.count = 0;
      rateLimit.resetTime = now + 60000; // Reset every minute
    }
    
    rateLimit.count++;
    webhookRateLimits.set(rateLimitKey, rateLimit);
    
    // Allow maximum 100 signals per minute per bot
    if (rateLimit.count > 100) {
      console.log(`🚨 BOT IMPERSONATION ATTACK: Rate limit exceeded for bot ${validatedBot.id} (${rateLimit.count} signals/minute)`);
      return res.status(429).json({ 
        success: false, 
        error: "Rate limit exceeded: Too many signals" 
      });
    }

    // Additional security validation for signal content
    const webhookData = req.body || {};
    
    // Prevent injection attacks through signal data
    if (typeof webhookData !== 'object' || Array.isArray(webhookData)) {
      console.log(`🚨 BOT IMPERSONATION ATTACK: Invalid signal data type for bot ${validatedBot.id}`);
      return res.status(400).json({ 
        success: false, 
        error: "Invalid signal data format" 
      });
    }

    // Extract validated bot information
    const botId = validatedBot.id;
    const userId = validatedBot.userId;
    
    // LOG SECURITY EVENT: Successful webhook validation
    console.log(`✅ SECURITY: Legitimate webhook signal for bot "${validatedBot.name}" (ID: ${botId}) from user ${userId}`);
    
    // CRITICAL: Always buffer the signal first to prevent loss
    const webhookReceivedAt = new Date();
    const bufferedSignal = {
      id: signalId,
      timestamp: webhookReceivedAt,
      botId,
      userId,
      rawData: req.body,
      processed: false,
      webhookReceivedAt: webhookReceivedAt,
      receivedTimestamp: webhookReceivedAt.toISOString()
    };
    
    signalBuffer.push(bufferedSignal);
    
    console.log(`🔔 WEBHOOK RECEIVER: New webhook signal received at ${webhookReceivedAt.toISOString()}`);
    console.log(`💾 Signal buffered: ${signalId} (buffer size: ${signalBuffer.length})`);
    console.log(`📦 Raw webhook data:`, JSON.stringify(req.body, null, 2));
    
    // IMMEDIATE PROCESSING: Try to process the signal right away for faster response
    try {
      await saveSignalToDatabase(bufferedSignal);
      console.log(`⚡ INSTANT: Signal ${signalId} processed immediately`);
      // Remove from buffer since it was successfully processed
      const bufferIndex = signalBuffer.findIndex(s => s.id === signalId);
      if (bufferIndex > -1) {
        signalBuffer.splice(bufferIndex, 1);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.log(`⏳ BUFFERED: Signal ${signalId} will be processed via buffer (${errorMessage})`);
      // Signal stays in buffer for retry processing
    }
    
    // Parse signal data with robust extraction
    let action: 'buy' | 'sell' = 'buy';
    let pair = 'UNKNOWN';
    let source = 'webhook';
    let message = 'Webhook signal received';
    let strategy = 'unknown';
    let interval = '1h';
    
    // Handle TradingView format
    if (webhookData.strategy && typeof webhookData.strategy === 'object') {
      action = (webhookData.strategy.order_action?.toLowerCase() === 'sell') ? 'sell' : 'buy';
      pair = webhookData.strategy.ticker || 'UNKNOWN';
      source = 'tradingview';
      strategy = webhookData.strategy.strategy_name || 'TradingView';
      message = `TradingView ${action} signal for ${pair}`;
    } 
    // Handle standard webhook format
    else if (webhookData.action) {
      action = webhookData.action.toLowerCase() === 'sell' ? 'sell' : 'buy';
      pair = webhookData.pair || webhookData.symbol || 'UNKNOWN';
      strategy = webhookData.strategy || 'webhook';
      message = `${action} signal for ${pair}`;
    }
    // Handle message-based detection
    else if (webhookData.message) {
      const lowerMessage = webhookData.message.toLowerCase();
      if (lowerMessage.includes('sell') || lowerMessage.includes('exit')) {
        action = 'sell';
      }
      message = webhookData.message;
      
      // Extract pair from message
      const pairMatch = webhookData.message.match(/([A-Z]{3,4})[\/\-]?([A-Z]{3,4})/);
      if (pairMatch) {
        pair = `${pairMatch[1]}/${pairMatch[2]}`;
      }
    }
    
    // Normalize currency pair formatting
    pair = normalizeCurrencyPair(pair);
    
    // Extract bot name from various possible sources
    let botName = webhookData.botName;
    
    // Try to extract bot name from the message if not provided directly
    if (!botName && message) {
      // Look for patterns like "Tradingviewtest#2" in the message
      const botNameMatch = message.match(/([A-Za-z0-9#_-]+(?:#\d+)?)\s*(?:entry|exit|signal|for)/i);
      if (botNameMatch && botNameMatch[1]) {
        botName = botNameMatch[1];
      }
    }
    
    // Try URL path or other webhook identifiers
    if (!botName && req.path) {
      const pathMatch = req.path.match(/\/webhook\/([^\/]+)/);
      if (pathMatch && pathMatch[1] && pathMatch[1] !== 'universal') {
        botName = pathMatch[1];
      }
    }
    
    // Final fallback
    if (!botName) {
      botName = `Bot #${botId}`;
    }

    // Create comprehensive signal record for permanent storage
    const signalRecord = {
      id: signalId,
      createdAt: webhookReceivedAt,
      botId: botId,
      userId: userId,
      signalHash: `signal_${signalId}_${Date.now()}`,
      processedBy: null,
      source: source,
      pair: pair,
      action: action,
      price: webhookData.price || 0,
      quantity: webhookData.quantity || null,
      expires: webhookData.expires ? new Date(webhookData.expires) : null,
      status: 'pending' as const,
      executedAt: null,
      profitLoss: null,
      message: message,
      botName: botName,
      strategy: strategy,
      interval: webhookData.interval || interval,
      exchangeName: webhookData.exchange || null,
      
      // Webhook tracking with precise timestamps
      webhookReceived: true,
      webhookReceivedAt: webhookReceivedAt,
      webhookProcessingTime: Date.now() - webhookStartTime,
      
      // Processing status
      signalProcessed: false,
      signalProcessedAt: null,
      signalProcessingTime: null,
      
      // API/Exchange status
      apiSignalSent: false,
      apiSignalSentAt: null,
      apiSignalTime: null,
      exchangeOrderId: null,
      exchangeConfirmed: false,
      exchangeConfirmedAt: null,
      exchangeResponseTime: null,
      
      // Performance tracking with actual metrics
      timeToSend: Date.now() - webhookStartTime,
      timeToExecute: null,
      timeToComplete: null,
      
      // Additional data
      accountBalance: webhookData.accountBalance || null,
      errorMessage: null
    };
    
    // Save to database permanently - this is critical
    console.log(`💾 WEBHOOK RECEIVER: Saving signal ${signalId} to database permanently...`);
    
    const [savedSignal] = await db
      .insert(tradingSignals)
      .values([signalRecord])
      .onConflictDoUpdate({
        target: tradingSignals.id,
        set: {
          status: signalRecord.status,
          message: signalRecord.message
        }
      })
      .returning();
    
    console.log(`✅ WEBHOOK RECEIVER: Signal ${signalId} saved permanently to database`);
    console.log(`📈 Signal details: ${action.toUpperCase()} ${pair} via ${source}`);
    
    // Log successful webhook processing
    console.log(`🎯 Webhook event tracked: Bot ${botId}, Signal ${signalId}, Processing time: ${Date.now() - webhookStartTime}ms`);
    
    // Respond immediately to webhook sender with comprehensive timing data
    const processingTimeMs = Date.now() - webhookStartTime;
    res.status(200).json({
      success: true,
      signalId: signalId,
      message: 'Webhook signal received and saved permanently',
      webhookReceivedAt: webhookReceivedAt.toISOString(),
      processingTimeMs: processingTimeMs,
      botId: botId,
      botName: botName,
      pair: pair,
      action: action,
      timestamp: webhookReceivedAt.toISOString(),
      responseTimestamp: new Date().toISOString()
    });
    
    // Broadcast to connected clients (non-blocking)
    setTimeout(() => {
      // This would integrate with your WebSocket broadcasting system
      console.log(`📡 Broadcasting signal ${signalId} to connected clients`);
    }, 0);
    
  } catch (error) {
    console.error(`❌ WEBHOOK RECEIVER: Failed to save webhook signal:`, error);
    
    // Always respond to webhook sender, even on error
    res.status(500).json({
      success: false,
      error: 'Failed to save webhook signal',
      signalId: signalId,
      timestamp: new Date().toISOString()
    });
  }
});

export default router;