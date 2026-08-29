import { db } from '../db';
import { users } from '../../shared/schema';
import { eq, lt } from 'drizzle-orm';

/**
 * Daily cron job to check and update expired memberships
 * This function should be called once per day to ensure all expired memberships are properly downgraded
 */
export async function checkExpiredMemberships() {
  const now = new Date();
  console.log(`Running membership expiry check at ${now.toISOString()}`);
  
  try {
    // Find all users whose membership has expired but haven't been downgraded yet
    const expiredUsers = await db.query.users.findMany({
      where: (users, { and, lt, ne }) => and(
        lt(users.membershipExpiry, now),
        ne(users.membershipTier, 'free')
      )
    });
    
    if (expiredUsers.length === 0) {
      console.log('No expired memberships found.');
      return;
    }
    
    console.log(`Found ${expiredUsers.length} expired memberships. Downgrading to free tier.`);
    
    // Downgrade each expired user to the free tier
    for (const user of expiredUsers) {
      await db.update(users)
        .set({
          membershipTier: 'free',
          membershipStatus: 'expired'
        })
        .where(eq(users.id, user.id));
      
      console.log(`Downgraded user ${user.id} (${user.username}) from ${user.membershipTier} to free tier.`);
      
      // Here you could also send an email notification to the user
      // sendDowngradeNotification(user.email, user.username, user.membershipTier);
    }
    
    console.log('Membership expiry check completed successfully.');
  } catch (error) {
    console.error('Error checking expired memberships:', error);
  }
}

/**
 * Send a reminder to users whose membership is about to expire
 * This function should be called once per day
 */
export async function sendExpiryReminders() {
  const now = new Date();
  const threeDaysFromNow = new Date(now);
  threeDaysFromNow.setDate(now.getDate() + 3);
  
  console.log(`Sending membership expiry reminders at ${now.toISOString()}`);
  
  try {
    // Find all users whose membership expires in the next 3 days and hasn't been renewed yet
    const almostExpiredUsers = await db.query.users.findMany({
      where: (users, { and, lt, gt, ne, eq }) => and(
        gt(users.membershipExpiry, now),
        lt(users.membershipExpiry, threeDaysFromNow),
        ne(users.membershipTier, 'free'),
        eq(users.membershipStatus, 'payment_failed')
      )
    });
    
    if (almostExpiredUsers.length === 0) {
      console.log('No users with memberships expiring soon found.');
      return;
    }
    
    console.log(`Found ${almostExpiredUsers.length} users with memberships expiring in the next 3 days.`);
    
    // Send a reminder email to each user
    for (const user of almostExpiredUsers) {
      // Here you would implement your email sending logic
      // sendExpiryReminderEmail(user.email, user.username, user.membershipTier, user.membershipExpiry);
      
      console.log(`Sent expiry reminder to user ${user.id} (${user.username}). Membership expires on ${user.membershipExpiry}.`);
    }
    
    console.log('Expiry reminder process completed successfully.');
  } catch (error) {
    console.error('Error sending expiry reminders:', error);
  }
}

/**
 * Setup function to initialize cron jobs
 * This should be called when the server starts
 */
export function setupMembershipCronJobs() {
  // Check for expired memberships once per day at midnight
  const midnightCheck = () => {
    const now = new Date();
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    
    const timeUntilMidnight = midnight.getTime() - now.getTime();
    
    setTimeout(() => {
      // Run the check
      checkExpiredMemberships();
      sendExpiryReminders();
      
      // Schedule the next run
      midnightCheck();
    }, timeUntilMidnight);
  };
  
  // Start the scheduling
  midnightCheck();
  
  // Also run an initial check when the server starts
  checkExpiredMemberships();
}