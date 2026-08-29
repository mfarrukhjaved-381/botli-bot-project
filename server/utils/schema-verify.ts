/**
 * Database Schema Verification Tool
 * 
 * This utility verifies that the database schema matches what the application expects.
 * It runs at startup to catch issues before they become runtime errors.
 */

import { db, pool, isNeonDb, isDockerEnvironment } from '../db';
import { PoolClient } from '@neondatabase/serverless';
import postgres from 'postgres';

interface ColumnInfo {
  table_name: string;
  column_name: string;
  data_type: string;
}

// Required schema definitions
// These are the critical columns that must exist for the application to function
const REQUIRED_SCHEMA = {
  users: {
    requiredColumns: ['id', 'email', 'password', 'role'],
    recommendedColumns: ['email_verified', 'is_admin', 'forced_logout', 'two_factor_enabled']
  },
  // Add other tables as needed
};

/**
 * Checks if the database schema matches application requirements
 * @returns Promise<boolean> - True if schema is compatible, false otherwise
 */
export async function verifyDatabaseSchema(): Promise<boolean> {
  console.log('Verifying database schema compatibility...');
  let client: PoolClient | null = null;
  let isSchemaValid = true;

  try {
    let columnsResult: { rows: ColumnInfo[] };
    
    if (isDockerEnvironment || !isNeonDb) {
      // Use postgres-js for AWS RDS/standard PostgreSQL
      const sql = pool as postgres.Sql<{}>;
      const tableNames = Object.keys(REQUIRED_SCHEMA);
      const columns = await sql<ColumnInfo[]>`
        SELECT table_name, column_name, data_type
        FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name IN (${sql.unsafe(tableNames.map(name => `'${name}'`).join(','))})
      `;
      columnsResult = { rows: columns };
    } else {
      // Use Neon pool for Neon databases
      const neonPool = pool as any;
      client = await neonPool.connect();
      columnsResult = await client!.query<ColumnInfo>(`
        SELECT table_name, column_name, data_type
        FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name IN (${Object.keys(REQUIRED_SCHEMA).map(table => `'${table}'`).join(', ')})
      `);
    }
    
    const columns = columnsResult.rows;
    
    // Group columns by table
    const tableColumns: Record<string, string[]> = {};
    columns.forEach(col => {
      if (!tableColumns[col.table_name]) {
        tableColumns[col.table_name] = [];
      }
      tableColumns[col.table_name].push(col.column_name);
    });
    
    // Check each required table and its columns
    for (const [tableName, tableRequirements] of Object.entries(REQUIRED_SCHEMA)) {
      const tableExists = !!tableColumns[tableName];
      
      // Table doesn't exist
      if (!tableExists) {
        console.error(`🚨 CRITICAL: Table '${tableName}' does not exist in the database`);
        isSchemaValid = false;
        continue;
      }
      
      // Check required columns
      const existingColumns = tableColumns[tableName];
      const missingRequired = tableRequirements.requiredColumns.filter(
        col => !existingColumns.includes(col)
      );
      
      if (missingRequired.length > 0) {
        console.error(`🚨 CRITICAL: Table '${tableName}' is missing required columns: ${missingRequired.join(', ')}`);
        isSchemaValid = false;
      }
      
      // Check recommended columns
      const missingRecommended = tableRequirements.recommendedColumns.filter(
        col => !existingColumns.includes(col)
      );
      
      if (missingRecommended.length > 0) {
        console.warn(`⚠️ WARNING: Table '${tableName}' is missing recommended columns: ${missingRecommended.join(', ')}`);
        console.warn(`⚠️ The application will use fallback behavior for these columns.`);
      }
    }
    
    // Final result
    if (isSchemaValid) {
      console.log('✅ Database schema validation successful');
    } else {
      console.error('🚨 Database schema validation failed. The application may not function correctly.');
    }
    
    return isSchemaValid;
  } catch (error) {
    console.error('Error while verifying database schema:', error);
    return false;
  } finally {
    if (client) {
      client.release();
    }
  }
}

/**
 * Alternative verification that uses the application's defined schema 
 * rather than hardcoded values.
 * 
 * This is not implemented yet, but would be a more robust solution
 * that automatically stays in sync with schema changes.
 */
export async function verifyDatabaseSchemaFromModels(): Promise<boolean> {
  // TODO: Implement schema verification based on Drizzle models
  // This would extract table/column information directly from the application's
  // model definitions to ensure verification is always in sync with code
  return true;
}