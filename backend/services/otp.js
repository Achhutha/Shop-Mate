import bcrypt from 'bcryptjs';
import { OTP } from '../models/index.js';
import { fail, genOtp } from '../utils/index.js';
import { sendMail, otpEmail } from './mail.js';

const MAX_ATTEMPTS = 5;

export async function sendOtp(email, purpose) {
  const rec = await OTP.findOne({ email, purpose });
  if (rec && Date.now() - rec.lastSentAt.getTime() < 60_000)
    fail(429, 'Please wait a minute before requesting another OTP');
  const otp = genOtp();
  await OTP.findOneAndUpdate(
    { email, purpose },
    { otpHash: await bcrypt.hash(otp, 10), expiresAt: new Date(Date.now() + 5 * 60_000), attempts: 0, lastSentAt: new Date() },
    { upsert: true, new: true }
  );
  await sendMail(email, purpose === 'reset' ? 'Your password reset code' : 'Verify your email', otpEmail(otp, purpose), `OTP: ${otp}`);
}

export async function checkOtp(email, purpose, otp) {
  const rec = await OTP.findOne({ email, purpose });
  if (!rec || rec.expiresAt < new Date()) fail(400, 'OTP expired or not found. Request a new one');
  if (rec.attempts >= MAX_ATTEMPTS) fail(429, 'Too many wrong attempts. Request a new OTP');
  const ok = await bcrypt.compare(String(otp), rec.otpHash);
  if (!ok) {
    rec.attempts += 1;
    await rec.save();
    fail(400, 'Incorrect OTP');
  }
  await rec.deleteOne();
}
