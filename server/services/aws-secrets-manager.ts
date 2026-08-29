/**
 * AWS Secrets Manager Integration
 *
 * This service handles reading encrypted credentials from AWS Secrets Manager
 * and provides a clean interface for the application to access secrets.
 */

import {
  SecretsManagerClient,
  GetSecretValueCommand,
} from "@aws-sdk/client-secrets-manager";

export class AWSSecretsManager {
  private client: SecretsManagerClient;
  private secretsCache: Map<string, any> = new Map();
  private cacheExpiry: Map<string, number> = new Map();
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  constructor() {
    this.client = new SecretsManagerClient({
      region: process.env.AWS_REGION || "us-east-2",
    });
  }

  /**
   * Get a secret from AWS Secrets Manager with caching
   */
  private async getSecret(secretName: string): Promise<any> {
    const now = Date.now();

    // Check cache first
    if (this.secretsCache.has(secretName)) {
      const expiry = this.cacheExpiry.get(secretName) || 0;
      if (now < expiry) {
        return this.secretsCache.get(secretName);
      }
    }

    try {
      const command = new GetSecretValueCommand({ SecretId: secretName });
      const response = await this.client.send(command);

      if (!response.SecretString) {
        throw new Error(`Secret ${secretName} has no string value`);
      }

      const secretValue = JSON.parse(response.SecretString);

      // Cache the result
      this.secretsCache.set(secretName, secretValue);
      this.cacheExpiry.set(secretName, now + this.CACHE_TTL);

      return secretValue;
    } catch (error) {
      console.error(`Failed to retrieve secret ${secretName}:`, error);
      throw error;
    }
  }

  /**
   * Get email credentials
   */
  async getEmailCredentials() {
    const secrets = await this.getSecret("bingbot/email-credentials");
    return {
      emailUser: secrets.emailUser || secrets.EMAIL_USER,
      emailPass: secrets.emailPass || secrets.EMAIL_PASS,
      emailSecretKey: secrets.emailSecretKey || secrets.EMAIL_SECRET_KEY,
    };
  }

  /**
   * Get admin credentials
   */
  async getAdminCredentials() {
    const secrets = await this.getSecret("bingbot/admin-credentials");
    return {
      adminEmail: secrets.ADMIN_EMAIL,
      adminPassword: secrets.ADMIN_PASSWORD,
    };
  }

  /**
   * Get security keys
   */
  async getSecurityKeys() {
    const secrets = await this.getSecret("bingbot/security-keys");
    return {
      sessionSecret: secrets.SESSION_SECRET,
      jwtSecret: secrets.JWT_SECRET,
    };
  }

  /**
   * Get Stripe credentials
   */
  async getStripeCredentials() {
    const secrets = await this.getSecret("bingbot/stripe-credentials");
    return {
      stripeSecretKey: secrets.STRIPE_SECRET_KEY,
      stripePublicKey: secrets.VITE_STRIPE_PUBLIC_KEY,
    };
  }

  /**
   * Get Coinbase credentials
   */
  async getCoinbaseCredentials() {
    const secrets = await this.getSecret("bingbot/coinbase-credentials");
    return {
      apiKey: secrets.COINBASE_API_KEY,
      apiSecret: secrets.COINBASE_API_SECRET,
    };
  }

  /**
   * Get exchange credentials for a specific bot
   */
  async getExchangeCredentials(botId: number, exchange: string) {
    try {
      const secretName = `bingbot/bot-${botId}-${exchange}-credentials`;
      const secrets = await this.getSecret(secretName);
      return {
        apiKey: secrets.API_KEY,
        apiSecret: secrets.API_SECRET,
        passphrase: secrets.PASSPHRASE || undefined,
      };
    } catch (error) {
      // If bot-specific credentials don't exist, fall back to global exchange credentials
      if (exchange.toLowerCase() === "coinbase") {
        return await this.getCoinbaseCredentials();
      }
      throw error;
    }
  }

  /**
   * Store exchange credentials for a specific bot
   */
  async storeExchangeCredentials(
    botId: number,
    exchange: string,
    credentials: {
      apiKey: string;
      apiSecret: string;
      passphrase?: string;
    }
  ) {
    const secretName = `bingbot/bot-${botId}-${exchange}-credentials`;

    try {
      const { CreateSecretCommand, UpdateSecretCommand } = await import(
        "@aws-sdk/client-secrets-manager"
      );

      const secretValue = {
        API_KEY: credentials.apiKey,
        API_SECRET: credentials.apiSecret,
        ...(credentials.passphrase && { PASSPHRASE: credentials.passphrase }),
      };

      // Try to update existing secret first
      try {
        const updateCommand = new UpdateSecretCommand({
          SecretId: secretName,
          SecretString: JSON.stringify(secretValue),
        });
        await this.client.send(updateCommand);
      } catch (updateError: any) {
        if (updateError.name === "ResourceNotFoundException") {
          // Secret doesn't exist, create it
          const createCommand = new CreateSecretCommand({
            Name: secretName,
            SecretString: JSON.stringify(secretValue),
            Description: `Bot ${botId} ${exchange} exchange credentials`,
            KmsKeyId: "alias/aws/secretsmanager",
          });
          await this.client.send(createCommand);
        } else {
          throw updateError;
        }
      }

      // Clear cache for this secret
      this.secretsCache.delete(secretName);
      this.cacheExpiry.delete(secretName);
    } catch (error) {
      console.error(
        `Failed to store credentials for bot ${botId} on ${exchange}:`,
        error
      );
      throw error;
    }
  }

  /**
   * Clear all cached secrets (useful for testing or forced refresh)
   */
  clearCache() {
    this.secretsCache.clear();
    this.cacheExpiry.clear();
  }
}

// Export a singleton instance
export const awsSecretsManager = new AWSSecretsManager();
