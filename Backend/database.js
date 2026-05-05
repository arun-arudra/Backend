const { Pool } = require('pg');
require('dotenv').config();

// Enable SSL only for Azure PostgreSQL (cloud)
const dbHost = process.env.DB_HOST || 'localhost';
const useSSL = dbHost.includes('.database.azure.com');

const pool = new Pool({
  host: dbHost,
  port: process.env.DB_PORT || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'socialfeed',
  // Azure PostgreSQL requires SSL, local Docker does not
  ssl: useSSL ? { rejectUnauthorized: false } : false,
});

// Initialize database tables
async function initDatabase() {
  try {
    // Users table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Posts table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS posts (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id),
        username VARCHAR(255),
        content TEXT NOT NULL,
        likes INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // News table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS news (
        id SERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        description TEXT NOT NULL,
        category VARCHAR(100),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    console.log('✅ Database tables initialized');

    // Insert sample data if tables are empty
    const postsCount = await pool.query('SELECT COUNT(*) FROM posts');
    if (parseInt(postsCount.rows[0].count) === 0) {
      await insertSampleData();
    }
  } catch (error) {
    console.error('❌ Database initialization error:', error);
    throw error;
  }
}

async function insertSampleData() {
  try {
    // Insert sample users
    const users = [
      { username: 'john_doe', password: '$2a$10$X7K2Y3Zp9L1mN5Q8R4T6V.W8Y0Z2A4B6C8D0E2F4G6H8I0J2K4L6M8' }, // password: demo123
      { username: 'jane_smith', password: '$2a$10$X7K2Y3Zp9L1mN5Q8R4T6V.W8Y0Z2A4B6C8D0E2F4G6H8I0J2K4L6M8' },
      { username: 'mike_wilson', password: '$2a$10$X7K2Y3Zp9L1mN5Q8R4T6V.W8Y0Z2A4B6C8D0E2F4G6H8I0J2K4L6M8' }
    ];

    for (const user of users) {
      await pool.query(
        'INSERT INTO users (username, password) VALUES ($1, $2) ON CONFLICT (username) DO NOTHING',
        [user.username, user.password]
      );
    }

    // Insert sample posts
    const posts = [
      { username: 'john_doe', content: 'Just launched my new project! Really excited about this 🚀', likes: 15 },
      { username: 'jane_smith', content: 'Beautiful sunset today at the beach 🌅', likes: 23 },
      { username: 'mike_wilson', content: 'Learning Docker and loving it! Container magic ✨', likes: 8 },
      { username: 'john_doe', content: 'Coffee and code, the perfect combination ☕💻', likes: 12 },
      { username: 'jane_smith', content: 'Just finished reading an amazing book on AI!', likes: 19 }
    ];

    for (const post of posts) {
      await pool.query(
        'INSERT INTO posts (username, content, likes) VALUES ($1, $2, $3)',
        [post.username, post.content, post.likes]
      );
    }

    // Insert sample news
    const news = [
      { title: 'Tech Giant Announces New AI Features', description: 'Revolutionary AI capabilities coming to consumer devices', category: 'Technology' },
      { title: 'Global Climate Summit Begins', description: 'World leaders gather to discuss climate action', category: 'World' },
      { title: 'Stock Market Hits New High', description: 'Major indices reach record levels amid positive economic data', category: 'Business' },
      { title: 'New Study on Remote Work Benefits', description: 'Research shows improved productivity and work-life balance', category: 'Lifestyle' }
    ];

    for (const item of news) {
      await pool.query(
        'INSERT INTO news (title, description, category) VALUES ($1, $2, $3)',
        [item.title, item.description, item.category]
      );
    }

    console.log('✅ Sample data inserted');
  } catch (error) {
    console.error('❌ Error inserting sample data:', error);
  }
}

module.exports = { pool, initDatabase };
