import express from 'express';
import * as aiController from '../controllers/aiController.js';
import { apiLimiter } from '../middleware/rateLimiter.js';
import { validateFields } from '../middleware/validate.js';

const router = express.Router();

// Apply rate limiting to all AI routes
router.use(apiLimiter);

router.post('/prompt', validateFields(['prompt']), aiController.prompt);
router.post('/summarizer', validateFields(['text']), aiController.summarizer);
router.post('/writer', validateFields(['prompt']), aiController.writer);
router.post('/rewriter', validateFields(['text']), aiController.rewriter);
router.post('/translator', validateFields(['text', 'targetLanguage']), aiController.translator);
router.post('/language-detector', validateFields(['text']), aiController.languageDetector);
router.post('/proofreader', validateFields(['text']), aiController.proofreader);
router.post('/transcribe', validateFields(['fileData', 'mimeType']), aiController.transcribe);

export default router;
