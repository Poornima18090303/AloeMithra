# AloeMithra

**AloeMithra** is a mobile-first AI application that identifies five conditions in Aloe vera leaf images and provides multilingual, research-oriented care guidance.

**Live application:** [https://aloemithra.onrender.com](https://aloemithra.onrender.com)

> The Render free service sleeps after inactivity. The first request may take up to about one minute while the server wakes.

## Screenshots

| Home page | Sample analysis and CAM |
|---|---|
| ![AloeMithra home page](docs/screenshots/home.png) | ![Sample Healthy prediction with a class activation map](docs/screenshots/analysis-result-live.png) |

| Treatment tabs | Kannada interface |
|---|---|
| ![Care management tabs](docs/screenshots/treatment-tabs-live.png) | ![AloeMithra in Kannada](docs/screenshots/kannada.png) |

The analysis screenshot shows the app's model score for the included `healthy.jpeg` sample, not a held-out test-set metric.

## Features

- Five-class Aloe vera leaf diagnosis: Aloe Rust, Anthracnose, Leaf Spot, Sunburn, and Healthy
- Live camera capture and drag-and-drop image upload
- Confidence-aware diagnosis states with low-confidence retake guidance
- Class activation heatmap for the analyzed image
- Sourced treatment and preventive-care suggestions
- English, Kannada, and Hindi interfaces
- Text and voice chatbot, including browser text-to-speech
- Bcrypt account authentication and per-user diagnosis history
- Optional photo saving; photos are stored only after explicit consent
- Responsive React UI and an Android project built with Capacitor

## How It Works

```text
React + Vite frontend
        |
        | HTTP / REST
        v
Flask API
   |             |
   |             +--> SQLite: users and history
   |
   +--> EfficientNetB0 TFLite model
   +--> Knowledge-base JSON files
   +--> English / Kannada / Hindi locales

Rendered and deployed on Render
```

The frontend sends a leaf image to `/api/analyze`. The Flask backend runs the TFLite classifier, returns a confidence-aware result, and creates an additional attention heatmap with the CAM model assets. For confident or possible results, the frontend loads the matching JSON care profile.

## Model Details

### Classes

| Class | Knowledge-base profile |
|---|---|
| Aloe Rust | `data/knowledge_base/aloe_rust.json` |
| Anthracnose | `data/knowledge_base/anthracnose.json` |
| Leaf Spot | `data/knowledge_base/leaf_spot.json` |
| Sunburn | `data/knowledge_base/sunburn.json` |
| Healthy | `data/knowledge_base/healthy.json` |

### Dataset and training

The reported dataset is the *Aloe Vera Leaf Disease Detection Dataset* by Khan, Reza, and Mojumdar (Mendeley Data, DOI [10.17632/7w6t4zx33n.1](https://doi.org/10.17632/7w6t4zx33n.1)). After perceptual-hash duplicate detection, conflicting-label removal, leaf cropping, and small-crop filtering, the working set contains 2,450 images:

| Class | Images |
|---|---:|
| Aloe Rust | 203 |
| Anthracnose | 489 |
| Healthy | 778 |
| Leaf Spot | 490 |
| Sunburn | 490 |
| **Total** | **2,450** |

The data was split using stratified group k-fold into 1,709 training, 368 validation, and 373 test images. Five architectures were compared; reported validation results are:

| Model | Accuracy | Macro F1 | Validation loss |
|---|---:|---:|---:|
| MobileNetV2 | 79.1% | 75.1% | 0.644 |
| **EfficientNetB0** | **83.4%** | **79.4%** | **0.522** |
| EfficientNetV2B0 | 79.9% | 76.2% | 0.528 |
| DenseNet121 | 81.2% | 78.2% | 0.533 |
| ResNet50V2 | 79.3% | 76.1% | 0.602 |

EfficientNetB0 was selected. Training used two phases (a frozen classification head followed by full-backbone fine-tuning), Adam, dropout 0.3, ReduceLROnPlateau, and EarlyStopping; the fine-tuning learning rate was 5e-5. On the 368-image validation set, it correctly classified 19 Aloe Rust, 58 Anthracnose, 111 Healthy, 58 Leaf Spot, and 61 Sunburn images. **Held-out test-set metrics have not yet been reported.**

### Runtime architecture

- Base architecture: EfficientNetB0
- Training approach: transfer learning with a custom classification head and fine-tuning
- Input size: 224 x 224 RGB
- Runtime format: TensorFlow Lite
- Primary model: `models/effb0_224_fullft_noweights.tflite`
- Source model: `models/effb0_224_fullft_noweights.keras`
- CAM assets: `models/effb0_cam.tflite` and `models/cam_weights.npy`

### Important model limits

- Training photographs are primarily individual leaves on plain, dark, non-reflective surfaces.
- The model has not been validated on natural field backgrounds, weeds, soil, glare, or every Aloe vera variety.
- Validation accuracy is **83.4%**, below the project's 90% target. Aloe Rust is the weakest class, with 203 images in the cleaned dataset; it needs more balanced data and field validation.
- The confidence score is a model score, not a confirmed diagnosis or severity measurement.
- The CAM image shows model attention and is not an exact outline of disease.

### Prediction contract

| Status | Meaning |
|---|---|
| `confident` | Top probability is at least 70%; diagnosis may be shown |
| `possible` | Top probability is between 45% and 70%; diagnosis is marked uncertain |
| `retake_low_confidence` | Top probability is below 45%; diagnosis name is withheld |

## Run Locally

### Prerequisites

- Python 3.12
- Node.js 18 or newer
- npm
- Microphone permission for voice features

### Backend and frontend

```powershell
# From the AloeMithra repository root
py -3.12 -m venv .venv
.\\.venv\\Scripts\\Activate.ps1

python -m pip install --upgrade pip
python -m pip install -r requirements.txt

cd frontend
npm install
npm run build
cd ..

python api/app.py
```

Open `http://127.0.0.1:5000`. Flask will serve the built React application and the API from the same origin.

For separate frontend development with hot reload:

```powershell
# Terminal 1
python api/app.py

# Terminal 2
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` requests to `http://127.0.0.1:5000`.

`requirements.txt` is the fuller local development list. `requirements-render.txt` is the lighter LiteRT-oriented dependency list used for Render deployment.

## Render Deployment

The live application runs as one Render web service. Its build command builds the React frontend and installs the lighter deployment dependencies.

### Build command

```text
cd frontend && npm install && npm run build && cd .. && pip install -r requirements-render.txt
```

### Start command

```text
gunicorn api.app:app --workers 1 --timeout 120 --bind 0.0.0.0:$PORT
```

### Environment variable

Set these in the Render service environment:

```text
PYTHON_VERSION=3.12.10
ALOEMITHRA_SECRET=<a-long-random-secret>
RENDER=true
```

Do not commit the real secret. Render may also set `RENDER` automatically.

`frontend/dist` is tracked in the repository. Rebuild it with `npm run build` and commit the updated output when publishing frontend changes.

### Data persistence

The default SQLite database is `data/aloemithra.db`. Local Render storage is not persistent across redeployments or replacement instances. Add a Render persistent disk and mount its database outside the build directory, or replace SQLite with a managed database, to preserve accounts and history in production.

## API Overview

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Health check |
| `POST` | `/api/analyze` | Analyze an uploaded leaf image |
| `GET` | `/api/knowledge` | List condition profiles |
| `GET` | `/api/knowledge/<slug>` | Get a condition profile |
| `POST` | `/api/chat` | Send a multilingual chatbot message |
| `POST` | `/api/transcribe` | Transcribe uploaded WAV audio |
| `POST` | `/api/auth/signup` | Create an account |
| `POST` | `/api/auth/signin` | Start a session |
| `POST` | `/api/auth/signout` | End a session |
| `GET` | `/api/auth/me` | Get the current session user |
| `POST` | `/api/user/language` | Save a language preference |
| `GET` | `/api/history` | Get authenticated user history |
| `DELETE` | `/api/history/<id>` | Delete one history record |
| `DELETE` | `/api/history` | Clear history |
| `GET` | `/api/locales` | List supported languages |
| `GET` | `/api/locales/<lang>` | Get a translation bundle |

## Tests

```powershell
python -m pytest tests/ -v
```

Coverage includes authentication, photo consent, history behavior, knowledge-base safety, locale behavior, multilingual assistant routing, Flask API flows, and prediction status handling.

## Project Structure

```text
AloeMithra/
├── api/
│   └── app.py                         Flask API and built-SPA serving
├── core/
│   ├── assistant.py                   Multilingual chatbot engine
│   ├── auth.py                        Bcrypt authentication helpers
│   ├── cam.py                         CAM heatmap generation
│   ├── db.py                          SQLite users and history
│   ├── i18n.py                        Translation loading
│   ├── knowledge.py                   Knowledge-base validation and lookup
│   └── predictor.py                   TFLite prediction contract
├── data/
│   └── knowledge_base/                Five sourced care profiles
├── docs/
│   └── screenshots/                   README screenshots
├── frontend/
│   ├── android/                       Capacitor Android project
│   ├── src/
│   │   ├── api/                       Axios API client
│   │   ├── components/                Shared React components
│   │   ├── context/                   Authentication and locale state
│   │   ├── locales/                   English, Kannada, and Hindi JSON
│   │   ├── pages/                     Home, analysis, history, chat, voice, and account
│   │   └── utils/speech.js            WAV recording and speech synthesis
│   ├── capacitor.config.json
│   ├── package.json
│   └── vite.config.js
├── locales/                            Backend and legacy locale bundles
├── models/                             Keras, TFLite, and CAM assets
├── tests/                              Automated pytest suite
├── app.py                              Optional legacy Streamlit entry point
├── requirements.txt
├── requirements-render.txt
├── start_aloemithra.bat
└── stop_aloemithra.bat
```

The React and Flask application is the primary deployed interface. Streamlit files remain in the repository for legacy/demo use.

## Limitations and Disclaimer

- Knowledge-base entries are marked `DRAFT_NEEDS_EXPERT_REVIEW`.
- Kannada and Hindi translation strings marked `NEEDS_NATIVE_REVIEW` should not be treated as professionally reviewed translations.
- The free Render filesystem is ephemeral, so accounts and history may reset when the service changes.
- Speech recognition depends on browser/device support and external Google recognition availability.
- AloeMithra provides general plant-health guidance, not a professional diagnosis.
- Do not use the app to decide that a plant or its produce is safe for skin or food use.
- Consult a qualified agricultural professional before applying chemical treatments.

## References

- Khan, Reza, and Mojumdar, *Aloe Vera Leaf Disease Detection Dataset*, Mendeley Data, 2024, [doi:10.17632/7w6t4zx33n.1](https://doi.org/10.17632/7w6t4zx33n.1)
- Tan and Le, *EfficientNet: Rethinking Model Scaling for Convolutional Neural Networks*, ICML 2019.
- Selvaraju et al., *Grad-CAM: Visual Explanations from Deep Networks via Gradient-Based Localization*, ICCV 2017.
- Ghosh, V. et al. (2018), PLOS ONE, doi: [10.1371/journal.pone.0193720](https://doi.org/10.1371/journal.pone.0193720)
- Trichoderma asperellum against Colletotrichum siamense on Aloe vera, European Journal of Plant Pathology, doi: [10.1007/s10658-025-03001-8](https://doi.org/10.1007/s10658-025-03001-8)
- South Dakota State University Extension, [Aloe Vera: Houseplant How-To](https://extension.sdstate.edu/aloe-vera-houseplant-how)
- University of Wisconsin–Madison Extension, [Diseases of Houseplants handout](https://pddc.wisc.edu/wp-content/uploads/sites/39/2026/01/GardenExpo-DiseasesofHouseplants-Handout6.pdf)

## Team and Project Information

- **Team:** P Pramod Rao, Poornima, Rashmitha
- **Program:** B.E. in Artificial Intelligence & Machine Learning
- **University:** Visvesvaraya Technological University (VTU)
- **College:** SMVITM, Bantakal
- **Academic year:** 2026–27

## License

No license file is currently included. Do not assume reuse rights are granted; add a LICENSE file before publishing the project for open-source reuse.
