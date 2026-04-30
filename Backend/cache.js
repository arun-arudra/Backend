const redis = require('redis');
require('dotenv').config();

let redisClient = null;

async function initRedis() {
  try {
    redisClient = redis.createClient({
      socket: {
        host: process.env.REDIS_HOST || 'localhost',
        port: process.env.REDIS_PORT || 6379,
      },
    });

    redisClient.on('error', (err) => {
      console.error('❌ Redis Client Error:', err);
    });

    redisClient.on('connect', () => {
      console.log('✅ Redis connected');
    });

    await redisClient.connect();
    return redisClient;
  } catch (error) {
    console.error('❌ Redis initialization error:', error);
    return null;
  }
}

// Get cached data
async function getCache(key) {
  if (!redisClient || !redisClient.isOpen) {
    return null;
  }
  try {
    const data = await redisClient.get(key);
    return data ? JSON.parse(data) : null;
  } catch (error) {
    console.error('Cache get error:', error);
    return null;
  }
}

// Set cached data with expiration (in seconds)
async function setCache(key, data, expirationInSeconds = 300) {
  if (!redisClient || !redisClient.isOpen) {
    return false;
  }
  try {
    await redisClient.setEx(key, expirationInSeconds, JSON.stringify(data));
    return true;
  } catch (error) {
    console.error('Cache set error:', error);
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
