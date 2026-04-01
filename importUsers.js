require('dotenv').config();
const XLSX = require('xlsx');
const nodemailer = require('nodemailer');
const crypto = require('crypto');
const Database = require('./database');

// Hàm tạo password ngẫu nhiên 16 ký tự
function generatePassword(length = 16) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
  let password = '';
  for (let i = 0; i < length; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
}

// Setup Nodemailer
const transporter = nodemailer.createTransport({
  host: process.env.MAIL_HOST,
  port: process.env.MAIL_PORT,
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS,
  },
  tls: {
    rejectUnauthorized: false,
  },
});

// Hàm gửi email
async function sendPasswordEmail(email, username, password) {
  try {
    const mailOptions = {
      from: process.env.MAIL_FROM,
      to: email,
      subject: '🔐 Tài khoản mới được tạo - Mật khẩu tạm thời',
      html: `
        <h2>Chào mừng ${username}!</h2>
        <p>Tài khoản của bạn đã được tạo với thông tin sau:</p>
        <table border="1" cellpadding="10">
          <tr>
            <td><strong>Username:</strong></td>
            <td>${username}</td>
          </tr>
          <tr>
            <td><strong>Email:</strong></td>
            <td>${email}</td>
          </tr>
          <tr>
            <td><strong>Mật khẩu tạm thời:</strong></td>
            <td style="background-color: #f0f0f0;"><code>${password}</code></td>
          </tr>
          <tr>
            <td><strong>Role:</strong></td>
            <td>user</td>
          </tr>
        </table>
        <p style="color: red;"><strong>⚠️ Vui lòng đổi mật khẩu ngay sau khi đăng nhập.</strong></p>
        <p>Trân trọng,<br/>Admin Team</p>
      `,
    };

    await transporter.sendMail(mailOptions);
    return true;
  } catch (error) {
    console.error(`❌ Lỗi gửi email tới ${email}:`, error.message);
    return false;
  }
}

// Hàm delay (sleep)
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Hàm chính import users
async function importUsers() {
  const db = new Database();

  try {
    // Khởi tạo database
    await db.init();

    // Đọc file Excel
    console.log('\n📂 Đang đọc file user.xlsx...');
    const workbook = XLSX.readFile('./user.xlsx');
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const users = XLSX.utils.sheet_to_json(worksheet);

    console.log(`✅ Tìm thấy ${users.length} user trong file\n`);

    if (users.length === 0) {
      console.log('⚠️ File không có dữ liệu!');
      await db.close();
      return;
    }

    let successCount = 0;
    let failCount = 0;
    const results = [];

    // Loop import từng user
    for (let i = 0; i < users.length; i++) {
      const user = users[i];
      const username = user.username || user.Username || user.user_name;
      const email = user.email || user.Email;

      if (!username || !email) {
        console.log('❌ Dòng thiếu username hoặc email, bỏ qua:', user);
        failCount++;
        continue;
      }

      try {
        // Kiểm tra user đã tồn tại chưa
        const existingUser = await db.getUser(username);
        if (existingUser) {
          console.log(`⚠️ User "${username}" đã tồn tại, bỏ qua`);
          failCount++;
          continue;
        }

        // Tạo password ngẫu nhiên
        const password = generatePassword();

        // Lưu user vào database
        const newUser = await db.insertUser(username, email, password, 'user');
        console.log(`✅ Tạo user: "${username}" (ID: ${newUser.id})`);

        // Gửi email
        const emailSent = await sendPasswordEmail(email, username, password);
        if (emailSent) {
          console.log(`   📧 Gửi email thành công tới: ${email}`);
        } else {
          console.log(`   ❌ Gửi email thất bại tới: ${email}`);
        }

        successCount++;
        results.push({
          username,
          email,
          password,
          emailSent,
        });

        // Delay 2 giây trước khi tạo user tiếp theo (tránh rate limit)
        if (i < users.length - 1) {
          console.log(`⏳ Đợi 2 giây trước user tiếp theo...\n`);
          await delay(4000);
        }
      } catch (error) {
        console.error(`❌ Lỗi import user "${username}":`, error.message);
        failCount++;
      }
    }

    // In kết quả tóm tắt
    console.log('\n' + '='.repeat(60));
    console.log('📊 KẾT QUẢ IMPORT:');
    console.log('='.repeat(60));
    console.log(`✅ Thành công: ${successCount}/${users.length}`);
    console.log(`❌ Thất bại: ${failCount}/${users.length}`);
    console.log('='.repeat(60));

    // Lấy tất cả users từ database
    console.log('\n👥 DANH SÁCH USERS TRONG DATABASE:');
    const allUsers = await db.getAllUsers();
    console.log(JSON.stringify(allUsers, null, 2));

    await db.close();
  } catch (error) {
    console.error('❌ Lỗi chung:', error);
    await db.close();
    process.exit(1);
  }
}

// Chạy script
importUsers();
