import express, { Router } from 'express';
import { handleRazorpayWebhook } from '../controllers/webhook.js';

const router = Router();

router.post(
  '/razorpay',
  express.raw({ type: 'application/json' }),
  handleRazorpayWebhook
);

export default router;
