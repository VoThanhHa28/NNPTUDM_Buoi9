const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Message = require('../models/Message');

const router = express.Router();

/**
 * @swagger
 * /api/messages/{userID}:
 *   get:
 *     summary: Lấy tất cả messages 2 chiều
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userID
 *         required: true
 *         schema:
 *           type: string
 *         description: ID của user để lấy messages
 *     responses:
 *       200:
 *         description: Messages retrieved successfully
 *       401:
 *         description: Not authenticated
 */

/**
 * @swagger
 * /api/messages:
 *   post:
 *     summary: Gửi message mới
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               to:
 *                 type: string
 *                 description: User ID của người nhận
 *               type:
 *                 type: string
 *                 enum: [file, text]
 *               text:
 *                 type: string
 *                 description: Nội dung hoặc path file
 *             required: [to, type, text]
 *     responses:
 *       201:
 *         description: Message sent successfully
 *       400:
 *         description: Invalid input
 *   get:
 *     summary: Lấy last message mỗi conversation
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Last messages retrieved
 *       401:
 *         description: Not authenticated
 */

// Setup multer để upload file
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Lưu file với timestamp để tránh trùng lặp
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({ storage });

// ====== ROUTER 1: GET /:userID ======
// Lấy tất cả messages 2 chiều giữa current user (từ req.user._id) và userID
// Response: array của messages với populated user data
router.get('/:userID', async (req, res) => {
  try {
    const currentUserID = req.user._id; // ObjectId của current user
    const otherUserID = req.params.userID;

    // Tìm messages:
    // - from: currentUserID, to: otherUserID
    // - from: otherUserID, to: currentUserID
    const messages = await Message.find({
      $or: [
        { from: currentUserID, to: otherUserID },
        { from: otherUserID, to: currentUserID },
      ],
    })
      .sort({ createdAt: 1 }) // Sắp xếp theo thời gian
      .populate('from', 'username email _id')
      .populate('to', 'username email _id');

    return res.status(200).json({
      success: true,
      data: messages,
      count: messages.length,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// ====== ROUTER 2: POST / ======
// Gửi message mới
// Body: {
//   to: userID (người nhận),
//   type: "file" | "text",
//   text: "nội dung hoặc path"
// }
// Nếu type="file": upload file → lưu path vào text
// Nếu type="text": text là nội dung tin nhắn
router.post('/', upload.single('file'), async (req, res) => {
  try {
    const currentUserID = req.user._id;
    const { to, type } = req.body;
    let { text } = req.body;

    // Validation
    if (!to || !type) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: to, type',
      });
    }

    if (!['file', 'text'].includes(type)) {
      return res.status(400).json({
        success: false,
        error: 'type must be "file" or "text"',
      });
    }

    // Nếu type là file
    if (type === 'file') {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'File is required when type is "file"',
        });
      }
      // Lưu path đến file
      text = req.file.path; // Path đầy đủ hoặc relative path
    }

    // Nếu type là text
    if (type === 'text') {
      if (!text || text.trim() === '') {
        return res.status(400).json({
          success: false,
          error: 'text content is required when type is "text"',
        });
      }
    }

    // Tạo message mới
    const newMessage = new Message({
      from: currentUserID,
      to: to,
      messageContent: {
        type: type,
        text: text,
      },
    });

    await newMessage.save();

    // Populate để trả về thông tin user
    await newMessage.populate('from', 'username email _id');
    await newMessage.populate('to', 'username email _id');

    return res.status(201).json({
      success: true,
      data: newMessage,
      message: 'Message sent successfully',
    });
  } catch (error) {
    // Xóa file nếu lỗi
    if (req.file) {
      fs.unlink(req.file.path, (err) => {
        if (err) console.error('Error deleting file:', err);
      });
    }
    return res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// ====== ROUTER 3: GET / ======
// Lấy message cuối cùng của mỗi conversation
// Response: array của objects { user, lastMessage, timestamp, direction}
// direction: "from" (user gửi) hay "to" (user nhận)
router.get('/', async (req, res) => {
  try {
    const currentUserID = req.user._id;

    // Tìm tất cả messages liên quan tới current user
    const messages = await Message.find({
      $or: [{ from: currentUserID }, { to: currentUserID }],
    })
      .sort({ createdAt: -1 })
      .populate('from', 'username email _id')
      .populate('to', 'username email _id');

    // Map để lấy conversation cuối với mỗi user
    const conversationMap = {};

    messages.forEach((msg) => {
      // Xác định user khác (không phải current user)
      const otherUser =
        msg.from._id.toString() === currentUserID.toString() ? msg.to : msg.from;

      const otherUserID = otherUser._id.toString();
      const direction =
        msg.from._id.toString() === currentUserID.toString() ? 'from' : 'to';

      // Chỉ lưu message đầu tiên (mới nhất) cho mỗi user
      if (!conversationMap[otherUserID]) {
        conversationMap[otherUserID] = {
          user: {
            _id: otherUser._id,
            username: otherUser.username,
            email: otherUser.email,
          },
          lastMessage:
            msg.messageContent.type === 'file'
              ? `[File] ${msg.messageContent.text}`
              : msg.messageContent.text,
          messageType: msg.messageContent.type,
          timestamp: msg.createdAt,
          direction: direction, // "from" hay "to"
        };
      }
    });

    // Chuyển map thành array và sort theo timestamp
    const conversations = Object.values(conversationMap).sort(
      (a, b) => new Date(b.timestamp) - new Date(a.timestamp)
    );

    return res.status(200).json({
      success: true,
      data: conversations,
      count: conversations.length,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

module.exports = router;
