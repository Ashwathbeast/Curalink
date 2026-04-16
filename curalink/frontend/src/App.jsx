import React, { useState } from 'react';
import { useChat } from './hooks/useChat.jsx';
import Sidebar from './components/Sidebar.jsx';
import ChatPanel from './components/ChatPanel.jsx';
import ContextDrawer from './components/ContextDrawer.jsx';
import PatientContextModal from './components/PatientContextModal.jsx';
import styles from './styles/App.module.css';

export default function App() {
  const chat = useChat();
  const [showContextModal, setShowContextModal] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);
  const [activeTab, setActiveTab] = useState('chat'); // 'chat' | 'research'

  const hasContext = chat.patientContext.name || chat.patientContext.disease;

  return (
    <div className={styles.app}>
      {/* Left Sidebar */}
      {showSidebar && (
        <Sidebar
          onNewChat={chat.startNewSession}
          patientContext={chat.patientContext}
          onEditContext={() => setShowContextModal(true)}
          sessionId={chat.sessionId}
        />
      )}

      {/* Main Content */}
      <main className={styles.main}>
        {/* Top bar */}
        <header className={styles.topbar}>
          <div className={styles.topbarLeft}>
            <button
              className={styles.iconBtn}
              onClick={() => setShowSidebar(s => !s)}
              title="Toggle sidebar"
            >
              <SidebarIcon />
            </button>
            <div className={styles.brand}>
              <span className={styles.brandMark}>✦</span>
              <span className={styles.brandName}>Curalink</span>
              <span className={styles.brandTag}>Research Assistant</span>
            </div>
          </div>

          <div className={styles.topbarRight}>
            {hasContext && (
              <div className={styles.contextBadge} onClick={() => setShowContextModal(true)}>
                <span className={styles.contextDot} />
                <span>{chat.patientContext.name || chat.patientContext.disease}</span>
              </div>
            )}
            <button
              className={styles.ctxBtn}
              onClick={() => setShowContextModal(true)}
            >
              {hasContext ? 'Edit Context' : 'Set Patient Context'}
            </button>
            <button className={styles.newChatBtn} onClick={chat.startNewSession}>
              + New Chat
            </button>
          </div>
        </header>

        {/* Chat + Research Panel */}
        <div className={styles.content}>
          <ChatPanel chat={chat} />
        </div>
      </main>

      {/* Patient Context Modal */}
      {showContextModal && (
        <PatientContextModal
          context={chat.patientContext}
          onSave={(ctx) => {
            chat.updatePatientContext(ctx);
            setShowContextModal(false);
          }}
          onClose={() => setShowContextModal(false)}
        />
      )}
    </div>
  );
}

function SidebarIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <rect x="1" y="1" width="6" height="16" rx="2" stroke="currentColor" strokeWidth="1.5"/>
      <rect x="9" y="1" width="8" height="4" rx="1.5" stroke="currentColor" strokeWidth="1.5"/>
      <rect x="9" y="7" width="8" height="4" rx="1.5" stroke="currentColor" strokeWidth="1.5"/>
      <rect x="9" y="13" width="8" height="4" rx="1.5" stroke="currentColor" strokeWidth="1.5"/>
    </svg>
  );
}
