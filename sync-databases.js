#!/usr/bin/env node

/**
 * Database Sync Script
 * Syncs bot data from local database to remote database
 */

import pkg from 'pg';
const { Client } = pkg;

async function syncDatabases(localDbUrl, remoteDbUrl) {
  const localClient = new Client({ connectionString: localDbUrl });
  const remoteClient = new Client({ 
    connectionString: remoteDbUrl,
    ssl: {
      rejectUnauthorized: false  // Accept self-signed certificates for AWS RDS
    }
  });

  try {
    console.log('🔗 Connecting to databases...');
    await localClient.connect();
    await remoteClient.connect();
    
    console.log('✅ Connected to both databases');

    // Get all bots from local database
    console.log('📊 Fetching local bot data...');
    const localBots = await localClient.query(`
      SELECT * FROM bots 
      ORDER BY created_at ASC
    `);
    
    console.log(`Found ${localBots.rows.length} bots in local database`);

    // Get existing bots in remote database
    const remoteBots = await remoteClient.query(`
      SELECT id, name FROM bots
    `);
    
    console.log(`Found ${remoteBots.rows.length} bots in remote database`);

    if (localBots.rows.length === 0) {
      console.log('⚠️  No bots found in local database. Nothing to sync.');
      return;
    }

    // Get users from local database to ensure they exist remotely
    console.log('👥 Checking user data...');
    const localUsers = await localClient.query(`
      SELECT DISTINCT user_id FROM bots WHERE user_id IS NOT NULL
    `);

    // Check if users exist in remote database
    for (const userRow of localUsers.rows) {
      const userId = userRow.user_id;
      const remoteUser = await remoteClient.query(
        'SELECT id FROM users WHERE id = $1', 
        [userId]
      );
      
      if (remoteUser.rows.length === 0) {
        console.log(`⚠️  User ID ${userId} not found in remote database. You may need to create this user first.`);
      }
    }

    // Begin transaction for remote database
    await remoteClient.query('BEGIN');

    let syncedCount = 0;
    let skippedCount = 0;

    for (const bot of localBots.rows) {
      try {
        // Check if bot already exists in remote (by name and user_id)
        const existingBot = await remoteClient.query(
          'SELECT id FROM bots WHERE name = $1 AND user_id = $2',
          [bot.name, bot.user_id]
        );

        if (existingBot.rows.length > 0) {
          console.log(`⏭️  Skipping bot "${bot.name}" - already exists in remote database`);
          skippedCount++;
          continue;
        }

        // Insert bot into remote database (schema-compatible version)
        const insertQuery = `
          INSERT INTO bots (
            user_id, name, strategy, config, webhook_key, api_key,
            active, profit_loss, trades, created_at, is_published,
            subscription_price, creator_earnings, metrics, is_protected
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
          RETURNING id, name
        `;

        const values = [
          bot.user_id,
          bot.name,
          bot.strategy || 'Imported Strategy',
          bot.config || '{}', // Use empty JSON object if no config
          bot.webhook_key,
          bot.api_key,
          bot.active,
          bot.profit_loss || 0,
          bot.trades || 0,
          bot.created_at,
          bot.is_published || false,
          bot.subscription_price || 0,
          bot.creator_earnings || 0,
          bot.metrics || null,
          bot.is_protected || false
        ];

        const result = await remoteClient.query(insertQuery, values);
        const newBot = result.rows[0];
        
        console.log(`✅ Synced bot: "${newBot.name}" (Local ID: ${bot.id} → Remote ID: ${newBot.id})`);
        syncedCount++;

      } catch (error) {
        console.error(`❌ Error syncing bot "${bot.name}":`, error.message);
        // Continue with other bots instead of failing completely
      }
    }

    // Commit transaction
    await remoteClient.query('COMMIT');
    
    console.log('\n🎉 Database sync completed!');
    console.log(`📊 Summary:`);
    console.log(`   • Synced: ${syncedCount} bots`);
    console.log(`   • Skipped: ${skippedCount} bots (already exist)`);
    console.log(`   • Total local bots: ${localBots.rows.length}`);

    // Verify remote database now has the bots
    const finalRemoteBots = await remoteClient.query('SELECT COUNT(*) as count FROM bots');
    console.log(`   • Remote database now has: ${finalRemoteBots.rows[0].count} bots`);

  } catch (error) {
    console.error('❌ Sync failed:', error);
    try {
      await remoteClient.query('ROLLBACK');
    } catch (rollbackError) {
      console.error('Failed to rollback:', rollbackError);
    }
    throw error;
  } finally {
    await localClient.end();
    await remoteClient.end();
    console.log('🔌 Disconnected from databases');
  }
}

// Export for use in other scripts
export { syncDatabases };

// Allow direct execution with command line arguments
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  if (args.length !== 2) {
    console.log('Usage: node sync-databases.js <local_db_url> <remote_db_url>');
    console.log('Example: node sync-databases.js "postgres://..." "postgres://..."');
    process.exit(1);
  }
  
  const [localDbUrl, remoteDbUrl] = args;
  syncDatabases(localDbUrl, remoteDbUrl)
    .then(() => {
      console.log('✅ Sync completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Sync failed:', error);
      process.exit(1);
    });
}