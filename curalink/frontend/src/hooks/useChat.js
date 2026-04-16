import { useState, useCallback, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { sendChatMessage } from '../utils/api.js';

export function useChat() {
  const [sessionId, setSessionId] = useState(() => uuidv4());
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [patientContext, setPatientContext] = useState({
    name: '', disease: '', location: '', additionalContext: ''
  });
  const [lastMetadata, setLastMetadata] = useState(null);
  const abortRef = useRef(null);

  const sendMessage = useCallback(async (text, contextOverride = null) => {
    if (!text.trim() || isLoading) return;

    const context = contextOverride || patientContext;
    const userMsg = {
      id: uuidv4(),
      role: 'user',
      content: text,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMsg]);
    setIsLoading(true);
    setError(null);

    try {
      const result = await sendChatMessage({
        sessionId,
        message: text,
        patientContext: context
      });

      const assistantMsg = {
        id: uuidv4(),
        role: 'assistant',
        content: result.response,
        publications: result.publications || [],
        trials: result.trials || [],
        metadata: result.metadata,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, assistantMsg]);
      setLastMetadata(result.metadata);

      // Update patient context from server response
      if (result.patientContext) {
        setPatientContext(prev => ({ ...prev, ...result.patientContext }));
      }

    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Something went wrong');
      // Remove the user message on error
      setMessages(prev => prev.filter(m => m.id !== userMsg.id));
    } finally {
      setIsLoading(false);
    }
  }, [sessionId, patientContext, isLoading]);

  const startNewSession = useCallback(() => {
    setSessionId(uuidv4());
    setMessages([]);
    setError(null);
    setLastMetadata(null);
    setPatientContext({ name: '', disease: '', location: '', additionalContext: '' });
  }, []);

  const updatePatientContext = useCallback((updates) => {
    setPatientContext(prev => ({ ...prev, ...updates }));
  }, []);

  return {
    sessionId,
    messages,
    isLoading,
    error,
    patientContext,
    lastMetadata,
    sendMessage,
    startNewSession,
    updatePatientContext,
    setError
  };
}
