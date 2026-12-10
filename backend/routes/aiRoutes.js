import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { body, query } from 'express-validator';
import { z } from 'zod';
import { protect, adminOnly, optionalProtect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  aiSearchProducts,
  getAiRecommendations,
  copilotChat,
  copilotAnalyzeSetup,
  confirmCopilotCart,
  aiPricingAdvisor,
  aiCartRescue,
  aiOrderRisk,
  aiReviewsSummary,
  aiAdminQuery,
} from '../controllers/aiController.js';

const router = Router();

const visualUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    if (/^image\/(jpeg|png|webp)$/.test(file.mimetype)) return cb(null, true);
    const err = new Error('Only JPG, PNG, or WEBP images (max 5 MB) are allowed');
    err.status = 400;
    return cb(err);
  },
});

const aiSearchLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many AI search requests. Please wait a moment and try again.' },
});

router.post(
  '/search',
  aiSearchLimiter,
  [
    body('query')
      .isString().withMessage('Search query must be a string')
      .trim()
      .isLength({ min: 2, max: 300 }).withMessage('Search query must be between 2 and 300 characters'),
    body('page').optional().isInt({ min: 1, max: 100 }).withMessage('Invalid page number'),
    body('limit').optional().isInt({ min: 1, max: 48 }).withMessage('Invalid limit'),
  ],
  validate,
  aiSearchProducts,
);

router.get(
  '/recommendations',
  optionalProtect,
  [
    query('limit').optional().isInt({ min: 1, max: 24 }).withMessage('Limit must be between 1 and 24'),
  ],
  validate,
  getAiRecommendations,
);

const copilotLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many AI Copilot requests. Please wait a moment and try again.' },
});

router.post(
  '/copilot',
  copilotLimiter,
  optionalProtect,
  [
    body('message')
      .isString().withMessage('Message must be a string')
      .trim()
      .isLength({ min: 1, max: 400 }).withMessage('Message must be between 1 and 400 characters'),
    body('history').optional().isArray({ max: 12 }).withMessage('Invalid conversation history'),
    body('contextProductIds').optional().isArray({ max: 20 }).withMessage('Invalid product context'),
    body('visualContext').optional({ nullable: true }).isObject().withMessage('Invalid visual context'),
  ],
  validate,
  copilotChat,
);

router.post(
  '/copilot/analyze-setup',
  copilotLimiter,
  optionalProtect,
  visualUpload.single('image'),
  copilotAnalyzeSetup,
);

router.post(
  '/copilot/cart-confirm',
  optionalProtect,
  [
    body('productId').isMongoId().withMessage('Valid productId is required'),
    body('qty').optional().isInt({ min: 1, max: 10 }).withMessage('Quantity must be between 1 and 10'),
  ],
  validate,
  confirmCopilotCart,
);

const zodValidate = (schema, source = 'body') => (req, res, next) => {
  const parsed = schema.safeParse(req[source] || {});
  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid request payload' });
  }
  req[source] = parsed.data;
  next();
};

const adminAiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many AI command requests. Please wait a moment.' },
});

router.post(
  '/pricing-advisor',
  adminAiLimiter,
  protect,
  adminOnly,
  zodValidate(z.object({ limit: z.coerce.number().int().min(5).max(100).optional() }).passthrough()),
  aiPricingAdvisor,
);

router.post(
  '/cart-rescue',
  copilotLimiter,
  optionalProtect,
  zodValidate(
    z.object({
      items: z
        .array(
          z.object({
            productId: z.string().optional(),
            product: z.string().optional(),
            qty: z.coerce.number().int().min(1).max(99).default(1),
          })
        )
        .max(50)
        .default([]),
      couponCode: z.string().max(40).optional().nullable(),
    })
  ),
  aiCartRescue,
);

router.get('/order-risk', adminAiLimiter, protect, adminOnly, aiOrderRisk);
router.post(
  '/order-risk',
  adminAiLimiter,
  protect,
  adminOnly,
  zodValidate(
    z.object({
      orderId: z.string().optional().nullable(),
      limit: z.coerce.number().int().min(5).max(120).optional(),
      candidate: z.record(z.any()).optional().nullable(),
    })
  ),
  aiOrderRisk,
);

router.get('/reviews-summary', optionalProtect, aiReviewsSummary);

router.post(
  '/admin-query',
  adminAiLimiter,
  protect,
  adminOnly,
  zodValidate(
    z.object({
      prompt: z.string().trim().min(2, 'Please enter a command query').max(300),
    })
  ),
  aiAdminQuery,
);

export default router;
