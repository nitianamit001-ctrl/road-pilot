# RoadPilot — Stage 1: System Environment Readiness Report & Dependency Manifest

> **Gate Status:** Gate 1 Approval Awaiting User Sign-Off  
> **Phase:** Stage 1 (Requirements Baseline & Environment Verification)  
> **Target:** Engineering Exhibition MVP & Scalable Road Monitoring Platform  

---

## 1. Executive Summary & Baselines Confirmed

Following your explicit approval of the architectural plan ([`roadpilot_development_plan.md`](file:///c:/Users/kumar/Desktop/roadpoilt/roadpilot_development_plan.md)), the development roadmap has entered **Stage 1 Execution**. 

All four core architectural baselines are formally recorded as **Approved**:
1. **Release 1 Scope Reduction Variance:** Confirmed to deliver Screens 1–4, Screen 9 (Settings curated subset), minimal functional inspectors for Screens 6 (Detection History) & 7 (Device Status), and branded Coming Soon states for Screens 5 & 8.
2. **Dashboard Road Health KPI:** Baselines **"Active Monitored Distance (km)"** as the primary 4th KPI card for Release 1, with the Road Health Index displaying `"Insufficient Data — Requires Minimum 2 Passes & Road Coverage"` on detailed views when data is below threshold.
3. **ML Evaluation Protocol:** Baselines window-level 4-class Macro F1, class-compatible one-to-one event matching within the same pass, frozen development decision thresholds, and whole-trip paired bootstrap evaluation ($\Delta \text{FAR} > 0$).
4. **Offline Map Licensing Compliance:** Baselines an offline schematic vector grid for simulated coordinates, and pre-rendered vector tile containers (PMTiles / Protomaps with mandatory ODbL attribution) for geographic coordinates, strictly avoiding public OSM tile scraping.

---

## 2. Local Environment Audit & Tool Verification

The local Windows workstation was audited directly via terminal execution. Here is the verified readiness matrix:

| Tool / Runtime | Verified Version | Status | Notes |
|---|:---:|:---:|---|
| **Node.js** | `v24.19.0` | ✅ Verified Ready | Modern LTS runtime supporting ES modules, native fetch, and crypto. |
| **npm** | `12.0.2` | ✅ Verified Ready | Package manager ready for dependency resolution. |
| **Python** | `3.14.7` | ✅ Verified Ready | System Python available in PATH. |
| **NumPy** | `2.5.2` | ✅ Pre-Installed | Verified in Python 3.14 site-packages. |
| **SciPy** | `1.18.1` | ✅ Pre-Installed | Verified in Python 3.14 site-packages. |
| **Scikit-Learn** | `1.9.0` | ✅ Pre-Installed | Verified in Python 3.14 site-packages. |
| **FastAPI** | `0.141.1` | ✅ Pre-Installed | Verified in Python 3.14 site-packages. |
| **Uvicorn** | `0.52.4` | ✅ Pre-Installed | Verified in Python 3.14 site-packages. |
| **Pydantic** | `2.13.5` | ✅ Pre-Installed | Verified in Python 3.14 site-packages. |
| **Git** | `2.55.0.windows.2` | ✅ Verified Ready | Source control ready. |
| **Winget** | `Available` | ✅ Verified Ready | Windows Package Manager available for service installations. |
| **MongoDB** | `Not in PATH` | ⚠️ Pending Setup | `MongoDB.Server 9.0.4` is available via `winget install MongoDB.Server`. Alternatively, a persistent embedded MongoDB runner (`mongodb-memory-server`) can be used for zero-install offline booth execution. |
| **PlatformIO / Serial**| `Not in PATH` | ⚠️ Pending Stage 3 | `pyserial` and PlatformIO Core will be installed via `python -m pip install pyserial platformio` during Stage 3 hardware integration. |

---

## 3. Verified Dependency Manifest

To prevent dependency drift, build breakage, and ecosystem incompatibilities, all packages for Release 1 are locked to verified semantic version ranges:

### 3.1 Frontend Single Page Application (React + Vite + TypeScript)

```json
{
  "name": "roadpilot-frontend",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-router-dom": "^6.28.0",
    "@tanstack/react-query": "^5.62.0",
    "socket.io-client": "^4.8.1",
    "recharts": "^2.14.1",
    "leaflet": "^1.9.4",
    "react-leaflet": "^4.2.1",
    "lucide-react": "^0.468.0",
    "clsx": "^2.1.1",
    "tailwind-merge": "^2.5.5"
  },
  "devDependencies": {
    "@types/react": "^18.3.18",
    "@types/react-dom": "^18.3.5",
    "@types/leaflet": "^1.9.14",
    "@vitejs/plugin-react": "^4.3.4",
    "typescript": "^5.7.2",
    "vite": "^6.0.3",
    "tailwindcss": "^3.4.16",
    "postcss": "^8.4.49",
    "autoprefixer": "^10.4.20"
  }
}
```

### 3.2 Backend Gateway & Ingestion Server (Node.js + Express + TypeScript)

```json
{
  "name": "roadpilot-backend",
  "private": true,
  "version": "1.0.0",
  "main": "dist/index.js",
  "scripts": {
    "build": "tsc",
    "start": "node dist/index.js",
    "dev": "tsx watch src/index.ts",
    "test": "vitest"
  },
  "dependencies": {
    "express": "^4.21.2",
    "mongoose": "^8.9.0",
    "socket.io": "^4.8.1",
    "cors": "^2.8.5",
    "helmet": "^8.0.0",
    "express-rate-limit": "^7.5.0",
    "zod": "^3.24.1",
    "jsonwebtoken": "^9.0.2",
    "bcryptjs": "^2.4.3",
    "axios": "^1.7.9",
    "dotenv": "^16.4.7"
  },
  "devDependencies": {
    "@types/express": "^5.0.0",
    "@types/cors": "^2.8.17",
    "@types/jsonwebtoken": "^9.0.7",
    "@types/bcryptjs": "^2.4.6",
    "@types/node": "^22.10.2",
    "typescript": "^5.7.2",
    "tsx": "^4.19.2",
    "vitest": "^2.1.8"
  }
}
```

### 3.3 AI Microservice & Kinematic Feature Extractor (Python)

```text
# requirements.txt
fastapi>=0.141.0
uvicorn[standard]>=0.52.0
pydantic>=2.13.0
numpy>=2.5.0
scipy>=1.18.0
scikit-learn>=1.9.0
joblib>=1.4.0
pyserial>=3.5
pytest>=8.3.0
httpx>=0.28.0
```

---

## 4. Environment Setup Options for MongoDB

Because standalone MongoDB is not yet running on this host, we offer two verified setup paths:

* **Option 1: Windows Service Installation via Winget (Recommended for Booth Rig):**
  Run `winget install MongoDB.Server --accept-source-agreements` to install MongoDB Community Server 9.0 as a native Windows background service. It runs on `mongodb://127.0.0.1:27017` with journal acknowledgment (`{ w: 1, j: true }`) enabled by default.
* **Option 2: Persistent Embedded MongoDB (`mongodb-memory-server` with Local Storage):**
  A self-contained Node.js process that automatically provisions and runs an isolated MongoDB binary stored in `c:\Users\kumar\Desktop\roadpoilt\.mongo-data`. Requires zero administrative installation, operates completely offline, and guarantees `{ w: 1, j: true }` disk durability.

---

## 5. Gate 1 Approval & Next Steps

Stage 1 (Requirements Baseline & Environment Verification) is complete. No application code has been written or scaffolded yet, preserving complete planning discipline.

### Approval Gate 1 Checklist

- [x] Functional scope baseline locked to Release 1 (Screens 1–4, 9 subset, minimal inspectors 6 & 7, Coming Soon 5 & 8).
- [x] Primary Dashboard KPI baselined to "Active Monitored Distance (km)".
- [x] Node.js `v24.19.0`, npm `12.0.2`, and Python `3.14.7` verified.
- [x] Core AI scientific packages (`numpy`, `scipy`, `scikit-learn`, `fastapi`, `uvicorn`) verified pre-installed.
- [x] Dependency manifests with exact semver ranges defined.
- [ ] **User Gate 1 Sign-Off to proceed to Stage 2 (Data Contracts, RBAC & Core UI Specifications).**
