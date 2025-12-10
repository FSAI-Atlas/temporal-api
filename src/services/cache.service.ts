import { getRedisClient } from "../db/redis";
import { config } from "../config";

const TOKEN_PREFIX = "token:";
const USER_PREFIX = "user:";

// Cache user token information
export async function cacheToken(userId: string, token: string): Promise<void> {
  const redis = getRedisClient();
  const key = `${TOKEN_PREFIX}${userId}`;

  await redis.setex(key, config.cache.tokenTTL, token);
}

// Get cached token for user
export async function getCachedToken(userId: string): Promise<string | null> {
  const redis = getRedisClient();
  const key = `${TOKEN_PREFIX}${userId}`;

  return redis.get(key);
}

// Invalidate user token cache
export async function invalidateToken(userId: string): Promise<void> {
  const redis = getRedisClient();
  const key = `${TOKEN_PREFIX}${userId}`;

  await redis.del(key);
}

// Cache user data
export async function cacheUserData(userId: string, data: Record<string, unknown>): Promise<void> {
  const redis = getRedisClient();
  const key = `${USER_PREFIX}${userId}`;

  await redis.setex(key, config.cache.tokenTTL, JSON.stringify(data));
}

// Get cached user data
export async function getCachedUserData(userId: string): Promise<Record<string, unknown> | null> {
  const redis = getRedisClient();
  const key = `${USER_PREFIX}${userId}`;

  const data = await redis.get(key);
  if (!data) return null;

  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
}

// Invalidate user data cache
export async function invalidateUserData(userId: string): Promise<void> {
  const redis = getRedisClient();
  const key = `${USER_PREFIX}${userId}`;

  await redis.del(key);
}

// Invalidate all user caches
export async function invalidateAllUserCaches(userId: string): Promise<void> {
  await Promise.all([invalidateToken(userId), invalidateUserData(userId)]);
}

// Cache with custom TTL
export async function cacheWithTTL(key: string, value: string, ttlSeconds: number): Promise<void> {
  const redis = getRedisClient();
  await redis.setex(key, ttlSeconds, value);
}

// Get cached value
export async function getCached(key: string): Promise<string | null> {
  const redis = getRedisClient();
  return redis.get(key);
}

// Delete cached value
export async function deleteCached(key: string): Promise<void> {
  const redis = getRedisClient();
  await redis.del(key);
}

