import React, { useState } from 'react';
import styles from './TrialsPanel.module.css';

const STATUS_CONFIG = {
  RECRUITING: { label: 'Recruiting', color: 'var(--green)', bg: 'var(--green-dim)', dot: true },
  ACTIVE_NOT_RECRUITING: { label: 'Active', color: 'var(--blue)', bg: 'var(--blue-dim)', dot: false },
  COMPLETED: { label: 'Completed', color: 'var(--text-muted)', bg: 'var(--bg-elevated)', dot: false },
  NOT_YET_RECRUITING: { label: 'Upcoming', color: 'var(--accent)', bg: 'var(--accent-dim)', dot: false },
  ENROLLING_BY_INVITATION: { label: 'By Invitation', color: 'var(--teal)', bg: 'var(--teal-dim)', dot: false },
  SUSPENDED: { label: 'Suspended', color: 'var(--red)', bg: 'var(--red-dim)', dot: false },
  TERMINATED: { label: 'Terminated', color: 'var(--red)', bg: 'var(--red-dim)', dot: false },
};

export default function TrialsPanel({ trials }) {
  const [expanded, setExpanded] = useState(null);

  if (!trials?.length) return null;

  const recruiting = trials.filter(t => t.status === 'RECRUITING').length;

  return (
    <div className={styles.panel}>
      <div className={styles.sectionHeader}>
        <span className={styles.sectionIcon}>🧪</span>
        <span className={styles.sectionTitle}>Clinical Trials</span>
        <div className={styles.headerRight}>
          {recruiting > 0 && (
            <span className={styles.recruitingBadge}>
              <span className={styles.recruitingDot} />
              {recruiting} recruiting
            </span>
          )}
          <span className={styles.sectionCount}>{trials.length}</span>
        </div>
      </div>

      <div className={styles.list}>
        {trials.map((trial, i) => (
          <TrialCard
            key={trial.id || i}
            trial={trial}
            index={i + 1}
            isExpanded={expanded === i}
            onToggle={() => setExpanded(expanded === i ? null : i)}
          />
        ))}
      </div>
    </div>
  );
}

function TrialCard({ trial, index, isExpanded, onToggle }) {
  const statusCfg = STATUS_CONFIG[trial.status] || {
    label: trial.status,
    color: 'var(--text-muted)',
    bg: 'var(--bg-elevated)',
    dot: false
  };

  return (
    <div className={`${styles.card} ${isExpanded ? styles.cardExpanded : ''}`}>
      <div className={styles.cardHeader} onClick={onToggle}>
        <div className={styles.cardMeta}>
          <span className={styles.cardIndex}>[T{index}]</span>
          <span className={styles.status} style={{ color: statusCfg.color, background: statusCfg.bg }}>
            {statusCfg.dot && <span className={styles.statusDot} style={{ background: statusCfg.color }} />}
            {statusCfg.label}
          </span>
          {trial.phase && <span className={styles.phase}>{trial.phase}</span>}
        </div>
        <span className={`${styles.chevron} ${isExpanded ? styles.chevronOpen : ''}`}>›</span>
      </div>

      <h3 className={styles.cardTitle}>{trial.title}</h3>

      {trial.sponsor && (
        <div className={styles.sponsor}>{trial.sponsor}</div>
      )}

      {/* Expanded details */}
      {isExpanded && (
        <div className={styles.details}>
          {trial.summary && (
            <div className={styles.summary}>
              {trial.summary.substring(0, 500)}
              {trial.summary.length > 500 && '...'}
            </div>
          )}

          {(trial.minAge || trial.maxAge || trial.sex) && (
            <div className={styles.eligRow}>
              <span className={styles.eligLabel}>Eligibility</span>
              <span className={styles.eligValue}>
                {[
                  trial.minAge && `${trial.minAge}+`,
                  trial.maxAge && `up to ${trial.maxAge}`,
                  trial.sex !== 'ALL' && trial.sex
                ].filter(Boolean).join(' · ')}
              </span>
            </div>
          )}

          {trial.enrollment && (
            <div className={styles.eligRow}>
              <span className={styles.eligLabel}>Enrollment</span>
              <span className={styles.eligValue}>{trial.enrollment} participants</span>
            </div>
          )}

          {trial.locations?.length > 0 && (
            <div className={styles.locations}>
              <span className={styles.eligLabel}>Locations</span>
              <div className={styles.locationList}>
                {trial.locations.slice(0, 3).map((loc, i) => (
                  <span key={i} className={styles.locationItem}>
                    📍 {[loc.facility, loc.city, loc.country].filter(Boolean).join(', ')}
                  </span>
                ))}
              </div>
            </div>
          )}

          {trial.contact && (trial.contact.email || trial.contact.phone || trial.contact.name) && (
            <div className={styles.contact}>
              <span className={styles.eligLabel}>Contact</span>
              <div className={styles.contactInfo}>
                {trial.contact.name && <span>{trial.contact.name}</span>}
                {trial.contact.email && (
                  <a href={`mailto:${trial.contact.email}`} className={styles.contactLink}>
                    {trial.contact.email}
                  </a>
                )}
                {trial.contact.phone && (
                  <a href={`tel:${trial.contact.phone}`} className={styles.contactLink}>
                    {trial.contact.phone}
                  </a>
                )}
              </div>
            </div>
          )}

          {trial.startDate && (
            <div className={styles.eligRow}>
              <span className={styles.eligLabel}>Start Date</span>
              <span className={styles.eligValue}>{trial.startDate}</span>
            </div>
          )}
        </div>
      )}

      {/* Footer */}
      <div className={styles.cardFooter}>
        <span className={styles.nctId}>{trial.nctId}</span>
        {trial.url && (
          <a
            href={trial.url}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.viewBtn}
            onClick={e => e.stopPropagation()}
          >
            View Trial →
          </a>
        )}
      </div>
    </div>
  );
}
