declare module 'speakeasy' {
  export interface SecretOptions {
    name?: string;
    length?: number;
    symbols?: boolean;
    otpauth_url?: boolean;
  }

  export interface SecretResult {
    ascii: string;
    hex: string;
    base32: string;
    otpauth_url: string;
    google_auth_qr: string;
    secret: string;
  }

  export interface TOTPVerifyOptions {
    secret: string;
    encoding?: 'ascii' | 'hex' | 'base32';
    token: string;
    window?: number;
  }

  export interface TOTPOptions {
    secret: string;
    encoding?: 'ascii' | 'hex' | 'base32';
  }

  export function generateSecret(options?: SecretOptions): SecretResult;

  export namespace totp {
    function generate(options: TOTPOptions): string;
    function verify(options: TOTPVerifyOptions): boolean;
  }
}