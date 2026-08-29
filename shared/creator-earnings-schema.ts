import { pgTable, serial, integer, decimal, text, timestamp, boolean, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { z } from "zod";

// Creator earnings tracking table
export const creatorEarnings = pgTable("creator_earnings", {
  id: serial("id").primaryKey(),
  creatorId: integer("creator_id").notNull(), // references users.id
  botId: integer("bot_id").notNull(), // references bots.id
  subscriptionId: text("subscription_id"), // Stripe subscription ID
  monthYear: text("month_year").notNull(), // Format: "2025-06"
  totalRevenue: decimal("total_revenue", { precision: 10, scale: 2 }).default("0.00"), // Total subscription revenue
  creatorShare: decimal("creator_share", { precision: 10, scale: 2 }).default("0.00"), // 80% of revenue
  platformFee: decimal("platform_fee", { precision: 10, scale: 2 }).default("0.00"), // 20% of revenue
  subscriberCount: integer("subscriber_count").default(0),
  status: text("status").default("pending"), // pending, processed, paid
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Monthly payout records table
export const payoutRecords = pgTable("payout_records", {
  id: serial("id").primaryKey(),
  creatorId: integer("creator_id").notNull(),
  monthYear: text("month_year").notNull(),
  totalEarnings: decimal("total_earnings", { precision: 10, scale: 2 }).notNull(),
  payoutAmount: decimal("payout_amount", { precision: 10, scale: 2 }).notNull(), // After fees
  processingFee: decimal("processing_fee", { precision: 10, scale: 2 }).default("0.00"),
  paymentMethod: text("payment_method"), // paypal, stripe_express, bank_transfer
  paymentId: text("payment_id"), // External payment ID
  status: text("status").default("pending"), // pending, processing, completed, failed
  payoutDate: timestamp("payout_date"),
  failureReason: text("failure_reason"),
  metadata: jsonb("metadata"), // Additional payment details
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Bot subscription tracking
export const botSubscriptions = pgTable("bot_subscriptions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(), // subscriber
  botId: integer("bot_id").notNull(),
  creatorId: integer("creator_id").notNull(),
  stripeSubscriptionId: text("stripe_subscription_id").unique(),
  subscriptionTier: text("subscription_tier").default("basic"), // basic, premium
  monthlyAmount: decimal("monthly_amount", { precision: 10, scale: 2 }).notNull(),
  creatorShare: decimal("creator_share", { precision: 10, scale: 2 }).notNull(), // 80%
  status: text("status").default("active"), // active, canceled, paused
  startDate: timestamp("start_date").defaultNow(),
  endDate: timestamp("end_date"),
  lastBillingDate: timestamp("last_billing_date"),
  nextBillingDate: timestamp("next_billing_date"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Zod schemas
export const insertCreatorEarningsSchema = createInsertSchema(creatorEarnings);
export const selectCreatorEarningsSchema = createSelectSchema(creatorEarnings);
export const insertPayoutRecordSchema = createInsertSchema(payoutRecords);
export const selectPayoutRecordSchema = createSelectSchema(payoutRecords);
export const insertBotSubscriptionSchema = createInsertSchema(botSubscriptions);
export const selectBotSubscriptionSchema = createSelectSchema(botSubscriptions);

// TypeScript types
// Creator Stripe Connect accounts table
export const creatorStripeAccounts = pgTable("creator_stripe_accounts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique(), // references users.id
  stripeAccountId: text("stripe_account_id").notNull().unique(),
  email: text("email").notNull(),
  chargesEnabled: boolean("charges_enabled").default(false),
  payoutsEnabled: boolean("payouts_enabled").default(false),
  detailsSubmitted: boolean("details_submitted").default(false),
  status: text("status").default("pending"), // pending, verified, restricted, failed
  metadata: jsonb("metadata"), // Additional Stripe account data
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertCreatorStripeAccountSchema = createInsertSchema(creatorStripeAccounts);
export const selectCreatorStripeAccountSchema = createSelectSchema(creatorStripeAccounts);

export type CreatorEarnings = z.infer<typeof selectCreatorEarningsSchema>;
export type InsertCreatorEarnings = z.infer<typeof insertCreatorEarningsSchema>;
export type PayoutRecord = z.infer<typeof selectPayoutRecordSchema>;
export type InsertPayoutRecord = z.infer<typeof insertPayoutRecordSchema>;
export type BotSubscription = z.infer<typeof selectBotSubscriptionSchema>;
export type InsertBotSubscription = z.infer<typeof insertBotSubscriptionSchema>;
export type CreatorStripeAccount = z.infer<typeof selectCreatorStripeAccountSchema>;
export type InsertCreatorStripeAccount = z.infer<typeof insertCreatorStripeAccountSchema>;