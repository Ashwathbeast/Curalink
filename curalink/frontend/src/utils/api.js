import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 120000, // 2 minutes — LLM can be slow
  headers: { 'Content-Type': 'application/json' }
});

// ── Chat ──────────────────────────────────────────────────────────────────────

export async function sendChatMessage({ sessionId, message, patientContext }) {
  const { data } = await api.post('/chat/message', {
    sessionId,
    message,
    patientContext
  });
  return data;
}

export async function getSessionHistory(sessionId) {
  const { data } = await api.get(`/chat/session/${sessionId}`);
  return data;
}

export async function clearSession(sessionId) {
  const { data } = await api.delete(`/chat/session/${sessionId}`);
  return data;
}

// ── Sessions list ─────────────────────────────────────────────────────────────

export async function listSessions() {
  const { data } = await api.get('/sessions');
  return data.sessions || [];
}

// ── Direct research ───────────────────────────────────────────────────────────

export async function searchPublications(query, disease = '') {
  const { data } = await api.get('/research/publications', {
    params: { query, disease }
  });
  return data;
}

export async function searchTrials(disease, location = '', intervention = '') {
  const { data } = await api.get('/research/trials', {
    params: { disease, location, intervention }
  });
  return data;
}

// ── Health ────────────────────────────────────────────────────────────────────

export async function checkHealth() {
  const { data } = await api.get('/health');
  return data;
}
