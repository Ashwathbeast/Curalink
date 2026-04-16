import express from 'express';
import Session from '../models/Session.js';

const router = express.Router();

// List sessions (for sidebar)
router.get('/', async (req, res) => {
  try {
    const sessions = await Session.find({}, 'sessionId patientContext createdAt updatedAt messages')
      .sort({ updatedAt: -1 })
      .limit(20)
      .lean();

    return res.json({ sessions: sessions.map(s => ({
      sessionId: s.sessionId,
      patientContext: s.patientContext,
      messageCount: s.messages?.length || 0,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
      lastMessage: s.messages?.filter(m => m.role === 'user').slice(-1)[0]?.content?.substring(0, 80) || ''
    })) });
  } catch (err) {
    return res.json({ sessions: [] });
  }
});

export default router;
