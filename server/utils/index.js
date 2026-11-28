import jwt from 'jsonwebtoken';
import crypto from 'crypto';

export const fail = (status, message) => {
  const e = new Error(message);
  e.status = status;
  throw e;
};
export const slugify = (s) =>
  String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
export const sign = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES || '7d' });
export const genOtp = () => String(crypto.randomInt(100000, 1000000));
export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const round2 = (n) => Math.round(n * 100) / 100;
