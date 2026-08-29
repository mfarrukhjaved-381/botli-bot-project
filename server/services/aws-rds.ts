import { RDSClient, DescribeDBInstancesCommand, CreateDBSnapshotCommand } from '@aws-sdk/client-rds';
import { Pool } from 'pg';
import { awsSecretsManager } from './aws-secrets-manager';

/**
 * AWS RDS PostgreSQL Service for BINGBOT
 * Manages connection to AWS RDS PostgreSQL instance
 */
export class AWSRDSService {
  private client: RDSClient;
  private region: string;
  private dbInstanceIdentifier: string;
  private connectionPool: Pool | null = null;

  constructor() {
    this.region = process.env.AWS_REGION || 'us-east-1';
    this.dbInstanceIdentifier = process.env.DB_INSTANCE_IDENTIFIER || 'bingbot-postgres';
    
    this.client = new RDSClient({
      region: this.region,
    });
  }

  /**
   * Initialize connection pool to AWS RDS PostgreSQL
   */
  async initializeConnectionPool(): Promise<Pool> {
    try {
      if (this.connectionPool) {
        return this.connectionPool;
      }

      // Get database credentials from AWS Secrets Manager
      const dbCredentials = await awsSecretsManager.getDatabaseCredentials();
      
      // Create connection pool
      this.connectionPool = new Pool({
        user: dbCredentials.username,
        password: dbCredentials.password,
        host: dbCredentials.host,
        port: dbCredentials.port,
        database: dbCredentials.database,
        ssl: {
          rejectUnauthorized: false // AWS RDS requires SSL
        },
        max: 20, // Maximum number of connections in pool
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 2000,
      });

      // Test connection
      await this.connectionPool.query('SELECT NOW()');
      console.log('Successfully connected to AWS RDS PostgreSQL');
      
      return this.connectionPool;
    } catch (error) {
      console.error('Failed to initialize AWS RDS connection:', error);
      throw new Error('Unable to connect to AWS RDS PostgreSQL database');
    }
  }

  /**
   * Get database connection from pool
   */
  async getConnection(): Promise<Pool> {
    if (!this.connectionPool) {
      await this.initializeConnectionPool();
    }
    return this.connectionPool!;
  }

  /**
   * Execute query on AWS RDS PostgreSQL
   */
  async executeQuery(query: string, params?: any[]): Promise<any> {
    try {
      const pool = await this.getConnection();
      const result = await pool.query(query, params);
      return result.rows;
    } catch (error) {
      console.error('RDS query execution failed:', error);
      throw new Error('Database query failed');
    }
  }

  /**
   * Check database instance status
   */
  async getDatabaseStatus(): Promise<{
    status: string;
    endpoint: string;
    engine: string;
    version: string;
    multiAZ: boolean;
    storageEncrypted: boolean;
  }> {
    try {
      const command = new DescribeDBInstancesCommand({
        DBInstanceIdentifier: this.dbInstanceIdentifier
      });

      const response = await this.client.send(command);
      const instance = response.DBInstances?.[0];

      if (!instance) {
        throw new Error('Database instance not found');
      }

      return {
        status: instance.DBInstanceStatus || 'unknown',
        endpoint: instance.Endpoint?.Address || '',
        engine: instance.Engine || '',
        version: instance.EngineVersion || '',
        multiAZ: instance.MultiAZ || false,
        storageEncrypted: instance.StorageEncrypted || false
      };
    } catch (error) {
      console.error('Failed to get database status:', error);
      throw new Error('Unable to retrieve database status');
    }
  }

  /**
   * Create database backup snapshot
   */
  async createBackup(snapshotIdentifier?: string): Promise<string> {
    try {
      const identifier = snapshotIdentifier || `bingbot-backup-${Date.now()}`;
      
      const command = new CreateDBSnapshotCommand({
        DBInstanceIdentifier: this.dbInstanceIdentifier,
        DBSnapshotIdentifier: identifier
      });

      const response = await this.client.send(command);
      console.log(`Database backup initiated: ${identifier}`);
      
      return response.DBSnapshot?.DBSnapshotIdentifier || identifier;
    } catch (error) {
      console.error('Failed to create database backup:', error);
      throw new Error('Unable to create database backup');
    }
  }

  /**
   * Get database connection metrics
   */
  async getConnectionMetrics(): Promise<{
    totalConnections: number;
    activeConnections: number;
    idleConnections: number;
    waitingClients: number;
  }> {
    try {
      if (!this.connectionPool) {
        return {
          totalConnections: 0,
          activeConnections: 0,
          idleConnections: 0,
          waitingClients: 0
        };
      }

      return {
        totalConnections: this.connectionPool.totalCount,
        activeConnections: this.connectionPool.totalCount - this.connectionPool.idleCount,
        idleConnections: this.connectionPool.idleCount,
        waitingClients: this.connectionPool.waitingCount
      };
    } catch (error) {
      console.error('Failed to get connection metrics:', error);
      return {
        totalConnections: 0,
        activeConnections: 0,
        idleConnections: 0,
        waitingClients: 0
      };
    }
  }

  /**
   * Test RDS connection and accessibility
   */
  async testConnection(): Promise<boolean> {
    try {
      const pool = await this.getConnection();
      const result = await pool.query('SELECT version()');
      return result.rows.length > 0;
    } catch (error) {
      console.error('RDS connection test failed:', error);
      return false;
    }
  }

  /**
   * Close connection pool
   */
  async closeConnections(): Promise<void> {
    try {
      if (this.connectionPool) {
        await this.connectionPool.end();
        this.connectionPool = null;
        console.log('AWS RDS connection pool closed');
      }
    } catch (error) {
      console.error('Error closing RDS connections:', error);
    }
  }
}

export const awsRDSService = new AWSRDSService();