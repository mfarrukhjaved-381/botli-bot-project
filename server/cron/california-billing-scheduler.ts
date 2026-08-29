/**
 * California Billing Notice Scheduler
 * 
 * Automated scheduler for California ARL compliance emails
 * Runs daily to check for upcoming billing and send required notices
 */

import { californiaBillingService } from '../services/california-billing-notices';

let billingSchedulerInterval: NodeJS.Timeout | null = null;

/**
 * Start the California billing notice scheduler
 * Runs every 24 hours at 9 AM PST
 */
export function startCaliforniaBillingScheduler(): void {
  if (billingSchedulerInterval) {
    console.log('California billing scheduler already running');
    return;
  }

  console.log('Starting California billing notice scheduler...');

  // Calculate milliseconds until next 9 AM PST
  const getMillisecondsUntilNextRun = (): number => {
    const now = new Date();
    const nextRun = new Date();
    
    // Set to 9 AM PST (UTC-8) = 5 PM UTC
    nextRun.setUTCHours(17, 0, 0, 0);
    
    // If it's already past 9 AM PST today, schedule for tomorrow
    if (now.getTime() > nextRun.getTime()) {
      nextRun.setUTCDate(nextRun.getUTCDate() + 1);
    }
    
    return nextRun.getTime() - now.getTime();
  };

  // Schedule first run
  const initialDelay = getMillisecondsUntilNextRun();
  console.log(`Next California billing notice check scheduled in ${Math.round(initialDelay / 1000 / 60)} minutes`);

  setTimeout(() => {
    // Run the billing checks
    runDailyBillingChecks();
    
    // Set up daily recurring schedule (24 hours = 86400000 ms)
    billingSchedulerInterval = setInterval(() => {
      runDailyBillingChecks();
    }, 86400000);
    
  }, initialDelay);
}

/**
 * Stop the California billing notice scheduler
 */
export function stopCaliforniaBillingScheduler(): void {
  if (billingSchedulerInterval) {
    clearInterval(billingSchedulerInterval);
    billingSchedulerInterval = null;
    console.log('California billing scheduler stopped');
  }
}

/**
 * Run daily billing checks and send notices
 */
async function runDailyBillingChecks(): Promise<void> {
  const startTime = new Date();
  console.log(`Starting daily California billing checks at ${startTime.toISOString()}`);

  try {
    // Send 3-day billing reminders
    console.log('Sending 3-day billing reminders...');
    await californiaBillingService.sendBillingReminders();
    
    // Send 7-day renewal notices
    console.log('Sending 7-day renewal notices...');
    await californiaBillingService.sendRenewalNotices();
    
    const endTime = new Date();
    const duration = endTime.getTime() - startTime.getTime();
    console.log(`Daily California billing checks completed in ${duration}ms`);
    
  } catch (error) {
    console.error('Error during daily billing checks:', error);
  }
}

/**
 * Manual trigger for testing purposes
 */
export async function triggerCaliforniaBillingChecks(): Promise<void> {
  console.log('Manually triggering California billing checks...');
  await runDailyBillingChecks();
}

// Auto-start scheduler when module is imported
if (process.env.NODE_ENV === 'production') {
  startCaliforniaBillingScheduler();
}