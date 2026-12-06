import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { body, query } from 'express-validator';
import { optionalProtect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { aiSearchProducts, getAiRecommendations } from '../controllers/aiController.js';

const router = Router();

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

export default router;
