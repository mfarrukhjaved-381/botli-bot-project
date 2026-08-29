#!/usr/bin/env node

import pkg from 'pg';
const { Client } = pkg;

async function checkRemoteSchema(remoteDbUrl) {
  const client = new Client({ 
    connectionString: remoteDbUrl,
    ssl: { rejectUnauthorized: false }
  });

  try {
    await client.connect();
    console.log('✅ Connected to remote database');

    // Get the bots table schema
    const result = await client.query(`
      SELECT column_name, data_type, is_nullable, column_default 
      FROM information_schema.columns 
      WHERE table_name = 'bots' 
      ORDER BY ordinal_position
    `);

    console.log('\n📋 Remote database "bots" table schema:');
    console.log('=====================================');
    result.rows.forEach(col => {
      console.log(`${col.column_name}: ${col.data_type} ${col.is_nullable === 'YES' ? '(nullable)' : '(not null)'}`);
    });

    console.log('\n🔍 Checking table existence...');
    const tables = await client.query(`
      SELECT table_name FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name
    `);
    
    console.log('Available tables:', tables.rows.map(t => t.table_name).join(', '));

  } catch (error) {
    console.error('❌ Error checking schema:', error);
  } finally {
    await client.end();
  }
}

const remoteUrl = process.argv[2];
if (!remoteUrl) {
  console.log('Usage: node check-remote-schema.js <remote_db_url>');
  process.exit(1);
}

checkRemoteSchema(remoteUrl);