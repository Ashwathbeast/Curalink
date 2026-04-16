import express from 'express';
import { handleChatMessage, getSession, clearSession } from '../controllers/chatController.js';

const router = express.Router();

router.post('/message', handleChatMessage);
router.get('/session/:sessionId', getSession);
router.delete('/session/:sessionId', clearSession);

export default router;
