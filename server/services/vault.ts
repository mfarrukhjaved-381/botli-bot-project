import vault from 'node-vault';
import { env } from 'process';

class VaultService {
  private static instance: VaultService;
  private client: vault.client;
  private initialized: boolean = false;

  private constructor() {
    this.client = vault({
      apiVersion: 'v1',
      endpoint: process.env.VAULT_ADDR || process.env.VAULT_ENDPOINT,
      token: process.env.VAULT_TOKEN
    });
  }

  public static getInstance(): VaultService {
    if (!VaultService.instance) {
      VaultService.instance = new VaultService();
    }
    return VaultService.instance;
  }

  async initialize() {
    if (this.initialized) return;

    try {
      // Check if Vault is accessible
      await this.client.health();
      
      // Initialize the secrets engine if not already initialized
      try {
        await this.client.mounts();
      } catch (e) {
        await this.client.mount({
          mount_point: 'secret',
          type: 'kv',
          options: {
            version: '2'
          }
        });
      }

      this.initialized = true;
    } catch (error) {
      console.error('Failed to initialize Vault:', error);
      throw error;
    }
  }

  async storeSecret(path: string, data: Record<string, unknown>) {
    await this.ensureInitialized();
    try {
      await this.client.write(`secret/data/${path}`, { data });
    } catch (error) {
      console.error(`Failed to store secret at ${path}:`, error);
      throw error;
    }
  }

  async getSecret(path: string): Promise<Record<string, unknown> | null> {
    await this.ensureInitialized();
    try {
      const result = await this.client.read(`secret/data/${path}`);
      return result.data.data;
    } catch (error) {
      if ((error as any).response?.statusCode === 404) {
        return null;
      }
      console.error(`Failed to retrieve secret from ${path}:`, error);
      throw error;
    }
  }

  private async ensureInitialized() {
    if (!this.initialized) {
      await this.initialize();
    }
  }
}

export const vaultService = VaultService.getInstance();
