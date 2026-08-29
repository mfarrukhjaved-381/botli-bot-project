import createMemoryStore from "memorystore";
import session from "express-session";
import { User, InsertUser, Bot, InsertBot, BotSubscription, InsertBotSubscription, ExchangeCredentials, InsertExchangeCredentials, TradingSignal, SupportMessage, InsertSupportMessage, TradingSignalQueue, InsertTradingSignalQueue, BillingHistory, InsertBillingHistory, BotPerformanceHistory, BotPerformanceSnapshot, InsertBotPerformanceHistory, InsertBotPerformanceSnapshot, NdaSignatureAudit, InsertNdaSignatureAudit, WebhookLibrary, InsertWebhookLibrary, UserBotActivation } from "@shared/schema";
import { randomBytes, scrypt } from "crypto";
import { db } from "./db";
import { users, bots, botSubscriptions, exchangeCredentials, userActionLogs, tradingSignals, supportMessages, tradingSignalsQueue, twoFactorVerificationTokens, webhookEvents, billingHistory, botPerformanceHistory, botPerformanceSnapshots, ndaSignatureAudit, webhookLibrary, userBotActivations } from "@shared/schema";
import { eq, and, sql, desc, inArray } from "drizzle-orm";
import connectPg from "connect-pg-simple";
import { pool } from "./db";
import { getCachedUser, setCachedUser, invalidateUserCache } from "./utils/user-cache";

const MemoryStore = createMemoryStore(session);
const PostgresSessionStore = connectPg(session);

export interface IStorage {
  // User related methods
  getUser(id: number): Promise<User | undefined>;
  getUserById(id: number): Promise<User | undefined>; // Alias for getUser
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  createUserWithRole(user: InsertUser & { role?: string; isAdmin?: boolean; emailVerified?: boolean }): Promise<User>;
  updateUser(id: number, update: Partial<User>): Promise<User>;
  
  // NDA signature audit methods - permanent records that survive user deletion
  createNdaSignatureAudit(audit: any): Promise<any>;
  getNdaSignatureAudits(): Promise<any[]>;
  getNdaSignatureAuditBySignatureId(signatureId: string): Promise<any | undefined>;
  markNdaAuditAsDeleted(signatureId: string, reason: string): Promise<void>;
  generateResetToken(email: string): Promise<string | null>;
  getUserByResetToken(token: string): Promise<User | undefined>;
  resetPassword(token: string, newPassword: string): Promise<boolean>;
  applyDiscountCode(userId: number, code: string): Promise<boolean>;
  getAllUsers(includeDeleted?: boolean): Promise<User[]>; // Get all users for admin panel
  deleteUser(userId: number, adminId: number, reason?: string): Promise<boolean>; // Soft delete a user
  permanentlyDeleteUser(userId: number, adminId: number, reason?: string): Promise<boolean>; // Hard delete a user
  blockUser(userId: number, adminId: number, reason: string): Promise<boolean>; // Block a user
  unblockUser(userId: number): Promise<boolean>; // Unblock a user
  getUserActionLogs(): Promise<any[]>; // Get logs of user actions (delete/block)
  validateUserPassword(email: string, password: string): Promise<boolean>; // Validate user password
  
  // Stripe payment related methods
  updateUserStripeInfo(userId: number, stripeInfo: { stripeCustomerId?: string, stripeSubscriptionId?: string }): Promise<boolean>;
  updateStripeCustomerId(userId: number, stripeCustomerId: string): Promise<User>;
  findUserByStripeCustomerId(customerId: string): Promise<User | null>;
  findUserByStripeSubscriptionId(subscriptionId: string): Promise<User | null>;
  updateUserMembership(userId: number, data: {
    membershipTier?: string;
    membershipExpiry?: Date;
    membershipStatus?: string;
  }): Promise<boolean>;
  
  // Email verification methods
  generateEmailVerificationToken(email: string): Promise<string | null>;
  verifyEmail(token: string): Promise<boolean>;
  getUserByVerificationToken(token: string): Promise<User | undefined>;
  clearExpiredVerificationTokens(): Promise<{ count: number }>;
  getUserByVerificationTokenIgnoringExpiry(token: string): Promise<User | undefined>;

  // Bot related methods
  createBot(userId: number, bot: InsertBot): Promise<Bot>;
  getBots(userId: number): Promise<Bot[]>;
  getBot(id: number): Promise<Bot | undefined>;
  updateBot(id: number, update: Partial<Bot>): Promise<Bot>;
  deleteBot(id: number): Promise<boolean>;
  getBotByWebhookKey(webhookKey: string): Promise<Bot | undefined>;
  getBotByApiKey(apiKey: string): Promise<Bot | undefined>;
  getPublishedBots(): Promise<Bot[]>;
  getAllBots(): Promise<Bot[]>; // Get all bots for admin
  getActiveBots(userId: number): Promise<Bot[]>; // Get user's active bots
  getAllActiveBots(): Promise<Bot[]>; // Get all active bots
  updateBotStatus(id: number, active: boolean): Promise<void>;
  updateBotPublicationStatus(id: number, isPublished: boolean): Promise<void>;
  
  // Support message methods
  createSupportMessage(message: InsertSupportMessage): Promise<SupportMessage>;
  getUserSupportMessages(userId: number): Promise<SupportMessage[]>;
  getAllSupportMessages(): Promise<SupportMessage[]>;
  updateSupportMessage(id: number, update: Partial<SupportMessage>): Promise<SupportMessage>;
  
  // Bot creator earnings methods
  updateBotCreatorEarnings(botId: number, amount: number): Promise<void>;
  getBotCreatorEarnings(userId: number): Promise<number>;
  
  // Bot subscription related methods
  subscribeToBotPlan(subscription: InsertBotSubscription): Promise<BotSubscription>;
  getUserBotSubscriptions(userId: number): Promise<BotSubscription[]>;
  getBotSubscribers(botId: number): Promise<BotSubscription[]>;
  cancelBotSubscription(userId: number, botId: number): Promise<void>;

  // Exchange credentials related methods
  saveExchangeCredentials(userId: number, credentials: InsertExchangeCredentials): Promise<ExchangeCredentials>;
  getExchangeCredentials(userId: number, exchange: string): Promise<ExchangeCredentials | undefined>;
  getUserExchangeCredentials(userId: number): Promise<ExchangeCredentials[]>;
  getAllExchangeCredentials(userId?: number): Promise<ExchangeCredentials[]>;
  updateExchangeCredentials(id: number, credentials: Partial<ExchangeCredentials>): Promise<ExchangeCredentials>;
  deleteExchangeCredentials(id: number): Promise<void>;
  
  // User bot activations (favorites) methods
  activateBot(userId: number, botId: number): Promise<any>;
  deactivateBot(userId: number, botId: number): Promise<void>;
  getUserActivatedBots(userId: number): Promise<any[]>;
  isUserBotActivated(userId: number, botId: number): Promise<boolean>;
  
  // Trading signals methods
  createTradingSignal(signal: Partial<TradingSignal>): Promise<TradingSignal>;
  saveTradingSignal(signal: Partial<TradingSignal>): Promise<TradingSignal>;
  updateTradingSignal(id: string, update: Partial<TradingSignal>): Promise<TradingSignal>;
  getTradingSignal(id: string): Promise<TradingSignal | undefined>;
  getTradingSignals(userId: number, limit?: number): Promise<TradingSignal[]>;
  getBotTradingSignals(botId: number, limit?: number): Promise<TradingSignal[]>;
  deleteTradingSignal(id: string): Promise<void>;
  
  // Trading signals queue methods
  enqueueTradingSignal(queueItem: InsertTradingSignalQueue): Promise<TradingSignalQueue>;
  getNextQueuedSignal(): Promise<TradingSignalQueue | undefined>;
  lockQueuedSignal(id: number, lockId: string): Promise<boolean>;
  updateQueuedSignalStatus(id: number, status: string, resultSignalId?: string, errorMessage?: string): Promise<TradingSignalQueue>;
  getPendingQueueItems(limit?: number): Promise<TradingSignalQueue[]>;
  cleanupProcessedQueueItems(olderThanHours?: number): Promise<number>;
  
  // Webhook events methods
  createWebhookEvent(webhookData: any): Promise<any>;
  getWebhookEvents(filters?: { userId?: number; botId?: number; status?: string; limit?: number }): Promise<any[]>;
  getWebhookReliabilityStats(userId: number, botId?: number): Promise<{ successRate: number; avgProcessingTime: number; totalEvents: number }>;
  getSignalDeliveryStatus(signalId: string): Promise<{ delivered: boolean; processingTime?: number; errorMessage?: string }>;
  getUserWebhookStats(userId: number): Promise<{ successfulDeliveries: number; failedDeliveries: number; avgProcessingTime: number }>;

  // Webhook Library methods (admin-only)
  getAllWebhookLibraryEntries(): Promise<WebhookLibrary[]>;
  getWebhookLibraryEntry(id: number): Promise<WebhookLibrary | null>;
  createWebhookLibraryEntry(entry: InsertWebhookLibrary, createdBy: number): Promise<WebhookLibrary>;
  updateWebhookLibraryEntry(id: number, updates: Partial<InsertWebhookLibrary>): Promise<WebhookLibrary | null>;
  deleteWebhookLibraryEntry(id: number): Promise<void>;
  updateWebhookLibraryLastUsed(id: number): Promise<void>;
  
  // Billing history methods
  createBillingRecord(billingData: InsertBillingHistory): Promise<BillingHistory>;
  getUserBillingHistory(userId: number, limit?: number): Promise<BillingHistory[]>;
  getBillingRecordByStripePaymentIntent(paymentIntentId: string): Promise<BillingHistory | undefined>;
  getBillingRecordByStripeInvoice(invoiceId: string): Promise<BillingHistory | undefined>;
  updateBillingRecord(id: number, update: Partial<BillingHistory>): Promise<BillingHistory>;
  getBillingStats(userId: number): Promise<{ totalSpent: number; totalTransactions: number; lastPayment?: Date }>;
  
  // Bot performance tracking methods
  getBotPerformanceSnapshot(botId: number, userId: number): Promise<any>;
  updateBotPerformanceSnapshot(botId: number, userId: number, performanceData: any): Promise<any>;
  getBotPerformanceHistory(botId: number, userId: number, limit?: number): Promise<any[]>;
  addBotPerformanceHistoryEntry(botId: number, userId: number, performanceData: any): Promise<any>;
  getBotPerformanceTrends(botId: number, userId: number, days?: number): Promise<any>;
  
  // Session storage
  sessionStore: session.Store;
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private bots: Map<number, Bot>;
  private botSubscriptions: Map<number, BotSubscription>;
  private exchangeCredentials: Map<number, ExchangeCredentials>;
  private supportMessages: Map<number, SupportMessage>;
  private tradingSignalsQueue: Map<number, any>;
  private userBotActivations: Map<number, any>;
  private tradingSignals: Map<string, any>;
  private userActionLogs: Array<{
    id: number;
    userId: number;
    actionType: string;
    reason?: string;
    adminId: number;
    actionDate: Date;
    additionalData?: {
      email?: string;
      phone?: string;
      username?: string;
      membershipTier?: string;
      signupDate?: string;
    };
  }>;
  private currentUserId: number;
  private currentBotId: number;
  private currentBotSubscriptionId: number;
  private currentExchangeCredentialsId: number;
  private currentActionLogId: number;
  private currentSupportMessageId: number;
  private currentQueueId: number;
  private currentSequenceId: number;
  private currentActivationId: number;
  sessionStore: session.Store;
  
  // Hash password method for user authentication - removed duplicate

  constructor() {
    this.users = new Map();
    this.bots = new Map();
    this.botSubscriptions = new Map();
    this.exchangeCredentials = new Map();
    this.supportMessages = new Map();
    this.tradingSignalsQueue = new Map();
    this.userBotActivations = new Map();
    this.tradingSignals = new Map();
    this.userActionLogs = [];
    this.currentUserId = 1;
    this.currentBotId = 1;
    this.currentBotSubscriptionId = 1;
    this.currentExchangeCredentialsId = 1;
    this.currentActionLogId = 1;
    this.currentSupportMessageId = 1;
    this.currentQueueId = 1;
    this.currentSequenceId = 1;
    this.currentActivationId = 1;
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000, // 24 hours
    });
    
    // Create admin user on startup
    this.createAdminUser();
    
    // Log info about existing bots
    console.log("=== Bot Information ===");
    console.log(`Total bots in system: ${this.bots.size}`);
    if (this.bots.size > 0) {
      console.log("Removing all existing bots...");
      this.bots.clear();
      console.log("All bots removed successfully");
    }
    console.log("======================");
  }
  
  /**
   * Creates an admin user with predefined credentials
   * This ensures the admin account is always available
   */
  private async createAdminUser() {
    try {
      // Hash the password using the same algorithm as in auth.ts
      const salt = randomBytes(16).toString("hex");
      // Use environment variable for admin password - required in production
      const adminPassword = process.env.ADMIN_PASSWORD;
      if (!adminPassword) {
        console.warn('ADMIN_PASSWORD environment variable not set - admin creation skipped');
        return;
      }
      const adminHashedPassword = await this.hashPassword(adminPassword);
      
      // Get admin email from environment variable - required in production
      const adminEmail = process.env.ADMIN_EMAIL;
      if (!adminEmail) {
        console.warn('ADMIN_EMAIL environment variable not set - admin creation skipped');
        return;
      }
      
      // Check for admin users with different account formats
      const existingAdmins = [...this.users.values()].filter(
        (user) => 
          // Check all possible admin user formats
          (user.username === adminEmail && user.email === adminEmail) ||
          (user.username === "SilentStoic" && user.email === adminEmail) ||
          user.isAdmin === true
      );
      
      if (existingAdmins.length > 0) {
        console.log(`Found ${existingAdmins.length} admin users, updating their properties`);
        
        // Update all admin users to ensure consistency
        for (const admin of existingAdmins) {
          console.log(`Updating admin user: ${admin.username} (${admin.email})`);
          
          // Update the admin user to ensure special properties are set correctly
          const updatedAdmin: User = {
            ...admin,
            isAdmin: true, // Make sure isAdmin is set to true
            role: "admin", // Set role to admin
            forcedLogout: false, // Reset any forced logout flag
            membershipTier: "admin", // Set to admin tier
            membershipExpiry: new Date(2099, 11, 31), // Far future expiry
            password: adminHashedPassword, // Ensure password is correct
            emailVerified: true // Admin emails are always verified
          };
          
          // Save the updated admin user
          this.users.set(admin.id, updatedAdmin);
        }
        
        // If we didn't find a specific admin user format, create it
        if (!existingAdmins.some(user => user.username === "SilentStoic")) {
          console.log('Creating SilentStoic admin user');
          // Create the admin user with predefined credentials
          const adminUser: User = {
            id: this.currentUserId++, // Get next available ID
            username: "SilentStoic",
            email: process.env.ADMIN_EMAIL,
            password: adminHashedPassword,
            phone: null,
            membershipTier: "admin", // Admin tier
            membershipExpiry: new Date(2099, 11, 31), // Far future expiry
            membershipStatus: "active",
            signalsUsedToday: 0,
            signalsResetAt: new Date(),
            isAdmin: true,
            role: "admin", // Set role to admin
            twoFactorEnabled: false,
            twoFactorMethod: null,
            twoFactorSecret: null,
            twoFASetupCode: null,
            isDeleted: false,
            isBlocked: false,
            blockReason: null,
            lastLogin: new Date(),
            twoFASetupMethod: null,
            emailVerified: true,
            emailVerificationToken: null,
            emailVerificationExpiry: null,
            deletedAt: null,
            blockedAt: null,
            agreedToTerms: true,
            termsAgreedAt: new Date(),
            termsVersion: "1.0",
            emailNotifications: false,
            smsNotifications: false,
            forcedLogout: false, // Admin doesn't need forced logout
            resetToken: null,
            resetTokenExpiry: null,
            discountCode: null,
            stripeCustomerId: null,
            stripeSubscriptionId: null
          };
          
          // Save admin user
          this.users.set(adminUser.id, adminUser);
        }
        
        return;
      }
      
      // If no admin users found, create them from scratch
      
      // Create the admin user with predefined credentials
      const adminUser: User = {
        id: 1, // Ensure it's the first user (ID 1)
        username: "SilentStoic",
        email: process.env.ADMIN_EMAIL,
        password: adminHashedPassword,
        phone: null,
        membershipTier: "admin", // Admin tier
        membershipExpiry: new Date(2099, 11, 31), // Far future expiry
        membershipStatus: "active",
        signalsUsedToday: 0,
        signalsResetAt: new Date(),
        isAdmin: true,
        role: "admin", // Set role to admin
        twoFactorEnabled: false,
        twoFactorMethod: null,
        twoFactorSecret: null,
        twoFASetupCode: null,
        isDeleted: false,
        isBlocked: false,
        blockReason: null,
        lastLogin: new Date(),
        twoFASetupMethod: null,
        emailVerified: true,
        emailVerificationToken: null,
        emailVerificationExpiry: null,
        deletedAt: null,
        blockedAt: null,
        agreedToTerms: true,
        termsAgreedAt: new Date(),
        termsVersion: "1.0",
        emailNotifications: false,
        smsNotifications: false,
        forcedLogout: false, // Admin doesn't need forced logout
        resetToken: null,
        resetTokenExpiry: null,
        discountCode: null,
        stripeCustomerId: null,
        stripeSubscriptionId: null
      };
      
      // Save admin user
      this.users.set(adminUser.id, adminUser);
      this.currentUserId = 2; // Make sure next user gets ID 2
      
      console.log('Admin user created successfully');
    } catch (error) {
      console.error('Failed to create admin user:', error);
    }
  }
  
  /**
   * Hash a password with a generated salt
   */
  private async hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16).toString("hex");
    
    return new Promise((resolve, reject) => {
      scrypt(password, salt, 64, (err, derivedKey) => {
        if (err) reject(err);
        resolve(`${derivedKey.toString("hex")}.${salt}`);
      });
    });
  }
  
  /**
   * Verify a password against a hash
   */
  private async verifyPassword(password: string, hash: string): Promise<boolean> {
    try {
      // Validate hash format
      if (!hash || !hash.includes('.')) {
        console.error('Invalid password hash format:', hash ? hash.substring(0, 10) + '...' : 'undefined');
        return false;
      }
      
      const [key, salt] = hash.split('.');
      
      if (!key || !salt) {
        console.error('Missing key or salt in password hash');
        return false;
      }
      
      return new Promise((resolve, reject) => {
        try {
          scrypt(password, salt, 64, (err, derivedKey) => {
            if (err) {
              console.error('Error in scrypt verification:', err);
              resolve(false);
              return;
            }
            resolve(key === derivedKey.toString('hex'));
          });
        } catch (innerError) {
          console.error('Caught error in scrypt execution:', innerError);
          resolve(false);
        }
      });
    } catch (error) {
      console.error('Error verifying password:', error);
      return false;
    }
  }
  
  /**
   * Validate user password
   */
  async validateUserPassword(email: string, password: string): Promise<boolean> {
    try {
      const user = await this.getUserByEmail(email);
      if (!user) return false;
      
      return this.verifyPassword(password, user.password);
    } catch (error) {
      console.error('Error validating user password:', error);
      return false;
    }
  }

  // Generate unique keys for bot webhooks and API keys
  private generateUniqueKey(): string {
    return randomBytes(16).toString('hex');
  }


    
  /**
   * Soft delete a user
   */
  async softDeleteUser(userId: number, adminId: number, reason?: string): Promise<boolean> {
    try {
      // Get the user to delete
      const user = await this.getUser(userId);
      if (!user) return false;
      
      // Don't allow deleting admin users
      if (user.isAdmin || user.role === 'admin') {
        return false;
      }
      
      // Update the user with soft deletion flags
      const updatedUser = {
        ...user,
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy: adminId,
        deletionReason: reason || 'Deleted by admin'
      };
      
      // Save the updated user
      this.users.set(userId, updatedUser);
      
      // Add to user action logs
      this.userActionLogs.push({
        id: this.currentActionLogId++,
        userId,
        actionType: 'delete',
        reason,
        adminId,
        actionDate: new Date(),
        additionalData: {
          email: user.email,
          username: user.username,
          membershipTier: user.membershipTier
        }
      });
      
      return true;
    } catch (error) {
      console.error('Error soft deleting user:', error);
      return false;
    }
  }
  
  // Memory-based permanentlyDeleteUser removed - using database implementation
  
  async blockUser(userId: number, adminId: number, reason: string): Promise<boolean> {
    try {
      // Get the user to block
      const user = this.users.get(userId);
      if (!user) return false;
      
      // Don't allow blocking admin users
      if (user.isAdmin || user.role === 'admin') {
        return false;
      }
      
      // Update the user with blocking flags
      const updatedUser = {
        ...user,
        isBlocked: true,
        blockReason: reason,
        blockedBy: adminId,
        blockedAt: new Date()
      };
      
      // Save the updated user
      this.users.set(userId, updatedUser);
      
      // Add to user action logs
      this.userActionLogs.push({
        id: this.currentActionLogId++,
        userId,
        actionType: 'block',
        reason,
        adminId,
        actionDate: new Date(),
        additionalData: {
          email: user.email,
          username: user.username,
          membershipTier: user.membershipTier
        }
      });
      
      return true;
    } catch (error) {
      console.error('Error blocking user:', error);
      return false;
    }
  }
  
  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.currentUserId++;
    
    // Get admin email from environment variable
    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;
    
    // Check if this user is an admin account (multiple formats supported)
    const isAdmin = 
      (insertUser.username === adminEmail && insertUser.email === adminEmail) ||
      (insertUser.username === 'SilentStoic' && insertUser.email === adminEmail) ||
      (insertUser.email === adminEmail && insertUser.password === adminPassword);
    
    const user: User = {
      id,
      username: insertUser.username,
      email: insertUser.email || null,
      password: insertUser.password,
      phone: insertUser.phone || null,
      membershipTier: isAdmin ? "admin" : insertUser.discountCode === 'FREEDEMO' ? "free" : null,
      membershipExpiry: isAdmin ? new Date(2099, 11, 31) : null, // Admin has permanent membership
      signalsUsedToday: 0,
      signalsResetAt: new Date(),
      isAdmin: isAdmin,
      role: isAdmin ? "admin" : insertUser.role || "user", // Set role based on admin status or provided role
      twoFactorEnabled: false,
      twoFactorMethod: null,
      twoFactorSecret: null,
      twoFASetupCode: null,
      twoFASetupMethod: null,
      emailVerified: isAdmin || insertUser.role === 'support' ? true : false, // Admin and support users have auto-verified emails
      emailVerificationToken: null,
      emailVerificationExpiry: null,
      emailNotifications: false,
      smsNotifications: false,
      forcedLogout: !isAdmin, // Admin doesn't need forced logout
      lastLogin: new Date(),
      resetToken: null,
      resetTokenExpiry: null,
      discountCode: insertUser.discountCode || null,
      stripeCustomerId: null,
      stripeSubscriptionId: null
    };
    
    if (isAdmin) {
      console.log(`Creating admin user: ${user.username} (${user.email})`);
    }
    
    this.users.set(id, user);
    return user;
  }
  
  
  
  async generateResetToken(email: string): Promise<string | null> {
    const user = await this.getUserByEmail(email);
    if (!user) return null;
    
    const resetToken = randomBytes(32).toString('hex');
    const resetTokenExpiry = new Date(Date.now() + 3600000); // 1 hour
    
    const updatedUser = {
      ...user,
      resetToken,
      resetTokenExpiry
    };
    
    this.users.set(user.id, updatedUser);
    return resetToken;
  }
  
  async getUserByResetToken(token: string): Promise<User | undefined> {
    return [...this.users.values()].find(
      (user) => user.resetToken === token && user.resetTokenExpiry && user.resetTokenExpiry > new Date()
    );
  }
  
  async resetPassword(token: string, newPassword: string): Promise<boolean> {
    const user = await this.getUserByResetToken(token);
    if (!user) return false;
    
    const updatedUser = {
      ...user,
      password: newPassword,
      resetToken: null,
      resetTokenExpiry: null
    };
    
    this.users.set(user.id, updatedUser);
    return true;
  }
  
  async generateEmailVerificationToken(email: string): Promise<string | null> {
    const user = await this.getUserByEmail(email);
    if (!user) return null;
    
    // Generate a verification token using the email service
    const token = require('./services/email-fixed').generateEmailVerificationToken(user.id);
    
    // Set expiry to 24 hours from now
    const now = new Date();
    const expiry = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    
    // Store token and expiry in the user record
    const updatedUser = {
      ...user,
      emailVerificationToken: token,
      emailVerificationExpiry: expiry
    };
    
    this.users.set(user.id, updatedUser);
    return token;
  }
  
  async getUserByVerificationToken(token: string): Promise<User | undefined> {
    return [...this.users.values()].find(
      (user) => user.emailVerificationToken === token && 
                user.emailVerificationExpiry && 
                user.emailVerificationExpiry > new Date()
    );
  }
  
  async verifyEmail(token: string): Promise<boolean> {
    try {
      const user = await this.getUserByVerificationToken(token);
      if (!user) return false;
      
      // Mark email as verified and clear verification data
      const updatedUser = {
        ...user,
        emailVerified: true,
        emailVerificationToken: null,
        emailVerificationExpiry: null
      };
      
      this.users.set(user.id, updatedUser);
      return true;
    } catch (error) {
      console.error('Error verifying email:', error);
      return false;
    }
  }
  
  async getUserByVerificationTokenIgnoringExpiry(token: string): Promise<User | undefined> {
    return [...this.users.values()].find(
      (user) => user.emailVerificationToken === token
    );
  }
  
  async clearExpiredVerificationTokens(): Promise<{ count: number }> {
    try {
      const now = new Date();
      console.log(`Clearing expired verification tokens as of ${now.toISOString()}`);
      
      let count = 0;
      
      // Find users with expired tokens
      for (const user of [...this.users.values()]) {
        if (user.emailVerificationToken && 
            user.emailVerificationExpiry && 
            user.emailVerificationExpiry < now) {
          
          count++;
          
          // Update user to clear expired token
          const updatedUser = {
            ...user,
            emailVerificationToken: null,
            emailVerificationExpiry: null
          };
          
          this.users.set(user.id, updatedUser);
        }
      }
      
      console.log(`Successfully cleared ${count} expired verification tokens`);
      return { count };
    } catch (error) {
      console.error('Error clearing expired verification tokens:', error);
      return { count: 0 };
    }
  }
  
  async applyDiscountCode(userId: number, code: string): Promise<boolean> {
    const user = this.users.get(userId);
    if (!user) return false;
    
    if (code === 'FREEDEMO') {
      const updatedUser = {
        ...user,
        membershipTier: 'free',
        discountCode: code,
        // Set expiry to 7 days from now
        membershipExpiry: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      };
      this.users.set(userId, updatedUser);
      return true;
    }
    
    return false;
  }

  // Bot related methods
  async createBot(userId: number, insertBot: InsertBot): Promise<Bot> {
    // Use the webhook and API keys provided by the route handler
    
    // Ensure metrics are properly initialized if not provided
    const metrics = insertBot.metrics || {
      botBnhRatio: 0,
      winRate: 0,
      totalTrades: 0,
      profitFactor: 0,
      maxDrawdown: 0,
      averageWin: 0,
      averageLoss: 0,
      profitableTrades: 0,
      consecutiveWins: 0,
      sharpeRatio: 0,
      recoveryFactor: 0,
      description: ''
    };
    
    console.log(`Creating bot with metrics: ${JSON.stringify(metrics)}`);
    
    // Insert the bot into the database - always inactive initially
    try {
      const [bot] = await db.insert(bots).values({
        ...insertBot,
        userId,
        active: false, // Always create as inactive - user must launch/copy to activate
        profitLoss: 0,
        trades: 0,
        createdAt: new Date(),
        webhookKey: insertBot.webhookKey,
        apiKey: insertBot.apiKey,
        creatorEarnings: 0,
        isPublished: insertBot.isPublished || false,
        subscriptionPrice: insertBot.subscriptionPrice || 0,
        metrics: metrics,
      }).returning();
      
      console.log('Created new bot in database with ID:', bot.id);
      
      // Also maintain in-memory cache for backward compatibility
      if (bot.id) {
        this.bots.set(bot.id, bot);
      }
    
      return bot;
    } catch (error) {
      console.error('Error creating bot with metrics:', error);
      throw error;
    }
  }

  async getBots(userId: number): Promise<Bot[]> {
    return db.select().from(bots).where(eq(bots.userId, userId));
  }

  async getBot(id: number): Promise<Bot | undefined> {
    const [bot] = await db.select().from(bots).where(eq(bots.id, id));
    return bot;
  }

  async updateBot(id: number, update: Partial<Bot>): Promise<Bot> {
    const [botToUpdate] = await db.select().from(bots).where(eq(bots.id, id));
    if (!botToUpdate) throw new Error("Bot not found");
    
    const [updatedBot] = await db.update(bots)
      .set(update)
      .where(eq(bots.id, id))
      .returning();
    
    return updatedBot;
  }

  /**
   * Soft delete a bot by marking it as deleted instead of removing it completely
   * This preserves the bot's data for potential recovery
   */
  async deleteBot(id: number, userId?: number, reason?: string): Promise<boolean> {
    try {
      console.log(`Soft deleting bot ID ${id}`);
      
      // First verify that the bot exists
      const botExists = await this.getBot(id);
      if (!botExists) {
        console.error(`Cannot delete bot ID ${id}: Bot not found`);
        return false;
      }
      
      // Log the bot details for debugging purposes
      console.log(`Soft deleting bot: ${JSON.stringify({
        id: botExists.id,
        name: botExists.name,
        userId: botExists.userId,
        isPublished: botExists.isPublished,
        hasMetrics: botExists.metrics ? true : false
      })}`);
      
      // Mark the bot as deleted
      await db.update(bots)
        .set({
          isDeleted: true,
          deletedAt: new Date(),
          deletedBy: userId || null,
          deletionReason: reason || 'User requested deletion',
          active: false, // Also deactivate the bot
        })
        .where(eq(bots.id, id));
      
      // Verify the bot was marked as deleted
      const updatedBot = await this.getBot(id);
      if (!updatedBot || !updatedBot.isDeleted) {
        console.error(`Failed to mark bot ID ${id} as deleted`);
        return false;
      }
      
      console.log(`Bot ID ${id} successfully marked as deleted`);
      return true;
    } catch (error) {
      console.error(`Unexpected error soft deleting bot ID ${id}:`, error);
      return false;
    }
  }
  
  /**
   * Permanently delete a bot and all its related data (use with caution)
   * This is a hard delete and should only be used in specific cases
   */
  async permanentlyDeleteBot(id: number): Promise<boolean> {
    try {
      console.log(`PERMANENTLY deleting bot ID ${id} and all related data`);
      
      // First verify that the bot exists
      const botExists = await this.getBot(id);
      if (!botExists) {
        console.error(`Cannot permanently delete bot ID ${id}: Bot not found`);
        return false;
      }
      
      try {
        // Use a transaction to ensure all deletions succeed or fail together
        await db.transaction(async (tx) => {
          // 1. Delete all trading signals associated with this bot
          console.log(`Deleting trading signals for bot ID ${id}`);
          await tx.delete(tradingSignals).where(eq(tradingSignals.botId, id));
          
          // 2. Delete any user bot activations for this bot
          console.log(`Deleting user activations for bot ID ${id}`);
          await tx.delete(userBotActivations).where(eq(userBotActivations.botId, id));
          
          // 3. Delete all bot subscriptions (due to foreign key constraints)
          console.log(`Deleting subscriptions for bot ID ${id}`);
          await tx.delete(botSubscriptions).where(eq(botSubscriptions.botId, id));
          
          // 4. Finally delete the bot itself
          console.log(`Permanently deleting bot record ID ${id} from database`);
          await tx.delete(bots).where(eq(bots.id, id));
        });
        
        console.log(`Bot ID ${id} permanently deleted`);
        return true;
      } catch (txError) {
        console.error(`Transaction error permanently deleting bot ID ${id}:`, txError);
        return false;
      }
    } catch (error) {
      console.error(`Unexpected error permanently deleting bot ID ${id}:`, error);
      return false;
    }
  }
  
  // Lookup bots by webhook or API key
  async getBotByWebhookKey(webhookKey: string): Promise<Bot | undefined> {
    const [bot] = await db.select().from(bots).where(eq(bots.webhookKey, webhookKey));
    return bot;
  }
  
  async getBotByApiKey(apiKey: string): Promise<Bot | undefined> {
    const [bot] = await db.select().from(bots).where(eq(bots.apiKey, apiKey));
    return bot;
  }
  
  // Get all published bots for marketplace
  async getPublishedBots(): Promise<Bot[]> {
    return db.select().from(bots).where(eq(bots.isPublished, true));
  }

  // Get inactive bots (webhook/strategy bots not yet launched)
  async getInactiveBots(userId: number): Promise<Bot[]> {
    return db.select().from(bots).where(
      and(
        eq(bots.userId, userId),
        eq(bots.active, false),
        eq(bots.isDeleted, false)
      )
    );
  }

  // Get active bots (live trading bots)
  async getActiveBots(userId: number): Promise<Bot[]> {
    return db.select().from(bots).where(
      and(
        eq(bots.userId, userId),
        eq(bots.active, true),
        eq(bots.isDeleted, false)
      )
    );
  }
  
  /**
   * Get all active bots (without userId filter)
   * Used for system-wide operations
   */
  async getAllActiveBots(): Promise<Bot[]> {
    return db.select().from(bots).where(eq(bots.active, true));
  }
  
  /**
   * Get all bots regardless of user or published status
   * Used for admin purposes
   */
  async getAllBots(): Promise<Bot[]> {
    console.log("Admin: fetching all bots");
    return db.select().from(bots);
  }
  
  // Bot creator earnings methods
  async updateBotCreatorEarnings(botId: number, amount: number): Promise<void> {
    const [bot] = await db.select().from(bots).where(eq(bots.id, botId));
    if (!bot) throw new Error("Bot not found");
    
    // Add the amount to the creator's earnings
    await db.update(bots)
      .set({
        creatorEarnings: (bot.creatorEarnings || 0) + amount
      })
      .where(eq(bots.id, botId));
  }
  
  async getBotCreatorEarnings(userId: number): Promise<number> {
    // Sum up earnings across all bots owned by this user
    const userBots = await this.getBots(userId);
    return userBots.reduce((sum, bot) => sum + (bot.creatorEarnings || 0), 0);
  }
  
  // Bot subscription related methods
  async subscribeToBotPlan(subscriptionData: InsertBotSubscription): Promise<BotSubscription> {
    const id = this.currentBotSubscriptionId++;
    
    // Default end date is 1 month from now
    const startDate = new Date();
    const endDate = new Date();
    endDate.setMonth(endDate.getMonth() + 1);
    
    const subscription: BotSubscription = {
      id,
      ...subscriptionData,
      startDate,
      endDate,
      active: true,
      lastPaymentDate: startDate
    };
    
    this.botSubscriptions.set(id, subscription);
    
    // Update bot creator earnings
    await this.updateBotCreatorEarnings(subscriptionData.botId, subscriptionData.amount);
    
    return subscription;
  }
  
  async getUserBotSubscriptions(userId: number): Promise<BotSubscription[]> {
    return [...this.botSubscriptions.values()]
      .filter(sub => sub.userId === userId && sub.active);
  }
  
  async getBotSubscribers(botId: number): Promise<BotSubscription[]> {
    return [...this.botSubscriptions.values()]
      .filter(sub => sub.botId === botId && sub.active);
  }
  
  async cancelBotSubscription(userId: number, botId: number): Promise<void> {
    const subscriptions = [...this.botSubscriptions.values()];
    const subscription = subscriptions.find(
      sub => sub.userId === userId && sub.botId === botId && sub.active
    );
    
    if (subscription) {
      const updatedSubscription = {
        ...subscription,
        active: false,
        endDate: new Date() // End immediately
      };
      this.botSubscriptions.set(subscription.id, updatedSubscription);
    }
  }

  // Exchange credentials methods
  async saveExchangeCredentials(userId: number, credentials: InsertExchangeCredentials): Promise<ExchangeCredentials> {
    // Check if credentials for this exchange already exist for this user
    const existingCredentials = [...this.exchangeCredentials.values()].find(
      cred => cred.userId === userId && cred.exchange === credentials.exchange
    );

    // If credentials exist, update them instead of creating new ones
    if (existingCredentials) {
      const updated: ExchangeCredentials = {
        ...existingCredentials,
        apiKey: credentials.apiKey,
        apiSecret: credentials.apiSecret,
        passphrase: credentials.passphrase ?? null,
        active: true,
      };
      this.exchangeCredentials.set(existingCredentials.id, updated);
      return updated;
    }

    // Otherwise create new credentials
    const id = this.currentExchangeCredentialsId++;
    const newCredentials: ExchangeCredentials = {
      id,
      userId,
      exchange: credentials.exchange,
      apiKey: credentials.apiKey,
      apiSecret: credentials.apiSecret,
      passphrase: credentials.passphrase ?? null,
      active: true,
      createdAt: new Date(),
    };
    this.exchangeCredentials.set(id, newCredentials);
    return newCredentials;
  }

  async getExchangeCredentials(userId: number, exchange: string): Promise<ExchangeCredentials | undefined> {
    return [...this.exchangeCredentials.values()].find(
      cred => cred.userId === userId && cred.exchange === exchange && cred.active
    );
  }


  async deleteExchangeCredentials(id: number): Promise<void> {
    // Instead of deleting, mark as inactive
    const credentials = this.exchangeCredentials.get(id);
    if (credentials) {
      const updated = {
        ...credentials,
        active: false,
      };
      this.exchangeCredentials.set(id, updated);
    }
  }
  
  // User management methods
  
  // Get all users for admin panel
  // Memory-based getAllUsers removed - using database implementation
  
  // Soft delete a user - doesn't actually remove from database
  async deleteUser(userId: number, adminId: number, reason?: string): Promise<boolean> {
    const user = this.users.get(userId);
    if (!user) return false;
    
    // Don't allow deleting admin users
    if (user.isAdmin) return false;
    
    // Update user with deleted flag
    const updatedUser = {
      ...user,
      isDeleted: true,
      deletedAt: new Date()
    };
    
    this.users.set(userId, updatedUser);
    
    // Log the action
    const logId = this.currentActionLogId++;
    this.userActionLogs.push({
      id: logId,
      userId,
      actionType: 'delete',
      reason: reason || 'No reason provided',
      adminId,
      actionDate: new Date(),
      additionalData: {
        email: user.email || undefined,
        username: user.username,
        membershipTier: user.membershipTier || undefined
      }
    });
    
    return true;
  }
  
  // Memory-based permanentlyDeleteUser removed - using database implementation
  
  async blockUser(userId: number, adminId: number, reason: string): Promise<boolean> {
    try {
      const user = await this.getUser(userId);
      if (!user) return false;
      
      if (user.isAdmin || user.role === 'admin') {
        return false;
      }
      
      // Update user in database
      await db.update(users)
        .set({
          isBlocked: true,
          blockReason: reason
        })
        .where(eq(users.id, userId));
      
      // Add to audit log - using database directly for now
      await db.execute(sql`
        INSERT INTO user_action_logs (user_id, action_type, reason, admin_id, action_date, additional_data)
        VALUES (${userId}, 'block', ${reason}, ${adminId}, ${new Date()}, ${JSON.stringify({
          email: user.email,
          username: user.username,
          membershipTier: user.membershipTier
        })})
      `);
      
      return true;
    } catch (error) {
      console.error('Error blocking user:', error);
      return false;
    }
  }

  async unblockUser(userId: number): Promise<boolean> {
    try {
      const user = await this.getUser(userId);
      if (!user) return false;
      
      // Update user in database
      await db.update(users)
        .set({
          isBlocked: false,
          blockReason: null
        })
        .where(eq(users.id, userId));
      
      return true;
    } catch (error) {
      console.error('Error unblocking user:', error);
      return false;
    }
  }
  
  async createSupportMessage(message: InsertSupportMessage): Promise<SupportMessage> {
    const id = this.currentSupportMessageId++;
    
    const supportMessage: SupportMessage = {
      id,
      userId: message.userId,
      subject: message.subject,
      message: message.message,
      status: 'open',
      createdAt: new Date(),
      isRead: false,
      adminResponse: null,
      responseUserId: null,
      respondedAt: null
    };
    
    this.supportMessages.set(id, supportMessage);
    return supportMessage;
  }
  
  async getUserSupportMessages(userId: number): Promise<SupportMessage[]> {
    return [...this.supportMessages.values()]
      .filter(message => message.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
  
  async getAllSupportMessages(): Promise<SupportMessage[]> {
    return [...this.supportMessages.values()]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
  
  async updateSupportMessage(id: number, update: Partial<SupportMessage>): Promise<SupportMessage> {
    const message = this.supportMessages.get(id);
    if (!message) throw new Error("Support message not found");
    
    const updatedMessage = { 
      ...message, 
      ...update,
      updatedAt: new Date()
    };
    
    this.supportMessages.set(id, updatedMessage);
    return updatedMessage;
  }

  // Trading signals methods
  async saveTradingSignal(signal: Partial<TradingSignal>): Promise<TradingSignal> {
    // Generate unique ID if not provided
    if (!signal.id) {
      signal.id = randomBytes(16).toString('hex');
    }
    
    // Set default values if not provided
    if (!signal.createdAt) {
      signal.createdAt = new Date();
    }
    
    if (!signal.status) {
      signal.status = 'pending';
    }
    
    // Create the trading signal
    const tradingSignal: TradingSignal = {
      id: signal.id,
      createdAt: signal.createdAt,
      botId: signal.botId || 0, 
      userId: signal.userId || 0,
      source: signal.source || 'easybot',
      pair: signal.pair || '',
      action: signal.action || 'buy',
      price: signal.price || 0,
      quantity: signal.quantity || null,
      expires: signal.expires || null,
      status: signal.status || 'pending',
      executedAt: signal.executedAt || null,
      profitLoss: signal.profitLoss || null,
      message: signal.message || null,
      strategy: signal.strategy || null,
      interval: signal.interval || null,
      webhookReceived: signal.webhookReceived || false,
      webhookReceivedAt: signal.webhookReceivedAt || null,
      webhookProcessingTime: signal.webhookProcessingTime || null,
      signalProcessed: signal.signalProcessed || false,
      signalProcessedAt: signal.signalProcessedAt || null,
      signalProcessingTime: signal.signalProcessingTime || null,
      apiSignalSent: signal.apiSignalSent || false,
      apiSignalSentAt: signal.apiSignalSentAt || null,
      apiSignalTime: signal.apiSignalTime || null,
      exchangeOrderId: signal.exchangeOrderId || null,
      exchangeName: signal.exchangeName || null,
      exchangeConfirmed: signal.exchangeConfirmed || false,
      exchangeConfirmedAt: signal.exchangeConfirmedAt || null,
      exchangeResponseTime: signal.exchangeResponseTime || null,
      timeToSend: signal.timeToSend || null,
      timeToExecute: signal.timeToExecute || null,
      timeToComplete: signal.timeToComplete || null,
      accountBalance: signal.accountBalance || null,
      errorMessage: signal.errorMessage || null
    };
    
    // Store the signal
    this.tradingSignals.set(tradingSignal.id, tradingSignal);
    
    return tradingSignal;
  }

  async updateTradingSignal(id: string, update: Partial<TradingSignal>): Promise<TradingSignal> {
    const existingSignal = this.tradingSignals.get(id);
    if (!existingSignal) {
      throw new Error(`Trading signal with ID ${id} not found`);
    }
    
    // Update the signal
    const updatedSignal = { ...existingSignal, ...update };
    this.tradingSignals.set(id, updatedSignal);
    
    return updatedSignal;
  }

  async getTradingSignal(id: string): Promise<TradingSignal | undefined> {
    return this.tradingSignals.get(id);
  }


  async deleteTradingSignal(id: string): Promise<void> {
    this.tradingSignals.delete(id);
  }

  // Trading signals queue methods
  async enqueueTradingSignal(signal: InsertTradingSignalQueue): Promise<TradingSignalQueue> {
    const id = this.currentQueueId++;
    const sequenceId = this.currentSequenceId++;
    
    const timestamp = new Date();
    
    const queueItem: TradingSignalQueue = {
      id,
      sequenceId,
      createdAt: timestamp,
      botId: signal.botId || 0,
      userId: signal.userId || 0,
      source: signal.source || 'easybot',
      pair: signal.pair || '',
      action: signal.action || 'buy',
      price: signal.price || 0,
      quantity: signal.quantity || null,
      status: 'queued',
      priority: signal.priority || 0,
      processingStartedAt: null,
      processedAt: null,
      resultSignalId: null,
      errorMessage: null,
      payload: signal.payload || null
    };
    
    this.tradingSignalsQueue.set(id, queueItem);
    return queueItem;
  }

  async getNextQueuedSignal(): Promise<TradingSignalQueue | null> {
    // Find all 'queued' items
    const queuedItems = [...this.tradingSignalsQueue.values()]
      .filter(item => item.status === 'queued')
      // Sort by priority (high to low) then by sequenceId (low to high)
      .sort((a, b) => {
        if (a.priority !== b.priority) {
          return (b.priority || 0) - (a.priority || 0);
        }
        return a.sequenceId - b.sequenceId;
      });
    
    // Return the next item or null if queue is empty
    return queuedItems.length > 0 ? queuedItems[0] : null;
  }

  async lockQueuedSignal(id: number): Promise<TradingSignalQueue | null> {
    const signal = this.tradingSignalsQueue.get(id);
    if (!signal || signal.status !== 'queued') return null;
    
    const updatedSignal: TradingSignalQueue = {
      ...signal,
      status: 'processing',
      processingStartedAt: new Date()
    };
    
    this.tradingSignalsQueue.set(id, updatedSignal);
    return updatedSignal;
  }

  async updateQueuedSignalStatus(
    id: number, 
    status: string, 
    resultSignalId?: string, 
    errorMessage?: string
  ): Promise<TradingSignalQueue> {
    const signal = this.tradingSignalsQueue.get(id);
    if (!signal) {
      throw new Error(`Queue item with ID ${id} not found`);
    }
    
    const updatedSignal: TradingSignalQueue = {
      ...signal,
      status,
      processedAt: new Date(),
      resultSignalId: resultSignalId || signal.resultSignalId,
      errorMessage: errorMessage || signal.errorMessage
    };
    
    this.tradingSignalsQueue.set(id, updatedSignal);
    return updatedSignal;
  }

  async getPendingQueueItems(limit?: number): Promise<TradingSignalQueue[]> {
    // Get all queued or processing items
    let items = [...this.tradingSignalsQueue.values()]
      .filter(item => item.status === 'queued' || item.status === 'processing')
      .sort((a, b) => {
        // Sort by status (queued first), then by priority, then by sequenceId
        if (a.status !== b.status) {
          return a.status === 'queued' ? -1 : 1;
        }
        if (a.priority !== b.priority) {
          return (b.priority || 0) - (a.priority || 0);
        }
        return a.sequenceId - b.sequenceId;
      });
    
    // Apply limit if specified
    if (limit && limit > 0) {
      items = items.slice(0, limit);
    }
    
    return items;
  }

  async cleanupProcessedQueueItems(olderThanHours: number = 24): Promise<number> {
    // Calculate cutoff date
    const cutoffDate = new Date();
    cutoffDate.setHours(cutoffDate.getHours() - olderThanHours);
    
    // Find completed or failed items older than cutoff date
    const itemsToDelete: number[] = [];
    
    for (const [id, item] of [...this.tradingSignalsQueue.entries()]) {
      if (
        (item.status === 'completed' || item.status === 'failed') &&
        item.processedAt && 
        item.processedAt < cutoffDate
      ) {
        itemsToDelete.push(id);
      }
    }
    
    // Delete the old items
    for (const id of itemsToDelete) {
      this.tradingSignalsQueue.delete(id);
    }
    
    return itemsToDelete.length;
  }

  // User Bot Activations methods
  async activateBot(userId: number, botId: number): Promise<UserBotActivation> {
    // Check if this activation already exists
    const existingActivation = [...this.userBotActivations.values()].find(
      (activation) => activation.userId === userId && activation.botId === botId
    );
    
    if (existingActivation) {
      // If it exists but is inactive, reactivate it
      if (!existingActivation.active) {
        const updatedActivation = {
          ...existingActivation,
          active: true,
          activatedAt: new Date()
        };
        this.userBotActivations.set(existingActivation.id, updatedActivation);
        return updatedActivation;
      }
      // If it's already active, just return it
      return existingActivation;
    }
    
    // Create a new activation
    const id = this.currentActivationId++;
    const activation: UserBotActivation = {
      id,
      userId,
      botId,
      activatedAt: new Date(),
      active: true
    };
    
    this.userBotActivations.set(id, activation);
    return activation;
  }
  
  async deactivateBot(userId: number, botId: number): Promise<void> {
    const activation = [...this.userBotActivations.values()].find(
      (a) => a.userId === userId && a.botId === botId && a.active
    );
    
    if (activation) {
      const updatedActivation = {
        ...activation,
        active: false
      };
      this.userBotActivations.set(activation.id, updatedActivation);
    }
  }
  
  async getUserActivatedBots(userId: number): Promise<UserBotActivation[]> {
    return [...this.userBotActivations.values()]
      .filter(activation => activation.userId === userId && activation.active)
      .sort((a, b) => b.activatedAt.getTime() - a.activatedAt.getTime());
  }
  
  async isUserBotActivated(userId: number, botId: number): Promise<boolean> {
    const activation = [...this.userBotActivations.values()].find(
      (a) => a.userId === userId && a.botId === botId && a.active
    );
    return !!activation;
  }

  // Webhook Library methods (admin-only) - MemStorage placeholder implementations
  async getAllWebhookLibraryEntries(): Promise<WebhookLibrary[]> {
    // MemStorage doesn't persist webhook library - return empty array
    return [];
  }

  async getWebhookLibraryEntry(id: number): Promise<WebhookLibrary | null> {
    // MemStorage doesn't persist webhook library
    return null;
  }

  async createWebhookLibraryEntry(entry: InsertWebhookLibrary, createdBy: number): Promise<WebhookLibrary> {
    // MemStorage doesn't persist webhook library - return mock entry
    const now = new Date().toISOString();
    return {
      id: Math.floor(Math.random() * 1000),
      botName: entry.botName,
      webhookUrl: entry.webhookUrl,
      description: entry.description || null,
      tags: entry.tags || null,
      createdBy,
      createdAt: now,
      lastUsed: null
    };
  }

  async updateWebhookLibraryEntry(id: number, updates: Partial<InsertWebhookLibrary>): Promise<WebhookLibrary | null> {
    // MemStorage doesn't persist webhook library
    return null;
  }

  async deleteWebhookLibraryEntry(id: number): Promise<void> {
    // MemStorage doesn't persist webhook library - no-op
    return;
  }

  async updateWebhookLibraryLastUsed(id: number): Promise<void> {
    // MemStorage doesn't persist webhook library - no-op
    return;
  }
}

export class DatabaseStorage implements IStorage {
  public sessionStore: session.SessionStore;

  constructor() {
    console.log("Initializing DatabaseStorage...");
    
    // Initialize the PostgreSQL session store
    this.sessionStore = new PostgresSessionStore({
      pool, 
      createTableIfMissing: true
    });
    
    // Log that we're using database for storage
    console.log("Using database for persistent storage");
    
    // Defer database operations until after initialization
    this.initializeDatabaseOperations();
  }

  private async initializeDatabaseOperations() {
    try {
      // Import the initialization function
      const { ensureDbInitialized } = await import('./db');
      await ensureDbInitialized();
      
      // Now that db is initialized, perform database operations
      await this.createAdminUser();
      await this.logBotInformation();
    } catch (error) {
      console.error("Error initializing database operations:", error);
    }
  }
  
  /**
   * Logs information about bots stored in the database
   */
  private async logBotInformation() {
    try {
      // Log database connection details for debugging AWS vs local environment
      const dbUrl = process.env.DATABASE_URL;
      const dbHost = dbUrl ? new URL(dbUrl).hostname : 'unknown';
      const isNeon = dbUrl?.includes('neon.tech') || false;
      const isRDS = dbUrl?.includes('rds.amazonaws.com') || false;
      
      console.log("=== Database Environment ===");
      console.log(`Database Host: ${dbHost}`);
      console.log(`Database Type: ${isNeon ? 'Neon' : isRDS ? 'AWS RDS' : 'Local PostgreSQL'}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`Connection URL Pattern: ${dbUrl ? dbUrl.substring(0, 30) + '...' : 'undefined'}`);
      console.log("============================");
      
      // Count the number of bots in the database
      const botCount = await db.select({ count: sql`count(*)` }).from(bots);
      const totalBots = Number(botCount[0]?.count || 0);
      
      console.log("=== Bot Information ===");
      console.log(`Total bots in database: ${totalBots}`);
      
      // If we have bots, show some details
      if (totalBots > 0) {
        const allBots = await db.select({
          id: bots.id,
          name: bots.name,
          userId: bots.userId,
          active: bots.active,
          isPublished: bots.isPublished
        }).from(bots).limit(5); // Show first 5 bots
        
        console.log("Sample Bot Details:");
        allBots.forEach((bot, index) => {
          console.log(`  ${index + 1}. ${bot.name} (ID: ${bot.id}, User: ${bot.userId}, Active: ${bot.active}, Published: ${bot.isPublished})`);
        });
        
        if (totalBots > 5) {
          console.log(`  ... and ${totalBots - 5} more bots`);
        }
      } else {
        console.log("⚠️  No bots found in database!");
        console.log("This might indicate:");
        console.log("- You're connecting to a different database than expected");
        console.log("- The bots table is empty on this environment");
        console.log("- Database schema synchronization issues");
        console.log("- Need to run database migration or data sync");
      }
      console.log("======================");
    } catch (error) {
      console.error("Error fetching bot information:", error);
      console.error("Database connection may be invalid or table may not exist");
    }
  }
  
  private hashPassword = async (password: string): Promise<string> => {
    const salt = randomBytes(16).toString("hex");
    
    return new Promise((resolve, reject) => {
      scrypt(password, salt, 64, (err, derivedKey) => {
        if (err) reject(err);
        resolve(`${derivedKey.toString("hex")}.${salt}`);
      });
    });
  }
  
  // Generate unique keys for bot webhooks and API keys
  private generateUniqueKey(): string {
    return randomBytes(16).toString('hex');
  }
  
  /**
   * Verify a password against a hash
   */
  private async verifyPassword(password: string, hash: string): Promise<boolean> {
    try {
      const [key, salt] = hash.split('.');
      
      return new Promise((resolve, reject) => {
        scrypt(password, salt, 64, (err, derivedKey) => {
          if (err) reject(err);
          resolve(key === derivedKey.toString('hex'));
        });
      });
    } catch (error) {
      console.error('Error verifying password:', error);
      return false;
    }
  }
  
  /**
   * Validate user password
   */
  async validateUserPassword(email: string, password: string): Promise<boolean> {
    try {
      const user = await this.getUserByEmail(email);
      if (!user) return false;
      
      // Verify the password using the same hashing method
      return this.verifyPassword(password, user.password);
    } catch (error) {
      console.error('Error validating user password:', error);
      return false;
    }
  }
  
  // Already defined at the top of class, so we'll remove the duplicate
  
  /**
   * Creates an admin user with predefined credentials
   * This ensures the admin account is always available
   */
  private async createAdminUser() {
    try {
      // Check if the main admin already exists (ID 1 with correct email)
      const adminEmail = process.env.ADMIN_EMAIL;
      if (!adminEmail) {
        console.warn('ADMIN_EMAIL environment variable not set - admin creation skipped');
        return;
      }
      const [existingAdmin] = await db.select().from(users).where(
        and(
          eq(users.id, 1),
          eq(users.email, adminEmail)
        )
      );
      
      if (existingAdmin) {
        console.log('Main admin user already exists, updating properties (without changing password)');
        
        // Update the admin user to ensure special properties are set correctly
        await db.update(users)
          .set({
            isAdmin: true,
            role: 'admin',
            forcedLogout: false,
            membershipTier: "legend",
            membershipExpiry: new Date(2099, 11, 31),
          })
          .where(eq(users.id, existingAdmin.id));
        
        return;
      }
      
      // Only create admin if the main admin (ID 1) doesn't exist
      // This should only happen on initial setup
      console.log('Creating main admin user (ID 1)');
      
      const adminPassword = process.env.ADMIN_PASSWORD;
      if (!adminPassword) {
        console.warn('ADMIN_PASSWORD environment variable not set - admin creation skipped');
        return;
      }
      const adminHashedPassword = await this.hashPassword(adminPassword);
      
      await db.insert(users).values({
        id: 1,
        username: "admin",
        email: adminEmail,
        password: adminHashedPassword,
        membershipTier: "legend",
        membershipExpiry: new Date(2099, 11, 31),
        signalsUsedToday: 0,
        signalsResetAt: new Date(),
        isAdmin: true,
        role: 'admin',
        emailVerified: true,
        forcedLogout: false,
        lastLogin: new Date(),
      });
      
      console.log('Main admin user created successfully');
    } catch (error) {
      console.error('Failed to create admin user:', error);
    }
  }
  
  // Helper method to create the support user


  // User caching for performance optimization
  private userCache = new Map<number, { user: User; timestamp: number }>();
  private readonly USER_CACHE_TTL = 5 * 60 * 1000; // 5 minutes cache
  
  // Clean up expired cache entries periodically
  private cleanUserCache() {
    const now = Date.now();
    for (const [id, cached] of this.userCache.entries()) {
      if ((now - cached.timestamp) > this.USER_CACHE_TTL) {
        this.userCache.delete(id);
      }
    }
  }
  
  // User related methods
  async getUser(id: number): Promise<User | undefined> {
    // Check cache first
    const cached = this.userCache.get(id);
    if (cached && (Date.now() - cached.timestamp) < this.USER_CACHE_TTL) {
      // Silent cache hit - no console spam
      return cached.user;
    }
    
    // Clean up expired entries occasionally (every ~10 requests)
    if (Math.random() < 0.1) {
      this.cleanUserCache();
    }
    
    const [user] = await db.select().from(users).where(eq(users.id, id));
    if (user) {
      // Cache the user for future requests
      this.userCache.set(id, { user, timestamp: Date.now() });
      console.log(`DatabaseStorage.getUser(${id}): Retrieved user with timezone=${user.timezone} (cached)`);
    }
    return user;
  }
  
  async getUserById(id: number): Promise<User | undefined> {
    return this.getUser(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    if (!email) return undefined;
    
    // Normalize email to lowercase for case-insensitive lookup
    const normalizedEmail = email.trim().toLowerCase();
    
    // Use case-insensitive comparison in database query
    const [user] = await db.select().from(users).where(
      sql`LOWER(${users.email}) = ${normalizedEmail}`
    );
    return user;
  }

  async createUserWithRole(userData: InsertUser & { 
    role?: string; 
    isAdmin?: boolean; 
    emailVerified?: boolean;
  }): Promise<User> {
    // Hash the password
    const hashedPassword = await this.hashPassword(userData.password);
    
    // Determine admin status
    const adminEmail = process.env.ADMIN_EMAIL;
    const isAdmin = userData.isAdmin === true || 
                    userData.role === 'admin' || 
                    userData.email === adminEmail;
    
    // Generate user ID
    const id = this.currentUserId++;
    
    // Create user with provided role and attributes
    const user: User = {
      id,
      username: userData.username,
      email: userData.email,
      password: hashedPassword,
      phone: userData.phone || null,
      membershipTier: isAdmin ? "admin" : userData.role === 'support' ? "support" : "free",
      membershipExpiry: isAdmin ? new Date(2099, 11, 31) : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year for support users
      membershipStatus: "active",
      signalsUsedToday: 0,
      signalsResetAt: new Date(),
      isAdmin: isAdmin,
      twoFactorEnabled: false,
      twoFactorSecret: null,
      preferredTwoFactorMethod: 'email',
      emailVerified: userData.emailVerified === true,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastLoginAt: null,
      role: userData.role || (isAdmin ? 'admin' : 'user'),
      agreedToTerms: true,
      settings: {
        notifications: {
          email: true,
          sms: false, 
          push: true
        },
        theme: 'light',
        timezone: 'UTC'
      },
      preferences: {},
      isDeleted: false,
      isBlocked: false,
      blockReason: null,
      verificationCode: null,
      resetToken: null,
      resetTokenExpiry: null,
      stripeCustomerId: null,
      stripeSubscriptionId: null
    };
    
    // Store the user in our maps
    this.users.set(id, user);
    this.usersByEmail.set(user.email.toLowerCase(), user);
    if (user.username) {
      this.usersByUsername.set(user.username.toLowerCase(), user);
    }
    
    console.log(`Created user with role "${userData.role}": ${user.email}`);
    
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    // Check if this is the admin email or if isAdmin is explicitly set
    const adminEmail = process.env.ADMIN_EMAIL;
    const isAdmin = insertUser.email === adminEmail || insertUser.isAdmin === true;
    
    // Check if this is a support role user
    const isSupport = insertUser.role === 'support';
    
    // Support users should be auto-verified and have admin privileges
    const autoVerify = isAdmin || isSupport || insertUser.emailVerified === true;
    
    console.log('Creating user with details:', {
      email: insertUser.email,
      isAdmin,
      isSupport: isSupport,
      role: insertUser.role,
      autoVerify
    });
    
    try {
      const [user] = await db.insert(users).values({
        username: insertUser.username,
        email: insertUser.email || null,
        password: insertUser.password,
        phone: insertUser.phone || null,
        membershipTier: isAdmin ? "free" : insertUser.discountCode === (process.env.FREE_DISCOUNT_CODE || 'FREEDEMO') ? "free" : null,
        membershipExpiry: isAdmin ? new Date(2099, 11, 31) : null,
        signalsUsedToday: 0,
        signalsResetAt: new Date(),
        // Honor explicit role setting for support users
        role: insertUser.role || null,
        // Honor explicit isAdmin setting
        isAdmin: isAdmin || isSupport,
        twoFactorEnabled: false,
        twoFactorMethod: null,
        twoFactorSecret: null,
        twoFASetupCode: null,
        twoFASetupMethod: null,
        // Auto-verify admin and support users
        emailVerified: autoVerify,
        emailVerificationToken: null,
        emailVerificationExpiry: null,
        emailNotifications: false,
        smsNotifications: false,
        forcedLogout: !isAdmin,
        lastLogin: new Date(),
        resetToken: null,
        resetTokenExpiry: null,
        discountCode: insertUser.discountCode || null,
        stripeCustomerId: null,
        stripeSubscriptionId: null
      }).returning();
      
      return user;
    } catch (error) {
      console.error('Error in createUser:', error);
      throw error;
    }
  }

  async updateUser(id: number, update: Partial<User>): Promise<User> {
    // Invalidate cache before updating
    this.userCache.delete(id);
    
    // If email is being updated, ensure username is set to match the email
    if (update.email) {
      // Get the current user first to compare
      const currentUser = await this.getUser(id);
      if (currentUser && update.email !== currentUser.email) {
        update.username = update.email;
        console.log(`Setting username to match updated email: ${update.email}`);
      }
    }
    
    const [user] = await db.update(users)
      .set(update)
      .where(eq(users.id, id))
      .returning();
    
    if (!user) throw new Error("User not found");
    
    // Invalidate cache when user is updated
    this.userCache.delete(id);
    
    return user;
  }

  // NDA signature audit methods - permanent records that survive user deletion
  async createNdaSignatureAudit(audit: InsertNdaSignatureAudit): Promise<NdaSignatureAudit> {
    try {
      const [auditRecord] = await db.insert(ndaSignatureAudit).values(audit).returning();
      console.log(`[AUDIT] NDA signature audit record created: ${auditRecord.id} for signature ID ${auditRecord.signatureId}`);
      return auditRecord;
    } catch (error) {
      console.error('Error creating NDA signature audit record:', error);
      throw error;
    }
  }

  async getNdaSignatureAudits(): Promise<NdaSignatureAudit[]> {
    try {
      return await db.select().from(ndaSignatureAudit).orderBy(desc(ndaSignatureAudit.createdAt));
    } catch (error) {
      console.error('Error retrieving NDA signature audits:', error);
      return [];
    }
  }

  async getNdaSignatureAuditBySignatureId(signatureId: string): Promise<NdaSignatureAudit | undefined> {
    try {
      const [record] = await db.select().from(ndaSignatureAudit).where(eq(ndaSignatureAudit.signatureId, signatureId));
      return record;
    } catch (error) {
      console.error('Error retrieving NDA signature audit by signature ID:', error);
      return undefined;
    }
  }

  async markNdaAuditAsDeleted(signatureId: string, reason: string): Promise<void> {
    try {
      await db.update(ndaSignatureAudit)
        .set({
          isDeleted: true,
          deletionReason: reason,
          deletedAt: new Date()
        })
        .where(eq(ndaSignatureAudit.signatureId, signatureId));
      
      console.log(`[AUDIT] NDA signature ${signatureId} marked as deleted: ${reason}`);
    } catch (error) {
      console.error('Error marking NDA audit as deleted:', error);
      throw error;
    }
  }

  async generateResetToken(email: string): Promise<string | null> {
    const user = await this.getUserByEmail(email);
    if (!user) return null;
    
    const resetToken = randomBytes(32).toString('hex');
    const resetTokenExpiry = new Date(Date.now() + 3600000); // 1 hour
    
    await db.update(users)
      .set({
        resetToken,
        resetTokenExpiry
      })
      .where(eq(users.id, user.id));
    
    return resetToken;
  }

  async getUserByResetToken(token: string): Promise<User | undefined> {
    const now = new Date();
    const [user] = await db.select()
      .from(users)
      .where(eq(users.resetToken, token));
    
    // Check the expiry in application code to avoid SQL syntax differences
    if (user && user.resetTokenExpiry && user.resetTokenExpiry > now) {
      return user;
    }
    
    return undefined;
  }

  async resetPassword(token: string, newPassword: string): Promise<boolean> {
    const user = await this.getUserByResetToken(token);
    if (!user) return false;
    
    await db.update(users)
      .set({
        password: newPassword,
        resetToken: null,
        resetTokenExpiry: null
      })
      .where(eq(users.id, user.id));
    
    return true;
  }

  // Email verification methods
  async generateEmailVerificationToken(email: string): Promise<string | null> {
    try {
      const user = await this.getUserByEmail(email);
      if (!user) return null;
      
      // Generate a verification token using the email service
      const emailService = await import('./services/email-fixed');
      const token = emailService.generateEmailVerificationToken(user.id);
      
      // Set expiry to 7 days from now (matching EMAIL_TOKEN_EXPIRY in email.ts)
      const now = new Date();
      const expiry = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days
      
      // Store token and expiry in the user record
      await db.update(users)
        .set({
          emailVerificationToken: token,
          emailVerificationExpiry: expiry
        })
        .where(eq(users.id, user.id));
      
      return token;
    } catch (error) {
      console.error("Error generating email verification token:", error);
      return null;
    }
  }
  
  async getUserByVerificationToken(token: string): Promise<User | undefined> {
    try {
      const now = new Date();
      
      const result = await db.select()
        .from(users)
        .where(
          and(
            eq(users.emailVerificationToken, token),
            sql`${users.emailVerificationExpiry} > ${now}`
          )
        )
        .limit(1);
      
      return result[0];
    } catch (error) {
      console.error("Error getting user by verification token:", error);
      return undefined;
    }
  }
  
  async getUserByVerificationTokenIgnoringExpiry(token: string): Promise<User | undefined> {
    try {
      const result = await db.select()
        .from(users)
        .where(eq(users.emailVerificationToken, token))
        .limit(1);
      
      return result[0];
    } catch (error) {
      console.error("Error getting user by verification token (ignoring expiry):", error);
      return undefined;
    }
  }
  
  async clearExpiredVerificationTokens(): Promise<{ count: number }> {
    try {
      const now = new Date();
      console.log(`Clearing expired verification tokens as of ${now.toISOString()}`);
      
      // Get count of expired tokens first (for reporting)
      const expiredUsers = await db.select({ id: users.id })
        .from(users)
        .where(
          and(
            sql`${users.emailVerificationToken} IS NOT NULL`,
            sql`${users.emailVerificationExpiry} IS NOT NULL`,
            sql`${users.emailVerificationExpiry} < ${now}`
          )
        );
      
      const expiredCount = expiredUsers.length;
      console.log(`Found ${expiredCount} expired verification tokens`);
      
      if (expiredCount > 0) {
        // Clear expired tokens
        await db.update(users)
          .set({
            emailVerificationToken: null,
            emailVerificationExpiry: null
          })
          .where(
            and(
              sql`${users.emailVerificationToken} IS NOT NULL`,
              sql`${users.emailVerificationExpiry} IS NOT NULL`,
              sql`${users.emailVerificationExpiry} < ${now}`
            )
          );
        
        console.log(`Successfully cleared ${expiredCount} expired verification tokens`);
      }
      
      return { count: expiredCount };
    } catch (error) {
      console.error("Error clearing expired verification tokens:", error);
      return { count: 0 };
    }
  }
  
  async verifyEmail(token: string): Promise<boolean> {
    try {
      const user = await this.getUserByVerificationToken(token);
      if (!user) return false;
      
      // Mark email as verified and clear verification data
      await db.update(users)
        .set({
          emailVerified: true,
          emailVerificationToken: null,
          emailVerificationExpiry: null
        })
        .where(eq(users.id, user.id));
      
      return true;
    } catch (error) {
      console.error("Error verifying email:", error);
      return false;
    }
  }

  async applyDiscountCode(userId: number, code: string): Promise<boolean> {
    const freeDiscountCode = process.env.FREE_DISCOUNT_CODE || 'FREEDEMO';
    
    if (code === freeDiscountCode) {
      await db.update(users)
        .set({
          membershipTier: 'free',
          discountCode: code,
          membershipExpiry: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        })
        .where(eq(users.id, userId));
      
      return true;
    }
    
    return false;
  }
  
  // Stripe payment related methods
  async updateUserStripeInfo(userId: number, stripeInfo: { stripeCustomerId?: string, stripeSubscriptionId?: string }): Promise<User> {
    try {
      // Get current user data
      const user = await this.getUser(userId);
      if (!user) throw new Error("User not found");
      
      console.log(`Updating Stripe info for user ${userId}:`, stripeInfo);
      
      // Prepare update data
      const updateData: any = {};
      
      if (stripeInfo.stripeCustomerId !== undefined) {
        updateData.stripeCustomerId = stripeInfo.stripeCustomerId;
      }
      
      if (stripeInfo.stripeSubscriptionId !== undefined) {
        updateData.stripeSubscriptionId = stripeInfo.stripeSubscriptionId;
        
        // If adding a subscription, update membership tier to 'paid'
        if (stripeInfo.stripeSubscriptionId) {
          updateData.membershipTier = 'paid';
          // Set expiry to 1 year from now (handled by Stripe renewal)
          updateData.membershipExpiry = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
        }
      }
      
      // Update the user with Stripe information
      const [updatedUser] = await db.update(users)
        .set(updateData)
        .where(eq(users.id, userId))
        .returning();
      
      if (!updatedUser) throw new Error("Failed to update user");
      return updatedUser;
    } catch (error) {
      console.error(`Error updating Stripe info for user ${userId}:`, error);
      throw error;
    }
  }
  
  async updateStripeCustomerId(userId: number, stripeCustomerId: string): Promise<User> {
    return this.updateUserStripeInfo(userId, { stripeCustomerId });
  }

  // Method for creating user with a specific role
  async createUserWithRole(userData: InsertUser & { 
    role?: string; 
    isAdmin?: boolean; 
    emailVerified?: boolean;
  }): Promise<User> {
    try {
      console.log('Creating user with custom role:', {
        email: userData.email,
        role: userData.role,
        isAdmin: userData.isAdmin,
        emailVerified: userData.emailVerified
      });
      
      // Check admin status
      const adminEmail = process.env.ADMIN_EMAIL;
      const isAdmin = userData.isAdmin === true || 
                     userData.role === 'admin' ||
                     userData.email === adminEmail;

      // Hash the password
      const hashedPassword = await this.hashPassword(userData.password);

      // Create user with specific role data
      const insertData = {
        username: userData.username,
        email: userData.email.toLowerCase(),
        password: hashedPassword,
        phone: userData.phone || null,
        membershipTier: isAdmin ? "admin" : userData.role === 'support' ? "support" : "free",
        membershipExpiry: isAdmin ? new Date(2099, 11, 31) : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        membershipStatus: "active",
        signalsUsedToday: 0,
        signalsResetAt: new Date(),
        isAdmin: isAdmin,
        twoFactorEnabled: false,
        twoFactorSecret: null,
        preferredTwoFactorMethod: 'email',
        emailVerified: userData.emailVerified === true || isAdmin || userData.role === 'support',
        createdAt: new Date(),
        updatedAt: new Date(),
        lastLoginAt: null,
        role: userData.role || (isAdmin ? 'admin' : 'user'),
        agreedToTerms: true,
        isDeleted: false,
        isBlocked: false,
        blockReason: null,
        verificationCode: null,
        resetToken: null,
        resetTokenExpiry: null,
        stripeCustomerId: null,
        stripeSubscriptionId: null
      };

      // Insert the user into the database
      const result = await db.insert(users).values(insertData).returning();
      
      // Get the created user
      if (result.length === 0) {
        throw new Error('Failed to create user with role - no user returned from insert operation');
      }
      
      const user = result[0];
      console.log(`Successfully created user with role "${userData.role}": ${user.email}`);
      
      return user;
    } catch (error) {
      console.error('Error in createUserWithRole:', error);
      throw error;
    }
  }

  // Bot related methods
  async createBot(userId: number, insertBot: InsertBot): Promise<Bot> {
    try {
      // Generate unique webhook and API keys for this bot
      // Add extra error handling around these key generations
      let webhookKey, apiKey;
      try {
        webhookKey = this.generateUniqueKey();
        apiKey = this.generateUniqueKey();
        
        // Verify that keys were properly generated
        if (!webhookKey || !apiKey) {
          console.error("Failed to generate webhook or API key");
          // Provide fallback keys if primary generation fails
          webhookKey = webhookKey || `backup-${Date.now()}-${Math.random().toString(36).substring(2, 10)}`;
          apiKey = apiKey || `backup-${Date.now()}-${Math.random().toString(36).substring(2, 12)}`;
        }
      } catch (keyError) {
        console.error("Error generating webhook or API key:", keyError);
        // Fallback key generation if primary method throws
        webhookKey = `fallback-${Date.now()}-${Math.random().toString(36).substring(2, 10)}`;
        apiKey = `fallback-${Date.now()}-${Math.random().toString(36).substring(2, 12)}`;
      }
      
      console.log(`Generated webhook key: ${webhookKey}`);
      
      const [bot] = await db.insert(bots).values({
        ...insertBot,
        userId,
        active: insertBot.active || false,
        profitLoss: 0,
        trades: 0,
        createdAt: new Date(),
        webhookKey,
        apiKey,
        creatorEarnings: 0,
        isPublished: insertBot.isPublished || false,
        subscriptionPrice: insertBot.subscriptionPrice || 0,
      }).returning();
      
      if (!bot) {
        throw new Error("Bot creation failed - database returned no bot");
      }
      
      // Verify the created bot has a valid webhook key
      if (!bot.webhookKey) {
        console.error("Bot created without webhook key, applying fix...");
        // If somehow the webhook key is missing, update it
        const updatedBot = await this.updateBot(bot.id, { webhookKey });
        return updatedBot;
      }
      
      return bot;
    } catch (error) {
      console.error("Error creating bot:", error);
      throw error;
    }
  }

  async getBots(userId: number): Promise<Bot[]> {
    return db.select().from(bots).where(eq(bots.userId, userId));
  }

  async getBot(id: number): Promise<Bot | undefined> {
    const [bot] = await db.select().from(bots).where(eq(bots.id, id));
    return bot;
  }

  async updateBot(id: number, update: Partial<Bot>): Promise<Bot> {
    const [bot] = await db.update(bots)
      .set(update)
      .where(eq(bots.id, id))
      .returning();
    
    if (!bot) throw new Error("Bot not found");
    return bot;
  }
  
  // Method to update a bot's publication status
  /**
   * Update a bot's status to active or inactive with protection check
   * @param id Bot ID to update
   * @param active Active status to set
   */
  async updateBotStatus(id: number, active: boolean): Promise<Bot> {
    try {
      console.log(`Setting bot ${id} active status to ${active}`);
      
      // First check if the bot is protected and we're trying to deactivate it
      if (!active) {
        const existingBot = await this.getBot(id);
        if (existingBot?.isProtected) {
          console.log(`Bot ${id} is protected, cannot deactivate`);
          // Return the existing bot without changes since it's protected
          return existingBot;
        }
      }
      
      // If deactivating, also unpublish the bot to ensure consistency
      const [updatedBot] = await db.update(bots)
        .set({ 
          active: active,
          // If deactivating, also ensure the bot is unpublished
          ...(!active ? { isPublished: false } : {})
        })
        .where(eq(bots.id, id))
        .returning();
      
      if (!updatedBot) {
        throw new Error(`Bot with ID ${id} not found`);
      }
      
      console.log(`Bot ${id} active status updated successfully`);
      return updatedBot;
    } catch (error) {
      console.error(`Error updating bot ${id} active status:`, error);
      throw error;
    }
  }

  async updateBotPublicationStatus(id: number, isPublished: boolean): Promise<Bot> {
    try {
      console.log(`Setting bot ${id} publication status to ${isPublished}`);
      
      // First check if the bot is protected and we're trying to unpublish it
      if (!isPublished) {
        const existingBot = await this.getBot(id);
        if (existingBot?.isProtected) {
          console.log(`Bot ${id} is protected, cannot unpublish`);
          // Return the existing bot without changes since it's protected
          return existingBot;
        }
      }
      
      const [updatedBot] = await db.update(bots)
        .set({ 
          isPublished: isPublished,
          // If publishing, also ensure the bot is active and protected automatically
          ...(isPublished ? { 
            active: true,
            isProtected: true  // Automatically protect published bots
          } : {})
        })
        .where(eq(bots.id, id))
        .returning();
      
      if (!updatedBot) {
        throw new Error(`Bot with ID ${id} not found`);
      }
      
      console.log(`Bot ${id} publication status updated successfully${isPublished ? ' and automatically protected' : ''}`);
      return updatedBot;
    } catch (error) {
      console.error(`Error updating bot ${id} publication status:`, error);
      throw error;
    }
  }

  async deleteBot(id: number): Promise<boolean> {
    try {
      console.log(`[SimpleDeleteBot] Starting deletion for bot ID ${id}`);
      
      // 1. Check if bot exists
      const bot = await this.getBot(id);
      if (!bot) {
        console.log(`[SimpleDeleteBot] Bot ID ${id} not found`);
        return false;
      }
      
      console.log(`[SimpleDeleteBot] Found bot to delete:`, bot.name);
      
      // 2. Delete related data one by one - no transaction (for debugging)
      console.log(`[SimpleDeleteBot] Step 1: Deleting trading signals for bot ${id}`);
      try {
        await db.delete(tradingSignals).where(eq(tradingSignals.botId, id));
        console.log(`[SimpleDeleteBot] Successfully deleted trading signals`);
      } catch (err) {
        console.error(`[SimpleDeleteBot] Error deleting trading signals:`, err);
        // Continue anyway - we want to clean up as much as possible
      }
      
      console.log(`[SimpleDeleteBot] Step 2: Deleting user bot activations for bot ${id}`);
      try {
        await db.delete(userBotActivations).where(eq(userBotActivations.botId, id));
        console.log(`[SimpleDeleteBot] Successfully deleted user bot activations`);
      } catch (err) {
        console.error(`[SimpleDeleteBot] Error deleting user bot activations:`, err);
        // Continue anyway
      }
      
      console.log(`[SimpleDeleteBot] Step 3: Deleting bot subscriptions for bot ${id}`);
      try {
        await db.delete(botSubscriptions).where(eq(botSubscriptions.botId, id));
        console.log(`[SimpleDeleteBot] Successfully deleted bot subscriptions`);
      } catch (err) {
        console.error(`[SimpleDeleteBot] Error deleting bot subscriptions:`, err);
        // Continue anyway 
      }
      
      // 3. Finally delete the bot itself
      console.log(`[SimpleDeleteBot] Step 4: Deleting the bot ${id} itself`);
      try {
        const deleteResult = await db.delete(bots).where(eq(bots.id, id));
        console.log(`[SimpleDeleteBot] Bot deletion result:`, deleteResult);
      } catch (err) {
        console.error(`[SimpleDeleteBot] Error deleting bot:`, err);
        return false;
      }
      
      // 4. Clean up in-memory cache
      console.log(`[SimpleDeleteBot] Step 5: Removing from in-memory cache`);
      this.bots.delete(id);
      
      // 5. Verify the bot was actually deleted
      console.log(`[SimpleDeleteBot] Step 6: Verifying bot was deleted`);
      const checkBot = await this.getBot(id);
      if (checkBot) {
        console.error(`[SimpleDeleteBot] Bot still exists after deletion!`);
        return false;
      }
      
      console.log(`[SimpleDeleteBot] Successfully deleted bot ${id}`);
      return true;
    } catch (error) {
      console.error(`[SimpleDeleteBot] Unhandled error deleting bot ${id}:`, error);
      return false;
    }
  }

  async getBotByWebhookKey(webhookKey: string): Promise<Bot | undefined> {
    const [bot] = await db.select().from(bots).where(eq(bots.webhookKey, webhookKey));
    return bot;
  }

  async getBotByApiKey(apiKey: string): Promise<Bot | undefined> {
    const [bot] = await db.select().from(bots).where(eq(bots.apiKey, apiKey));
    return bot;
  }
  
  // This method is implemented above, removed duplicate implementation

  async getPublishedBots(): Promise<Bot[]> {
    return db.select().from(bots).where(eq(bots.isPublished, true));
  }
  
  /**
   * Get a bot with related data count (signals, activations, subscriptions)
   * This is useful for debugging deletion issues and understanding relationships
   */
  async getBotWithRelatedData(id: number): Promise<{
    bot?: Bot,
    tradingSignalCount: number,
    activationCount: number,
    subscriptionCount: number,
    relatedData: boolean
  }> {
    try {
      const bot = await this.getBot(id);
      
      if (!bot) {
        return {
          bot: undefined,
          tradingSignalCount: 0,
          activationCount: 0,
          subscriptionCount: 0,
          relatedData: false
        };
      }
      
      // Get counts of related data
      const [signalCount] = await db
        .select({ count: count() })
        .from(tradingSignals)
        .where(eq(tradingSignals.botId, id));
        
      const [activationCount] = await db
        .select({ count: count() })
        .from(userBotActivations)
        .where(eq(userBotActivations.botId, id));
        
      const [subscriptionCount] = await db
        .select({ count: count() })
        .from(botSubscriptions)
        .where(eq(botSubscriptions.botId, id));
      
      const hasRelatedData = 
        (signalCount?.count || 0) > 0 ||
        (activationCount?.count || 0) > 0 ||
        (subscriptionCount?.count || 0) > 0;
        
      return {
        bot,
        tradingSignalCount: Number(signalCount?.count || 0),
        activationCount: Number(activationCount?.count || 0),
        subscriptionCount: Number(subscriptionCount?.count || 0),
        relatedData: hasRelatedData
      };
    } catch (error) {
      console.error(`Error getting bot with related data for ID ${id}:`, error);
      return {
        bot: undefined,
        tradingSignalCount: 0,
        activationCount: 0,
        subscriptionCount: 0,
        relatedData: false
      };
    }
  }

  // Bot creator earnings methods
  async updateBotCreatorEarnings(botId: number, amount: number): Promise<void> {
    const bot = await this.getBot(botId);
    if (!bot) throw new Error("Bot not found");
    
    await db.update(bots)
      .set({
        creatorEarnings: (bot.creatorEarnings || 0) + amount
      })
      .where(eq(bots.id, botId));
  }

  async getBotCreatorEarnings(userId: number): Promise<number> {
    const userBots = await this.getBots(userId);
    return userBots.reduce((sum, bot) => sum + (bot.creatorEarnings || 0), 0);
  }

  // Bot subscription related methods
  async subscribeToBotPlan(subscriptionData: InsertBotSubscription): Promise<BotSubscription> {
    // Default end date is 1 month from now
    const startDate = new Date();
    const endDate = new Date();
    endDate.setMonth(endDate.getMonth() + 1);
    
    const [subscription] = await db.insert(botSubscriptions).values({
      ...subscriptionData,
      startDate,
      endDate,
      active: true,
      lastPaymentDate: new Date()
    }).returning();
    
    return subscription;
  }

  async getUserBotSubscriptions(userId: number): Promise<BotSubscription[]> {
    return db.select().from(botSubscriptions).where(eq(botSubscriptions.userId, userId));
  }

  async getBotSubscribers(botId: number): Promise<BotSubscription[]> {
    return db.select().from(botSubscriptions).where(eq(botSubscriptions.botId, botId));
  }

  async cancelBotSubscription(userId: number, botId: number): Promise<void> {
    await db.delete(botSubscriptions).where(
      and(
        eq(botSubscriptions.userId, userId),
        eq(botSubscriptions.botId, botId)
      )
    );
  }

  // Exchange credentials related methods
  async saveExchangeCredentials(userId: number, credentials: InsertExchangeCredentials): Promise<ExchangeCredentials> {
    // Check if credentials for this exchange already exist
    const [existingCredentials] = await db.select()
      .from(exchangeCredentials)
      .where(
        and(
          eq(exchangeCredentials.userId, userId),
          eq(exchangeCredentials.exchange, credentials.exchange)
        )
      );
    
    if (existingCredentials) {
      // Update existing credentials
      const [updated] = await db.update(exchangeCredentials)
        .set({
          apiKey: credentials.apiKey,
          apiSecret: credentials.apiSecret,
          passphrase: credentials.passphrase,
          active: true
        })
        .where(eq(exchangeCredentials.id, existingCredentials.id))
        .returning();
      
      return updated;
    }
    
    // Create new credentials
    const [newCredentials] = await db.insert(exchangeCredentials).values({
      userId,
      exchange: credentials.exchange,
      apiKey: credentials.apiKey,
      apiSecret: credentials.apiSecret,
      passphrase: credentials.passphrase,
      active: true,
      createdAt: new Date()
    }).returning();
    
    return newCredentials;
  }

  async getExchangeCredentials(userId: number, exchange: string): Promise<ExchangeCredentials | undefined> {
    const [credentials] = await db.select()
      .from(exchangeCredentials)
      .where(
        and(
          eq(exchangeCredentials.userId, userId),
          eq(exchangeCredentials.exchange, exchange)
        )
      );
    
    return credentials;
  }

  async getUserExchangeCredentials(userId: number): Promise<ExchangeCredentials[]> {
    return db.select().from(exchangeCredentials).where(eq(exchangeCredentials.userId, userId));
  }

  async getAllExchangeCredentials(userId?: number): Promise<ExchangeCredentials[]> {
    if (userId) {
      return db.select().from(exchangeCredentials).where(eq(exchangeCredentials.userId, userId));
    }
    return db.select().from(exchangeCredentials);
  }

  async updateExchangeCredentials(id: number, credentials: Partial<ExchangeCredentials>): Promise<ExchangeCredentials> {
    const [updated] = await db.update(exchangeCredentials)
      .set(credentials)
      .where(eq(exchangeCredentials.id, id))
      .returning();
    
    return updated;
  }

  async deleteExchangeCredentials(id: number): Promise<void> {
    await db.delete(exchangeCredentials).where(eq(exchangeCredentials.id, id));
  }
  
  // User Bot Activations methods
  async activateBot(userId: number, botId: number): Promise<UserBotActivation> {
    // Check if this activation already exists
    const [existingActivation] = await db.select()
      .from(userBotActivations)
      .where(
        and(
          eq(userBotActivations.userId, userId),
          eq(userBotActivations.botId, botId)
        )
      );
    
    if (existingActivation) {
      // If it exists but is inactive, reactivate it
      if (!existingActivation.active) {
        const [updatedActivation] = await db.update(userBotActivations)
          .set({
            active: true,
            activatedAt: new Date()
          })
          .where(eq(userBotActivations.id, existingActivation.id))
          .returning();
        
        return updatedActivation;
      }
      // If it's already active, just return it
      return existingActivation;
    }
    
    // Create a new activation
    const [activation] = await db.insert(userBotActivations)
      .values({
        userId,
        botId,
        activatedAt: new Date(),
        active: true
      })
      .returning();
    
    return activation;
  }
  
  async deactivateBot(userId: number, botId: number): Promise<void> {
    console.log(`🔌 [STORAGE] Deactivating bot ${botId} for user ${userId}`);
    
    // First, deactivate the user bot activation
    await db.update(userBotActivations)
      .set({ active: false })
      .where(
        and(
          eq(userBotActivations.userId, userId),
          eq(userBotActivations.botId, botId),
          eq(userBotActivations.active, true)
        )
      );
    
    console.log(`✅ [STORAGE] User bot activation deactivated for bot ${botId}`);
    
    // Get the bot to check if it belongs to this user
    const bot = await this.getBot(botId);
    if (bot && bot.userId === userId) {
      // If this is the user's own bot, remove API credentials
      console.log(`🔑 [STORAGE] Removing API credentials from user's bot ${botId}`);
      await db.update(bots)
        .set({
          active: false,
          config: bot.config ? {
            ...bot.config,
            apiKey: null,
            apiSecret: null,
            exchange: null
          } : null
        })
        .where(eq(bots.id, botId));
      
      console.log(`✅ [STORAGE] API credentials removed from bot ${botId}`);
    } else {
      console.log(`ℹ️  [STORAGE] Bot ${botId} is marketplace bot or not owned by user - only deactivated activation`);
    }
  }
  
  async getUserActivatedBots(userId: number): Promise<UserBotActivation[]> {
    return db.select()
      .from(userBotActivations)
      .where(
        and(
          eq(userBotActivations.userId, userId),
          eq(userBotActivations.active, true)
        )
      )
      .orderBy(desc(userBotActivations.activatedAt));
  }
  
  async isUserBotActivated(userId: number, botId: number): Promise<boolean> {
    const [activation] = await db.select()
      .from(userBotActivations)
      .where(
        and(
          eq(userBotActivations.userId, userId),
          eq(userBotActivations.botId, botId),
          eq(userBotActivations.active, true)
        )
      );
    
    return !!activation;
  }
  
  // User management methods
  
  // Get all users for admin panel
  async getAllUsers(includeDeleted = false): Promise<User[]> {
    try {
      if (includeDeleted) {
        // Return all users, including deleted ones
        return db.select().from(users);
      } else {
        // Only return non-deleted users
        return db.select().from(users).where(
          sql`(${users.isDeleted} IS NULL OR ${users.isDeleted} = false)`
        );
      }
    } catch (error) {
      console.error("Error in getAllUsers:", error);
      // Return empty array in case of error to avoid breaking the application
      return [];
    }
  }
  
  // Soft delete a user - updates isDeleted flag
  async deleteUser(userId: number, adminId: number, reason?: string): Promise<boolean> {
    // Get the user to check if they're an admin
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    
    if (!user) return false;
    
    // Don't allow deleting admin users
    if (user.isAdmin) return false;
    
    // Update user with deleted flag
    await db.update(users)
      .set({
        isDeleted: true,
        deletedAt: new Date()
      })
      .where(eq(users.id, userId));
    
    // Log the action
    await db.insert(userActionLogs).values({
      userId: userId,
      actionType: 'delete',
      reason: reason || 'No reason provided',
      adminId: adminId,
      actionDate: new Date(),
      additionalData: {
        email: user.email,
        username: user.username,
        membershipTier: user.membershipTier
      }
    });
    
    return true;
  }
  
  /**
   * Permanently delete a user and all associated data
   * This operation is irreversible and removes all user data from the database
   */
  async permanentlyDeleteUser(userId: number, adminId: number, reason?: string): Promise<boolean> {
    try {
      const user = await this.getUser(userId);
      if (!user) return false;
      
      // Prevent deletion of admin users and self-deletion
      if (user.isAdmin || user.role === 'admin' || userId === adminId) return false;
      
      const userInfo = {
        email: user.email,
        username: user.username,
        membershipTier: user.membershipTier
      };
      
      const result = await db.transaction(async (tx) => {
        // Delete user's two-factor verification tokens
        await tx.delete(twoFactorVerificationTokens).where(eq(twoFactorVerificationTokens.userId, userId));
        
        // Delete user's exchange credentials
        await tx.delete(exchangeCredentials).where(eq(exchangeCredentials.userId, userId));
        
        // Delete user's bot subscriptions to other bots
        await tx.delete(botSubscriptions).where(eq(botSubscriptions.userId, userId));
        
        // Delete user's support messages
        await tx.delete(supportMessages).where(eq(supportMessages.userId, userId));
        
        // Delete trading signals associated with the user
        await tx.delete(tradingSignals).where(eq(tradingSignals.userId, userId));
        
        // Finally, delete the user record itself
        await tx.delete(users).where(eq(users.id, userId));
        
        // Log the permanent deletion
        await tx.insert(userActionLogs).values({
          userId: userId,
          actionType: 'permanent_delete',
          reason: reason || 'No reason provided',
          adminId: adminId,
          actionDate: new Date(),
          additionalData: userInfo
        });
        
        return true;
      });
      
      return result;
    } catch (error) {
      console.error('Error permanently deleting user:', error);
      return false;
    }
  }

  async blockUser(userId: number, adminId: number, reason: string): Promise<boolean> {
    try {
      // Get the user to check if they're an admin
      const [user] = await db.select().from(users).where(eq(users.id, userId));
      
      if (!user) return false;
      
      // Don't allow blocking admin users
      if (user.isAdmin) return false;
      
      // Update user with blocked flag
      await db.update(users)
        .set({
          isBlocked: true,
          blockReason: reason,
          blockedAt: new Date()
        })
        .where(eq(users.id, userId));
      
      // Log the action
      await db.insert(userActionLogs).values({
        userId: userId,
        actionType: 'block',
        reason: reason,
        adminId: adminId,
        actionDate: new Date(),
        additionalData: {
          email: user.email,
          username: user.username,
          membershipTier: user.membershipTier
        }
      });
      
      return true;
    } catch (error) {
      console.error('Error blocking user:', error);
      return false;
    }
  }

  async unblockUser(userId: number): Promise<boolean> {
    try {
      await db.update(users)
        .set({ 
          isBlocked: false, 
          blockReason: null,
          blockedAt: null 
        })
        .where(eq(users.id, userId));
      return true;
    } catch (error) {
      console.error('Error unblocking user:', error);
      return false;
    }
  }
  
  //================================================
  // Stripe Payment Methods
  //================================================
  
  /**
   * Update user with Stripe customer ID
   */
  async updateUserStripeInfo(userId: number, data: {
    stripeCustomerId?: string;
    stripeSubscriptionId?: string;
  }): Promise<boolean> {
    try {
      await db.update(users)
        .set({
          stripeCustomerId: data.stripeCustomerId || users.stripeCustomerId,
          stripeSubscriptionId: data.stripeSubscriptionId || users.stripeSubscriptionId
        })
        .where(eq(users.id, userId));
      
      return true;
    } catch (error) {
      console.error('Error updating user stripe info:', error);
      return false;
    }
  }
  
  /**
   * Update user's Stripe customer ID and return the updated user
   */
  async updateStripeCustomerId(userId: number, stripeCustomerId: string): Promise<User> {
    try {
      await db.update(users)
        .set({
          stripeCustomerId
        })
        .where(eq(users.id, userId));
      
      // Get and return the updated user
      const updatedUser = await this.getUser(userId);
      if (!updatedUser) {
        throw new Error(`User not found with ID: ${userId}`);
      }
      
      return updatedUser;
    } catch (error) {
      console.error('Error updating user Stripe customer ID:', error);
      throw error;
    }
  }
  
  /**
   * Find a user by their Stripe customer ID
   */
  async findUserByStripeCustomerId(customerId: string): Promise<typeof users.$inferSelect | null> {
    try {
      const result = await db
        .select()
        .from(users)
        .where(eq(users.stripeCustomerId, customerId))
        .limit(1);
      
      return result.length > 0 ? result[0] : null;
    } catch (error) {
      console.error('Error finding user by Stripe customer ID:', error);
      return null;
    }
  }
  
  /**
   * Find a user by their Stripe subscription ID
   */
  async findUserByStripeSubscriptionId(subscriptionId: string): Promise<typeof users.$inferSelect | null> {
    try {
      const result = await db
        .select()
        .from(users)
        .where(eq(users.stripeSubscriptionId, subscriptionId))
        .limit(1);
      
      return result.length > 0 ? result[0] : null;
    } catch (error) {
      console.error('Error finding user by Stripe subscription ID:', error);
      return null;
    }
  }
  
  /**
   * Update user's membership details after payment
   */
  async updateUserMembership(userId: number, data: {
    membershipTier?: string;
    membershipExpiry?: Date;
    membershipStatus?: string;
  }): Promise<boolean> {
    try {
      await db.update(users)
        .set({
          membershipTier: data.membershipTier || users.membershipTier,
          membershipExpiry: data.membershipExpiry || users.membershipExpiry,
          membershipStatus: data.membershipStatus || users.membershipStatus,
          updatedAt: new Date()
        })
        .where(eq(users.id, userId));
      
      // Also update the user in our cache
      if (this.users.has(userId)) {
        const user = this.users.get(userId);
        if (user) {
          this.users.set(userId, {
            ...user,
            membershipTier: data.membershipTier || user.membershipTier,
            membershipExpiry: data.membershipExpiry || user.membershipExpiry,
            membershipStatus: data.membershipStatus || user.membershipStatus,
            updatedAt: new Date()
          });
        }
      }
      
      return true;
    } catch (error) {
      console.error('Error updating user membership:', error);
      return false;
    }
  }
  
  // Get logs of user actions
  async getUserActionLogs(): Promise<any[]> {
    return db.select().from(userActionLogs).orderBy(desc(userActionLogs.actionDate));
  }

  // Trading signals methods
  async createTradingSignal(signal: Partial<TradingSignal>): Promise<TradingSignal> {
    // Generate unique ID if not provided
    if (!signal.id) {
      signal.id = randomBytes(16).toString('hex');
    }
    
    // Set default values if not provided
    if (!signal.createdAt) {
      signal.createdAt = new Date();
    }
    
    if (!signal.status) {
      signal.status = 'pending';
    }
    
    // Insert the signal into the database
    const [insertedSignal] = await db.insert(tradingSignals).values(signal as any).returning();
    return insertedSignal;
  }

  async saveTradingSignal(signal: Partial<TradingSignal>): Promise<TradingSignal> {
    // Generate unique ID if not provided
    if (!signal.id) {
      signal.id = randomBytes(16).toString('hex');
    }
    
    // Set default values if not provided
    if (!signal.createdAt) {
      signal.createdAt = new Date();
    }
    
    if (!signal.status) {
      signal.status = 'pending';
    }
    
    // Insert the signal into the database
    const [insertedSignal] = await db.insert(tradingSignals).values(signal as any).returning();
    return insertedSignal;
  }

  async updateTradingSignal(id: string, update: Partial<TradingSignal>): Promise<TradingSignal> {
    // Validate and convert timestamp fields to proper Date objects
    const cleanUpdate = { ...update };
    
    // Handle timestamp fields that might be strings or numbers
    const timestampFields = [
      'createdAt', 'webhookReceivedAt', 'processingStartedAt', 
      'processingCompletedAt', 'lastRetryAt', 'expires',
      'executedAt', 'exchangeConfirmedAt', 'signalProcessedAt', 'apiSignalSentAt'
    ];
    
    for (const field of timestampFields) {
      if (cleanUpdate[field as keyof TradingSignal] !== undefined) {
        const value = cleanUpdate[field as keyof TradingSignal];
        if (value === null) {
          // Keep null values as is
          continue;
        }
        if (typeof value === 'string' || typeof value === 'number') {
          try {
            cleanUpdate[field as keyof TradingSignal] = new Date(value) as any;
          } catch (error) {
            console.warn(`Invalid timestamp for field ${field}: ${value}, setting to null`);
            cleanUpdate[field as keyof TradingSignal] = null as any;
          }
        } else if (!(value instanceof Date)) {
          console.warn(`Invalid timestamp type for field ${field}: ${typeof value}, setting to null`);
          cleanUpdate[field as keyof TradingSignal] = null as any;
        }
      }
    }
    
    // Update the signal in the database
    const [updatedSignal] = await db
      .update(tradingSignals)
      .set(cleanUpdate as any)
      .where(eq(tradingSignals.id, id))
      .returning();
      
    if (!updatedSignal) {
      throw new Error(`Trading signal with ID ${id} not found`);
    }
    
    return updatedSignal;
  }

  async getTradingSignal(id: string): Promise<TradingSignal | undefined> {
    const signals = await db
      .select()
      .from(tradingSignals)
      .where(eq(tradingSignals.id, id))
      .limit(1);
      
    return signals[0];
  }
  
  async getUserTradingSignals(userId: number, limit: number = 50): Promise<TradingSignal[]> {
    // Get the user's trading signals, ordered by most recent first
    const signals = await db
      .select()
      .from(tradingSignals)
      .where(eq(tradingSignals.userId, userId))
      .orderBy(desc(tradingSignals.createdAt))
      .limit(limit);
      
    return signals;
  }

  async getTradingSignals(userId: number, limit?: number): Promise<TradingSignal[]> {
    let query = db
      .select()
      .from(tradingSignals)
      .where(eq(tradingSignals.userId, userId))
      .orderBy(desc(tradingSignals.createdAt));
      
    if (limit) {
      return query.limit(limit);
    }
    
    return query;
  }

  async getBotTradingSignals(botId: number, limit?: number): Promise<TradingSignal[]> {
    let query = db
      .select()
      .from(tradingSignals)
      .where(eq(tradingSignals.botId, botId))
      .orderBy(desc(tradingSignals.createdAt));
      
    if (limit) {
      return query.limit(limit);
    }
    
    return query;
  }

  async deleteTradingSignal(id: string): Promise<void> {
    await db
      .delete(tradingSignals)
      .where(eq(tradingSignals.id, id));
  }

  // Trading signals queue methods
  async enqueueTradingSignal(queueItem: InsertTradingSignalQueue): Promise<TradingSignalQueue> {
    // Generate a checksum for data integrity validation
    const signalDataStr = JSON.stringify(queueItem.signalData);
    const checksum = randomBytes(8).toString('hex'); // Simple checksum for now, could be replaced with a hash
    
    // Default priority if not provided
    if (!queueItem.priority) {
      queueItem.priority = 5; // Default priority (mid-level)
    }
    
    // Insert the queue item into the database
    const [insertedQueueItem] = await db.insert(tradingSignalsQueue).values({
      signalData: queueItem.signalData,
      priority: queueItem.priority,
      webhookId: queueItem.webhookId,
      receivedAt: new Date(),
      status: 'pending',
      checksum: checksum,
    }).returning();
    
    return insertedQueueItem;
  }

  async getNextQueuedSignal(): Promise<TradingSignalQueue | undefined> {
    // Get the next queued signal by priority and sequence order
    // This does not lock the record yet, that's done in lockQueuedSignal
    const results = await db
      .select()
      .from(tradingSignalsQueue)
      .where(eq(tradingSignalsQueue.status, 'pending'))
      .orderBy(tradingSignalsQueue.priority, tradingSignalsQueue.sequenceId)
      .limit(1);
    
    return results.length > 0 ? results[0] : undefined;
  }

  async lockQueuedSignal(id: number, lockId: string): Promise<boolean> {
    // Use FOR UPDATE SKIP LOCKED to prevent race conditions
    // This is a PostgreSQL-specific feature for queue processing
    const result = await db.transaction(async (tx) => {
      // Get the signal with a lock
      const [signal] = await tx
        .select()
        .from(tradingSignalsQueue)
        .where(and(
          eq(tradingSignalsQueue.id, id),
          eq(tradingSignalsQueue.status, 'pending')
        ))
        .forUpdate({ skipLocked: true });
      
      // If signal not found or already locked, return false
      if (!signal) {
        return false;
      }
      
      // Update the signal to mark it as processing
      await tx
        .update(tradingSignalsQueue)
        .set({
          status: 'processing',
          lockedBy: lockId,
          lockedAt: new Date()
        })
        .where(eq(tradingSignalsQueue.id, id));
      
      return true;
    });
    
    return result;
  }

  async updateQueuedSignalStatus(id: number, status: string, resultSignalId?: string, errorMessage?: string): Promise<TradingSignalQueue> {
    // Update the status of a queued signal
    const update: any = {
      status: status,
      processedAt: status === 'processed' ? new Date() : undefined,
      resultSignalId: resultSignalId,
      errorMessage: errorMessage
    };
    
    // Remove undefined fields
    Object.keys(update).forEach(key => {
      if (update[key] === undefined) {
        delete update[key];
      }
    });
    
    const [updatedSignal] = await db
      .update(tradingSignalsQueue)
      .set(update)
      .where(eq(tradingSignalsQueue.id, id))
      .returning();
    
    if (!updatedSignal) {
      throw new Error(`Queued signal with ID ${id} not found`);
    }
    
    return updatedSignal;
  }

  async getPendingQueueItems(limit: number = 100): Promise<TradingSignalQueue[]> {
    // Get a list of pending queue items
    return db
      .select()
      .from(tradingSignalsQueue)
      .where(eq(tradingSignalsQueue.status, 'pending'))
      .orderBy(tradingSignalsQueue.priority, tradingSignalsQueue.sequenceId)
      .limit(limit);
  }

  async cleanupProcessedQueueItems(olderThanHours: number = 24): Promise<number> {
    // Calculate the cutoff date
    const cutoffDate = new Date();
    cutoffDate.setHours(cutoffDate.getHours() - olderThanHours);
    
    // Delete processed or error queue items older than the cutoff date
    const result = await db
      .delete(tradingSignalsQueue)
      .where(
        and(
          inArray(tradingSignalsQueue.status, ['processed', 'error']),
          sql`${tradingSignalsQueue.processedAt} < ${cutoffDate}`
        )
      );
    
    // Return the number of deleted records
    // Note: PostgreSQL returns the count in the result
    return result.count ?? 0;
  }
  
  // Support message methods
  async createSupportMessage(message: InsertSupportMessage): Promise<SupportMessage> {
    console.log('Creating support message with:', message);
    
    const [supportMessage] = await db.insert(supportMessages).values({
      userId: message.userId,
      subject: message.subject,
      message: message.message,
      status: 'open',
      createdAt: new Date(),
      adminResponse: null
    }).returning();
    
    console.log('Debug - Created Support Message:', supportMessage);
    return supportMessage;
  }
  
  async getUserSupportMessages(userId: number): Promise<SupportMessage[]> {
    const messages = await db.select()
      .from(supportMessages)
      .where(eq(supportMessages.userId, userId))
      .orderBy(desc(supportMessages.createdAt));
    
    return messages;
  }
  
  async getAllSupportMessages(): Promise<SupportMessage[]> {
    const messages = await db.select()
      .from(supportMessages)
      .orderBy(desc(supportMessages.createdAt));
    
    return messages;
  }
  
  async updateSupportMessage(id: number, update: Partial<SupportMessage>): Promise<SupportMessage> {
    // Remove any unknown fields that aren't in the schema
    const validFields = ['status', 'adminResponse', 'responseUserId', 'isRead', 'respondedAt'];
    const filteredUpdate: Partial<SupportMessage> = {};
    
    // Only copy known fields from the update object
    Object.keys(update).forEach(key => {
      if (validFields.includes(key)) {
        (filteredUpdate as any)[key] = (update as any)[key];
      }
    });
    
    const [message] = await db.update(supportMessages)
      .set(filteredUpdate)
      .where(eq(supportMessages.id, id))
      .returning();
    
    if (!message) throw new Error("Support message not found");
    console.log('Debug - Updated Support Message:', message);
    return message;
  }

  // Webhook events methods
  async createWebhookEvent(webhookData: any): Promise<any> {
    const [webhookEvent] = await db.insert(webhookEvents).values({
      webhookId: webhookData.webhookId,
      source: webhookData.source,
      endpoint: webhookData.endpoint,
      method: webhookData.method,
      headers: webhookData.headers || {},
      body: webhookData.body || {},
      rawPayload: webhookData.rawPayload,
      status: webhookData.status || 'received',
      errorMessage: webhookData.errorMessage,
      botId: webhookData.botId,
      userId: webhookData.userId,
      signalId: webhookData.signalId,
      processingTimeMs: webhookData.processingTimeMs,
      responseCode: webhookData.responseCode,
      sourceIp: webhookData.sourceIp,
      userAgent: webhookData.userAgent,
      validated: webhookData.validated || false,
      signatureValid: webhookData.signatureValid || false,
      authTokenValid: webhookData.authTokenValid || false,
    }).returning();
    
    return webhookEvent;
  }

  async getWebhookEvents(filters?: { userId?: number; botId?: number; status?: string; limit?: number }): Promise<any[]> {
    let query = db.select().from(webhookEvents);
    
    if (filters?.userId) {
      query = query.where(eq(webhookEvents.userId, filters.userId));
    }
    if (filters?.botId) {
      query = query.where(eq(webhookEvents.botId, filters.botId));
    }
    if (filters?.status) {
      query = query.where(eq(webhookEvents.status, filters.status));
    }
    
    query = query.orderBy(desc(webhookEvents.receivedAt));
    
    if (filters?.limit) {
      query = query.limit(filters.limit);
    }
    
    return await query;
  }

  async getWebhookReliabilityStats(userId: number, botId?: number): Promise<{ successRate: number; avgProcessingTime: number; totalEvents: number }> {
    let baseQuery = db.select().from(webhookEvents).where(eq(webhookEvents.userId, userId));
    
    if (botId) {
      baseQuery = baseQuery.where(eq(webhookEvents.botId, botId));
    }
    
    const events = await baseQuery;
    
    const totalEvents = events.length;
    const successfulEvents = events.filter(e => e.status === 'success').length;
    const successRate = totalEvents > 0 ? (successfulEvents / totalEvents) * 100 : 0;
    
    const processingTimes = events
      .filter(e => e.processingTimeMs !== null)
      .map(e => e.processingTimeMs!);
    
    const avgProcessingTime = processingTimes.length > 0 
      ? processingTimes.reduce((sum, time) => sum + time, 0) / processingTimes.length 
      : 0;
    
    return { successRate, avgProcessingTime, totalEvents };
  }

  async getSignalDeliveryStatus(signalId: string): Promise<{ delivered: boolean; processingTime?: number; errorMessage?: string }> {
    const [webhookEvent] = await db.select()
      .from(webhookEvents)
      .where(eq(webhookEvents.signalId, signalId))
      .orderBy(desc(webhookEvents.receivedAt))
      .limit(1);
    
    if (!webhookEvent) {
      return { delivered: false };
    }
    
    return {
      delivered: webhookEvent.status === 'success',
      processingTime: webhookEvent.processingTimeMs || undefined,
      errorMessage: webhookEvent.errorMessage || undefined
    };
  }

  async getUserWebhookStats(userId: number): Promise<{ successfulDeliveries: number; failedDeliveries: number; avgProcessingTime: number }> {
    const events = await db.select()
      .from(webhookEvents)
      .where(eq(webhookEvents.userId, userId));
    
    const successfulDeliveries = events.filter(e => e.status === 'success').length;
    const failedDeliveries = events.filter(e => e.status === 'failed').length;
    
    const processingTimes = events
      .filter(e => e.processingTimeMs !== null)
      .map(e => e.processingTimeMs!);
    
    const avgProcessingTime = processingTimes.length > 0 
      ? processingTimes.reduce((sum, time) => sum + time, 0) / processingTimes.length 
      : 0;
    
    return { successfulDeliveries, failedDeliveries, avgProcessingTime };
  }

  // Billing history methods
  async createBillingRecord(billingData: InsertBillingHistory): Promise<BillingHistory> {
    const [billingRecord] = await db.insert(billingHistory).values(billingData).returning();
    return billingRecord;
  }

  async getUserBillingHistory(userId: number, limit?: number): Promise<BillingHistory[]> {
    let query = db.select().from(billingHistory)
      .where(eq(billingHistory.userId, userId))
      .orderBy(desc(billingHistory.createdAt));
    
    if (limit) {
      query = query.limit(limit);
    }
    
    return await query;
  }

  async getBillingRecordByStripePaymentIntent(paymentIntentId: string): Promise<BillingHistory | undefined> {
    const [record] = await db.select().from(billingHistory)
      .where(eq(billingHistory.stripePaymentIntentId, paymentIntentId))
      .limit(1);
    
    return record;
  }

  async getBillingRecordByStripeInvoice(invoiceId: string): Promise<BillingHistory | undefined> {
    const [record] = await db.select().from(billingHistory)
      .where(eq(billingHistory.stripeInvoiceId, invoiceId))
      .limit(1);
    
    return record;
  }

  async updateBillingRecord(id: number, update: Partial<BillingHistory>): Promise<BillingHistory> {
    const [updatedRecord] = await db.update(billingHistory)
      .set(update)
      .where(eq(billingHistory.id, id))
      .returning();
    
    return updatedRecord;
  }

  async getBillingStats(userId: number): Promise<{ totalSpent: number; totalTransactions: number; lastPayment?: Date }> {
    const records = await this.getUserBillingHistory(userId);
    
    const stats = {
      totalSpent: 0,
      totalTransactions: records.length,
      lastPayment: undefined as Date | undefined,
    };

    for (const record of records) {
      if (record.status === 'succeeded') {
        stats.totalSpent += record.amount;
        
        if (record.paidAt && (!stats.lastPayment || record.paidAt > stats.lastPayment)) {
          stats.lastPayment = record.paidAt;
        }
      }
    }

    return stats;
  }

  async findUserByStripeCustomerId(stripeCustomerId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users)
      .where(eq(users.stripeCustomerId, stripeCustomerId))
      .limit(1);
    
    return user;
  }

  // Bot performance tracking methods
  async getBotPerformanceSnapshot(botId: number, userId: number): Promise<any> {
    const [snapshot] = await db.select().from(botPerformanceSnapshots)
      .where(and(
        eq(botPerformanceSnapshots.botId, botId),
        eq(botPerformanceSnapshots.userId, userId)
      ))
      .orderBy(desc(botPerformanceSnapshots.createdAt))
      .limit(1);
    
    return snapshot;
  }

  async updateBotPerformanceSnapshot(botId: number, userId: number, performanceData: any): Promise<any> {
    // Check if snapshot exists
    const existing = await this.getBotPerformanceSnapshot(botId, userId);
    
    if (existing) {
      // Update existing snapshot
      const [updated] = await db.update(botPerformanceSnapshots)
        .set({
          ...performanceData,
          updatedAt: new Date()
        })
        .where(eq(botPerformanceSnapshots.id, existing.id))
        .returning();
      
      return updated;
    } else {
      // Create new snapshot
      const [created] = await db.insert(botPerformanceSnapshots)
        .values({
          botId,
          userId,
          ...performanceData
        })
        .returning();
      
      return created;
    }
  }

  async getBotPerformanceHistory(botId: number, userId: number, limit: number = 30): Promise<any[]> {
    const history = await db.select().from(botPerformanceHistory)
      .where(and(
        eq(botPerformanceHistory.botId, botId),
        eq(botPerformanceHistory.userId, userId)
      ))
      .orderBy(desc(botPerformanceHistory.createdAt))
      .limit(limit);
    
    return history;
  }

  async addBotPerformanceHistoryEntry(botId: number, userId: number, performanceData: any): Promise<any> {
    const [entry] = await db.insert(botPerformanceHistory)
      .values({
        botId,
        userId,
        ...performanceData
      })
      .returning();
    
    return entry;
  }

  async getBotPerformanceTrends(botId: number, userId: number, days: number = 30): Promise<any> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    
    const history = await db.select().from(botPerformanceHistory)
      .where(and(
        eq(botPerformanceHistory.botId, botId),
        eq(botPerformanceHistory.userId, userId),
        sql`${botPerformanceHistory.createdAt} >= ${startDate}`
      ))
      .orderBy(botPerformanceHistory.createdAt);
    
    // Calculate trends
    if (history.length < 2) {
      return {
        profitTrend: 0,
        winRateTrend: 0,
        drawdownTrend: 0,
        dataPoints: history.length
      };
    }
    
    const first = history[0];
    const last = history[history.length - 1];
    
    return {
      profitTrend: last.totalNetProfit - first.totalNetProfit,
      winRateTrend: (last.winRate || 0) - (first.winRate || 0),
      drawdownTrend: (last.maxDrawdown || 0) - (first.maxDrawdown || 0),
      dataPoints: history.length,
      periodStart: first.createdAt,
      periodEnd: last.createdAt
    };
  }

  // Webhook Library methods (admin-only)
  async getAllWebhookLibraryEntries(): Promise<WebhookLibrary[]> {
    const entries = await db.select().from(webhookLibrary).orderBy(desc(webhookLibrary.createdAt));
    return entries;
  }

  async getWebhookLibraryEntry(id: number): Promise<WebhookLibrary | null> {
    const [entry] = await db.select().from(webhookLibrary).where(eq(webhookLibrary.id, id)).limit(1);
    return entry || null;
  }

  async createWebhookLibraryEntry(entry: InsertWebhookLibrary, createdBy: number): Promise<WebhookLibrary> {
    const [created] = await db.insert(webhookLibrary).values({
      ...entry,
      createdBy
    }).returning();
    return created;
  }

  async updateWebhookLibraryEntry(id: number, updates: Partial<InsertWebhookLibrary>): Promise<WebhookLibrary | null> {
    const [updated] = await db.update(webhookLibrary)
      .set(updates)
      .where(eq(webhookLibrary.id, id))
      .returning();
    return updated || null;
  }

  async deleteWebhookLibraryEntry(id: number): Promise<void> {
    await db.delete(webhookLibrary).where(eq(webhookLibrary.id, id));
  }

  async updateWebhookLibraryLastUsed(id: number): Promise<void> {
    await db.update(webhookLibrary)
      .set({ lastUsed: new Date() })
      .where(eq(webhookLibrary.id, id));
  }
}

// Use Database Storage for persistence
export const storage = new DatabaseStorage();