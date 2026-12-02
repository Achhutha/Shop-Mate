import { fail } from '../utils/index.js';

const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';

export async function sendMail(to, subject, html, plainForDev) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.SENDER_EMAIL || process.env.EMAIL_USER;
  if (!apiKey || !senderEmail) {
    if (process.env.NODE_ENV === 'production') fail(503, 'Email service is not configured');
    console.log(`\n[DEV EMAIL] To: ${to}\n${subject}\n${plainForDev || html}\n`);
    return;
  }

  let response;
  try {
    response = await fetch(BREVO_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify({
        sender: { name: 'ShopMate', email: senderEmail },
        to: [{ email: to }],
        subject,
        htmlContent: html,
        ...(plainForDev ? { textContent: plainForDev } : {}),
      }),
    });
  } catch (e) {
    console.error('Brevo email request error:', e.message);
    fail(502, 'Failed to send email');
  }

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    console.error(`Brevo email error (${response.status}):`, body);
    fail(502, 'Failed to send email');
  }
}

export const otpEmail = (otp, purpose) => `
<div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;padding:24px;border:1px solid #eee;border-radius:12px">
  <h2 style="color:#4f46e5;margin:0 0 8px">ShopMate</h2>
  <p>${purpose === 'reset' ? 'Use this code to reset your password:' : 'Use this code to verify your email:'}</p>
  <p style="font-size:32px;letter-spacing:8px;font-weight:bold;margin:16px 0">${otp}</p>
  <p style="color:#666;font-size:13px">This code expires in 5 minutes. If you didn't request it, ignore this email.</p>
</div>`;
