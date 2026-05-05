const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { pool, initDatabase } = require('./database');
const { initRedis, getCache, setCache, deleteCache } = require('./cache');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

// CORS configuration - allow frontend origins
const corsOptions = {
  origin: [
    'http://localhost:3000',
    'https://myapp-frontend.orangepebble-e1ef94aa.centralus.azurecontainerapps.io',
    /\.azurecontainerapps\.io$/  // Allow all Azure Container Apps domains
  ],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
};

// Security middleware
app.use(helmet());
app.use(cors(corsOptions));
app.use(express.json({ limit: '10kb' })); // Limit body size

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: { error: 'Too many requests, please try again later.' }
});
app.use('/api/', limiter);

// Auth middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
}

// Routes

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

// Signup
app.post('/api/signup', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    if (username.length < 3 || password.length < 6) {
      return res.status(400).json({ error: 'Username must be 3+ chars, password 6+ chars' });
    }

    // Check if user exists
    const existingUser = await pool.query('SELECT * FROM users WHERE username = $1', [username]);
    if (existingUser.rows.length > 0) {
      return res.status(400).json({ error: 'Username already exists' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Insert user
    const result = await pool.query(
      'INSERT INTO users (username, password) VALUES ($1, $2) RETURNING id, username',
      [username, hashedPassword]
    );

    const user = result.rows[0];
    const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({
      message: 'User created successfully',
      token,
      user: { id: user.id, username: user.username }
    });
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Login
app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    // Find user
    const result = await pool.query('SELECT * FROM users WHERE username = $1', [username]);
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const user = result.rows[0];

    // Check password
    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    // Create token
    const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });

    res.json({
      message: 'Login successful',
      token,
      user: { id: user.id, username: user.username }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get all posts (feed)
app.get('/api/posts', authenticateToken, async (req, res) => {
  try {
    // Try to get from cache first
    const cacheKey = 'posts:all';
    const cachedPosts = await getCache(cacheKey);
    
    if (cachedPosts) {
      console.log('📦 Posts served from cache');
      return res.json(cachedPosts);
    }

    // If not in cache, fetch from database
    const result = await pool.query(
      'SELECT id, username, content, likes, created_at FROM posts ORDER BY created_at DESC LIMIT 50'
    );
    
    // Store in cache for 60 seconds
    await setCache(cacheKey, result.rows, 60);
    console.log('💾 Posts cached');
    
    res.json(result.rows);
  } catch (error) {
    console.error('Get posts error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create a post
app.post('/api/posts', authenticateToken, async (req, res) => {
  try {
    const { content } = req.body;
    if (!content || content.trim().length === 0) {
      return res.status(400).json({ error: 'Post content is required' });
    }

    const result = await pool.query(
      'INSERT INTO posts (username, content, likes) VALUES ($1, $2, 0) RETURNING *',
      [req.user.username, content]
    );

    // Invalidate posts cache
    await deleteCache('posts:all');
    console.log('🗑️  Posts cache invalidated');

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Create post error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Like a post
app.post('/api/posts/:id/like', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      'UPDATE posts SET likes = likes + 1 WHERE id = $1 RETURNING *',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }

    // Invalidate posts cache
    await deleteCache('posts:all');
    console.log('🗑️  Posts cache invalidated');

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Like post error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get news
app.get('/api/news', authenticateToken, async (req, res) => {
  try {
    // Try to get from cache first
    const cacheKey = 'news:all';
    const cachedNews = await getCache(cacheKey);
    
    if (cachedNews) {
      console.log('📦 News served from cache');
      return res.json(cachedNews);
    }

    // If not in cache, fetch from database
    const result = await pool.query(
      'SELECT * FROM news ORDER BY created_at DESC LIMIT 20'
    );
    
    // Store in cache for 5 minutes
    await setCache(cacheKey, result.rows, 300);
    console.log('💾 News cached');
    
    res.json(result.rows);
  } catch (error) {
    console.error('Get news error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get suggested users (users to follow)
app.get('/api/suggested-users', authenticateToken, async (req, res) => {
  try {
    // Try to get from cache first
    const cacheKey = `users:suggested:${req.user.username}`;
    const cachedUsers = await getCache(cacheKey);
    
    if (cachedUsers) {
      console.log('📦 Suggested users served from cache');
      return res.json(cachedUsers);
    }

    // If not in cache, fetch from database
    const result = await pool.query(
      'SELECT id, username, created_at FROM users WHERE username != $1 ORDER BY created_at DESC LIMIT 5',
      [req.user.username]
    );
    
    // Store in cache for 3 minutes
    await setCache(cacheKey, result.rows, 180);
    console.log('💾 Suggested users cached');
    
    res.json(result.rows);
  } catch (error) {
    console.error('Get suggested users error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Start server
async function startServer() {
  try {
    // Wait for database to be ready and initialize
    let retries = 10;
    while (retries > 0) {
      try {
        await pool.query('SELECT 1');
        console.log('✅ Database connected');
        break;
      } catch (err) {
        console.log(`⏳ Waiting for database... (${retries} retries left)`);
        retries--;
        if (retries === 0) {
          throw err;
        }
        await new Promise(resolve => setTimeout(resolve, 3000));
      }
    }

    await initDatabase();

    // Initialize Redis
    await initRedis();

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`✅ Server running on port ${PORT}`);
      console.log(`🚀 API available at http://localhost:${PORT}/api`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
