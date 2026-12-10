import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';
import { fail } from '../utils/index.js';

const getToken = (req) => {
  const h = req.headers.authorization;
  if (h && h.startsWith('Bearer ')) return h.slice(7);
  return req.cookies?.token;
};

export const protect = async (req, res, next) => {
  const token = getToken(req);
  if (!token) fail(401, 'Please log in to continue');
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    fail(401, 'Session expired. Please log in again');
  }
  const user = await User.findById(decoded.id);
  if (!user) fail(401, 'Account not found');
  if (!user.isVerified) fail(403, 'Email not verified');
  if (user.isBlocked) fail(403, 'Your account has been blocked. Contact support');
  req.user = user;
  next();
};

export const adminOnly = (req, res, next) => {
  if (req.user?.role !== 'admin') fail(403, 'Administrator access required');
  next();
};

export const protectSse = async (req, res, next) => {
  const token = getToken(req) || (typeof req.query?.token === 'string' ? req.query.token : null);
  if (!token) fail(401, 'Please log in to continue');
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    fail(401, 'Session expired. Please log in again');
  }
  const user = await User.findById(decoded.id);
  if (!user) fail(401, 'Account not found');
  if (!user.isVerified) fail(403, 'Email not verified');
  if (user.isBlocked) fail(403, 'Your account has been blocked. Contact support');
  req.user = user;
  next();
};

export const optionalProtect = async (req, res, next) => {
  const token = getToken(req);
  if (!token) {
    req.user = null;
    return next();
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (user && user.isVerified && !user.isBlocked) {
      req.user = user;
    } else {
      req.user = null;
    }
  } catch {
    req.user = null;
  }
  next();
};
