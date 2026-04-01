const mongoose = require('mongoose');

const messageContentSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['file', 'text'],
    required: true,
  },
  text: {
    type: String,
    required: true,
    // Nếu type='file': text là đường dẫn file
    // Nếu type='text': text là nội dung tin nhắn
  },
});

const messageSchema = new mongoose.Schema(
  {
    from: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    to: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    messageContent: messageContentSchema,
    read: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true, // createdAt, updatedAt
  }
);

// Index để tìm messages nhanh hơn
messageSchema.index({ from: 1, to: 1 });
messageSchema.index({ to: 1, from: 1 });
messageSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Message', messageSchema);
