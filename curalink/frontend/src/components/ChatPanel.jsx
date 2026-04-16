import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import styles from './ChatPanel.module.css';
import PublicationsPanel from './PublicationsPanel.jsx';
import TrialsPanel from './TrialsPanel.jsx';

export default function ChatPanel({ chat }) {
  const { messages, isLoading, error, sendMessage, patientContext, lastMetadata } = chat;
  const [input, setInput] = useState('');
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const [activeResultMsg, setActiveResultMsg] = useState(null);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // Listen for quick queries from sidebar
  useEffect(() => {
    const handler = (e) => {
      setInput(e.detail);
      inputRef.current?.focus();
    };
    window.addEventListener('curalink:quickQuery', handler);
    return () => window.removeEventListener('curalink:quickQuery', handler);
  }, []);

  // Set active result message (for showing publications/trials panel)
  useEffect(() => {
    const lastAssistant = [...messages].reverse().find(m => m.role === 'assistant');
    if (lastAssistant && (lastAssistant.publications?.length || lastAssistant.trials?.length)) {
      setActiveResultMsg(lastAssistant);
    }
  }, [messages]);

  const handleSubmit = (e) => {
    e?.preventDefault();
    if (!input.trim()) return;
    sendMessage(input.trim());
    setInput('');
  };

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const isEmpty = messages.length === 0;

  return (
    <div className={styles.wrapper}>
      {/* Chat area */}
      <div className={styles.chatArea}>
        {/* Messages */}
        <div className={styles.messages}>
          {isEmpty && !isLoading && (
            <WelcomeScreen patientContext={patientContext} onQuery={(q) => sendMessage(q)} />
          )}

          {messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              onShowResults={() => setActiveResultMsg(msg)}
              isActiveResult={activeResultMsg?.id === msg.id}
            />
          ))}

          {isLoading && <ThinkingBubble />}
          {error && <ErrorBubble error={error} onDismiss={() => chat.setError(null)} />}

          <div ref={messagesEndRef} />
        </div>

        {/* Input bar */}
        <div className={styles.inputBar}>
          {lastMetadata && (
            <div className={styles.metaStrip}>
              <span className={styles.metaItem}>
                <span className={styles.metaDot} style={{ background: 'var(--blue)' }} />
                {lastMetadata.retrievalStats?.pubsCandidates || 0} pubs retrieved
              </span>
              <span className={styles.metaItem}>
                <span className={styles.metaDot} style={{ background: 'var(--green)' }} />
                {lastMetadata.retrievalStats?.pubsReturned || 0} selected
              </span>
              <span className={styles.metaItem}>
                <span className={styles.metaDot} style={{ background: 'var(--purple)' }} />
                {lastMetadata.retrievalStats?.trialsReturned || 0} trials
              </span>
              <span className={styles.metaSep}>·</span>
              <span className={styles.metaItem} style={{ color: 'var(--text-faint)' }}>
                {lastMetadata.llmProvider}/{lastMetadata.llmModel}
              </span>
              <span className={styles.metaItem} style={{ color: 'var(--text-faint)' }}>
                {lastMetadata.processingTimeMs}ms
              </span>
            </div>
          )}

          <form className={styles.inputForm} onSubmit={handleSubmit}>
            <div className={styles.inputWrap}>
              <textarea
                ref={inputRef}
                className={styles.input}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKey}
                placeholder={patientContext.disease
                  ? `Ask about ${patientContext.disease}... or any medical research question`
                  : 'Ask a medical research question (e.g. "Latest treatment for lung cancer")'}
                rows={1}
                disabled={isLoading}
              />
              <button
                type="submit"
                className={styles.sendBtn}
                disabled={isLoading || !input.trim()}
              >
                {isLoading ? <SpinnerIcon /> : <SendIcon />}
              </button>
            </div>
            <div className={styles.inputHint}>
              Press Enter to send · Shift+Enter for new line
            </div>
          </form>
        </div>
      </div>

      {/* Results Panel (Publications + Trials) */}
      {activeResultMsg && (
        <div className={styles.resultsPanel}>
          <div className={styles.resultsTabs}>
            <ResultsHeader
              pubCount={activeResultMsg.publications?.length || 0}
              trialCount={activeResultMsg.trials?.length || 0}
              onClose={() => setActiveResultMsg(null)}
            />
          </div>
          <div className={styles.resultsScroll}>
            {activeResultMsg.publications?.length > 0 && (
              <PublicationsPanel publications={activeResultMsg.publications} />
            )}
            {activeResultMsg.trials?.length > 0 && (
              <TrialsPanel trials={activeResultMsg.trials} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function WelcomeScreen({ patientContext, onQuery }) {
  const exampleQueries = [
    { icon: '🧬', text: 'Latest treatment for lung cancer', tag: 'Oncology' },
    { icon: '🩺', text: 'Clinical trials for type 2 diabetes', tag: 'Endocrinology' },
    { icon: '🧠', text: 'Top researchers in Alzheimer\'s disease', tag: 'Neurology' },
    { icon: '❤️', text: 'Recent studies on heart disease prevention', tag: 'Cardiology' },
  ];

  return (
    <div className={styles.welcome}>
      <div className={styles.welcomeGlyph}>✦</div>
      <h1 className={styles.welcomeTitle}>
        Medical Research, <em>Synthesized</em>
      </h1>
      <p className={styles.welcomeSubtitle}>
        {patientContext.name
          ? `Welcome, ${patientContext.name}. I'll search PubMed, OpenAlex & ClinicalTrials.gov to give you research-backed answers about ${patientContext.disease || 'your condition'}.`
          : 'I retrieve and synthesize research from PubMed, OpenAlex, and ClinicalTrials.gov to deliver evidence-backed medical insights.'}
      </p>

      <div className={styles.exampleGrid}>
        {exampleQueries.map((q, i) => (
          <button key={i} className={styles.exampleCard} onClick={() => onQuery(q.text)}>
            <span className={styles.exampleIcon}>{q.icon}</span>
            <span className={styles.exampleText}>{q.text}</span>
            <span className={styles.exampleTag}>{q.tag}</span>
          </button>
        ))}
      </div>

      <div className={styles.sourceRow}>
        <span className={styles.sourceChip}>PubMed</span>
        <span className={styles.sourceDivider}>+</span>
        <span className={styles.sourceChip}>OpenAlex</span>
        <span className={styles.sourceDivider}>+</span>
        <span className={styles.sourceChip}>ClinicalTrials.gov</span>
      </div>
    </div>
  );
}

function MessageBubble({ message, onShowResults, isActiveResult }) {
  const isUser = message.role === 'user';
  const hasResults = (message.publications?.length || message.trials?.length);

  return (
    <div className={`${styles.msgRow} ${isUser ? styles.userRow : styles.assistantRow}`}
      style={{ animationDelay: '0ms' }}>

      {!isUser && (
        <div className={styles.avatar}>✦</div>
      )}

      <div className={`${styles.bubble} ${isUser ? styles.userBubble : styles.assistantBubble}`}>
        {isUser ? (
          <p>{message.content}</p>
        ) : (
          <div className="markdown-body">
            <ReactMarkdown>{message.content}</ReactMarkdown>
          </div>
        )}

        {!isUser && hasResults && (
          <button
            className={`${styles.sourceBtn} ${isActiveResult ? styles.sourceBtnActive : ''}`}
            onClick={onShowResults}
          >
            <span>📚</span>
            <span>
              {message.publications?.length || 0} publications
              {message.trials?.length ? ` · ${message.trials.length} trials` : ''}
            </span>
            <span className={styles.sourceBtnArrow}>→</span>
          </button>
        )}

        <div className={styles.msgTime}>
          {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>
    </div>
  );
}

function ThinkingBubble() {
  return (
    <div className={`${styles.msgRow} ${styles.assistantRow}`}>
      <div className={styles.avatar}>✦</div>
      <div className={`${styles.bubble} ${styles.assistantBubble} ${styles.thinkingBubble}`}>
        <div className={styles.thinkingText}>
          <span>Retrieving research</span>
          <ThinkingDots />
        </div>
        <div className={styles.thinkingSteps}>
          <ThinkingStep icon="🔍" label="Querying PubMed + OpenAlex" delay="0s" />
          <ThinkingStep icon="🧪" label="Fetching ClinicalTrials.gov" delay="0.3s" />
          <ThinkingStep icon="📊" label="Ranking & filtering candidates" delay="0.6s" />
          <ThinkingStep icon="🤖" label="Synthesizing with LLM" delay="0.9s" />
        </div>
      </div>
    </div>
  );
}

function ThinkingStep({ icon, label, delay }) {
  return (
    <div className={styles.thinkingStep} style={{ animationDelay: delay }}>
      <span>{icon}</span>
      <span>{label}</span>
    </div>
  );
}

function ThinkingDots() {
  return (
    <span className={styles.dots}>
      <span /><span /><span />
    </span>
  );
}

function ErrorBubble({ error, onDismiss }) {
  return (
    <div className={styles.errorBubble}>
      <span>⚠️ {error}</span>
      <button onClick={onDismiss} className={styles.dismissBtn}>✕</button>
    </div>
  );
}

function ResultsHeader({ pubCount, trialCount, onClose }) {
  return (
    <div className={styles.resultsHeader}>
      <div className={styles.resultsTitle}>
        <span>Research Sources</span>
        <div className={styles.resultCounts}>
          {pubCount > 0 && <span className={styles.countBadge} style={{ background: 'var(--blue-dim)', color: 'var(--blue)' }}>{pubCount} papers</span>}
          {trialCount > 0 && <span className={styles.countBadge} style={{ background: 'var(--green-dim)', color: 'var(--green)' }}>{trialCount} trials</span>}
        </div>
      </div>
      <button className={styles.closeResults} onClick={onClose}>✕</button>
    </div>
  );
}

function SendIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d="M14 8L2 2l2.5 6L2 14l12-6z" fill="currentColor"/>
    </svg>
  );
}

function SpinnerIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ animation: 'spin 1s linear infinite' }}>
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="2" strokeDasharray="20 18" strokeLinecap="round"/>
    </svg>
  );
}
