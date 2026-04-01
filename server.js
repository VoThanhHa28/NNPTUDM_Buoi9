require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bodyParser = require('body-parser');
const jwt = require('jsonwebtoken');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./swagger');
const messagesRoute = require('./routes/messages');
const authRoute = require('./routes/auth');
const User = require('./models/User');

const app = express();

// ===== MIDDLEWARE =====
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// ===== STATIC FILES =====
// Để serve uploaded files
app.use('/uploads', express.static('uploads'));

// ===== DATABASE CONNECTION =====
const MONGO_URI = process.env.MONGO_URI;

mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log('✅ Connected to MongoDB');
  })
  .catch((err) => {
    console.error('❌ MongoDB connection error:', err);
    process.exit(1);
  });

// ===== MOCK MIDDLEWARE AUTH =====
// Giả sử current user là user trong database
// Trong thực tế sẽ từ JWT token

// Middleware xác thực JWT
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer <token>

  if (token) {
    // Nếu có token, xác thực nó
    jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key-change-in-production', 
      async (err, decoded) => {
        if (err) {
          return res.status(403).json({
            success: false,
            error: 'Invalid or expired token',
          });
        }
        // Lấy user từ database
        const user = await User.findById(decoded._id);
        if (user) {
          req.user = user;
          next();
        } else {
          return res.status(401).json({
            success: false,
            error: 'User not found',
          });
        }
      }
    );
  } else {
    // Nếu không có token, dùng user đầu tiên (mock)
    // Trong production, không nên dùng cách này
    User.findOne({}).then((user) => {
      if (user) {
        req.user = user;
        next();
      } else {
        return res.status(401).json({
          success: false,
          error: 'Not authenticated. Please login first or provide a token.',
        });
      }
    });
  }
};

// Apply middleware xác thực cho routes cần thiết
app.use('/api/messages', authenticateToken);

// ===== SWAGGER UI =====
console.log('✅ Registering Swagger UI routes...');
console.log('📚 Swagger spec type:', typeof swaggerSpec);
console.log('📚 Swagger spec keys:', Object.keys(swaggerSpec || {}).slice(0, 5));
app.use('/api-docs', swaggerUi.serve);
app.get('/api-docs', swaggerUi.setup(swaggerSpec, { explorer: true }));
console.log('✅ Swagger routes registered at /api-docs');

// ===== ROUTES =====
app.use('/api/auth', authRoute);
app.use('/api/messages', messagesRoute);

// ===== HEALTH CHECK =====
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running' });
});

// ===== ERROR HANDLER =====
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    success: false,
    error: err.message,
  });
});

// ===== START SERVER =====
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🚀 Server running at http://localhost:${PORT}`);
  console.log(`📨 Message API: http://localhost:${PORT}/api/messages`);
  console.log(`\n===== ROUTERS =====`);
  console.log(`GET    /api/messages/:userID    - Lấy messages với user`);
  console.log(`POST   /api/messages            - Gửi message mới`);
  console.log(`GET    /api/messages            - Lấy last message mỗi conversation`);
  console.log(`================================\n`);
});
