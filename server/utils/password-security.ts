/**
 * Password Security Utilities
 * 
 * Centralized password hashing and comparison functions to ensure
 * consistent security practices across the application.
 */

import { randomBytes, scrypt, timingSafeEqual } from "crypto";
import { promisify } from "util";

const scryptAsync = promisify(scrypt);

/**
 * Hash a password using scrypt with a random salt
 * @param password - The plain text password to hash
 * @returns Promise<string> - The hashed password in format "hash.salt"
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

/**
 * Compare a supplied password with a stored hash
 * @param supplied - The plain text password to verify
 * @param stored - The stored hash in format "hash.salt"
 * @returns Promise<boolean> - True if passwords match, false otherwise
 */
export async function comparePasswords(supplied: string, stored: string): Promise<boolean> {
  try {
    // Check if we have a valid stored password format
    if (!stored || typeof stored !== 'string' || !stored.includes('.')) {
      console.error('Invalid stored password format:', stored ? stored.substring(0, 10) + '...' : 'undefined');
      return false;
    }
    
    const [hashed, salt] = stored.split(".");
    
    // Validate both parts exist
    if (!hashed || !salt) {
      console.error('Missing hash or salt in stored password');
      return false;
    }
    
    const hashedBuf = Buffer.from(hashed, "hex");
    const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
    return timingSafeEqual(hashedBuf, suppliedBuf);
  } catch (error) {
    console.error('Error comparing passwords:', error);
    return false; // Return false on error for security
  }
}