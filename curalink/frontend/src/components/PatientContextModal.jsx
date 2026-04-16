import React, { useState } from 'react';
import styles from './PatientContextModal.module.css';

export default function PatientContextModal({ context, onSave, onClose }) {
  const [form, setForm] = useState({
    name: context.name || '',
    disease: context.disease || '',
    location: context.location || '',
    additionalContext: context.additionalContext || ''
  });

  const update = (key, val) => setForm(prev => ({ ...prev, [key]: val }));

  const handleSave = () => {
    onSave(form);
  };

  const DISEASE_SUGGESTIONS = [
    'Lung Cancer', 'Parkinson\'s Disease', 'Alzheimer\'s Disease',
    'Type 2 Diabetes', 'Heart Disease', 'Breast Cancer',
    'Multiple Sclerosis', 'Rheumatoid Arthritis', 'Depression'
  ];

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <div className={styles.header}>
          <div className={styles.headerIcon}>👤</div>
          <div>
            <h2 className={styles.title}>Patient Context</h2>
            <p className={styles.subtitle}>Personalize research results for this patient</p>
          </div>
          <button className={styles.closeBtn} onClick={onClose}>✕</button>
        </div>

        <div className={styles.body}>
          <div className={styles.field}>
            <label className={styles.label}>Patient Name <span className={styles.optional}>(optional)</span></label>
            <input
              className={styles.input}
              type="text"
              value={form.name}
              onChange={e => update('name', e.target.value)}
              placeholder="e.g. John Smith"
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Primary Condition / Disease <span className={styles.required}>*</span></label>
            <input
              className={styles.input}
              type="text"
              value={form.disease}
              onChange={e => update('disease', e.target.value)}
              placeholder="e.g. Parkinson's Disease"
            />
            <div className={styles.suggestions}>
              {DISEASE_SUGGESTIONS.map(d => (
                <button
                  key={d}
                  className={`${styles.suggestion} ${form.disease === d ? styles.suggestionActive : ''}`}
                  onClick={() => update('disease', d)}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Location <span className={styles.optional}>(for trial filtering)</span></label>
            <input
              className={styles.input}
              type="text"
              value={form.location}
              onChange={e => update('location', e.target.value)}
              placeholder="e.g. Toronto, Canada"
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Additional Context <span className={styles.optional}>(optional)</span></label>
            <textarea
              className={styles.textarea}
              value={form.additionalContext}
              onChange={e => update('additionalContext', e.target.value)}
              placeholder="e.g. Currently on Levodopa, interested in DBS options, Stage 2 diagnosis..."
              rows={3}
            />
          </div>
        </div>

        <div className={styles.footer}>
          <button className={styles.cancelBtn} onClick={onClose}>Cancel</button>
          <button
            className={styles.saveBtn}
            onClick={handleSave}
            disabled={!form.disease.trim()}
          >
            Save Context
          </button>
        </div>
      </div>
    </div>
  );
}
