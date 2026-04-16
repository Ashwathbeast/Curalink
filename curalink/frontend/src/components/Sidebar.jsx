import React from 'react';
import styles from './Sidebar.module.css';

const SAMPLE_QUERIES = [
  'Latest treatment for lung cancer',
  'Clinical trials for diabetes type 2',
  'Deep Brain Stimulation for Parkinson\'s',
  'Alzheimer\'s disease top researchers',
  'Recent heart disease studies',
  'Immunotherapy breast cancer 2024',
];

export default function Sidebar({ onNewChat, patientContext, onEditContext, sessionId }) {
  return (
    <aside className={styles.sidebar}>
      {/* Logo */}
      <div className={styles.logo}>
        <div className={styles.logoMark}>
          <span>✦</span>
        </div>
        <div className={styles.logoText}>
          <span className={styles.logoName}>Curalink</span>
          <span className={styles.logoSub}>AI Research</span>
        </div>
      </div>

      {/* New Chat */}
      <button className={styles.newBtn} onClick={onNewChat}>
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <path d="M7 1v12M1 7h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        </svg>
        New Research Session
      </button>

      {/* Patient Context */}
      {(patientContext?.name || patientContext?.disease) && (
        <div className={styles.ctxCard} onClick={onEditContext}>
          <div className={styles.ctxLabel}>Active Patient</div>
          {patientContext.name && (
            <div className={styles.ctxValue}>{patientContext.name}</div>
          )}
          {patientContext.disease && (
            <div className={styles.ctxDisease}>{patientContext.disease}</div>
          )}
          {patientContext.location && (
            <div className={styles.ctxLoc}>📍 {patientContext.location}</div>
          )}
        </div>
      )}

      {/* Sample Queries */}
      <div className={styles.section}>
        <div className={styles.sectionTitle}>Example Queries</div>
        <div className={styles.queryList}>
          {SAMPLE_QUERIES.map((q, i) => (
            <div key={i} className={styles.queryChip}
              onClick={() => {
                const event = new CustomEvent('curalink:quickQuery', { detail: q });
                window.dispatchEvent(event);
              }}
            >
              <span className={styles.queryIcon}>→</span>
              <span>{q}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Session info */}
      <div className={styles.footer}>
        <div className={styles.sessionInfo}>
          <span className={styles.sessionLabel}>Session</span>
          <span className={styles.sessionId}>{sessionId?.substring(0, 8)}...</span>
        </div>
        <div className={styles.modelBadge}>
          <span className={styles.modelDot} />
          Mistral · Ollama
        </div>
      </div>
    </aside>
  );
}
