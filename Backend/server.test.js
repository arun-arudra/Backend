const request = require('supertest');
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');

// Create a minimal test app
const createTestApp = () => {
  const app = express();
  app.use(cors());
  app.use(express.json());

  const JWT_SECRET = 'test-secret';

  // Mock middleware
  const authenticateToken = (req, res, next) => {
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
  };

  // Health endpoint
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'Server is running' });
  });

  // Protected route for testing auth
  app.get('/api/protected', authenticateToken, (req, res) => {
    res.json({ message: 'Access granted', user: req.user });
  });

  return { app, JWT_SECRET };
};

describe('API Endpoints', () => {
  let app;
  let JWT_SECRET;

  beforeAll(() => {
    const testApp = createTestApp();
    app = testApp.app;
    JWT_SECRET = testApp.JWT_SECRET;
  });

  describe('GET /api/health', () => {
    it('should return health status', async () => {
      const response = await request(app).get('/api/health');
      
      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        status: 'ok',
        message: 'Server is running'
      });
    });
  });

  describe('Authentication Middleware', () => {
    it('should reject requests without token', async () => {
      const response = await request(app).get('/api/protected');
      
      expect(response.status).toBe(401);
      expect(response.body.error).toBe('Access token required');
    });

    it('should reject requests with invalid token', async () => {
      const response = await request(app)
        .get('/api/protected')
        .set('Authorization', 'Bearer invalid-token');
      
      expect(response.status).toBe(403);
      expect(response.body.error).toBe('Invalid or expired token');
    });

    it('should accept requests with valid token', async () => {
      const token = jwt.sign(
        { id: 1, username: 'testuser' },
        JWT_SECRET,
        { expiresIn: '1h' }
      );

      const response = await request(app)
        .get('/api/protected')
        .set('Authorization', `Bearer ${token}`);
      
      expect(response.status).toBe(200);
      expect(response.body.message).toBe('Access granted');
      expect(response.body.user.username).toBe('testuser');
    });
  });
});

describe('Input Validation', () => {
  it('should validate username length', () => {
    const isValidUsername = (username) => username && username.length >= 3;
    
    expect(isValidUsername('ab')).toBeFalsy();
    expect(isValidUsername('abc')).toBeTruthy();
    expect(isValidUsername('testuser')).toBeTruthy();
    expect(isValidUsername('')).toBeFalsy();
    expect(isValidUsername(null)).toBeFalsy();
  });

  it('should validate password length', () => {
    const isValidPassword = (password) => password && password.length >= 6;
    
    expect(isValidPassword('12345')).toBeFalsy();
    expect(isValidPassword('123456')).toBeTruthy();
    expect(isValidPassword('password123')).toBeTruthy();
    expect(isValidPassword('')).toBeFalsy();
  });

  it('should validate post content', () => {
    const isValidPostContent = (content) => content && content.trim().length > 0;
    
    expect(isValidPostContent('')).toBeFalsy();
    expect(isValidPostContent('   ')).toBeFalsy();
    expect(isValidPostContent('Hello World')).toBeTruthy();
  });
});

describe('JWT Token Generation', () => {
  it('should generate valid tokens', () => {
    const secret = 'test-secret';
    const payload = { id: 1, username: 'testuser' };
    
    const token = jwt.sign(payload, secret, { expiresIn: '7d' });
    const decoded = jwt.verify(token, secret);
    
    expect(decoded.id).toBe(1);
    expect(decoded.username).toBe('testuser');
  });

  it('should expire tokens', () => {
    const secret = 'test-secret';
    const payload = { id: 1, username: 'testuser' };
    
    // Create an already expired token
    const token = jwt.sign(payload, secret, { expiresIn: '-1s' });
    
    expect(() => jwt.verify(token, secret)).toThrow();
  });
});
