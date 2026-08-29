import { pgTable, text, serial, integer, boolean, json, timestamp, real, doublePrecision, bigserial, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username"), // Will automatically store email as username
  email: text("email").notNull().unique(), // Email is the primary identifier
  password: text("password").notNull(),
  membershipTier: text("membership_tier").default("free"), // free, simple, badass, legend
  membershipExpiry: timestamp("membership_expiry"),
  membershipStatus: text("membership_status").default("active"),
  signalsUsedToday: integer("signals_used_today").default(0),
  signalsResetAt: timestamp("signals_reset_at"),
  discountCode: text("discount_code"),
  phone: text("phone"),
  isAdmin: boolean("is_admin").default(false).notNull(),
  role: text("role").default("user").notNull(), // Role can be 'admin', 'support', or 'user'
  
  // Account status
  isDeleted: boolean("is_deleted").default(false), // Soft delete - user can register again
  isBlocked: boolean("is_blocked").default(false), // Blocked - user cannot register with same email/phone
  blockReason: text("block_reason"), // Reason for blocking
  deletedAt: timestamp("deleted_at"), // When the user was deleted
  blockedAt: timestamp("blocked_at"), // When the user was blocked
  
  // User agreement tracking
  agreedToTerms: boolean("agreed_to_terms").default(false).notNull(),
  agreementDate: timestamp("agreement_date"),
  termsVersion: text("terms_version"), // Tracks which version of terms was agreed to
  termsAgreedAt: timestamp("terms_agreed_at"),
  
  // NDA agreement tracking (both fields exist in DB)
  ndaAgreed: boolean("nda_agreed").default(false).notNull(),
  ndaAgreedAt: timestamp("nda_agreed_at"),
  ndaVersion: text("nda_version"),
  ndaAccepted: boolean("nda_accepted").default(false).notNull(),
  ndaAcceptedAt: timestamp("nda_accepted_at"),
  
  // Two Factor Authentication
  twoFactorEnabled: boolean("two_factor_enabled").default(false).notNull(),
  twoFactorMethod: text("two_factor_method"), // email, sms, authenticator
  twoFactorSecret: text("two_factor_secret"),
  twoFASetupCode: text("two_fa_setup_code"), // Temporary code during setup
  twoFASetupMethod: text("two_fa_setup_method"), // Method being set up
  twoFADisableCode: text("two_fa_disable_code"), // Temporary code for disabling 2FA
  
  // Verification
  // Note: Using camelCase JS property with snake_case DB column
  // This is the standard pattern in Drizzle ORM
  emailVerified: boolean("email_verified").default(false).notNull(), 
  emailVerificationToken: text("email_verification_token"),
  emailVerificationExpiry: timestamp("email_verification_expiry"),
  
  // Notification preferences
  emailNotifications: boolean("email_notifications").default(false),
  smsNotifications: boolean("sms_notifications").default(false),
  tradeSignalNotifications: boolean("trade_signal_notifications").default(false),
  securityAlerts: boolean("security_alerts").default(false),
  
  // User preferences
  timezone: text("timezone").default("UTC"), // User's preferred timezone (e.g., "America/New_York", "Europe/London")
  
  // Session management
  forcedLogout: boolean("forced_logout").default(true).notNull(),
  lastLogin: timestamp("last_login"),
  
  // Password recovery
  resetToken: text("reset_token"),
  resetTokenExpiry: timestamp("reset_token_expiry"),
  
  // External Service IDs (like Stripe)
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
});

// Billing History table to track all payments and billing events
export const billingHistory = pgTable("billing_history", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  
  // Stripe Integration
  stripePaymentIntentId: text("stripe_payment_intent_id").unique(),
  stripeInvoiceId: text("stripe_invoice_id").unique(),
  stripeSubscriptionId: text("stripe_subscription_id"),
  stripeChargeId: text("stripe_charge_id"),
  
  // Transaction Details
  amount: integer("amount").notNull(), // Amount in cents
  currency: text("currency").default("usd"),
  status: text("status").notNull(), // succeeded, failed, pending, refunded, disputed
  type: text("type").notNull(), // subscription, one_time, refund, dispute
  
  // Product Information
  productType: text("product_type"), // membership, bot_subscription, one_time_purchase
  productId: integer("product_id"), // Bot ID for bot subscriptions
  membershipTier: text("membership_tier"), // free, simple, badass, legend
  
  // Billing Period
  billingPeriodStart: timestamp("billing_period_start"),
  billingPeriodEnd: timestamp("billing_period_end"),
  
  // Payment Method
  paymentMethod: text("payment_method"), // card, bank_transfer, etc.
  last4: text("last_4"), // Last 4 digits of card
  brand: text("brand"), // visa, mastercard, etc.
  
  // Metadata
  description: text("description"),
  receipt_url: text("receipt_url"), // Stripe receipt URL
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
  paidAt: timestamp("paid_at"),
  failedAt: timestamp("failed_at"),
  refundedAt: timestamp("refunded_at"),
  
  // Failure Information
  failureCode: text("failure_code"),
  failureMessage: text("failure_message"),
  
  // Refund Information
  refundAmount: integer("refund_amount"), // Amount refunded in cents
  refundReason: text("refund_reason"),
  
  // Additional Stripe Data
  stripeMetadata: json("stripe_metadata").$type<Record<string, string>>(),
});

export const exchangeCredentials = pgTable("exchange_credentials", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  exchange: text("exchange").notNull(),
  apiKey: text("api_key").notNull(),
  apiSecret: text("api_secret").notNull(),
  passphrase: text("passphrase"),
  active: boolean("active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const bots = pgTable("bots", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  name: text("name").notNull(),
  strategy: text("strategy").notNull(),
  config: json("config").$type<{
    pair: string;
    interval: string; // Timeframe: 1m, 5m, 15m, 1h, 4h, 1d
    strategyType?: string; // User-selected strategy: long, short, channel
    // Simplified Risk Parameters - CFTC Compliant
    portfolioAllocation: number; // Percentage of exchange account balance to allocate (1-90%)
    // Legacy fields for backward compatibility
    gridLines?: number;
    upperPrice?: number;
    lowerPrice?: number;
    investmentAmount?: number;
    takeProfitPct?: number;
    stopLossPct?: number;
    trendEma?: number;
    volumeThreshold?: number;
    positionSizeType?: 'percent' | 'dollar';
    positionSizeValue?: number;
    maxPositionPercent?: number;
  }>().notNull(),
  active: boolean("active").default(true),
  isSuspended: boolean("is_suspended").default(false), // Bot is suspended due to membership expiry
  suspensionReason: text("suspension_reason"), // Reason for suspension (e.g., "membership_expired")
  profitLoss: integer("profit_loss").default(0),
  trades: integer("trades").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  webhookKey: text("webhook_key").notNull(), // Unique webhook key for this bot
  apiKey: text("api_key").notNull(), // Unique API key for this bot
  creatorEarnings: integer("creator_earnings").default(0), // Track earnings for creator
  isPublished: boolean("is_published").default(false), // Whether bot is published to marketplace
  subscriptionPrice: integer("subscription_price").default(0), // Monthly subscription price in cents
  isProtected: boolean("is_protected").default(false), // Prevents bot from being unpublished accidentally
  
  // Soft delete fields
  isDeleted: boolean("is_deleted").default(false), // Soft deletion flag
  deletedAt: timestamp("deleted_at"), // When the bot was deleted
  deletedBy: integer("deleted_by"), // Who deleted the bot (user ID)
  deletionReason: text("deletion_reason"), // Why the bot was deleted
  
  metrics: json("metrics").$type<{
    botBnhRatio?: number;
    winRate?: number;
    totalTrades?: number;
    profitFactor?: number;
    maxDrawdown?: number;
    averageWin?: number;
    averageLoss?: number;
    avgPnL?: number;
    sortinoRatio?: number;
    sharpeRatio?: number;
    recoveryFactor?: number;
    description?: string;
  }>(), // Performance metrics for marketplace display
});

export const insertUserSchema = createInsertSchema(users).pick({
  email: true,
  password: true,
  phone: true,
}).extend({
  username: z.string().optional(),  // Make username optional as we'll set it automatically
  isAdmin: z.boolean().optional().default(false), // To check if this is an admin account
  role: z.enum(['admin', 'support', 'user']).optional().default('user'), // Role for access control
  discountCode: z.string().optional(),
});

// Define a schema for user settings updates
export const userSettingsSchema = z.object({
  emailNotifications: z.boolean().optional(),
  smsNotifications: z.boolean().optional(),
  phone: z.string().optional(),
  forcedLogout: z.boolean().optional(),
});

// Define a schema for two-factor authentication setup
export const enable2FASchema = z.object({
  method: z.enum(['email', 'phone', 'authenticator']),
});

export const verify2FASchema = z.object({
  code: z.string().min(6),
});

// Two-factor verification tokens
export const twoFactorVerificationTokens = pgTable('two_factor_verification_tokens', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id),
  token: text('token').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  used: boolean('is_used').default(false).notNull(), // Note: DB field is is_used, JS field is used
});

// Create insert schema for 2FA verification tokens
export const insertTwoFactorTokenSchema = createInsertSchema(twoFactorVerificationTokens).pick({
  userId: true,
  token: true,
  expiresAt: true,
});

export type TwoFactorVerificationToken = typeof twoFactorVerificationTokens.$inferSelect;
export type InsertTwoFactorToken = z.infer<typeof insertTwoFactorTokenSchema>;

// Email verification tokens (similar to 2FA tokens but for initial email verification)
export const emailVerificationTokens = pgTable('email_verification_tokens', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id),
  token: text('token').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  used: boolean('is_used').default(false).notNull(),
});

// Create insert schema for email verification tokens
export const insertEmailVerificationTokenSchema = createInsertSchema(emailVerificationTokens).pick({
  userId: true,
  token: true,
  expiresAt: true,
});

export type EmailVerificationToken = typeof emailVerificationTokens.$inferSelect;
export type InsertEmailVerificationToken = z.infer<typeof insertEmailVerificationTokenSchema>;

const strategyTypes = [
  "trend",
  "grid",
  "dca",
  "breakout",
  "range",
  "long",
  "short",
  "ranging"
] as const;

// Add bot subscriptions to track who's subscribed to which bots
export const botSubscriptions = pgTable("bot_subscriptions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  botId: integer("bot_id").notNull(),
  startDate: timestamp("start_date").defaultNow(),
  endDate: timestamp("end_date"),
  active: boolean("active").default(true),
  amount: integer("amount").notNull(), // Monthly subscription price in cents
  lastPaymentDate: timestamp("last_payment_date").defaultNow(),
});

export const insertBotSchema = createInsertSchema(bots).pick({
  name: true,
  strategy: true,
  config: true,
  isPublished: true,
  subscriptionPrice: true,
  active: true,
  metrics: true,
  isProtected: true,
}).extend({
  // Allow any string for strategy, no restrictions
  strategy: z.string(),
  config: z.object({
    pair: z.string(),
    interval: z.string(),
    exchange: z.string().optional(),
    apiKey: z.string().optional(),
    apiSecret: z.string().optional(),
    passphrase: z.string().optional(),
    gridLines: z.union([z.number(), z.string().transform(Number)]).optional(),
    upperPrice: z.union([z.number(), z.string().transform(Number)]).optional(),
    lowerPrice: z.union([z.number(), z.string().transform(Number)]).optional(),
    investmentAmount: z.union([z.number(), z.string().transform(Number)]).optional(),
    takeProfitPct: z.union([z.number(), z.string().transform(Number)]).optional(),
    stopLossPct: z.union([z.number(), z.string().transform(Number)]).optional(),
    trendEma: z.union([z.number(), z.string().transform(Number)]).optional(),
    volumeThreshold: z.union([z.number(), z.string().transform(Number)]).optional(),
    // Position sizing options
    positionSizeType: z.enum(['percent', 'dollar']).optional(),
    positionSizeValue: z.union([z.number(), z.string().transform(Number)]).optional(),
    maxPositionPercent: z.union([z.number(), z.string().transform(Number)]).refine(val => val <= 95, "Must be 95 or less").optional(), // Capped at 95%
    // Portfolio allocation (only required when copying/launching bots with API keys)
    portfolioAllocation: z.union([z.number(), z.string().transform(Number)]).optional(),
  }),
  // Performance metrics object
  metrics: z.object({
    botBnhRatio: z.union([z.number(), z.string().transform(Number)]).optional(),
    winRate: z.union([z.number(), z.string().transform(Number)]).optional(),
    totalTrades: z.union([z.number(), z.string().transform(Number)]).optional(),
    profitFactor: z.union([z.number(), z.string().transform(Number)]).optional(),
    maxDrawdown: z.union([z.number(), z.string().transform(Number)]).optional(),
    averageWin: z.union([z.number(), z.string().transform(Number)]).optional(),
    averageLoss: z.union([z.number(), z.string().transform(Number)]).optional(),
    avgPnL: z.union([z.number(), z.string().transform(Number)]).optional(),
    sortinoRatio: z.union([z.number(), z.string().transform(Number)]).optional(),
    sharpeRatio: z.union([z.number(), z.string().transform(Number)]).optional(),
    recoveryFactor: z.union([z.number(), z.string().transform(Number)]).optional(),
    description: z.string().optional(),
  }).optional(),
  // These fields are generated server-side, not provided by client
  webhookKey: z.string().optional(),
  apiKey: z.string().optional(),
  
  // Protection status for preventing unwanted status changes
  isProtected: z.boolean().optional().default(false),
  
  // Additional fields for marketplace publishing
  published: z.boolean().optional(), // Used in frontend to control publishing intent
  publishedName: z.string().optional(), // Display name for marketplace
  publishedDescription: z.string().optional(), // Description for marketplace
  adminMarketplaceMode: z.boolean().optional(), // Admin-specific marketplace flag
});

export const insertExchangeCredentialsSchema = createInsertSchema(exchangeCredentials).pick({
  exchange: true,
  apiKey: true,
  apiSecret: true,
  passphrase: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type Bot = typeof bots.$inferSelect;
export type InsertBot = z.infer<typeof insertBotSchema>;
export type InsertExchangeCredentials = z.infer<typeof insertExchangeCredentialsSchema>;
export type ExchangeCredentials = typeof exchangeCredentials.$inferSelect;
export type InsertTradingSignalQueue = z.infer<typeof insertTradingSignalQueueSchema>;
// Create trading signal queue table for persistent message handling
export const tradingSignalsQueue = pgTable("trading_signals_queue", {
  id: serial("id").primaryKey(),
  sequenceId: serial("sequence_id").notNull(), // Auto-incrementing sequence for strict ordering
  receivedAt: timestamp("received_at").defaultNow().notNull(),
  signalData: json("signal_data").notNull().$type<{
    botId: number;
    userId: number;
    source: string;
    pair: string;
    action: string;
    price: number;
    quantity?: number;
    expires?: string;
    strategy?: string;
    interval?: string;
    message?: string;
  }>(),
  priority: integer("priority").default(5), // 1 = highest, 10 = lowest
  status: text("status").default("pending").notNull(), // pending, processing, processed, error
  lockedBy: text("locked_by"), // Which server/process has locked this for processing
  lockedAt: timestamp("locked_at"),
  processedAt: timestamp("processed_at"),
  errorMessage: text("error_message"),
  retryCount: integer("retry_count").default(0),
  webhookId: text("webhook_id"), // If this came from a webhook, store the ID
  resultSignalId: text("result_signal_id"), // ID of the resulting trading signal
  checksum: text("checksum"), // For data integrity validation
});

// Simple Webhook Library - Admin-only reference storage for bot webhooks
export const webhookLibrary = pgTable('webhook_library', {
  id: serial('id').primaryKey(),
  botId: integer('bot_id').references(() => bots.id, { onDelete: 'cascade' }),
  botName: text('bot_name').notNull(),
  webhookUrl: text('webhook_url').notNull(),
  webhookKey: text('webhook_key').notNull(),
  strategy: text('strategy'),
  tradingPair: text('trading_pair'),
  exchange: text('exchange'),
  description: text('description'),
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow(),
  createdBy: integer('created_by').references(() => users.id).notNull(),
  lastUsed: timestamp('last_used'),
  notes: text('notes'), // Admin notes for reference
});

export const insertWebhookLibrarySchema = createInsertSchema(webhookLibrary).pick({
  botId: true,
  botName: true,
  webhookUrl: true,
  webhookKey: true,
  strategy: true,
  tradingPair: true,
  exchange: true,
  description: true,
  notes: true,
});

export type BotSubscription = typeof botSubscriptions.$inferSelect;
export type TradingSignal = typeof tradingSignals.$inferSelect;
export type TradingSignalQueue = typeof tradingSignalsQueue.$inferSelect;
export type WebhookEvent = typeof webhookEvents.$inferSelect;
export type WebhookLibrary = typeof webhookLibrary.$inferSelect;
export type InsertWebhookLibrary = z.infer<typeof insertWebhookLibrarySchema>;

// Schema for inserting into the queue
export const insertTradingSignalQueueSchema = createInsertSchema(tradingSignalsQueue).pick({
  signalData: true,
  priority: true,
  webhookId: true,
});

// Create insert schema for bot subscription
export const insertBotSubscriptionSchema = createInsertSchema(botSubscriptions).pick({
  userId: true,
  botId: true,
  amount: true,
});

export type InsertBotSubscription = z.infer<typeof insertBotSubscriptionSchema>;

export const membershipTiers = {
  FREE: "free",
  SIMPLE: "simple",
  BADASS: "badass",
  LEGEND: "legend",
} as const;

// User Action Logs for tracking admin actions on users (delete/block)
export const userActionLogs = pgTable("user_action_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(), // The affected user
  actionType: text("action_type").notNull(), // "delete" or "block"
  reason: text("reason"), // Reason for the action
  adminId: integer("admin_id").notNull(), // Admin who performed the action
  actionDate: timestamp("action_date").defaultNow(),
  additionalData: json("additional_data").$type<{
    email?: string;
    phone?: string;
    username?: string;
    membershipTier?: string;
    signupDate?: string;
  }>(), // Additional data about the user at time of action
});

// Bot Performance History table for tracking metrics over time
export const botPerformanceHistory = pgTable("bot_performance_history", {
  id: serial("id").primaryKey(),
  botId: integer("bot_id").notNull(),
  userId: integer("user_id").notNull(),
  
  // Performance Metrics
  totalNetProfit: real("total_net_profit").default(0), // Total profit/loss in USD
  totalTrades: integer("total_trades").default(0),
  winningTrades: integer("winning_trades").default(0),
  losingTrades: integer("losing_trades").default(0),
  winRate: real("win_rate").default(0), // Percentage of winning trades
  
  // Profit/Loss Analysis
  grossProfit: real("gross_profit").default(0),
  grossLoss: real("gross_loss").default(0),
  profitFactor: real("profit_factor").default(0), // Gross profit / Gross loss
  averageWin: real("average_win").default(0),
  averageLoss: real("average_loss").default(0),
  largestWin: real("largest_win").default(0),
  largestLoss: real("largest_loss").default(0),
  
  // Drawdown Analysis
  maxDrawdown: real("max_drawdown").default(0), // Maximum drawdown percentage
  maxDrawdownAmount: real("max_drawdown_amount").default(0), // Maximum drawdown in USD
  currentDrawdown: real("current_drawdown").default(0),
  
  // Risk Metrics
  sharpeRatio: real("sharpe_ratio").default(0),
  sortinoRatio: real("sortino_ratio").default(0),
  calmarRatio: real("calmar_ratio").default(0),
  recoveryFactor: real("recovery_factor").default(0),
  
  // Buy and Hold Comparison
  botBnhRatio: real("bot_bnh_ratio").default(0), // Bot performance vs Buy & Hold
  bnhReturn: real("bnh_return").default(0), // Buy & Hold return for comparison
  
  // Portfolio Metrics
  totalInvested: real("total_invested").default(0), // Total capital allocated
  currentValue: real("current_value").default(0), // Current portfolio value
  returnPercentage: real("return_percentage").default(0), // Overall return %
  
  // Trading Activity
  avgTradesPerDay: real("avg_trades_per_day").default(0),
  avgHoldTime: real("avg_hold_time").default(0), // Average position hold time in hours
  
  // Data Period
  periodStart: timestamp("period_start").notNull(),
  periodEnd: timestamp("period_end").notNull(),
  dataPoints: integer("data_points").default(0), // Number of trades in this period
  
  // Metadata
  calculatedAt: timestamp("calculated_at").defaultNow(),
  dataSource: text("data_source").default("exchange"), // exchange, simulation, backtest
  isValid: boolean("is_valid").default(true), // Flag for data quality
  notes: text("notes"), // Additional context or comments
});

// Trade Execution Snapshots - captures complete exchange data for each trade
export const tradeExecutionSnapshots = pgTable("trade_execution_snapshots", {
  id: serial("id").primaryKey(),
  botId: integer("bot_id").notNull(),
  userId: integer("user_id").notNull(),
  signalId: text("signal_id").notNull(),
  
  // Trade Details
  exchange: text("exchange").notNull(),
  tradingPair: text("trading_pair").notNull(),
  action: text("action").notNull(), // buy, sell, close
  orderId: text("order_id"),
  
  // Execution Data
  executedPrice: real("executed_price"),
  executedQuantity: real("executed_quantity"),
  executionTime: integer("execution_time"), // milliseconds
  
  // Financial Data
  tradeValue: real("trade_value"), // Total value of trade
  fees: json("fees").$type<{
    trading?: number;
    funding?: number;
    total?: number;
    currency?: string;
  }>(),
  
  // Profit/Loss Analysis
  realizedPnl: real("realized_pnl"), // Actual profit/loss from this trade
  unrealizedPnl: real("unrealized_pnl"), // Unrealized P&L at time of trade
  
  // Complete Balance Snapshot (before and after trade)
  preTradeBalance: json("pre_trade_balance").$type<{
    total: Record<string, number>;
    free: Record<string, number>;
    used: Record<string, number>;
  }>(),
  
  postTradeBalance: json("post_trade_balance").$type<{
    total: Record<string, number>;
    free: Record<string, number>;
    used: Record<string, number>;
  }>(),
  
  // Portfolio Impact
  portfolioValueBefore: real("portfolio_value_before"),
  portfolioValueAfter: real("portfolio_value_after"),
  portfolioAllocationPercent: real("portfolio_allocation_percent"),
  
  // Exchange Response Data (complete raw data)
  exchangeResponse: json("exchange_response").$type<any>(), // Full exchange API response
  
  // Metadata
  timestamp: timestamp("timestamp").defaultNow(),
  processingTime: integer("processing_time"), // How long the entire process took
  
  // Error tracking
  hasErrors: boolean("has_errors").default(false),
  errorDetails: text("error_details"),
});

// Bot Performance Snapshots for current/latest metrics (for quick access)
export const botPerformanceSnapshots = pgTable("bot_performance_snapshots", {
  id: serial("id").primaryKey(),
  botId: integer("bot_id").notNull().unique(), // One snapshot per bot
  userId: integer("user_id").notNull(),
  
  // Current Performance (matches history structure for consistency)
  totalNetProfit: real("total_net_profit").default(0),
  totalTrades: integer("total_trades").default(0),
  winningTrades: integer("winning_trades").default(0),
  losingTrades: integer("losing_trades").default(0),
  winRate: real("win_rate").default(0),
  
  grossProfit: real("gross_profit").default(0),
  grossLoss: real("gross_loss").default(0),
  profitFactor: real("profit_factor").default(0),
  averageWin: real("average_win").default(0),
  averageLoss: real("average_loss").default(0),
  largestWin: real("largest_win").default(0),
  largestLoss: real("largest_loss").default(0),
  
  maxDrawdown: real("max_drawdown").default(0),
  maxDrawdownAmount: real("max_drawdown_amount").default(0),
  currentDrawdown: real("current_drawdown").default(0),
  
  sharpeRatio: real("sharpe_ratio").default(0),
  sortinoRatio: real("sortino_ratio").default(0),
  calmarRatio: real("calmar_ratio").default(0),
  recoveryFactor: real("recovery_factor").default(0),
  
  botBnhRatio: real("bot_bnh_ratio").default(0),
  bnhReturn: real("bnh_return").default(0),
  
  totalInvested: real("total_invested").default(0),
  currentValue: real("current_value").default(0),
  returnPercentage: real("return_percentage").default(0),
  
  avgTradesPerDay: real("avg_trades_per_day").default(0),
  avgHoldTime: real("avg_hold_time").default(0),
  
  // Snapshot Metadata
  lastUpdated: timestamp("last_updated").defaultNow(),
  dataSource: text("data_source").default("exchange"),
  isValid: boolean("is_valid").default(true),
  lastTradeAt: timestamp("last_trade_at"), // When the last trade occurred
  activeSince: timestamp("active_since"), // When bot started trading
});

// Webhook Events table for comprehensive webhook tracking and debugging
export const webhookEvents = pgTable("webhook_events", {
  id: serial("id").primaryKey(),
  webhookId: text("webhook_id").notNull().unique(),
  source: text("source").notNull(), // 'tradingview', 'easybot', 'coinbase', etc.
  endpoint: text("endpoint").notNull(), // Which webhook endpoint received it
  method: text("method").notNull(), // 'POST', 'GET'
  headers: json("headers").$type<Record<string, string>>(),
  body: json("body").$type<any>(),
  rawPayload: text("raw_payload"), // Raw text for debugging
  
  // Processing status
  status: text("status").notNull().default("received"), // received, processing, success, failed
  processedAt: timestamp("processed_at"),
  errorMessage: text("error_message"),
  retryCount: integer("retry_count").default(0),
  
  // Associated data
  botId: integer("bot_id"),
  userId: integer("user_id"),
  signalId: text("signal_id"), // Links to tradingSignals table
  
  // Timing metrics
  receivedAt: timestamp("received_at").defaultNow(),
  processingTimeMs: integer("processing_time_ms"),
  responseCode: integer("response_code"),
  
  // IP and security
  sourceIp: text("source_ip"),
  userAgent: text("user_agent"),
  validated: boolean("validated").default(false),
  
  // Webhook validation
  signatureValid: boolean("signature_valid").default(false),
  authTokenValid: boolean("auth_token_valid").default(false),
});

// Insert schema for webhook events
export const insertWebhookEventSchema = createInsertSchema(webhookEvents).pick({
  webhookId: true,
  source: true,
  endpoint: true,
  method: true,
  headers: true,
  body: true,
  rawPayload: true,
  status: true,
  errorMessage: true,
  botId: true,
  userId: true,
  signalId: true,
  processingTimeMs: true,
  responseCode: true,
  sourceIp: true,
  userAgent: true,
  validated: true,
  signatureValid: true,
  authTokenValid: true,
});

export type InsertWebhookEvent = z.infer<typeof insertWebhookEventSchema>;

// Billing History schema and types
export const insertBillingHistorySchema = createInsertSchema(billingHistory).pick({
  userId: true,
  stripePaymentIntentId: true,
  stripeInvoiceId: true,
  stripeSubscriptionId: true,
  stripeChargeId: true,
  amount: true,
  currency: true,
  status: true,
  type: true,
  productType: true,
  productId: true,
  membershipTier: true,
  billingPeriodStart: true,
  billingPeriodEnd: true,
  paymentMethod: true,
  last4: true,
  brand: true,
  description: true,
  receipt_url: true,
  paidAt: true,
  failedAt: true,
  refundedAt: true,
  failureCode: true,
  failureMessage: true,
  refundAmount: true,
  refundReason: true,
  stripeMetadata: true,
});

export type BillingHistory = typeof billingHistory.$inferSelect;
export type InsertBillingHistory = z.infer<typeof insertBillingHistorySchema>;

// Define trading signals table for persistent storage with enhanced security
export const tradingSignals = pgTable("trading_signals", {
  id: text("id").primaryKey(), // Using string ID to match the format we already use
  createdAt: timestamp("created_at").defaultNow().notNull(),
  botId: integer("bot_id").notNull(),
  userId: integer("user_id").notNull(), // Track which user the signal belongs to
  signalHash: text("signal_hash").notNull(), // Hash for duplicate detection
  processedBy: text("processed_by"), // Which server/process handled this signal
  source: text("source").notNull(), // 'tradingview', 'easybot', 'test'
  pair: text("pair").notNull(),
  action: text("action").notNull(), // 'buy', 'sell'
  price: doublePrecision("price").notNull(),
  quantity: doublePrecision("quantity"),
  expires: timestamp("expires"),
  status: text("status").notNull().default("pending"), // 'pending', 'executed', 'expired', 'canceled'
  executedAt: timestamp("executed_at"),
  profitLoss: doublePrecision("profit_loss"),
  message: text("message"),
  botName: text("bot_name"), // Store the original bot name from webhook
  strategy: text("strategy"),
  interval: text("interval"),
  
  // Performance metrics
  webhookReceived: boolean("webhook_received").default(false),
  webhookReceivedAt: timestamp("webhook_received_at"),
  webhookProcessingTime: integer("webhook_processing_time"),
  signalProcessed: boolean("signal_processed").default(false),
  signalProcessedAt: timestamp("signal_processed_at"),
  signalProcessingTime: integer("signal_processing_time"),
  apiSignalSent: boolean("api_signal_sent").default(false),
  apiSignalSentAt: timestamp("api_signal_sent_at"),
  apiSignalTime: integer("api_signal_time"),
  exchangeOrderId: text("exchange_order_id"),
  exchangeName: text("exchange_name"),
  exchangeConfirmed: boolean("exchange_confirmed").default(false),
  exchangeConfirmedAt: timestamp("exchange_confirmed_at"),
  exchangeResponseTime: integer("exchange_response_time"),
  timeToSend: integer("time_to_send"),
  timeToExecute: integer("time_to_execute"),
  timeToComplete: integer("time_to_complete"),
  accountBalance: doublePrecision("account_balance"),
  errorMessage: text("error_message"),
});

// User bot activations (favorites) stored persistently
export const userBotActivations = pgTable("user_bot_activations", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  botId: integer("bot_id").notNull(),
  activatedAt: timestamp("activated_at").defaultNow(),
  active: boolean("active").default(true),
});

// Define insert schema for user bot activations
export const insertUserBotActivationSchema = createInsertSchema(userBotActivations).pick({
  userId: true,
  botId: true,
  active: true,
});

// Type for insert operations
export type InsertUserBotActivation = z.infer<typeof insertUserBotActivationSchema>;

// Type for select operations
export type UserBotActivation = typeof userBotActivations.$inferSelect;

// Support message table for user-admin communication
export const supportMessages = pgTable("support_messages", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  isRead: boolean("is_read").default(false),
  adminResponse: text("admin_response"),
  responseUserId: integer("response_user_id"),
  createdAt: timestamp("created_at").defaultNow(),
  respondedAt: timestamp("responded_at"),
  status: text("status").default("open"), // open, in-progress, closed
});

// Support message schema
export const insertSupportMessageSchema = createInsertSchema(supportMessages).pick({
  userId: true,
  subject: true,
  message: true,
});

export type InsertSupportMessage = z.infer<typeof insertSupportMessageSchema>;
export type SupportMessage = typeof supportMessages.$inferSelect;

// Portfolio snapshots for tracking balance history
export const portfolioSnapshots = pgTable("portfolio_snapshots", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  exchange: text("exchange").notNull(),
  totalValueUsd: doublePrecision("total_value_usd").notNull(),
  assets: json("assets").$type<{
    [symbol: string]: {
      amount: number;
      valueUsd: number;
      price: number;
    };
  }>().notNull(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
});

// Performance tracking table
export const portfolioPerformance = pgTable("portfolio_performance", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  date: timestamp("date").notNull(),
  totalValueUsd: doublePrecision("total_value_usd").notNull(),
  dailyChangeUsd: doublePrecision("daily_change_usd").notNull(),
  dailyChangePercent: doublePrecision("daily_change_percent").notNull(),
  botPerformanceUsd: doublePrecision("bot_performance_usd").default(0),
  benchmarkValueUsd: doublePrecision("benchmark_value_usd"), // Buy and hold baseline
});

export type PortfolioSnapshot = typeof portfolioSnapshots.$inferSelect;
export type PortfolioPerformance = typeof portfolioPerformance.$inferSelect;

// Multi-Exchange Trading System

// Supported exchanges registry
export const exchanges = pgTable("exchanges", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(), // coinbase, kraken, bitstamp, gemini
  displayName: text("display_name").notNull(), // "Coinbase Advanced", "Kraken", "Bitstamp", "Gemini"
  apiVersion: text("api_version").notNull(), // "v3", "v1"
  baseUrl: text("base_url").notNull(),
  websocketUrl: text("websocket_url"),
  active: boolean("active").default(true),
  
  // Exchange capabilities
  features: json("features").$type<{
    spot: boolean;
    futures: boolean;
    margin: boolean;
    websockets: boolean;
    orderTypes: string[]; // market, limit, stop, stop_limit
    timeInForce: string[]; // GTC, IOC, FOK
  }>().notNull(),
  
  // Rate limits and restrictions
  rateLimits: json("rate_limits").$type<{
    requests_per_minute: number;
    orders_per_minute: number;
    weight_per_minute?: number;
  }>().notNull(),
  
  // Authentication requirements
  authRequirements: json("auth_requirements").$type<{
    apiKey: boolean;
    apiSecret: boolean;
    passphrase: boolean;
    sandbox: boolean;
  }>().notNull(),
  
  // Exchange-specific configuration
  config: json("config").$type<{
    minOrderSize?: number;
    maxOrderSize?: number;
    pricePrecision?: number;
    quantityPrecision?: number;
    makerFee?: number;
    takerFee?: number;
    withdrawalFee?: number;
  }>(),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Normalized trading pairs across all exchanges
export const tradingPairs = pgTable("trading_pairs", {
  id: serial("id").primaryKey(),
  
  // Universal pair identification
  symbol: text("symbol").notNull().unique(), // BTC/USDT, ETH/USD
  baseAsset: text("base_asset").notNull(), // BTC, ETH
  quoteAsset: text("quote_asset").notNull(), // USDT, USD
  
  // Market information
  category: text("category").notNull().default("spot"), // spot, futures, margin
  status: text("status").notNull().default("active"), // active, inactive, delisted
  
  // Trading specifications
  minOrderSize: doublePrecision("min_order_size"),
  maxOrderSize: doublePrecision("max_order_size"),
  stepSize: doublePrecision("step_size"), // Minimum quantity increment
  tickSize: doublePrecision("tick_size"), // Minimum price increment
  
  // Market data
  lastPrice: doublePrecision("last_price"),
  volume24h: doublePrecision("volume_24h"),
  priceChange24h: doublePrecision("price_change_24h"),
  priceChangePercent24h: doublePrecision("price_change_percent_24h"),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Exchange-specific pair mappings
export const exchangePairs = pgTable("exchange_pairs", {
  id: serial("id").primaryKey(),
  exchangeId: integer("exchange_id").notNull().references(() => exchanges.id),
  tradingPairId: integer("trading_pair_id").notNull().references(() => tradingPairs.id),
  
  // Exchange-specific symbol format
  exchangeSymbol: text("exchange_symbol").notNull(), // BTCUSDT, BTC-USD, btc_usd
  
  // Exchange-specific trading specs
  exchangeMinOrderSize: doublePrecision("exchange_min_order_size"),
  exchangeMaxOrderSize: doublePrecision("exchange_max_order_size"),
  exchangeStepSize: doublePrecision("exchange_step_size"),
  exchangeTickSize: doublePrecision("exchange_tick_size"),
  
  // Exchange-specific fees
  makerFee: doublePrecision("maker_fee"),
  takerFee: doublePrecision("taker_fee"),
  
  // Trading status on this exchange
  tradingEnabled: boolean("trading_enabled").default(true),
  
  // Last sync information
  lastSyncAt: timestamp("last_sync_at"),
  syncStatus: text("sync_status").default("pending"), // pending, synced, error
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Order execution tracking
export const orderExecutions = pgTable("order_executions", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  
  // Order identification
  orderId: text("order_id").notNull(), // Internal order ID
  exchangeOrderId: text("exchange_order_id"), // Exchange-provided order ID
  clientOrderId: text("client_order_id"), // Client-provided order ID
  
  // Trading details
  exchangeId: integer("exchange_id").notNull().references(() => exchanges.id),
  tradingPairId: integer("trading_pair_id").notNull().references(() => tradingPairs.id),
  botId: integer("bot_id").references(() => bots.id),
  userId: integer("user_id").notNull().references(() => users.id),
  
  // Order specifications
  side: text("side").notNull(), // buy, sell
  type: text("type").notNull(), // market, limit, stop, stop_limit
  timeInForce: text("time_in_force").default("GTC"), // GTC, IOC, FOK
  
  // Quantities and prices
  quantity: doublePrecision("quantity").notNull(),
  price: doublePrecision("price"), // null for market orders
  stopPrice: doublePrecision("stop_price"), // for stop orders
  filledQuantity: doublePrecision("filled_quantity").default(0),
  averagePrice: doublePrecision("average_price"),
  
  // Order status and lifecycle
  status: text("status").notNull().default("pending"), // pending, open, filled, cancelled, rejected, expired
  
  // Timing information
  createdAt: timestamp("created_at").defaultNow(),
  submittedAt: timestamp("submitted_at"),
  acknowledgedAt: timestamp("acknowledged_at"),
  filledAt: timestamp("filled_at"),
  cancelledAt: timestamp("cancelled_at"),
  
  // Execution metrics
  executionTime: integer("execution_time"), // milliseconds from submission to acknowledgment
  fillTime: integer("fill_time"), // milliseconds from acknowledgment to fill
  
  // Financial information
  grossAmount: doublePrecision("gross_amount"), // quantity * price
  fees: doublePrecision("fees"),
  netAmount: doublePrecision("net_amount"), // gross_amount - fees
  
  // Error handling
  errorCode: text("error_code"),
  errorMessage: text("error_message"),
  retryCount: integer("retry_count").default(0),
  
  // Metadata
  metadata: json("metadata").$type<{
    signalId?: string;
    strategy?: string;
    confidence?: number;
    exchangeMetadata?: any;
  }>(),
});

// Real-time market data cache
export const marketData = pgTable("market_data", {
  id: serial("id").primaryKey(),
  exchangeId: integer("exchange_id").notNull().references(() => exchanges.id),
  tradingPairId: integer("trading_pair_id").notNull().references(() => tradingPairs.id),
  
  // OHLCV data
  timestamp: timestamp("timestamp").notNull(),
  timeframe: text("timeframe").notNull(), // 1m, 5m, 15m, 1h, 4h, 1d
  open: doublePrecision("open").notNull(),
  high: doublePrecision("high").notNull(),
  low: doublePrecision("low").notNull(),
  close: doublePrecision("close").notNull(),
  volume: doublePrecision("volume").notNull(),
  
  // Market metrics
  trades: integer("trades"), // number of trades in period
  buyVolume: doublePrecision("buy_volume"),
  sellVolume: doublePrecision("sell_volume"),
  
  // Data quality
  source: text("source").notNull(), // websocket, rest_api, third_party
  isComplete: boolean("is_complete").default(true),
  
  createdAt: timestamp("created_at").defaultNow(),
});

// Exchange connection status and health
export const exchangeConnections = pgTable("exchange_connections", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  exchangeId: integer("exchange_id").notNull().references(() => exchanges.id),
  
  // Connection credentials (encrypted)
  apiKey: text("api_key").notNull(),
  apiSecret: text("api_secret").notNull(),
  passphrase: text("passphrase"),
  
  // Connection settings
  sandbox: boolean("sandbox").default(false),
  testConnection: boolean("test_connection").default(true),
  
  // Connection status
  status: text("status").notNull().default("inactive"), // active, inactive, error, testing
  lastConnectedAt: timestamp("last_connected_at"),
  lastErrorAt: timestamp("last_error_at"),
  errorMessage: text("error_message"),
  connectionAttempts: integer("connection_attempts").default(0),
  
  // Performance metrics
  avgResponseTime: integer("avg_response_time"), // milliseconds
  successRate: doublePrecision("success_rate"), // percentage of successful requests
  lastHealthCheck: timestamp("last_health_check"),
  
  // Rate limiting status
  rateLimitRemaining: integer("rate_limit_remaining"),
  rateLimitReset: timestamp("rate_limit_reset"),
  
  // Permissions and capabilities
  permissions: json("permissions").$type<{
    read: boolean;
    trade: boolean;
    withdraw: boolean;
    margin: boolean;
    futures: boolean;
  }>(),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Insert schemas for multi-exchange system
export const insertExchangeSchema = createInsertSchema(exchanges).pick({
  name: true,
  displayName: true,
  apiVersion: true,
  baseUrl: true,
  websocketUrl: true,
  active: true,
  features: true,
  rateLimits: true,
  authRequirements: true,
  config: true,
});

export const insertTradingPairSchema = createInsertSchema(tradingPairs).pick({
  symbol: true,
  baseAsset: true,
  quoteAsset: true,
  category: true,
  status: true,
  minOrderSize: true,
  maxOrderSize: true,
  stepSize: true,
  tickSize: true,
  lastPrice: true,
  volume24h: true,
  priceChange24h: true,
  priceChangePercent24h: true,
});

export const insertExchangePairSchema = createInsertSchema(exchangePairs).pick({
  exchangeId: true,
  tradingPairId: true,
  exchangeSymbol: true,
  exchangeMinOrderSize: true,
  exchangeMaxOrderSize: true,
  exchangeStepSize: true,
  exchangeTickSize: true,
  makerFee: true,
  takerFee: true,
  tradingEnabled: true,
});

export const insertOrderExecutionSchema = createInsertSchema(orderExecutions).pick({
  orderId: true,
  exchangeOrderId: true,
  clientOrderId: true,
  exchangeId: true,
  tradingPairId: true,
  botId: true,
  userId: true,
  side: true,
  type: true,
  timeInForce: true,
  quantity: true,
  price: true,
  stopPrice: true,
  metadata: true,
});

export const insertMarketDataSchema = createInsertSchema(marketData).pick({
  exchangeId: true,
  tradingPairId: true,
  timestamp: true,
  timeframe: true,
  open: true,
  high: true,
  low: true,
  close: true,
  volume: true,
  trades: true,
  buyVolume: true,
  sellVolume: true,
  source: true,
  isComplete: true,
});

export const insertExchangeConnectionSchema = createInsertSchema(exchangeConnections).pick({
  userId: true,
  exchangeId: true,
  apiKey: true,
  apiSecret: true,
  passphrase: true,
  sandbox: true,
  testConnection: true,
});

// Types for multi-exchange system
export type Exchange = typeof exchanges.$inferSelect;
export type TradingPair = typeof tradingPairs.$inferSelect;
export type ExchangePair = typeof exchangePairs.$inferSelect;
export type OrderExecution = typeof orderExecutions.$inferSelect;
export type MarketData = typeof marketData.$inferSelect;
export type ExchangeConnection = typeof exchangeConnections.$inferSelect;

export type InsertExchange = z.infer<typeof insertExchangeSchema>;
export type InsertTradingPair = z.infer<typeof insertTradingPairSchema>;
export type InsertExchangePair = z.infer<typeof insertExchangePairSchema>;
export type InsertOrderExecution = z.infer<typeof insertOrderExecutionSchema>;
export type InsertMarketData = z.infer<typeof insertMarketDataSchema>;
export type InsertExchangeConnection = z.infer<typeof insertExchangeConnectionSchema>;

// Permanent NDA signature audit table - survives user account deletion for legal compliance
export const ndaSignatureAudit = pgTable("nda_signature_audit", {
  id: serial("id").primaryKey(),
  // Use UUID for anonymized tracking after user deletion
  signatureId: text("signature_id").notNull().unique(), // UUID generated on creation
  // User information at time of signature (preserved for legal compliance)
  userId: integer("user_id").notNull(), // Reference to user at time of signing
  userEmail: text("user_email").notNull(), // Email at time of signing
  username: text("username"), // Username at time of signing
  // NDA details
  ndaVersion: text("nda_version").notNull(), // Version of NDA accepted
  acceptanceTimestamp: timestamp("acceptance_timestamp").notNull(), // When NDA was accepted
  // Technical metadata for legal validation
  ipAddress: text("ip_address"), // IP address of signer
  userAgent: text("user_agent"), // Browser/device info
  sessionId: text("session_id"), // Session ID at time of signing
  // Tamper-proof audit fields
  createdAt: timestamp("created_at").defaultNow().notNull(),
  // Legal compliance flags
  isDeleted: boolean("is_deleted").default(false).notNull(), // Mark as deleted but preserve record
  deletionReason: text("deletion_reason"), // Reason for marking as deleted
  deletedAt: timestamp("deleted_at"), // When marked as deleted
  // Cryptographic integrity (future enhancement)
  signatureHash: text("signature_hash"), // Hash of signature data for integrity verification
});

// Schema for inserting NDA signature audit records
export const insertNdaSignatureAuditSchema = createInsertSchema(ndaSignatureAudit).pick({
  signatureId: true,
  userId: true,
  userEmail: true,
  username: true,
  ndaVersion: true,
  acceptanceTimestamp: true,
  ipAddress: true,
  userAgent: true,
  sessionId: true,
  signatureHash: true,
});

export type InsertNdaSignatureAudit = z.infer<typeof insertNdaSignatureAuditSchema>;
export type NdaSignatureAudit = typeof ndaSignatureAudit.$inferSelect;

export const membershipDetails = {
  [membershipTiers.FREE]: {
    name: "Free",
    signalsPerDay: 5,
    price: 0,
    maxBots: 0, // Free users cannot copy any bots without a paid subscription
    maxTradesPerDay: 0,
    maxExchangeConnections: 0,
    stripeProductId: null,
    stripePriceId: null,
  },
  [membershipTiers.SIMPLE]: {
    name: "Botli Simple",
    signalsPerDay: 100, // Unlimited signals for bot operation
    price: 29,
    maxBots: 1,
    maxTradesPerDay: 100, // 100 trades per day per bot
    maxExchangeConnections: 1, // One exchange connection per bot
    stripeProductId: "prod_SX9JvrNygVjxhW",
    stripePriceId: "price_1Rc6kqLgK2UVXVW7cZTumVwF",
  },
  [membershipTiers.BADASS]: {
    name: "Botli Bad ASS",
    signalsPerDay: 200, // Unlimited signals for bot operation
    price: 59,
    maxBots: 2,
    maxTradesPerDay: 200, // 100 trades per day per bot (2 bots × 100)
    maxExchangeConnections: 2, // One exchange connection per bot
    stripeProductId: "prod_SX9LYpDcPQWCJF",
    stripePriceId: "price_1Rcxq9LgK2UVXVW78EP3sbZZ",
  },
  [membershipTiers.LEGEND]: {
    name: "Botli Legend",
    signalsPerDay: 500, // Unlimited signals for bot operation
    price: 129,
    maxBots: 5,
    maxTradesPerDay: 500, // 100 trades per day per bot (5 bots × 100)
    maxExchangeConnections: 5, // One exchange connection per bot
    stripeProductId: "prod_SX9MnZ3dDmllV6",
    stripePriceId: "price_1Rcxq9LgK2UVXVW745CUIBCd",
  },
};

// TradingView Connect special tier configuration
export const tradingViewConnectDetails = {
  name: "TradingView Connect",
  signalsPerDay: 1000,
  price: 99,
  maxBots: 50,
  stripeProductId: "prod_SX9P6fwvtQyFeI",
  stripePriceId: "price_1Rc6kqLgK2UVXVW7chp3cmgf",
};

// Insert schemas for performance tables
export const insertBotPerformanceHistorySchema = createInsertSchema(botPerformanceHistory).pick({
  botId: true,
  userId: true,
  totalNetProfit: true,
  totalTrades: true,
  winningTrades: true,
  losingTrades: true,
  winRate: true,
  grossProfit: true,
  grossLoss: true,
  profitFactor: true,
  averageWin: true,
  averageLoss: true,
  largestWin: true,
  largestLoss: true,
  maxDrawdown: true,
  maxDrawdownAmount: true,
  currentDrawdown: true,
  sharpeRatio: true,
  sortinoRatio: true,
  calmarRatio: true,
  recoveryFactor: true,
  botBnhRatio: true,
  bnhReturn: true,
  totalInvested: true,
  currentValue: true,
  returnPercentage: true,
  avgTradesPerDay: true,
  avgHoldTime: true,
  periodStart: true,
  periodEnd: true,
  dataPoints: true,
  dataSource: true,
  isValid: true,
  notes: true,
});

export const insertBotPerformanceSnapshotSchema = createInsertSchema(botPerformanceSnapshots).pick({
  botId: true,
  userId: true,
  totalNetProfit: true,
  totalTrades: true,
  winningTrades: true,
  losingTrades: true,
  winRate: true,
  grossProfit: true,
  grossLoss: true,
  profitFactor: true,
  averageWin: true,
  averageLoss: true,
  largestWin: true,
  largestLoss: true,
  maxDrawdown: true,
  maxDrawdownAmount: true,
  currentDrawdown: true,
  sharpeRatio: true,
  sortinoRatio: true,
  calmarRatio: true,
  recoveryFactor: true,
  botBnhRatio: true,
  bnhReturn: true,
  totalInvested: true,
  currentValue: true,
  returnPercentage: true,
  avgTradesPerDay: true,
  avgHoldTime: true,
  dataSource: true,
  isValid: true,
  lastTradeAt: true,
  activeSince: true,
});

export type BotPerformanceHistory = typeof botPerformanceHistory.$inferSelect;
export type BotPerformanceSnapshot = typeof botPerformanceSnapshots.$inferSelect;
export type InsertBotPerformanceHistory = z.infer<typeof insertBotPerformanceHistorySchema>;
export type InsertBotPerformanceSnapshot = z.infer<typeof insertBotPerformanceSnapshotSchema>;

// Security tables for persistent security data after Redis removal
export const sessionSecurity = pgTable("session_security", {
  id: serial("id").primaryKey(),
  sessionId: text("session_id").notNull().unique(),
  userId: integer("user_id").notNull(),
  
  // Client fingerprinting
  ipAddress: text("ip_address").notNull(),
  userAgent: text("user_agent"),
  acceptLanguage: text("accept_language"),
  acceptEncoding: text("accept_encoding"),
  fingerprint: text("fingerprint").notNull(),
  
  // Security tracking
  suspiciousActivityCount: integer("suspicious_activity_count").default(0),
  lastActivity: timestamp("last_activity").defaultNow(),
  tokenRotationDue: timestamp("token_rotation_due"),
  lastRotation: timestamp("last_rotation").defaultNow(),
  maxConcurrentSessions: integer("max_concurrent_sessions").default(3),
  
  createdAt: timestamp("created_at").defaultNow(),
  expiresAt: timestamp("expires_at"),
});

export const paymentSecurity = pgTable("payment_security", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  email: text("email").notNull(),
  
  // Device fingerprinting
  deviceHash: text("device_hash").notNull(),
  ipAddress: text("ip_address").notNull(),
  userAgent: text("user_agent"),
  acceptLanguage: text("accept_language"),
  screenResolution: text("screen_resolution"),
  timezone: text("timezone"),
  
  // Fraud tracking
  chargebackCount: integer("chargeback_count").default(0),
  refundCount: integer("refund_count").default(0),
  refundAmount: integer("refund_amount").default(0), // in cents
  lastChargeback: timestamp("last_chargeback"),
  lastRefund: timestamp("last_refund"),
  riskScore: integer("risk_score").default(0),
  status: text("status").default("safe"), // safe, warning, blocked
  blockedReason: text("blocked_reason"),
  trialAbuse: boolean("trial_abuse").default(false),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const trialAttempts = pgTable("trial_attempts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  email: text("email").notNull(),
  ipAddress: text("ip_address").notNull(),
  deviceHash: text("device_hash").notNull(),
  blocked: boolean("blocked").default(false),
  reason: text("reason"),
  
  createdAt: timestamp("created_at").defaultNow(),
});

export const securityEvents = pgTable("security_events", {
  id: serial("id").primaryKey(),
  eventType: text("event_type").notNull(), // session_hijack, payment_fraud, rate_limit, etc.
  severity: text("severity").notNull(), // INFO, WARNING, CRITICAL
  userId: integer("user_id"),
  sessionId: text("session_id"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  description: text("description").notNull(),
  metadata: json("metadata"), // Additional event data
  
  createdAt: timestamp("created_at").defaultNow(),
});

// Insert schemas for security tables
export const insertSessionSecuritySchema = createInsertSchema(sessionSecurity).pick({
  sessionId: true,
  userId: true,
  ipAddress: true,
  userAgent: true,
  acceptLanguage: true,
  acceptEncoding: true,
  fingerprint: true,
  suspiciousActivityCount: true,
  tokenRotationDue: true,
  maxConcurrentSessions: true,
  expiresAt: true,
});

export const insertPaymentSecuritySchema = createInsertSchema(paymentSecurity).pick({
  userId: true,
  email: true,
  deviceHash: true,
  ipAddress: true,
  userAgent: true,
  acceptLanguage: true,
  screenResolution: true,
  timezone: true,
  chargebackCount: true,
  refundCount: true,
  refundAmount: true,
  lastChargeback: true,
  lastRefund: true,
  riskScore: true,
  status: true,
  blockedReason: true,
  trialAbuse: true,
});

export const insertTrialAttemptSchema = createInsertSchema(trialAttempts).pick({
  userId: true,
  email: true,
  ipAddress: true,
  deviceHash: true,
  blocked: true,
  reason: true,
});

export const insertSecurityEventSchema = createInsertSchema(securityEvents).pick({
  eventType: true,
  severity: true,
  userId: true,
  sessionId: true,
  ipAddress: true,
  userAgent: true,
  description: true,
  metadata: true,
});

// Security table types
export type SessionSecurity = typeof sessionSecurity.$inferSelect;
export type PaymentSecurity = typeof paymentSecurity.$inferSelect;
export type TrialAttempt = typeof trialAttempts.$inferSelect;
export type SecurityEvent = typeof securityEvents.$inferSelect;

export type InsertSessionSecurity = z.infer<typeof insertSessionSecuritySchema>;
export type InsertPaymentSecurity = z.infer<typeof insertPaymentSecuritySchema>;
export type InsertTrialAttempt = z.infer<typeof insertTrialAttemptSchema>;
export type InsertSecurityEvent = z.infer<typeof insertSecurityEventSchema>;