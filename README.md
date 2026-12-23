# AloeMithra 🌿

**AloeMithra** is a full-stack, mobile-first AI web and Android application for detecting Aloe vera (*Aloe barbadensis Miller*) leaf conditions from photographs and providing research-backed care guidance.

---

## Key Features

- **Leaf Condition Detection (`core/predictor.py`)**: Classifies leaf images across 5 conditions (**Aloe Rust**, **Anthracnose**, **Leaf Spot**, **Sunburn**, and **Healthy**) using a fine-tuned **EfficientNetB0** Keras 3 model (`224×224`).
- **Honest Confidence & Status Contract**: Enforces 4 prediction states (`confident`, `possible`, `retake_low_confidence`, `retake_no_leaf`), withholding diagnosis names and treatments when confidence is low.
- **Research-Safe Knowledge Base (`data/knowledge_base/*.json`)**: Validated JSON profiles organized into Sanitation, Cultural, Biological, Chemical, and Precautions tabs—enforcing `DRAFT_NEEDS_EXPERT_REVIEW`, no fungicides for abiotic sunburn, and preventive-only care for healthy leaves.
- **Multilingual Support (EN / KN / HI)**: Synchronized English, Kannada (`ಕನ್ನಡ`), and Hindi (`हिन्दी`) translations across the UI, chatbot, and voice assistant, with per-user language persistence.
- **AI Chatbot & Voice Assistant (`core/assistant.py`)**: Typo-tolerant, multilingual assistant with browser microphone capture (`WAV` transcription via `/api/transcribe`) and text-to-speech read-aloud.
- **Privacy-First Accounts & History (`core/auth.py`, `core/db.py`)**: `bcrypt`-hashed passwords stored in SQLite (`data/aloemithra.db`). Leaf photo thumbnails are saved **only** when the user explicitly checks *"Save my photo in my history"*.
- **Mobile & Android Ready**: Responsive React UI with mobile bottom navigation and a Capacitor Android wrapper (`frontend/android`).

---

## Tech Stack

- **Frontend**: React 19, Vite 8, React Router, Axios, Capacitor 8/9 (Android)
- **Backend**: Python 3.12, Flask, Flask-CORS, SpeechRecognition, Pillow
- **ML / Inference**: TensorFlow 2.17, Keras 3 (`models/effb0_224_fullft_noweights.keras` + `.tflite`)
- **Database & Auth**: SQLite (`data/aloemithra.db`), `bcrypt`

---

## Quickstart

### 1. Prerequisites
- **Python 3.10+** (tested on Python 3.12.5)
- **Node.js 18+** and `npm`

### 2. Install Dependencies
```bash
# Python backend dependencies
pip install -r requirements.txt
pip install flask flask-cors SpeechRecognition tensorflow keras numpy

# Frontend dependencies
cd frontend
npm install
cd ..
```

### 3. Run the Application

#### Option A: One-Click Launch (Windows)
Open **Windows File Explorer**, navigate to the project folder, and double-click `start_aloemithra.bat` (clicking it inside a code editor opens the file for viewing instead of executing it).
- Backend API: `http://127.0.0.1:5000`
- Web App: `http://localhost:5173`

To stop both servers, double-click `stop_aloemithra.bat` in File Explorer.

#### Option B: Terminal Launch
1. **Start the Flask AI Backend** (Terminal 1):
   ```bash
   python api/app.py
   ```
2. **Start the React Frontend** (Terminal 2):
   ```bash
   cd frontend
   npm run dev
   ```
3. Open `http://localhost:5173` in your browser.

### 4. Build for Production / Android (Capacitor)
```bash
cd frontend
npm run build
npx cap sync android
```

---

## Running Tests

Run the automated test suite (`pytest`):
```bash
python -m pytest tests/ -v
```
The suite validates authentication & history privacy rules, knowledge-base schema & safety constraints, locale key parity, multilingual assistant routing, Flask API flows, and the predictor contract.

---

## API Overview

| Endpoint | Method | Description |
|---|---|---|
| `/api/health` | `GET` | Backend health check |
| `/api/analyze` | `POST` | Multipart leaf image upload (`image`, `consent_photo`) |
| `/api/knowledge` | `GET` | List all validated condition profiles |
| `/api/knowledge/<slug>` | `GET` | Fetch condition details and management steps |
| `/api/chat` | `POST` | Multilingual plant care assistant (`message`, `lang`) |
| `/api/transcribe` | `POST` | Speech-to-text WAV audio transcription (`audio`, `lang`) |
| `/api/auth/signup`, `/api/auth/signin`, `/api/auth/signout`, `/api/auth/me` | `POST` / `GET` | Session authentication |
| `/api/history`, `/api/history/<id>` | `GET` / `DELETE` | User diagnosis history management |
| `/api/locales`, `/api/locales/<lang>` | `GET` | Supported languages and translation bundles |

### Predictor Contract (`core/predictor.py`)
```python
predict(PIL_image) -> {
    "status": "confident" | "possible" | "retake_low_confidence" | "retake_no_leaf",
    "confidence": float,           # 0.0 to 1.0
    "label": str,                  # Omitted when status == "retake_low_confidence"
    "second_label": str,
    "second_confidence": float,    # 0.0 to 1.0
    "probabilities": dict[str, float]
}
```

---

## Model Limitations & Safety Disclaimers

- **Training Scope**: The EfficientNetB0 model reached ~83% validation accuracy on photographs of **single leaves placed against plain dark, non-reflective surfaces**. It has **not** been validated on complex open-field backgrounds, soil, or harsh direct glare.
- **Advisory Only**: Knowledge-base entries carry `DRAFT_NEEDS_EXPERT_REVIEW` and provide general research-based guidance rather than professional agricultural diagnosis.
- **Illustrative Overlay**: The visual heatmap overlay returned alongside predictions is illustrative and does not represent model-derived Grad-CAM localization.

---

## Project Structure

```text
AloeMithra/
├── api/
│   └── app.py                          # Flask REST API backend
├── core/
│   ├── assistant.py                    # Multilingual chatbot & voice engine
│   ├── auth.py                         # bcrypt authentication helpers
│   ├── db.py                           # SQLite users & analysis history
│   ├── i18n.py                         # Translation loader (EN / KN / HI)
│   ├── knowledge.py                    # Knowledge base reader & validator
│   └── predictor.py                    # EfficientNetB0 inference & contract
├── data/
│   ├── aloemithra.db                   # SQLite database
│   └── knowledge_base/                 # Condition profiles (JSON)
├── frontend/
│   ├── android/                        # Capacitor Android project
│   ├── src/
│   │   ├── api/client.js               # Axios API client
│   │   ├── components/                 # Navbar, BottomNav, LandingHero, ManagementTabs
│   │   ├── context/AppContext.jsx      # Global auth, theme & language state
│   │   ├── locales/                    # Frontend translations (en, hi, kn)
│   │   ├── pages/                      # Home, Dashboard, Analyze, History, Chatbot, VoiceAssistant, About, SignIn
│   │   └── utils/speech.js             # WAV audio recorder & TTS helpers
│   ├── capacitor.config.json
│   ├── package.json
│   └── vite.config.js
├── locales/                            # Shared backend/Streamlit translations
├── models/
│   ├── effb0_224_fullft_noweights.keras
│   └── effb0_224_fullft_noweights.tflite
├── pages/                              # Legacy Streamlit pages
├── tests/                              # Automated pytest suite
├── app.py                              # Legacy Streamlit entrypoint
├── start_aloemithra.bat                # Windows launcher
├── stop_aloemithra.bat                 # Windows server stop script
└── requirements.txt
```
