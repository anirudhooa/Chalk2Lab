# Chalk2Lab

**Not just whiteboard photos — turn classroom photos (JPG/PNG/WebP), PDFs (`.pdf`), PowerPoint decks (`.pptx`), code/text/Markdown/CSV files (`.txt`, `.md`, `.csv`, `.py`, `.java`, `.js`, `.ts`, `.c`, `.cpp`), or pasted notes into live, interactive, self-contained HTML5 micro-sandboxes in seconds, with voice or text follow-up tweaks.**

Built for **HackDays LPU (MLH Hack Days powered by Gemini)**.

### Demo Video & Pitch Slides

- **60s Demo Video:** [Watch on YouTube](https://youtu.be/TR4Z87CF-Mg) · [Web Player](https://anirudhooa.github.io/Chalk2Lab/docs/demo.html) · [MP4 (`docs/Chalk2Lab-Demo.mp4`)](docs/Chalk2Lab-Demo.mp4)
- **Pitch Slides:** [Pitch Deck PDF (`docs/Chalk2Lab-Slides.pdf`)](docs/Chalk2Lab-Slides.pdf) · [Interactive HTML Deck](https://anirudhooa.github.io/Chalk2Lab/docs/slides.html)
- **Live App:** https://chalk2lab.amplify.app/

[![Watch Chalk2Lab 60s Demo Video](docs/Chalk2Lab-Demo-Poster.jpg)](https://youtu.be/TR4Z87CF-Mg)

---

## Architecture

![Chalk2Lab Architecture](docs/architecture.png)

```text
Whiteboard Photo ──▶ FastAPI (/api/compile, /api/tweak) ──▶ Gemini Interactions API (Structured JSON) ──▶ Sandboxed <iframe srcdoc="..." sandbox="allow-scripts">
```

1. **Frontend (`frontend/`)**: React + Vite + TypeScript + Tailwind CSS + Lucide React + Web Speech API (`SpeechRecognition`).
2. **Backend (`backend/`)**: FastAPI proxy using the official `google-genai` SDK (`client.interactions.create`) with Pydantic structured JSON output (`SandboxResponse`), primary model `gemini-4-hydrogen` with automatic fast fallback (`gemini-3.5-flash-lite`) on transient `503` demand spikes, and strict HTML sanitization (no external CDNs, no markdown fences).
3. **Demo Presets (`frontend/public/samples/`)**: `bubble-sort.jpg`, `projectile.jpg`, and `fsm.jpg` for zero-failure live demos.

---

## Local Setup

### 1. Backend (FastAPI)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # Fill in GEMINI_API_KEY
uvicorn main:app --reload --port 8000
```

### 2. Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/*` requests directly to `http://127.0.0.1:8000`.

---

## Deployment Checklist (AWS Student Plan / Render / Vercel / Netlify)

- **Backend**: Deploy `backend/` on **AWS App Runner / EC2 / Lightsail** (or Render/Railway/Fly.io) with:
  - `GEMINI_API_KEY` set in environment variables
  - `GEMINI_MODEL=gemini-4-hydrogen`
  - `GEMINI_FALLBACK_MODELS=gemini-3.5-flash-lite`
  - `FRONTEND_ORIGIN=https://your-frontend-domain.com`
- **Frontend**: Deploy `frontend/` on **AWS Amplify** (or Vercel/Netlify) with:
  - Build command: `npm run build`
  - Output directory: `dist`
  - Environment variable: `VITE_API_BASE_URL=https://your-backend-domain.com`

---

## MLH Devpost Submission Details

- **Gemini API Project Name:** `projects/984064225885`
- **Gemini API Project Number:** `984064225885`
- **AI Usage Disclosure:** Uses the Google Gemini API (`google-genai` SDK, Interactions API with `gemini-4-hydrogen` and `gemini-3.5-flash-lite`) for multimodal whiteboard understanding and structured self-contained HTML5 micro-app generation/refinement.
