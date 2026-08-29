import { User } from "@shared/schema";

// Session-level user cache to eliminate repeated database lookups
interface CachedUser extends User {
  cachedAt: number;
}

// Cache users for 5 minutes (300 seconds)
const CACHE_TTL = 5 * 60 * 1000;
const userCache = new Map<number, CachedUser>();

export function getCachedUser(userId: number): User | null {
  const cached = userCache.get(userId);
  if (!cached) return null;
  
  // Check if cache is still valid
  if (Date.now() - cached.cachedAt > CACHE_TTL) {
    userCache.delete(userId);
    return null;
  }
  
  // Return user without cache metadata
  const { cachedAt, ...user } = cached;
  return user;
}

export function setCachedUser(user: User): void {
  userCache.set(user.id, {
    ...user,
    cachedAt: Date.now()
  });
}

export function invalidateUserCache(userId: number): void {
  userCache.delete(userId);
}

export function clearUserCache(): void {
  userCache.clear();
}

// Clean up expired entries every 10 minutes
setInterval(() => {
  const now = Date.now();
  for (const [userId, cached] of userCache.entries()) {
    if (now - cached.cachedAt > CACHE_TTL) {
      userCache.delete(userId);
    }
  }
}, 10 * 60 * 1000);