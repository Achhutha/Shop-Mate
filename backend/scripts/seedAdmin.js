import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import { User } from '../models/index.js';

const { ADMIN_NAME = 'Store Admin', ADMIN_EMAIL, ADMIN_PHONE = '9999999999', ADMIN_PASSWORD } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) { console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD in server/.env first'); process.exit(1); }
if (ADMIN_PASSWORD.length < 10 || /ChangeThis/i.test(ADMIN_PASSWORD) && process.env.NODE_ENV === 'production') {
  console.error('Choose a strong ADMIN_PASSWORD (10+ chars, not the example value)'); process.exit(1);
}
await connectDB();
const email = ADMIN_EMAIL.toLowerCase().trim();
const exists = await User.findOne({ email });
if (exists) {
  console.log(exists.role === 'admin' ? 'Admin already exists:' : 'A normal user with this email exists. Use a different ADMIN_EMAIL:', email);
} else {
  await User.create({ name: ADMIN_NAME, email, phone: ADMIN_PHONE, password: await bcrypt.hash(ADMIN_PASSWORD, 12), role: 'admin', isVerified: true });
  console.log('Admin created:', email);
}
await mongoose.disconnect();
