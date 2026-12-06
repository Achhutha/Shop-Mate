import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { body } from 'express-validator';
import { User, OTP } from '../models/index.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { fail, sign } from '../utils/index.js';
import { sendOtp, checkOtp } from '../services/otp.js';
import { logAudit } from '../services/auditService.js';

const r = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 25, message: { message: 'Too many attempts. Try again later' } });
const email = body('email').isEmail().withMessage('Valid email required').normalizeEmail();
const password = body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
  .matches(/\d/).withMessage('Password must contain a number').matches(/[A-Za-z]/).withMessage('Password must contain a letter');
const otpRule = body('otp').matches(/^\d{6}$/).withMessage('OTP must be 6 digits');
const out = (u) => ({ _id: u._id, name: u.name, email: u.email, phone: u.phone, role: u.role });

const issue = (res, user, remember) => {
  const token = sign(user._id);
  res.cookie('token', token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', ...(remember ? { maxAge: 7 * 864e5 } : {}) });
  return token;
};

r.post('/register', limiter, [
  body('name').trim().isLength({ min: 2 }).withMessage('Full name is required'),
  email,
  body('phone').matches(/^[0-9+\-\s]{8,15}$/).withMessage('Valid phone number required'),
  password,
  body('confirmPassword').custom((v, { req }) => v === req.body.password).withMessage('Passwords do not match'),
  body('terms').custom((v) => v === true || v === 'true').withMessage('You must accept the terms and conditions'),
], validate, async (req, res) => {
  const { name, email, phone, password } = req.body;
  const hash = await bcrypt.hash(password, 12);
  const existing = await User.findOne({ email });
  if (existing?.isVerified) fail(409, 'An account with this email already exists');
  if (existing) Object.assign(existing, { name, phone, password: hash }), await existing.save();
  else await User.create({ name, email, phone, password: hash });
  await sendOtp(email, 'verify');
  res.status(201).json({ message: 'OTP sent to your email', email });
});

r.post('/verify-otp', limiter, [email, otpRule], validate, async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (!user) fail(404, 'Account not found');
  await checkOtp(user.email, 'verify', req.body.otp);
  user.isVerified = true;
  await user.save();
  logAudit({
    user: user._id,
    action: 'USER_EMAIL_VERIFIED',
    resource: 'User',
    resourceId: user._id,
    before: { isVerified: false },
    after: { isVerified: true },
    req,
  });
  res.json({ message: 'Email verified. You can now log in' });
});

r.post('/resend-otp', limiter, [email], validate, async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (user && !user.isVerified) await sendOtp(user.email, 'verify');
  res.json({ message: 'If the account exists, a new OTP has been sent' });
});

r.post('/login', limiter, [email, body('password').notEmpty().withMessage('Password required')], validate, async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select('+password');
  const ok = user && (await bcrypt.compare(req.body.password, user.password));
  if (!ok) fail(401, 'Invalid email or password');
  if (!user.isVerified) return res.status(403).json({ message: 'Please verify your email first', needsVerification: true, email: user.email });
  if (user.isBlocked) fail(403, 'Your account has been blocked. Contact support');
  const token = issue(res, user, req.body.remember);
  logAudit({
    user: user._id,
    action: 'USER_LOGIN',
    resource: 'User',
    resourceId: user._id,
    meta: { role: user.role },
    req,
  });
  res.json({ token, user: out(user) });
});

r.post('/logout', (req, res) => { res.clearCookie('token'); res.json({ message: 'Logged out' }); });
r.get('/me', protect, (req, res) => res.json({ user: out(req.user) }));

r.post('/forgot-password', limiter, [email], validate, async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (user && user.isVerified && !user.isBlocked) await sendOtp(user.email, 'reset');
  res.json({ message: 'If the email is registered, a reset OTP has been sent' });
});

r.post('/reset-password', limiter, [email, otpRule, password], validate, async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (!user) fail(400, 'Invalid request');
  await checkOtp(user.email, 'reset', req.body.otp);
  user.password = await bcrypt.hash(req.body.password, 12);
  await user.save();
  logAudit({
    user: user._id,
    action: 'USER_PASSWORD_RESET',
    resource: 'User',
    resourceId: user._id,
    req,
  });
  res.json({ message: 'Password reset successful. Please log in' });
});

export default r;
