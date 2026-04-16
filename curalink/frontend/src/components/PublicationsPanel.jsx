import React, { useState } from 'react';
import styles from './PublicationsPanel.module.css';

export default function PublicationsPanel({ publications }) {
  const [expanded, setExpanded] = useState(null);

  if (!publications?.length) return null;

  return (
    <div className={styles.panel}>
      <div className={styles.sectionHeader}>
        <span className={styles.sectionIcon}>📚</span>
        <span className={styles.sectionTitle}>Publications</span>
        <span className={styles.sectionCount}>{publications.length}</span>
      </div>

      <div className={styles.list}>
        {publications.map((pub, i) => (
          <PublicationCard
            key={pub.id || i}
            pub={pub}
            index={i + 1}
            isExpanded={expanded === i}
            onToggle={() => setExpanded(expanded === i ? null : i)}
          />
        ))}
      </div>
    </div>
  );
}

function PublicationCard({ pub, index, isExpanded, onToggle }) {
  const sourceColor = pub.source === 'PubMed' ? 'var(--blue)' : 'var(--purple)';
  const sourceBg = pub.source === 'PubMed' ? 'var(--blue-dim)' : 'var(--purple-dim)';
  const score = pub.relevanceScore || 0;

  return (
    <div className={`${styles.card} ${isExpanded ? styles.cardExpanded : ''}`}>
      {/* Header */}
      <div className={styles.cardHeader} onClick={onToggle}>
        <div className={styles.cardMeta}>
          <span className={styles.cardIndex}>[P{index}]</span>
          <span className={styles.source} style={{ color: sourceColor, background: sourceBg }}>
            {pub.source}
          </span>
          {pub.year && <span className={styles.year}>{pub.year}</span>}
          {score > 0 && (
            <span className={styles.score} title={`Relevance score: ${score}/100`}>
              <ScoreBar score={score} />
            </span>
          )}
        </div>
        <span className={`${styles.chevron} ${isExpanded ? styles.chevronOpen : ''}`}>›</span>
      </div>

      <h3 className={styles.cardTitle}>{pub.title}</h3>

      {pub.authors?.length > 0 && (
        <div className={styles.authors}>
          {pub.authors.slice(0, 3).join(', ')}
          {pub.authors.length > 3 && <span className={styles.etAl}> et al.</span>}
        </div>
      )}

      {pub.journal && (
        <div className={styles.journal}>{pub.journal}</div>
      )}

      {/* Expanded abstract */}
      {isExpanded && pub.abstract && pub.abstract !== 'Abstract not available.' && (
        <div className={styles.abstract}>
          {pub.abstract.substring(0, 600)}
          {pub.abstract.length > 600 && '...'}
        </div>
      )}

      {/* Footer */}
      <div className={styles.cardFooter}>
        {pub.citedByCount !== undefined && pub.citedByCount > 0 && (
          <span className={styles.citations}>
            {pub.citedByCount.toLocaleString()} citations
          </span>
        )}
        {pub.url && (
          <a
            href={pub.url}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.readBtn}
            onClick={e => e.stopPropagation()}
          >
            Read →
          </a>
        )}
      </div>
    </div>
  );
}

function ScoreBar({ score }) {
  const color = score >= 70 ? 'var(--green)' : score >= 40 ? 'var(--accent)' : 'var(--text-muted)';
  return (
    <div className={styles.scoreBar} title={`Score: ${score}/100`}>
      <div className={styles.scoreBarFill} style={{ width: `${score}%`, background: color }} />
    </div>
  );
}
