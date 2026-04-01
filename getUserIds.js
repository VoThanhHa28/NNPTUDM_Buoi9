require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');

mongoose
  .connect(process.env.MONGO_URI)
  .then(async () => {
    console.log('✅ Connected to MongoDB\n');
    
    const users = await User.find();
    
    console.log('📋 USER IDs FOR POSTMAN TESTING:\n');
    console.log('================================\n');
    
    users.forEach((user, idx) => {
      console.log(`${idx + 1}. ${user.username}`);
      console.log(`   Email: ${user.email}`);
      console.log(`   ID: ${user._id}`);
      console.log('');
    });
    
    console.log('================================\n');
    console.log('🔑 Default password for all users: password123\n');
    
    if (users.length >= 2) {
      console.log('💡 EXAMPLE POSTMAN REQUEST:');
      console.log(`\nGET /api/messages/${users[1]._id}`);
      console.log(`Authorization: Bearer {token từ login}\n`);
    }
    
    mongoose.connection.close();
  })
  .catch(err => {
    console.error('❌ Connection error:', err);
    process.exit(1);
  });
