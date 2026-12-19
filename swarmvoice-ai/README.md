# SwarmVoice AI

> **Autonomous Multi-Agent Voice Sales & KYC Demonstration System**  
> Built for CredResolve Hackathon · December 2026

Two fully independent LLM-powered AI agents hold a real spoken conversation with each other. One acts as a professional sales representative, the other as a realistic customer. A third Supervisor Agent coordinates them, tracks KYC collection in real time, and produces a structured sales report at the end. The entire interaction is visible and audible on a live dashboard — no scripted dialogue, no pre-recorded audio, no hardcoded responses.

---

## Table of Contents

1. [What it does](#1-what-it-does)
2. [Architecture Deep-Dive](#2-architecture-deep-dive)
3. [Project Structure](#3-project-structure)
4. [Technology Stack](#4-technology-stack)
5. [Prerequisites](#5-prerequisites)
6. [Installation](#6-installation)
7. [Environment Configuration](#7-environment-configuration)
8. [Running the Application](#8-running-the-application)
9. [Using the Dashboard](#9-using-the-dashboard)
10. [Agent Intelligence](#10-agent-intelligence)
11. [Speech Pipeline](#11-speech-pipeline)
12. [Customer Personas](#12-customer-personas)
13. [Products & KYC](#13-products--kyc)
14. [REST API Reference](#14-rest-api-reference)
15. [WebSocket Protocol](#15-websocket-protocol)
16. [Troubleshooting](#16-troubleshooting)
17. [Privacy & Safety](#17-privacy--safety)

---

## 1. What it does

SwarmVoice AI demonstrates a multi-agent swarm where:

- **Sales Agent** initiates a cold call, discovers the customer's financial need, pitches the right product, handles objections, and onboards the customer through a simulated KYC flow.
- **Customer Agent** behaves as a real human — it has its own personality, financial situation, doubts, and preferences. It responds independently to whatever the Sales Agent says.
- **Supervisor Agent** watches every exchange, extracts structured data (KYC fields, objections, interest level, sales stage), and decides when the conversation is complete.
- Every agent response is converted to **real speech** using Sarvam AI Bulbul neural TTS — the Sales Agent speaks in a male voice, the Customer in a female voice.
- The browser **plays audio automatically** as each message arrives — no click required after clicking Start Simulation.
- The dashboard updates all panels in real time over WebSocket.

---

## 2. Architecture Deep-Dive

### 2.1 System Architecture

```
╔══════════════════════════════════════════════════════════════════════════╗
║                         BROWSER (React + Vite)                          ║
║                                                                          ║
║  ┌────────────┐  ┌─────────────────────────────┐  ┌──────────────────┐  ║
║  │  Config    │  │       Centre Dashboard       │  │  Right Sidebar   │  ║
║  │  Panel     │  │  ┌──────────┐ ┌──────────┐  │  │                  │  ║
║  │            │  │  │  Sales   │ │ Customer │  │  │  Activity Log    │  ║
║  │  Persona   │  │  │  Agent   │ │  Agent   │  │  │                  │  ║
║  │  Product   │  │  │  Card    │ │  Card    │  │  │  KYC Checklist   │  ║
║  │  Language  │  │  └──────────┘ └──────────┘  │  │                  │  ║
║  │  Voices    │  │                              │  │  Analytics       │  ║
║  │  Max Turns │  │  Supervisor Strip            │  │  Radar Chart     │  ║
║  │            │  │                              │  │                  │  ║
║  │  Controls  │  │  Conversation Feed           │  │  Stat Cards      │  ║
║  │  Pause     │  │  (auto-plays audio via       │  │                  │  ║
║  │  Stop      │  │   Web Audio API queue)       │  └──────────────────┘  ║
║  │  Inject    │  └─────────────────────────────┘                        ║
║  └────────────┘                                                          ║
║                                                                          ║
║           HTTP (REST)              WebSocket (bidirectional)             ║
╚═══════════════════════╦════════════════════╦═════════════════════════════╝
                        ║                    ║
╔═══════════════════════╩════════════════════╩═════════════════════════════╗
║                        FASTAPI BACKEND (Python 3.11)                    ║
║                                                                          ║
║  ┌────────────────────────────────────────────────────────────────────┐  ║
║  │                   REST Endpoints                                   │  ║
║  │  POST /simulation/start      GET  /simulation/:id/status           │  ║
║  │  POST /simulation/:id/pause  GET  /simulation/:id/messages         │  ║
║  │  POST /simulation/:id/stop   GET  /simulation/:id/report           │  ║
║  │  GET  /health                POST /api/speech/tts                  │  ║
║  │  GET  /audio-test            WS   /ws/:session_id                  │  ║
║  └────────────────────────────────────────────────────────────────────┘  ║
║                                                                          ║
║  ┌────────────────────────────────────────────────────────────────────┐  ║
║  │               ConversationManager (per session)                   │  ║
║  │                                                                    │  ║
║  │   Owns the asyncio background task that runs the LangGraph loop.  │  ║
║  │   Calls TTS after every agent turn.                                │  ║
║  │   Broadcasts 7 event types over WebSocket.                         │  ║
║  │   Supports pause / resume / stop / inject_objection / swap_persona.│  ║
║  └───────────────────────────┬────────────────────────────────────────┘  ║
║                              │                                           ║
║  ┌───────────────────────────▼────────────────────────────────────────┐  ║
║  │                LangGraph State Machine                             │  ║
║  │                                                                    │  ║
║  │   ┌───────────┐    ┌─────────────┐    ┌────────────────────────┐  │  ║
║  │   │sales_turn │───▶│customer_turn│───▶│   supervisor_turn      │  │  ║
║  │   │           │    │             │    │                        │  │  ║
║  │   │ Calls     │    │ Calls       │    │ Analyses exchange      │  │  ║
║  │   │ SalesAgent│    │ CustomerAgt │    │ Updates JSON state     │  │  ║
║  │   │ .respond()│    │ .respond()  │    │ Extracts KYC fields    │  │  ║
║  │   │ Calls TTS │    │ Calls TTS   │    │ Tracks sales stage     │  │  ║
║  │   └───────────┘    └─────────────┘    └──────────┬─────────────┘  │  ║
║  │                                                  │                 │  ║
║  │                    ┌─────────────────────────────▼──────────────┐  │  ║
║  │                    │   conversation_complete?                   │  │  ║
║  │                    │   YES → END    NO → back to sales_turn     │  │  ║
║  │                    └────────────────────────────────────────────┘  │  ║
║  └────────────────────────────────────────────────────────────────────┘  ║
║                                                                          ║
║  ┌──────────────────────┐  ┌──────────────────────┐  ┌───────────────┐  ║
║  │     SalesAgent       │  │   CustomerAgent       │  │SupervisorAgt  │  ║
║  │                      │  │                       │  │               │  ║
║  │ System prompt:       │  │ System prompt:        │  │ Low-temp LLM  │  ║
║  │ • Professional rep   │  │ • Specific persona    │  │ Returns pure  │  ║
║  │ • Product knowledge  │  │ • Personal profile    │  │ JSON state    │  ║
║  │ • Sales workflow     │  │ • Independent memory  │  │ every turn    │  ║
║  │ • KYC collection     │  │ • Natural objections  │  │               │  ║
║  │                      │  │                       │  │               │  ║
║  │ Owns its own         │  │ Owns its own          │  │               │  ║
║  │ message history      │  │ message history       │  │               │  ║
║  └──────────┬───────────┘  └───────────┬───────────┘  └───────────────┘  ║
║             │                          │                                  ║
║  ┌──────────▼──────────────────────────▼──────────────────────────────┐  ║
║  │                    LLM Client (llm_client.py)                      │  ║
║  │                                                                    │  ║
║  │   Auto-resolution order:                                           │  ║
║  │   1. Groq (qwen/qwen3.8-27b)    ← primary free tier               │  ║
║  │   2. Gemini (gemini-2.0-flash-lite) ← free fallback               │  ║
║  │   3. OpenRouter (via OpenAI SDK) ← flexible paid/free             │  ║
║  │   4. OpenAI (gpt-4o-mini)        ← paid                           │  ║
║  │   5. MockLLM                     ← zero credentials               │  ║
║  └────────────────────────────────────────────────────────────────────┘  ║
║                                                                          ║
║  ┌────────────────────────────────────────────────────────────────────┐  ║
║  │                    TTS Service (tts_service.py)                    │  ║
║  │                                                                    │  ║
║  │   Priority cascade:                                                │  ║
║  │   1. Sarvam Bulbul v3  SARVAM_API_KEY set → neural Indian voices  │  ║
║  │      • aditya (male) for Sales Agent                               │  ║
║  │      • priya  (female) for Customer Agent                          │  ║
║  │   2. ElevenLabs        ELEVENLABS_API_KEY set → multilingual       │  ║
║  │   3. gTTS (Google)     zero config → real audible MP3, free        │  ║
║  │   4. Silent WAV        last resort placeholder                     │  ║
║  └────────────────────────────────────────────────────────────────────┘  ║
║                                                                          ║
║  ┌──────────────────┐   ┌────────────────────┐   ┌────────────────────┐  ║
║  │  WebSocket       │   │  Static Files      │   │  Database          │  ║
║  │  Manager         │   │  /audio/*          │   │                    │  ║
║  │  Broadcasts 7    │   │  Serves .wav/.mp3  │   │  MongoDB (opt.)    │  ║
║  │  event types     │   │  generated by TTS  │   │  In-memory default │  ║
║  └──────────────────┘   └────────────────────┘   └────────────────────┘  ║
╚══════════════════════════════════════════════════════════════════════════╝
```

### 2.2 Audio Pipeline — How auto-play works

```
Backend                                    Frontend (Browser)
───────                                    ──────────────────

Agent generates text
        │
        ▼
TTS Service synthesises audio             Web Audio Context
  Sarvam → .wav file (22 kHz)     ┌──────  (unlocked once by
  gTTS   → .mp3 file              │        "Start Simulation" click)
        │                         │
        ▼                         │
ConversationManager saves to       │       AudioQueueProvider
  audio_cache/ directory          │       (wraps entire app)
        │                         │            │
        ▼                         │            ▼
WebSocket broadcasts              │       useAudioQueue hook
  new_message event               │       maintains a URL queue
  { audio_url: "/audio/x.wav" }  │            │
        │                         │            │
        ▼                         │       ConversationMonitor
                                  │       receives new_message ──▶ enqueue(url)
                                  │            │
                                  │            ▼
                                  │       drain() loop:
                                  │         fetch(url)
                                  │         decodeAudioData()
                                  │         createBufferSource()
                                  │         source.start(0)
                                  │         await ended
                                  │         → play next in queue
                                  │
                                  └── Sequential playback, no gaps
                                      "Speaking…" indicator on current message
```

### 2.3 LangGraph State Transitions

```
Session starts
      │
      ▼
  [greeting]
      │  Sales Agent opens conversation
      ▼
  [discovery]
      │  Sales Agent asks about needs
      │  Customer responds with requirements
      ▼
  [pitch]
      │  Sales Agent presents product features
      │  Customer asks questions
      ▼
  [objection_handling]  ◀──── Supervisor detects objection
      │  Sales Agent addresses concern
      │  Customer's interest level may change
      ▼
  [kyc_consent]
      │  Sales Agent requests permission to collect info
      ▼
  [kyc_collection]
      │  Sales Agent collects 8 KYC fields one by one
      │  Customer provides simulated personal info
      │  Supervisor extracts + validates each field
      ▼
  [summary]
      │  Sales Agent summarises collected info
      ▼
  [closing]
      │  Sales Agent closes professionally
      ▼
  conversation_complete = true
      │
      ▼
  Supervisor produces final report
  { outcome: "converted" | "not_converted" | "follow_up" }
```

### 2.4 Supervisor State JSON (every turn)

```json
{
  "current_speaker": "sales_agent",
  "sales_stage": "objection_handling",
  "customer_interest": "medium",
  "kyc_status": "not_started",
  "kyc_data": {
    "full_name": null,
    "date_of_birth": null,
    "contact_number": null,
    "email": null,
    "employment_type": null,
    "monthly_income": null,
    "address": null,
    "preferred_contact": null
  },
  "next_action": "address_emi_concern",
  "conversation_complete": false,
  "objections_raised": 2,
  "sales_outcome": null,
  "conversation_quality": 68.5,
  "reasoning": "Customer raised EMI affordability concern; agent should clarify flexible tenure."
}
```

### 2.5 Frontend State Flow

```
User clicks "Start Simulation"
        │
        ├─ audioQueue.unlockAudio()   ← unlocks Web Audio Context (once)
        │
        └─ api.startSimulation(config)
                │
                ▼
          Backend creates session
          Returns { session_id }
                │
                ▼
          useWebSocket connects to
          ws://localhost:8000/ws/{session_id}
                │
                ▼
    ┌───────────────────────────────────┐
    │  WebSocket events arrive:         │
    │                                   │
    │  session_started  → reset state   │
    │  agent_activity   → update card   │
    │  new_message      → add to feed   │
    │                     enqueue audio │
    │  supervisor_update→ update strip  │
    │  kyc_update       → update panel  │
    │  analytics_update → update charts │
    │  conversation_ended→ show report  │
    └───────────────────────────────────┘
```

---

## 3. Project Structure

```
swarmvoice-ai/
│
├── backend/                          Python FastAPI application
│   ├── agents/
│   │   ├── __init__.py
│   │   ├── graph.py                  LangGraph StateGraph definition
│   │   ├── llm_client.py             LLM factory (Groq/Gemini/OpenAI/Mock)
│   │   ├── prompts.py                System prompts for all 3 agents
│   │   ├── sales_agent.py            Sales Agent with memory + retry
│   │   ├── customer_agent.py         Customer Agent with persona + swap
│   │   └── supervisor_agent.py       Supervisor: JSON state extraction
│   │
│   ├── services/
│   │   ├── tts_service.py            TTS cascade: Sarvam→ElevenLabs→gTTS→WAV
│   │   ├── asr_service.py            Sarvam Saaras v2 ASR
│   │   ├── audio_pipeline.py         Optional mic-loop (sounddevice)
│   │   └── tts_router.py             /api/speech REST endpoints
│   │
│   ├── models/
│   │   └── schemas.py                All Pydantic v2 models
│   │
│   ├── data/
│   │   ├── products.json             3 products with features/objections
│   │   └── personas.json             6 customer personas with KYC profiles
│   │
│   ├── audio_cache/                  Generated .wav / .mp3 files (served at /audio/*)
│   │
│   ├── config.py                     Pydantic-settings: all env vars + derived props
│   ├── database.py                   MongoDB + in-memory fallback
│   ├── conversation_manager.py       Session lifecycle + graph runner + TTS caller
│   ├── ws_manager.py                 WebSocket connection pool + broadcaster
│   ├── main.py                       FastAPI app: routes, WS endpoint, static files
│   ├── logger.py                     Structured logging setup
│   │
│   ├── requirements.txt              Python dependencies
│   ├── .env                          Your secrets (never commit)
│   └── .env.example                  Template with all variables documented
│
├── frontend/                         React + Vite application
│   ├── src/
│   │   ├── api/
│   │   │   └── client.js             Typed fetch wrappers for every backend endpoint
│   │   │
│   │   ├── hooks/
│   │   │   ├── useWebSocket.js       Auto-reconnecting WebSocket hook
│   │   │   └── useAudioQueue.js      Web Audio API sequential playback queue
│   │   │
│   │   ├── store/
│   │   │   └── simulationStore.jsx   Global state: Context + useReducer (no Redux)
│   │   │
│   │   ├── components/
│   │   │   ├── Header.jsx            Sticky top bar with live stats + WS indicator
│   │   │   ├── ConfigPanel.jsx       Left panel: all simulation settings
│   │   │   ├── AgentCard.jsx         Agent status card with waveform + thinking dots
│   │   │   ├── ConversationMonitor.jsx  Chat feed + AudioQueueProvider
│   │   │   ├── ActivityMonitor.jsx   Real-time event log
│   │   │   ├── KYCPanel.jsx          8-field checklist with live fill animation
│   │   │   ├── AnalyticsPanel.jsx    Radar chart + 6 stat cards + interest gauge
│   │   │   ├── SimulationControls.jsx  Pause/Stop/Inject/Swap buttons
│   │   │   ├── ReportModal.jsx       Full report modal with JSON download
│   │   │   └── ui/
│   │   │       ├── Waveform.jsx      Animated audio waveform bars
│   │   │       ├── StatusBadge.jsx   Coloured status pill
│   │   │       └── ThinkingDots.jsx  Animated processing dots
│   │   │
│   │   ├── App.jsx                   Root layout + all event handlers
│   │   ├── main.jsx                  React entry point
│   │   └── index.css                 Tailwind + custom animations + CSS vars
│   │
│   ├── index.html
│   ├── vite.config.js                Vite + Tailwind + proxy to :8000
│   ├── package.json
│   └── .env                          VITE_API_URL + VITE_WS_URL
│
├── run_backend.ps1                   One-click backend starter (Windows)
├── run_frontend.ps1                  One-click frontend starter (Windows)
├── .gitignore
└── README.md
```

---

## 4. Technology Stack

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| **Frontend framework** | React | 18.3 | UI rendering |
| **Build tool** | Vite | 8.4 | Dev server + bundling |
| **CSS** | Tailwind CSS | v4 | Utility-first styling |
| **Animations** | Framer Motion | 15 | Card transitions, message fade |
| **Icons** | Lucide React | 1.94 | UI iconography |
| **Charts** | Recharts | 3.11 | Radar chart analytics |
| **State** | React Context + useReducer | — | No Redux needed |
| **Audio** | Web Audio API (browser-native) | — | Zero-click auto-play |
| **Backend** | FastAPI | 0.111 | REST + WebSocket server |
| **Language** | Python | 3.11+ | Backend runtime |
| **Validation** | Pydantic v2 | 2.7 | Request/response models |
| **WS** | websockets | 12.0 | Real-time events |
| **Agent Framework** | LangGraph | 0.1.1 | State machine for agents |
| **LLM abstraction** | LangChain | 0.2 | Model-agnostic LLM calls |
| **LLM: primary** | Groq (qwen/qwen3.8-27b) | — | Free: 30 RPM, no card |
| **LLM: fallback** | Gemini 2.0 Flash-Lite | — | Free: 15 RPM, no card |
| **LLM: flexible** | OpenRouter | — | 100+ models, free tier |
| **TTS: primary** | Sarvam Bulbul v3 | — | Indian neural voices |
| **TTS: fallback** | gTTS (Google) | 2.5.1 | Zero-key free speech |
| **ASR** | Sarvam Saaras v2 | — | Hindi/English speech-to-text |
| **Database** | MongoDB (Motor async) | — | Optional persistence |
| **DB fallback** | In-memory dict | — | Works with zero config |
| **HTTP client** | httpx | 0.27 | Async TTS/ASR API calls |
| **Retry** | tenacity | 8.3 | Exponential backoff on API errors |

---

## 5. Prerequisites

| Tool | Minimum Version | Download |
|------|----------------|---------|
| Python | 3.11 | https://python.org |
| Node.js | 18 | https://nodejs.org |
| npm | 9 | (bundled with Node) |
| Git | any | (optional) |

No Docker, no cloud account, no paid services required to run a working demo.

---

## 6. Installation

### Backend

```powershell
# 1. Navigate to backend
cd "c:\Users\LOQ\OneDrive\Documents\credresolve hackathon\swarmvoice-ai\backend"

# 2. Create virtual environment
python -m venv .venv

# 3. Activate it
.venv\Scripts\Activate.ps1

# 4. Install all dependencies
pip install -r requirements.txt
```

This installs: FastAPI, uvicorn, LangGraph, LangChain, langchain-groq, langchain-google-genai, langchain-openai, Sarvam/ElevenLabs HTTP clients (httpx), gTTS, Pydantic v2, Motor (MongoDB), tenacity, and structlog.

### Frontend

```powershell
# From the frontend directory
cd "c:\Users\LOQ\OneDrive\Documents\credresolve hackathon\swarmvoice-ai\frontend"
npm install
```

---

## 7. Environment Configuration

The backend reads all configuration from `backend/.env`.  
**Never commit this file** — it contains your API keys.

### Complete `.env` reference

```env
# ── LLM ──────────────────────────────────────────────────────────────────────
# "auto" picks the first provider that has a key set.
# Order: groq → gemini → openai → mock
LLM_PROVIDER=auto

# ── Groq (RECOMMENDED — completely free, no credit card) ─────────────────────
# Get key: https://console.groq.com → API Keys → Create API Key
# Free tier: 30 req/min, 1,000 req/day on qwen/qwen3.8-27b
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxx
GROQ_MODEL=qwen/qwen3.8-27b

# ── Google Gemini Flash-Lite (free fallback) ──────────────────────────────────
# Get key: https://aistudio.google.com/apikey
# Free tier: 15 req/min, 500 req/day
GOOGLE_API_KEY=
GEMINI_MODEL=gemini-2.0-flash-lite

# ── OpenAI or OpenRouter ──────────────────────────────────────────────────────
# OpenRouter key starts with sk-or- and routes to 100+ models
# Get key: https://openrouter.ai/keys
# If key starts with sk-or-, it auto-routes through OpenRouter
OPENAI_API_KEY=
OPENAI_MODEL=qwen/qwen3.8-27b

# ── Sarvam AI — TTS + ASR (free ₹100 credits on signup) ──────────────────────
# Get key: https://dashboard.sarvam.ai → API Keys → Generate
# Covers both Bulbul TTS (voice synthesis) and Saaras ASR (speech-to-text)
SARVAM_API_KEY=sk_xxxxxxxxxxxxxxxxxxxx
SARVAM_TTS_MODEL=bulbul:v3
SARVAM_SALES_VOICE=aditya          # male voice for Sales Agent
SARVAM_CUSTOMER_VOICE=priya        # female voice for Customer Agent
SARVAM_ASR_MODEL=saaras:v2
SARVAM_LANGUAGE_CODE=hi-IN

# ── ElevenLabs (optional TTS fallback — 10,000 chars/month free) ─────────────
# Get key: https://elevenlabs.io
ELEVENLABS_API_KEY=
ELEVENLABS_SALES_VOICE_ID=pNInz6obpgDQGcFmaJgB
ELEVENLABS_CUSTOMER_VOICE_ID=EXAVITQu4vr4xnSDxMaL

# ── MongoDB (completely optional) ────────────────────────────────────────────
# Leave blank to use in-memory storage (works perfectly for demos)
# Atlas free tier: https://cloud.mongodb.com
MONGODB_URI=
MONGODB_DB=swarmvoice

# ── App settings ─────────────────────────────────────────────────────────────
APP_ENV=development
CORS_ORIGINS=http://localhost:5173,http://localhost:3000
MAX_CONVERSATION_TURNS=20
AUDIO_CACHE_DIR=./audio_cache
LOG_LEVEL=INFO
TURN_DELAY_SECONDS=2.0    # pause between turns (keeps within free-tier RPM limits)
```

### Valid Sarvam `bulbul:v3` voices

| Gender | Valid speaker IDs |
|--------|------------------|
| Male   | `aditya`, `rahul`, `rohan`, `amit`, `dev`, `varun`, `sumit`, `kabir` |
| Female | `priya`, `neha`, `pooja`, `ritu`, `simran`, `kavya`, `ishita`, `manisha` |

### Provider auto-selection logic

```
If GROQ_API_KEY is set        → use Groq (qwen/qwen3.8-27b)
Else if GOOGLE_API_KEY is set → use Gemini (gemini-2.0-flash-lite)
Else if OPENAI_API_KEY is set:
    If key starts with sk-or- → use OpenRouter
    Else                      → use OpenAI
Else                          → use MockLLM (scripted Hinglish, zero credentials)

For TTS:
If SARVAM_API_KEY is set      → Sarvam Bulbul v3 (Indian neural voices)
Else if ELEVENLABS_API_KEY set→ ElevenLabs multilingual
Else if gtts installed        → Google TTS (free, no key, real speech)
Else                          → 1-second silent WAV placeholder
```

### Frontend `.env`

```env
VITE_API_URL=http://localhost:8000
VITE_WS_URL=ws://localhost:8000
```

Change these if you deploy the backend to a remote server.

---

## 8. Running the Application

### Method A — One-click scripts (recommended)

Open two PowerShell windows.

**Window 1 — Backend:**
```powershell
powershell -ExecutionPolicy Bypass -File "c:\Users\LOQ\OneDrive\Documents\credresolve hackathon\swarmvoice-ai\run_backend.ps1"
```

**Window 2 — Frontend:**
```powershell
powershell -ExecutionPolicy Bypass -File "c:\Users\LOQ\OneDrive\Documents\credresolve hackathon\swarmvoice-ai\run_frontend.ps1"
```

### Method B — Manual commands

**Backend** (from `swarmvoice-ai\backend\`):
```powershell
.venv\Scripts\Activate.ps1
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

**Frontend** (from `swarmvoice-ai\frontend\`):
```powershell
node node_modules\vite\bin\vite.js
```

### Verify everything is working

| URL | What you should see |
|-----|-------------------|
| `http://localhost:8000/health` | JSON with `"status":"ok"`, `"llm_resolved":"groq"`, `"tts_provider":"sarvam"` |
| `http://localhost:8000/audio-test` | JSON with `audio_url` → open that URL to hear a test voice clip |
| `http://localhost:8000/docs` | Interactive Swagger API documentation |
| `http://localhost:5173` | SwarmVoice AI dashboard |

---

## 9. Using the Dashboard

### Full demo walkthrough

1. Open **http://localhost:5173** in Chrome or Edge.

2. **Left panel — Configuration:**
   - Choose **Customer Persona** (e.g. *Hesitant Customer*)
   - Choose **Product** (e.g. *QuickCash Personal Loan*)
   - Choose **Language** (*Hinglish* for best demo effect)
   - Expand *Advanced Settings* to pick voices, complexity, max turns

3. Click **Start Simulation** — this single click also unlocks the browser's Web Audio context so all subsequent audio plays automatically.

4. **What you see and hear:**
   - Both agent cards show *Thinking…* → *Generating TTS* → *Speaking* states
   - The conversation feed fills with messages; each message plays its audio automatically as it arrives
   - The **Speaking…** green waveform indicator shows which message is currently playing
   - The supervisor strip updates after every exchange: Stage, Interest, KYC status, Objection count
   - The right panel updates the KYC checklist live as fields are collected
   - The analytics radar chart and stat cards update every turn

5. **During the simulation:**
   - **Pause** — freezes the LangGraph loop (audio of current message still plays)
   - **Resume** — continues from exactly where it paused
   - **Stop** — ends the conversation immediately and shows the report
   - **Inject Objection** — forces the customer to raise a specific concern on the next turn
   - **Swap Persona** — switches the customer's personality mid-conversation

6. **When conversation ends:**
   - The report modal opens automatically
   - Shows outcome (Converted / Not Converted / Follow-up), all KYC data, scores
   - Download as JSON with the download button

### Dashboard layout

```
┌─────────────────┬────────────────────────────────┬──────────────────┐
│  Configuration  │   Sales Agent  │ Customer Agent │  Activity Log    │
│                 │   Card         │  Card          │                  │
│  Persona        │                │                │  KYC Checklist   │
│  Product        │   Supervisor Status Strip       │                  │
│  Language       │                                 │  Analytics       │
│  Advanced       │   Conversation Feed             │  - Radar Chart   │
│                 │   (auto-plays audio)            │  - Interest bar  │
│  Controls       │                                 │  - Stage steps   │
│  (after start)  │                                 │  - Stat cards    │
└─────────────────┴────────────────────────────────┴──────────────────┘
```

---

## 10. Agent Intelligence

### Sales Agent

Receives a system prompt containing:
- **Role definition**: professional SwarmBank sales rep
- **Full product knowledge**: features, eligibility, fees, objection responses
- **Sales workflow**: 8-stage process from greeting to closing
- **Language instruction**: English / Hindi / Hinglish
- **Strict rules**: never invent rates, never claim real KYC verification, 2–4 sentences per response

Maintains its own rolling message history (last 20 exchanges) so it never forgets what was discussed.

### Customer Agent

Receives a system prompt containing:
- **Persona definition**: personality, communication style, initial interest level
- **Full simulated profile**: name, DOB, income, address, employer, credit score
- **Language instruction**: match the selected language
- **Behavioural rules**: be a human, raise doubts, only share info when asked, warm up gradually

Maintains its own independent message history. It has no access to the Sales Agent's system prompt or memory — both agents reason independently.

### Supervisor Agent

Uses a **low-temperature LLM call** (temp=0.1) to reliably extract structured JSON from every exchange. It:
- Tracks which sales stage the conversation is in
- Extracts KYC field values from natural conversation (not form-filling)
- Counts objections
- Scores customer interest on a 5-point scale
- Decides when the conversation should end (max turns, natural completion, or objective achieved)
- Produces a quality score based on the conversation flow

### MockLLM (zero credentials)

When no LLM API key is configured, the system uses a deterministic round-robin of 10 realistic Hinglish exchanges covering a full personal loan sales + KYC flow. The entire dashboard, audio (via gTTS), KYC tracking, and analytics all work in mock mode.

---

## 11. Speech Pipeline

### TTS — Text to Speech

Every agent message goes through this cascade:

```
1. Sarvam Bulbul v3 (if SARVAM_API_KEY set)
   POST https://api.sarvam.ai/text-to-speech
   → Returns base64 WAV, decoded and saved to audio_cache/
   → Language: hi-IN (Hinglish/Hindi) or en-IN (English)
   → Sales voice: aditya  Customer voice: priya

2. ElevenLabs (if ELEVENLABS_API_KEY set)
   POST https://api.elevenlabs.io/v1/text-to-speech/{voice_id}
   → Returns raw MP3 bytes, saved to audio_cache/

3. gTTS — Google Translate TTS (zero config, always available)
   Uses the gtts Python library
   → Calls Google's public TTS endpoint
   → Saves as .mp3 to audio_cache/
   → Language: hi (Hindi/Hinglish) or en (English)

4. Silent WAV placeholder (absolute last resort)
   → 1 second of silence, still a valid audio file
```

All audio files are served by FastAPI's StaticFiles mount at `/audio/*`.

### Audio Auto-Play (Browser)

The browser's autoplay policy blocks `audio.play()` unless called inside a user gesture. SwarmVoice solves this with the **Web Audio API**:

1. User clicks **Start Simulation** (user gesture)
2. `AudioContext` is created and resumed — this is the **one-time unlock**
3. Every subsequent `fetch(audioUrl) → decodeAudioData() → createBufferSource() → start()` works without any further user interaction
4. Messages play **sequentially** — each one waits for the previous to finish, exactly like a real phone call

### ASR — Speech to Text

The optional ASR pipeline uses Sarvam Saaras v2:
```
POST https://api.sarvam.ai/speech-to-text
Accepts: multipart/form-data with audio file
Returns: { "transcript": "..." }
```

ASR is used in the optional full mic-loop mode (not required for the core demo).

### Language mapping

| Dashboard selection | Sarvam language_code | gTTS lang |
|--------------------|--------------------|-----------|
| English | `en-IN` | `en` |
| Hindi | `hi-IN` | `hi` |
| Hinglish | `hi-IN` | `hi` |

---

## 12. Customer Personas

| ID | Label | Initial Interest | Behaviour |
|----|-------|----------------|-----------|
| `interested` | Interested Customer | High | Engaged, asks smart questions, cooperative |
| `confused` | Confused Customer | Medium | Needs simple language, asks many "why/how" questions |
| `hesitant` | Hesitant Customer | Low | Raises objections, needs reassurance, cautious |
| `price_conscious` | Price-Conscious Customer | Medium | Asks for exact numbers, compares every fee |
| `uninterested` | Uninterested Customer | Very low | Tries to end call, opens up if agent finds real need |
| `information_seeker` | Information-Seeking Customer | Medium | Highly analytical, wants complete information before deciding |

Each persona has a **full simulated profile** in `data/personas.json`:
- Name, Date of Birth, Contact Number, Email
- Employment Type, Employer, Monthly Income
- Residential Address, Preferred Contact Method
- Loan requirement and reason
- Estimated credit score

---

## 13. Products & KYC

### Available Products

| ID | Product Name | Tagline |
|----|-------------|---------|
| `personal_loan` | QuickCash Personal Loan | Instant funds for every need |
| `credit_card` | SwarmEdge Platinum Credit Card | Rewards on every swipe |
| `savings_account` | SwarmSaver Premium Account | Save smarter, earn more |

Each product has features, eligibility criteria, USP, and objection-handling scripts in `data/products.json`.

### KYC Fields Collected

| Field | How collected |
|-------|--------------|
| Full Name | Conversationally by Sales Agent |
| Date of Birth | After name confirmation |
| Contact Number | Mobile number |
| Email Address | Email for correspondence |
| Employment Type | Salaried / Self-employed |
| Monthly Income | Approximate range |
| Residential Address | Current address |
| Preferred Contact | WhatsApp / Call / Email |

The Supervisor Agent extracts these values from natural conversation text using LLM-based extraction. No forms, no dropdowns — the customer just talks.

> ⚠️ **Important**: This is **simulated KYC for demonstration only**. No real Aadhaar, PAN, banking credentials, OTPs, or identity documents are collected or verified at any point. All customer data is fictional.

---

## 14. REST API Reference

### Core endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | System status, all provider availability, gTTS flag |
| `GET` | `/audio-test` | Synthesise test audio, returns `{audio_url}` |
| `GET` | `/config/defaults` | Available personas, products, voices, languages |
| `POST` | `/simulation/start` | Start a new simulation session |
| `POST` | `/simulation/{id}/pause` | Pause the LangGraph loop |
| `POST` | `/simulation/{id}/resume` | Resume from paused state |
| `POST` | `/simulation/{id}/stop` | End session, generate report |
| `GET` | `/simulation/{id}/status` | Current session state |
| `GET` | `/simulation/{id}/messages` | Full conversation history |
| `GET` | `/simulation/{id}/report` | Final structured sales report |
| `DELETE` | `/simulation/{id}` | Delete all session data |
| `GET` | `/simulations` | List all sessions |

### Speech endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/speech/tts` | Synthesise text, get `audio_url` |
| `POST` | `/api/speech/asr` | Transcribe uploaded audio, get `transcript` |
| `GET` | `/api/speech/providers` | Current TTS/ASR providers + available voices |

### Static files

| Path | Description |
|------|-------------|
| `GET /audio/{filename}` | Serve generated `.wav` or `.mp3` audio files |

**Swagger UI**: `http://localhost:8000/docs`  
**ReDoc**: `http://localhost:8000/redoc`

---

## 15. WebSocket Protocol

Connect to: `ws://localhost:8000/ws/{session_id}`

### Server → Client events

| Event type | Payload | When sent |
|-----------|---------|----------|
| `session_started` | `{session_id, config, persona, product}` | Simulation begins |
| `agent_activity` | `{agent, activity, text}` | Agent state changes (thinking/speaking/idle) |
| `new_message` | `{id, agent, text, audio_url, turn_number, timestamp}` | Each agent turn completes |
| `supervisor_update` | Full supervisor state JSON (see §2.4) | After every exchange |
| `kyc_update` | `{fields: [{field_name, label, value, collected}], completion_pct}` | KYC field extracted |
| `analytics_update` | `{total_turns, duration_seconds, customer_interest, ...}` | Every turn |
| `conversation_ended` | Full report JSON | Conversation completes |
| `error` | `{error: "message"}` | Any backend error |

### Client → Server events

| Event type | Payload | Effect |
|-----------|---------|--------|
| `pause` | — | Pauses LangGraph loop |
| `resume` | — | Resumes loop |
| `stop` | — | Ends conversation |
| `inject_objection` | `{objection: "text"}` | Injects objection into next customer turn |
| `change_persona` | `{persona_id: "hesitant"}` | Swaps customer persona mid-session |

---

## 16. Troubleshooting

### Backend won't start

```
ModuleNotFoundError: No module named 'fastapi'
```
Virtual environment not activated. Run `.venv\Scripts\Activate.ps1` first.

```
ModuleNotFoundError: No module named 'langchain_groq'
```
```powershell
pip install -r requirements.txt
```

### PowerShell execution policy error

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

### Groq API error 404 — model not found

The free Groq model names change. Check current models:
```
GET https://api.groq.com/openai/v1/models
```
Update `GROQ_MODEL=` in `.env` to a currently available model.

### Sarvam TTS error 400 — invalid speaker

The `bulbul:v3` speaker list is different from `bulbul:v1`. Use only valid voices:
- Male: `aditya`, `rahul`, `rohan`, `amit`, `dev`
- Female: `priya`, `neha`, `pooja`, `ritu`, `simran`

### Audio doesn't play automatically

The browser requires at least one user interaction before auto-playing audio. **Click "Start Simulation"** — that click unlocks the Web Audio context. After that, all messages play automatically. If running on Firefox which is stricter, click any message's waveform once to trigger the first play.

### No voices — gTTS is used instead of Sarvam

This means the Sarvam API call is failing. Check:
1. `SARVAM_API_KEY` is set in `.env` and starts with `sk_`
2. Test directly: `GET http://localhost:8000/audio-test` and listen to the returned URL
3. Check the backend console for the specific Sarvam error message

### Frontend blank or "Cannot connect"

1. Backend must be running on port 8000 before opening the frontend
2. Check `frontend/.env` has `VITE_API_URL=http://localhost:8000`
3. No `http://` vs `https://` mismatch

### Agents repeat the same 2 lines (MockLLM mode)

No LLM API key is set. Add `GROQ_API_KEY` to `backend/.env`. Get a free key at https://console.groq.com in 2 minutes.

### MongoDB not connecting

Leave `MONGODB_URI=` empty. The system uses an in-memory dictionary store — all features work normally. Data is lost when the backend restarts, which is fine for demos.

### `python-dotenv could not parse statement` warning

A line in `.env` has an invalid format (spaces around `=`, special characters). The warning is non-fatal. Fix by ensuring each line is `KEY=value` with no spaces around `=`.

---

## 17. Privacy & Safety

- All customer data (names, phone numbers, addresses, income) is **100% fictional** and generated for demo purposes only.
- No real Aadhaar, PAN, banking credentials, OTPs, or biometric data is collected or transmitted at any point.
- API keys are read from `.env` only — never hardcoded in source, never logged, never sent to the frontend.
- The `.gitignore` excludes `.env`, `audio_cache/`, `.venv/`, and `node_modules/`.
- Delete all simulation data via `DELETE /simulation/{id}` or by restarting the backend (in-memory mode).
- This system is clearly identified as an AI simulation and must not be presented as a real financial services onboarding tool.

---

## Credits

Built for the **CredResolve Hackathon** · December 2024

| Component | Provider | License/Tier |
|-----------|---------|-------------|
| LLM inference | Groq Cloud | Free tier |
| Neural TTS | Sarvam AI Bulbul v3 | Free ₹100 credits |
| Agent orchestration | LangGraph / LangChain | Apache 2.0 |
| Backend | FastAPI | MIT |
| Frontend | React + Vite | MIT |
