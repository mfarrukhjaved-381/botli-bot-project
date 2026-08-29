import { SecretsManagerClient, CreateSecretCommand, UpdateSecretCommand, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';
import { storage } from '../storage';
import { awsSecretsManager } from './aws-secrets-manager';

/**
 * Migration service to move API keys from database to AWS Secrets Manager
 */
export class SecretsMigrationService {
  private client: SecretsManagerClient;

  constructor() {
    this.client = new SecretsManagerClient({
      region: process.env.AWS_REGION || 'us-east-2',
    });
  }

  /**
   * Migrate all exchange credentials from database to AWS Secrets Manager
   */
  async migrateAllCredentials(): Promise<void> {
    console.log('Starting migration of exchange credentials to AWS Secrets Manager...');
    
    try {
      // Get all exchange credentials from database
      const allCredentials = await storage.getAllExchangeCredentials();
      
      for (const cred of allCredentials) {
        await this.migrateUserExchangeCredentials(cred.userId, cred.exchange, {
          apiKey: cred.apiKey,
          apiSecret: cred.apiSecret,
          passphrase: cred.passphrase || undefined,
          sandbox: cred.sandbox || false
        });
      }
      
      console.log(`Successfully migrated ${allCredentials.length} exchange credentials to AWS Secrets Manager`);
    } catch (error) {
      console.error('Migration failed:', error);
      throw error;
    }
  }

  /**
   * Migrate individual user's exchange credentials
   */
  async migrateUserExchangeCredentials(
    userId: number,
    exchange: string,
    credentials: {
      apiKey: string;
      apiSecret: string;
      passphrase?: string;
      sandbox: boolean;
    }
  ): Promise<void> {
    const secretName = `bingbot/user/${userId}/exchange/${exchange}`;
    
    const secretValue = {
      api_key: credentials.apiKey,
      api_secret: credentials.apiSecret,
      passphrase: credentials.passphrase,
      sandbox: credentials.sandbox,
      migrated_at: new Date().toISOString(),
      user_id: userId,
      exchange: exchange
    };

    try {
      // Try to create the secret
      const createCommand = new CreateSecretCommand({
        Name: secretName,
        SecretString: JSON.stringify(secretValue),
        Description: `Exchange credentials for user ${userId} on ${exchange}`,
        Tags: [
          { Key: 'Environment', Value: process.env.NODE_ENV || 'development' },
          { Key: 'Service', Value: 'bingbot' },
          { Key: 'Exchange', Value: exchange },
          { Key: 'UserId', Value: userId.toString() }
        ]
      });

      await this.client.send(createCommand);
      console.log(`Created secret for user ${userId}, exchange ${exchange}`);
    } catch (error: any) {
      // If secret already exists, update it
      if (error.name === 'ResourceExistsException') {
        const updateCommand = new UpdateSecretCommand({
          SecretId: secretName,
          SecretString: JSON.stringify(secretValue)
        });

        await this.client.send(updateCommand);
        console.log(`Updated existing secret for user ${userId}, exchange ${exchange}`);
      } else {
        console.error(`Failed to create/update secret for user ${userId}, exchange ${exchange}:`, error);
        throw error;
      }
    }
  }

  /**
   * Verify migration by comparing database and AWS Secrets Manager
   */
  async verifyMigration(): Promise<{ success: boolean; issues: string[] }> {
    const issues: string[] = [];
    
    try {
      const allCredentials = await storage.getAllExchangeCredentials();
      
      for (const cred of allCredentials) {
        const secretName = `bingbot/user/${cred.userId}/exchange/${cred.exchange}`;
        
        try {
          const command = new GetSecretValueCommand({ SecretId: secretName });
          const response = await this.client.send(command);
          
          if (!response.SecretString) {
            issues.push(`Secret ${secretName} exists but has no value`);
            continue;
          }
          
          const secretData = JSON.parse(response.SecretString);
          
          // Verify key fields match
          if (secretData.api_key !== cred.apiKey) {
            issues.push(`API key mismatch for ${secretName}`);
          }
          if (secretData.api_secret !== cred.apiSecret) {
            issues.push(`API secret mismatch for ${secretName}`);
          }
          
        } catch (error) {
          issues.push(`Failed to retrieve secret ${secretName}: ${error}`);
        }
      }
      
      return {
        success: issues.length === 0,
        issues
      };
    } catch (error) {
      return {
        success: false,
        issues: [`Migration verification failed: ${error}`]
      };
    }
  }

  /**
   * Clean up database credentials after successful migration
   */
  async cleanupDatabaseCredentials(): Promise<void> {
    console.log('WARNING: This will remove all API credentials from the database');
    console.log('Make sure migration is verified before running this');
    
    // For safety, we'll update to placeholder values instead of deleting
    const allCredentials = await storage.getAllExchangeCredentials();
    
    for (const cred of allCredentials) {
      await storage.updateExchangeCredentials(cred.id, {
        apiKey: `migrated-to-aws-secrets-${cred.id}`,
        apiSecret: `migrated-to-aws-secrets-${cred.id}`,
        passphrase: null
      });
    }
    
    console.log(`Updated ${allCredentials.length} database records to indicate migration`);
  }
}

export const secretsMigration = new SecretsMigrationService();