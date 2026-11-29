import nodemailer from 'nodemailer';
import { fail } from '../utils/index.js';

let transporter;
const getTransport = () => {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_APP_PASSWORD },
    });
  }
  return transporter;
};

export async function sendMail(to, subject, html, plainForDev) {
  const configured = process.env.EMAIL_USER && process.env.EMAIL_APP_PASSWORD;
  if (!configured) {
    if (process.env.NODE_ENV === 'production') fail(503, 'Email service is not configured');
    console.log(`\n[DEV MAIL - SMTP not configured] To: ${to}\n${subject}\n${plainForDev || ''}\n`);
    return;
  }
  try {
    await getTransport().sendMail({ from: `"ShopMate" <${process.env.EMAIL_USER}>`, to, subject, html });
  } catch (e) {
    console.error('SMTP error:', e.message);
    fail(502, 'Could not send email. Check EMAIL_USER / EMAIL_APP_PASSWORD (see README)');
  }
}

export const otpEmail = (otp, purpose) => `
<div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;padding:24px;border:1px solid #eee;border-radius:12px">
  <h2 style="color:#4f46e5;margin:0 0 8px">ShopMate</h2>
  <p>${purpose === 'reset' ? 'Use this code to reset your password:' : 'Use this code to verify your email:'}</p>
  <p style="font-size:32px;letter-spacing:8px;font-weight:bold;margin:16px 0">${otp}</p>
  <p style="color:#666;font-size:13px">This code expires in 5 minutes. If you didn't request it, ignore this email.</p>
</div>`;
