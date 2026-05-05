const redis = require('redis');
require('dotenv').config();

let redisClient = null;
let redisAvailable = false;

async function initRedis() {
  // Skip Redis if no host is configured (optional in production)
  if (!process.env.REDIS_HOST) {
    console.log('⚠️ Redis not configured - caching disabled');
    return null;
  }
  
  try {
    redisClient = redis.createClient({
      socket: {
        host: process.env.REDIS_HOST,
        port: process.env.REDIS_PORT || 6379,
      },
    });

    redisClient.on('error', (err) => {
      console.error('❌ Redis Client Error:', err.message);
      redisAvailable = false;
    });

    redisClient.on('connect', () => {
      console.log('✅ Redis connected');
      redisAvailable = true;
    });

    await redisClient.connect();
    redisAvailable = true;
    return redisClient;
  } catch (error) {
    console.warn('⚠️ Redis unavailable - caching disabled:', error.message);
    redisAvailable = false;
    return null;
  }
}

// Get cached data
async function getCache(key) {
  if (!redisAvailable || !redisClient || !redisClient.isOpen) {
    return null;
  }
  try {
    const data = await redisClient.get(key);
    return data ? JSON.parse(data) : null;
  } catch (error) {
    console.error('Cache get error:', error.message);
    return null;
  }
}

// Set cached data with expiration (in seconds)
async function setCache(key, data, expirationInSeconds = 300) {
  if (!redisAvailable || !redisClient || !redisClient.isOpen) {
    return false;
  }
  try {
    await redisClient.setEx(key, expirationInSeconds, JSON.stringify(data));
    return true;
  } catch (error) {
    console.error('Cache set error:', error.message);
    return false;
  }
}

// Delete cached data
async function deleteCache(key) {
  if (!redisClient || !redisClient.isOpen) {
    return false;
  }
  try {
    await redisClient.del(key);
    return true;
  } catch (error) {
    console.error('Cache delete error:', error);
    return false;
  }
}

// Clear cache by pattern
async function clearCachePattern(pattern) {
  if (!redisClient || !redisClient.isOpen) {
    return false;
  }
  try {
    const keys = await redisClient.keys(pattern);
    if (keys.length > 0) {
      await redisClient.del(keys);
    }
    return true;
  } catch (error) {
    console.error('Cache clear pattern error:', error);
    return false;
  }
}

module.exports = {
  initRedis,
  getCache,
  setCache,
  deleteCache,
  clearCachePattern,
};
