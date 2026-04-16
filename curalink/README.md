# ✦ Curalink — AI Medical Research Assistant

> **Understands user context → retrieves high-quality medical research → reasons over it → delivers structured, personalized, source-backed answers.**

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        CURALINK PIPELINE                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  User Query + Patient Context                                     │
│         │                                                         │
│         ▼                                                         │
│  ┌─────────────────┐                                             │
│  │ Query Intelligence │  ← Expand query, detect intent           │
│  │    Service         │    "DBS" → "deep brain stimulation +     │
│  └────────┬──────────┘    Parkinson's disease"                   │
│           │                                                       │
│     ┌─────┴──────┐                                               │
│     │  Parallel  │                                               │
│     │ Retrieval  │                                               │
│     └─────┬──────┘                                               │
│     ┌─────┼──────────┐                                           │
│     ▼     ▼          ▼                                           │
│  PubMed  OpenAlex  ClinicalTrials                                 │
│  (80 IDs) (100 works) (50 trials)                                │
│     │     │          │                                           │
│     └─────┴──────────┘                                           │
│           │  ~230 raw candidates                                  │
│           ▼                                                       │
│  ┌─────────────────────┐                                         │
│  │  Ranking Pipeline   │  ← Multi-signal scoring:               │
│  │  Score → Sort →     │    • Title/abstract relevance           │
│  │  Deduplicate → Top-K│    • Recency (year weight)              │
│  └────────┬────────────┘    • Source credibility                 │
│           │                 • Citation count (OpenAlex)          │
│           │  8 pubs + 6 trials                                   │
│           ▼                                                       │
│  ┌─────────────────────┐                                         │
│  │   LLM Synthesis     │  ← Ollama (Mistral/Llama3)             │
│  │   (Ollama primary,  │    HuggingFace fallback                 │
│  │    HF fallback,     │    Template last resort                 │
│  │    Template last)   │                                         │
│  └────────┬────────────┘                                         │
│           │                                                       │
│           ▼                                                       │
│  Structured Response + Source Attribution                         │
│  + MongoDB session persistence                                    │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🧠 LLM Strategy

Curalink uses a **3-tier LLM fallback chain**:

| Tier | Provider | Model | When Used |
|------|----------|-------|-----------|
| 1 | **Ollama** (local) | `mistral` or `llama3` | Primary — runs on your machine |
| 2 | **HuggingFace** Inference API | `Mistral-7B-Instruct` | If Ollama unavailable |
| 3 | **Template Engine** | Rule-based | Always works, no LLM needed |

### Why Ollama?
- ✅ **Private** — no data leaves your machine
- ✅ **Free** — no API costs
- ✅ **Open source** — Mistral 7B / Llama3 8B
- ✅ **Controllable** — deterministic, low temperature
- ✅ **Fast** — ~5-15s on modern hardware

### Prompt Engineering
The LLM receives a structured prompt containing:
- Patient context (name, disease, location)
- Conversation history (last 3 turns)
- Top 6 publications with abstracts
- Top 4 clinical trials with summaries
- Strict instructions to NOT hallucinate beyond provided data

---

## 📦 Tech Stack

### Backend
- **Node.js + Express** — REST API server
- **MongoDB + Mongoose** — Session persistence
- **Axios** — HTTP client for all external APIs
- **fast-xml-parser** — PubMed XML parsing

### Frontend
- **React 18 + Vite** — Fast SPA
- **react-markdown** — Markdown rendering for LLM output
- **CSS Modules** — Scoped styling, no CSS-in-JS

### LLM
- **Ollama** (primary) — Local model server
- **HuggingFace** (fallback) — Hosted inference
- **Template engine** (last resort) — Always works

### Data Sources
| Source | What | Volume |
|--------|------|--------|
| PubMed (NCBI) | Peer-reviewed publications | 80 IDs → batch fetch |
| OpenAlex | Open research graph | 100 works (2 pages) |
| ClinicalTrials.gov v2 | Human clinical trials | 50 per query |

---

## 🚀 Local Setup

### Prerequisites
- Node.js 18+
- MongoDB (local or Atlas)
- [Ollama](https://ollama.ai) installed

### 1. Install Ollama & Pull Model

```bash
# Install Ollama (macOS/Linux)
curl -fsSL https://ollama.ai/install.sh | sh

# Pull Mistral (best for medical Q&A, ~4GB)
ollama pull mistral

# OR pull Llama3 8B (also excellent)
ollama pull llama3

# Start Ollama server
ollama serve
```

### 2. Backend Setup

```bash
cd backend
npm install

# Copy and configure environment
cp .env.example .env
# Edit .env — set MONGODB_URI, OLLAMA_MODEL, etc.

npm run dev
# Server starts at http://localhost:5000
```

### 3. Frontend Setup

```bash
cd frontend
npm install
npm run dev
# App opens at http://localhost:5173
```

---

## 🌐 Deployment

### Option A: Railway (Recommended)

```bash
# Backend
railway init
railway add mongodb
railway up --service backend

# Frontend
cd frontend
npm run build
# Deploy dist/ to Vercel/Netlify
```

### Option B: Docker Compose

```bash
docker-compose up --build
```

### Option C: Render + MongoDB Atlas

1. Push to GitHub
2. Create Render Web Service pointing to `backend/`
3. Add MongoDB Atlas URI to environment variables
4. Deploy frontend to Vercel

### Environment Variables (Production)

```env
PORT=5000
MONGODB_URI=mongodb+srv://...
NODE_ENV=production
OLLAMA_BASE_URL=http://ollama:11434   # if using Docker
OLLAMA_MODEL=mistral
HF_API_KEY=hf_...                     # fallback
FRONTEND_URL=https://your-app.vercel.app
```

---

## 📊 Retrieval Pipeline Details

### Query Expansion Logic

```
Input:  disease="Parkinson's disease", query="Deep Brain Stimulation"
Output: {
  primary:  "Deep Brain Stimulation Parkinson's disease",
  pubmed:   "(Deep Brain Stimulation[Title/Abstract]) AND
             (Parkinson's disease[MeSH Terms] OR
              Parkinson's disease[Title/Abstract])",
  openAlex: "Deep Brain Stimulation Parkinson's disease",
  trials:   { condition: "Parkinson's disease",
               intervention: "Deep Brain Stimulation" }
}
```

### Relevance Scoring (0–100)

| Signal | Max Points | Rationale |
|--------|-----------|-----------|
| Title contains disease | 20 | Direct relevance |
| Query terms in title | 15 | Specificity |
| Abstract relevance | 25 | Content depth |
| Recency (≤1 yr: 20pts) | 20 | Currency of evidence |
| Source (PubMed: 8pts) | 8 | Peer review quality |
| Citation count | 10 | Scientific impact |
| Missing abstract | -10 | Penalize incomplete |

### Candidate Pool → Final Selection

```
PubMed:      80 IDs → fetch details → ~60 articles
OpenAlex:   100 works (2 pages × 50)
Combined:   ~160 publications

↓ Score all → Sort desc → Deduplicate by title → Top 8

ClinicalTrials: 50 from 3 query variants (recruiting, all, term)
                → Score → Sort → Top 6
```

---

## 💬 Context Awareness

The system maintains multi-turn context via MongoDB sessions:

```
Turn 1: "Latest treatment for lung cancer"
  → Full retrieval from all 3 sources
  → Disease context: "lung cancer" stored in session

Turn 2: "Can I take Vitamin D?"
  → needsReRetrieval() checks query overlap
  → Uses stored disease context: "lung cancer"
  → Re-runs retrieval with "Vitamin D lung cancer"
  → LLM gets last 6 messages as context
  → Response: "Based on lung cancer studies, Vitamin D..."
```

---

## 🧪 Example Queries to Demo

```
1. "Latest treatment for lung cancer"
2. "Clinical trials for diabetes type 2"
3. "Deep Brain Stimulation for Parkinson's disease"
4. "Top researchers in Alzheimer's disease"
5. "Recent heart disease prevention studies"
6. "Immunotherapy for breast cancer 2024"
```

---

## 📁 Project Structure

```
curalink/
├── backend/
│   ├── src/
│   │   ├── server.js                    # Express app entry
│   │   ├── config/db.js                 # MongoDB connection
│   │   ├── models/Session.js            # Conversation model
│   │   ├── routes/
│   │   │   ├── chat.js
│   │   │   ├── research.js
│   │   │   └── session.js
│   │   ├── controllers/
│   │   │   └── chatController.js        # Main chat handler
│   │   ├── services/
│   │   │   ├── researchOrchestrator.js  # Pipeline coordinator
│   │   │   ├── pubmedService.js         # PubMed API
│   │   │   ├── openAlexService.js       # OpenAlex API
│   │   │   ├── clinicalTrialsService.js # ClinicalTrials.gov API
│   │   │   ├── queryIntelligenceService.js # Expansion + ranking
│   │   │   └── llmService.js            # Ollama + HF + template
│   │   └── middleware/
│   │       ├── errorHandler.js
│   │       └── rateLimiter.js
│   └── package.json
│
└── frontend/
    ├── src/
    │   ├── App.jsx
    │   ├── main.jsx
    │   ├── hooks/useChat.js
    │   ├── utils/api.js
    │   ├── components/
    │   │   ├── Sidebar.jsx
    │   │   ├── ChatPanel.jsx
    │   │   ├── PublicationsPanel.jsx
    │   │   ├── TrialsPanel.jsx
    │   │   └── PatientContextModal.jsx
    │   └── styles/
    │       └── globals.css
    └── package.json
```
