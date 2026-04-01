require('dotenv').config();
const mongoose = require('mongoose');
const bcryptjs = require('bcryptjs');
const User = require('./models/User');
const Message = require('./models/Message');

const MONGO_URI = process.env.MONGO_URI;

// Connect to MongoDB
mongoose
  .connect(MONGO_URI)
  .then(async () => {
    console.log('✅ Connected to MongoDB');

    try {
      // Xóa tất cả users và messages cũ
      await User.deleteMany({});
      await Message.deleteMany({});
      console.log('🗑️  Cleared old users and messages');

      // Hash passwords
      const salt = await bcryptjs.genSalt(10);
      const hashedPassword = await bcryptjs.hash('password123', salt);

      // Tạo sample users
      const sampleUsers = [
        {
          username: 'user1',
          email: 'user1@example.com',
          password: hashedPassword,
          role: 'user',
        },
        {
          username: 'user2',
          email: 'user2@example.com',
          password: hashedPassword,
          role: 'user',
        },
        {
          username: 'user3',
          email: 'user3@example.com',
          password: hashedPassword,
          role: 'user',
        },
      ];

      const createdUsers = await User.insertMany(sampleUsers);
      console.log(`✅ Created ${createdUsers.length} users`);

      // Lấy user IDs
      const [user1, user2, user3] = createdUsers;

      // Tạo sample messages
      const sampleMessages = [
        {
          from: user1._id,
          to: user2._id,
          messageContent: {
            type: 'text',
            text: 'Chào user2, bạn khỏe không?',
          },
        },
        {
          from: user2._id,
          to: user1._id,
          messageContent: {
            type: 'text',
            text: 'Khỏe, cảm ơn bạn. Còn bạn thì sao?',
          },
        },
        {
          from: user1._id,
          to: user2._id,
          messageContent: {
            type: 'file',
            text: '/uploads/document-1712062400000-123456789.pdf',
          },
        },
        {
          from: user1._id,
          to: user3._id,
          messageContent: {
            type: 'text',
            text: 'Hi user3! Có tin gì không?',
          },
        },
        {
          from: user3._id,
          to: user1._id,
          messageContent: {
            type: 'text',
            text: 'Hay lắm. Project đang tiến hành tốt!',
          },
        },
        {
          from: user2._id,
          to: user3._id,
          messageContent: {
            type: 'text',
            text: 'Cùng họp hôm nay được không?',
          },
        },
      ];

      // Insert sample messages
      const result = await Message.insertMany(sampleMessages);
      console.log(`✅ Created ${result.length} sample messages`);

      // Show all users
      console.log('\n👥 All Users:');
      const allUsers = await User.find().select('_id username email role');
      console.table(allUsers);

      // Show all messages with populated user data
      console.log('\n📨 All Messages:');
      const allMessages = await Message.find()
        .populate('from', 'username email')
        .populate('to', 'username email');
      console.table(
        allMessages.map((m) => ({
          from: m.from.username,
          to: m.to.username,
          type: m.messageContent.type,
          content: m.messageContent.text.substring(0, 30),
          createdAt: m.createdAt,
        }))
      );

      console.log('\n✅ Seed data completed!');
      console.log('\nNow test these routers in Postman:');
      console.log(
        `1. GET http://localhost:3000/api/messages/${user2._id} (messages giữa user1 ↔ user2)`
      );
      console.log(
        '2. POST http://localhost:3000/api/messages (gửi message mới)'
      );
      console.log(
        '3. GET http://localhost:3000/api/messages (lấy last message mỗi conversation)'
      );

      process.exit(0);
    } catch (error) {
      console.error('❌ Error seeding data:', error);
      process.exit(1);
    }
  })
  .catch((err) => {
    console.error('❌ MongoDB connection error:', err);
    process.exit(1);
  });

