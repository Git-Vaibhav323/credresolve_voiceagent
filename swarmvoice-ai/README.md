# SwarmVoice AI

**Autonomous Multi-Agent Voice Sales & KYC Demonstration System**

Two independent LLM-powered agents — a Sales Agent and a Customer Agent — hold a fully autonomous spoken conversation. A Supervisor Agent coordinates them, tracks KYC collection, and produces a structured sales report. Everything is visible in real time on a live dashboard.

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                   React Frontend                    │
│  ConfigPanel · AgentCards · ConversationMonitor     │
│  KYCPanel · AnalyticsPanel · ActivityMonitor        │
│            WebSocket ← live events                  │
└─────────────────────┬───────────────────────────────┘
                      │ HTTP + WebSocket
┌─────────────────────▼───────────────────────────────┐
│                FastAPI Backend                      │
│  /simulation/start  /simulation/:id/pause|stop      │
│  /ws/:session_id    /api/speech/tts|asr             │
│                                                     │
│  ┌──────────────────────────────────────────────┐   │
│  │          LangGraph State Machine             │   │
│  │  sales_turn → customer_turn → supervisor     │   │
│  │             └── conditional end              │   │
│  └──────────────────────────────────────────────┘   │
│                                                     │
│  SalesAgent  CustomerAgent  SupervisorAgent         │
│       └─────── OpenAI / Gemini LLM ──────┘          │
│                                                     │
│  TTSService (Sarvam Bulbul / ElevenLabs)            │
│  ASRService (Sarvam Saaras)                         │
│  MongoDB or in-memory storage                       │
└─────────────────────────────────────────────────────┘
```

---

## Project Structure

```
swarmvoice-ai/
├── backend/
│   ├── agents/
│   │   ├── __init__.py
│   │   ├── graph.py            ← LangGraph state machine
│   │   ├── llm_client.py       ← OpenAI / Gemini / MockLLM
│   │   ├── prompts.py          ← System prompts (all 3 agents)
│   │   ├── sales_agent.py      ← Sales Agent
│   │   ├── customer_agent.py   ← Customer Agent
│   │   └── supervisor_agent.py ← Supervisor Agent
│   ├── services/
│   │   ├── tts_service.py      ← Sarvam Bulbul + ElevenLabs + silent WAV
│   │   ├── asr_service.py      ← Sarvam Saaras ASR
│   │   ├── audio_pipeline.py   ← Optional mic-loop
│   │   └── tts_router.py       ← /api/speech endpoints
│   ├── models/
│   │   └── schemas.py          ← All Pydantic models
│   ├── data/
│   │   ├── products.json       ← Product knowledge base
│   │   └── personas.json       ← 6 customer personas
│   ├── audio_cache/            ← Generated TTS audio files
│   ├── config.py               ← Settings (pydantic-settings)
│   ├── database.py             ← MongoDB + in-memory fallback
│   ├── conversation_manager.py ← Session orchestrator
│   ├── ws_manager.py           ← WebSocket broadcaster
│   ├── main.py                 ← FastAPI app entry point
│   ├── logger.py
│   ├── requirements.txt
│   ├── .env                    ← Your secrets (never commit)
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   ├── api/client.js       ← Fetch wrappers for all endpoints
│   │   ├── hooks/useWebSocket.js ← Auto-reconnecting WS hook
│   │   ├── store/simulationStore.jsx ← Global state (Context + useReducer)
│   │   ├── components/
│   │   │   ├── Header.jsx
│   │   │   ├── ConfigPanel.jsx
│   │   │   ├── AgentCard.jsx
│   │   │   ├── ConversationMonitor.jsx
│   │   │   ├── ActivityMonitor.jsx
│   │   │   ├── KYCPanel.jsx
│   │   │   ├── AnalyticsPanel.jsx
│   │   │   ├── SimulationControls.jsx
│   │   │   ├── ReportModal.jsx
│   │   │   └── ui/  (Waveform, StatusBadge, ThinkingDots)
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
│
├── start_backend.ps1
├── start_frontend.ps1
├── .gitignore
└── README.md
```

---

## Prerequisites

| Tool | Version | Install |
|------|---------|---------|
| Python | 3.11+ | [python.org](https://python.org) |
| Node.js | 18+ | [nodejs.org](https://nodejs.org) |
| npm | 9+ | bundled with Node |

---

## Quick Start

### Step 1 — Clone or open in VS Code

Open the `swarmvoice-ai` folder in VS Code or your terminal.

### Step 2 — Configure backend environment

```powershell
# From swarmvoice-ai\backend\
Copy-Item .env.example .env
# Then open .env and fill in your API keys (see API Keys section below)
```

### Step 3 — Start the backend

Open a terminal, run:

```powershell
# From swarmvoice-ai\
.\start_backend.ps1
```

Or manually:

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The API is now live at **http://localhost:8000**  
Swagger docs: **http://localhost:8000/docs**

### Step 4 — Start the frontend

Open a **second** terminal, run:

```powershell
# From swarmvoice-ai\
.\start_frontend.ps1
```

Or manually:

```powershell
cd frontend
npm install
npm run dev
```

The dashboard is at **http://localhost:5173**

---

## API Keys

### Minimum to run (with MockLLM + silent audio)

No keys needed. The system uses `MockLLM` and writes silent WAV placeholders.  
The full conversation flow, KYC tracking, and dashboard all work without credentials.

### For real LLM responses

Add to `backend/.env`:

```
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
LLM_PROVIDER=openai
```

Get a key at [platform.openai.com](https://platform.openai.com). The `gpt-4o-mini` model works on the free tier with usage limits.

**Alternative — Google Gemini (free tier):**

```
GOOGLE_API_KEY=...
LLM_PROVIDER=gemini
```

Then: `pip install langchain-google-genai`

### For real TTS voices (Sarvam Bulbul)

```
SARVAM_API_KEY=...
```

Get a free key at [dashboard.sarvam.ai](https://dashboard.sarvam.ai).  
Voices: `arjun` (male, Sales Agent), `anushka` (female, Customer Agent).

### For ElevenLabs TTS (alternative)

```
ELEVENLABS_API_KEY=...
```

---

## Using the Dashboard

1. Open **http://localhost:5173**
2. In the left panel, select:
   - **Customer Persona** (e.g. Hesitant Customer)
   - **Product** (e.g. Personal Loan)
   - **Language** (Hinglish recommended)
   - **Voices**, **Max Turns**, **Complexity**
3. Click **Start Simulation**
4. Watch the two agents speak autonomously:
   - Left column: configuration and controls
   - Centre: agent cards with live status + waveforms, Supervisor strip, conversation feed
   - Right: activity log, KYC checklist, analytics radar
5. Use the control buttons to **Pause**, **Resume**, **Stop**, or **Inject an Objection**
6. When the conversation ends, the **Report Modal** opens automatically

---

## Languages

| Setting | Behaviour |
|---------|-----------|
| `english` | Both agents speak and respond in English |
| `hindi` | Romanised Hindi / Devanagari mix |
| `hinglish` | Natural urban Indian mix of Hindi + English |

Hinglish example:
> **Sales Agent:** "Sir, aapko approximately kitne amount ka personal loan chahiye?"  
> **Customer Agent:** "Mujhe around three lakh chahiye, but EMI affordable honi chahiye."

---

## Customer Personas

| ID | Label | Behaviour |
|----|-------|-----------|
| `interested` | Interested Customer | Cooperative, asks good questions |
| `confused` | Confused Customer | Needs simple explanations, asks for clarification |
| `hesitant` | Hesitant Customer | Raises objections, needs reassurance |
| `price_conscious` | Price-Conscious Customer | Asks about every fee, wants exact numbers |
| `uninterested` | Uninterested Customer | Tries to end call, opens up gradually |
| `information_seeker` | Information-Seeking Customer | Highly analytical, needs complete info |

---

## Products Available

| ID | Name |
|----|------|
| `personal_loan` | QuickCash Personal Loan |
| `credit_card` | SwarmEdge Platinum Credit Card |
| `savings_account` | SwarmSaver Premium Account |

---

## KYC Fields (Simulated)

The system collects these fields conversationally:

- Full Name
- Date of Birth
- Contact Number
- Email Address
- Employment Type
- Monthly Income
- Residential Address
- Preferred Contact Method

> **Important:** This is simulated KYC for demonstration only. No Aadhaar, PAN, banking credentials, OTPs, or real identity documents are collected or verified.

---

## REST API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | System status and provider availability |
| GET | `/config/defaults` | Available personas, products, voices |
| POST | `/simulation/start` | Start a new simulation |
| POST | `/simulation/{id}/pause` | Pause conversation |
| POST | `/simulation/{id}/resume` | Resume conversation |
| POST | `/simulation/{id}/stop` | Stop and finalise |
| GET | `/simulation/{id}/status` | Current state |
| GET | `/simulation/{id}/messages` | Full conversation history |
| GET | `/simulation/{id}/report` | Final conversation report |
| DELETE | `/simulation/{id}` | Delete session data |
| POST | `/api/speech/tts` | Test TTS synthesis |
| POST | `/api/speech/asr` | Test ASR transcription |
| WS | `/ws/{session_id}` | Live event stream |

Full interactive docs at **http://localhost:8000/docs**

---

## WebSocket Events

### Server → Client

| Event | Payload |
|-------|---------|
| `session_started` | `{session_id, config, persona, product}` |
| `agent_activity` | `{agent, activity, text}` |
| `new_message` | `{id, agent, text, audio_url, turn_number, timestamp}` |
| `supervisor_update` | `{sales_stage, customer_interest, kyc_status, next_action, ...}` |
| `kyc_update` | `{fields: [...], completion_pct}` |
| `analytics_update` | `{total_turns, duration_seconds, customer_interest, ...}` |
| `conversation_ended` | Full report JSON |
| `error` | `{error: "message"}` |

### Client → Server

| Event | Payload |
|-------|---------|
| `pause` | — |
| `resume` | — |
| `stop` | — |
| `inject_objection` | `{objection: "text"}` |
| `change_persona` | `{persona_id: "hesitant"}` |

---

## Troubleshooting

**Backend won't start — `ModuleNotFoundError`**  
Make sure your virtual environment is activated and `pip install -r requirements.txt` completed successfully.

**`langgraph` import error**  
```powershell
pip install langgraph==0.1.1 langchain==0.2.1 langchain-openai==0.1.8
```

**Frontend blank or "Cannot connect"**  
Ensure the backend is running on port 8000 before opening the frontend.  
Check `frontend/.env` has `VITE_API_URL=http://localhost:8000`.

**TTS produces no audio / silent WAV**  
Add `SARVAM_API_KEY` to `backend/.env`. Without a key the system writes a 1-second silent WAV placeholder — conversations still work, just without audible speech.

**LLM responses are repetitive (MockLLM mode)**  
Add `OPENAI_API_KEY` to `backend/.env`. Without a key the system cycles through a fixed set of Hinglish demo lines to show the full workflow.

**MongoDB not connecting**  
Leave `MONGODB_URI=` empty. The system automatically falls back to in-memory storage — all features work normally.

**PowerShell `execution policy` error on scripts**  
```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

---

## Privacy & Safety

- All customer data in this demo is **synthetic and fictional**.
- No real identity documents are collected or verified.
- Logs mask sensitive field values.
- API keys are loaded from `.env` only — never hardcoded.
- Delete simulation records via `DELETE /simulation/{id}`.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite, Tailwind CSS v4, Framer Motion, Lucide React, Recharts |
| Backend | Python 3.11, FastAPI, WebSockets, Pydantic v2 |
| Agent Framework | LangGraph, LangChain |
| LLM | OpenAI GPT-4o-mini (or Gemini 1.5 Flash) |
| TTS | Sarvam Bulbul v1 (primary) / ElevenLabs (fallback) |
| ASR | Sarvam Saaras v2 |
| Database | MongoDB (optional) / in-memory |
| State Management | React Context + useReducer |
