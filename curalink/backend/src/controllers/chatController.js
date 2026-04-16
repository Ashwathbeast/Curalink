import { v4 as uuidv4 } from 'uuid';
import { runResearchPipeline } from '../services/researchOrchestrator.js';
import Session from '../models/Session.js';

// In-memory session store as fallback when MongoDB is unavailable
const memoryStore = new Map();

function getSessionFromMemory(sessionId) {
  return memoryStore.get(sessionId) || null;
}

function saveSessionToMemory(session) {
  memoryStore.set(session.sessionId, session);
}

/**
 * POST /api/chat/message
 * Main chat endpoint — processes user message and returns research-backed response.
 */
export async function handleChatMessage(req, res) {
  try {
    const {
      sessionId,
      message,
      patientContext = {}   // { name, disease, location, additionalContext }
    } = req.body;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Message is required' });
    }

    // ── Load or create session ──────────────────────────────────────────────
    let session = await loadSession(sessionId);
    const isNewSession = !session;
    const currentSessionId = sessionId || uuidv4();

    if (isNewSession) {
      session = {
        sessionId: currentSessionId,
        patientContext: {
          name: patientContext.name || '',
          disease: patientContext.disease || '',
          location: patientContext.location || '',
          additionalContext: patientContext.additionalContext || ''
        },
        messages: []
      };
    } else if (patientContext.disease || patientContext.name) {
      // Update patient context if provided
      session.patientContext = {
        ...session.patientContext,
        ...patientContext
      };
    }

    // ── Determine effective disease ──────────────────────────────────────────
    const disease = session.patientContext?.disease || 
                    patientContext.disease || 
                    extractDiseaseFromMessage(message) ||
                    'general health';

    // ── Add user message to history ──────────────────────────────────────────
    session.messages.push({
      role: 'user',
      content: message,
      metadata: { query: message, disease },
      timestamp: new Date()
    });

    const isFollowUp = session.messages.filter(m => m.role === 'user').length > 1;

    // ── Run research pipeline ───────────────────────────────────────────────
    const pipelineResult = await runResearchPipeline({
      userQuery: message,
      disease,
      patientContext: session.patientContext,
      sessionMessages: session.messages,
      isFollowUp
    });

    // ── Add assistant response to history ───────────────────────────────────
    const assistantMessage = {
      role: 'assistant',
      content: pipelineResult.response,
      metadata: {
        query: message,
        disease,
        publicationsCount: pipelineResult.publications.length,
        trialsCount: pipelineResult.trials.length,
        sources: pipelineResult.publications.slice(0, 5).map(p => ({
          title: p.title,
          url: p.url,
          source: p.source
        }))
      },
      timestamp: new Date()
    };

    session.messages.push(assistantMessage);

    // ── Persist session ──────────────────────────────────────────────────────
    await saveSession(session);

    // ── Send response ────────────────────────────────────────────────────────
    return res.json({
      sessionId: currentSessionId,
      response: pipelineResult.response,
      publications: pipelineResult.publications,
      trials: pipelineResult.trials,
      metadata: pipelineResult.metadata,
      patientContext: session.patientContext,
      isNewSession
    });

  } catch (err) {
    console.error('Chat message error:', err);
    return res.status(500).json({ 
      error: 'Research pipeline failed',
      message: err.message
    });
  }
}

/**
 * GET /api/chat/session/:sessionId
 * Returns session history.
 */
export async function getSession(req, res) {
  try {
    const { sessionId } = req.params;
    const session = await loadSession(sessionId);

    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    return res.json({ session });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

/**
 * DELETE /api/chat/session/:sessionId
 */
export async function clearSession(req, res) {
  try {
    const { sessionId } = req.params;
    memoryStore.delete(sessionId);
    
    try {
      await Session.deleteOne({ sessionId });
    } catch {}

    return res.json({ success: true, message: 'Session cleared' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function loadSession(sessionId) {
  if (!sessionId) return null;
  
  // Try memory first (fast)
  const memSession = getSessionFromMemory(sessionId);
  if (memSession) return memSession;

  // Try MongoDB
  try {
    const dbSession = await Session.findOne({ sessionId }).lean();
    if (dbSession) {
      saveSessionToMemory(dbSession); // Cache in memory
      return dbSession;
    }
  } catch {}

  return null;
}

async function saveSession(session) {
  saveSessionToMemory(session);
  
  try {
    await Session.findOneAndUpdate(
      { sessionId: session.sessionId },
      { $set: session },
      { upsert: true, new: true }
    );
  } catch {
    // MongoDB unavailable — memory store is enough
  }
}

function extractDiseaseFromMessage(message) {
  const lower = message.toLowerCase();
  
  const diseases = [
    'cancer', 'diabetes', 'parkinson', 'alzheimer', 'heart disease',
    'lung cancer', 'breast cancer', 'stroke', 'hypertension', 'covid',
    'depression', 'anxiety', 'arthritis', 'asthma', 'hiv', 'hepatitis',
    'multiple sclerosis', 'epilepsy', 'obesity', 'osteoporosis'
  ];

  for (const disease of diseases) {
    if (lower.includes(disease)) return disease;
  }

  return '';
}
