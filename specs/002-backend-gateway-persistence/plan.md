# Implementation Plan: Backend Gateway, Persistence & AI Foundation (Stage 5)

**Feature:** `002-backend-gateway-persistence`  
**Parent Plan:** `roadpilot_development_plan.md` / `work_review_and_future_implementation_plan.md`  
**Status:** In Progress / Convergence  
**Target Release:** Exhibition MVP Release 1  

---

## 1. System Architecture & Workspaces

```
roadpilot/
├── backend/                       # Node.js Express + TypeScript Gateway (Port 5000)
│   ├── src/
│   │   ├── config/                # env.ts, db.ts (WiredTiger embedded runner & Atlas)
│   │   ├── controllers/           # auth, telemetry, dashboard, detections, hazards, devices, settings, export
│   │   ├── middleware/            # auth.ts (JWT & X-Device-Token verification, RBAC)
│   │   ├── models/                # Mongoose schemas: batches, ledger, observations, hazards, devices, settings
│   │   ├── routes/                # Express sub-routers
│   │   ├── schemas/               # Zod validation schemas
│   │   ├── services/              # clustering.ts, demoGenerator.ts, socketManager.ts, aiClient.ts
│   │   ├── app.ts                 # Express application setup & middleware stack
│   │   ├── server.ts              # HTTP & Socket.IO server initialization
│   │   └── index.ts               # Gateway entrypoint
│   ├── dist/                      # Compiled JS bundle (ES2022)
│   └── tsconfig.json
├── ai_service/                    # Python FastAPI AI Microservice (Port 5001)
│   ├── main.py                    # FastAPI server (/health, /predict)
│   ├── features.py                # 16 Kinematic Features Engine (Window-Mean Subtraction)
│   ├── test_features.py           # Pytest analytical unit tests
│   ├── test_api.py                # TestClient integration tests
│   └── requirements.txt           # Dependencies
├── frontend/                      # React 19 + Vite Client (Port 5173)
│   ├── src/
│   │   ├── lib/api.ts             # Typed REST API client
│   │   └── context/
│   │       └── DemoTelemetryContext.tsx # Socket.IO & REST hydration provider
└── tools/
    └── integration_runner.ts      # Continuous streaming benchmark harness
```

---

## 2. Technical Context & Data Specifications

### 2.1 Persistence Layer (`backend/src/config/db.ts`)
- Configurable connection: If `MONGODB_URI` contains `mongodb://...`, connects directly to external database.
- If `MONGODB_URI === 'embedded'` or unset: auto-starts `MongoMemoryServer` with `storageEngine: 'wiredTiger'` pointing to persistent directory `./.mongo-data`.
- Uses local cached binary in `mongodb-binaries/mongod-x64-win32-7.0.24.exe`.
- Write Concern: `{ w: 1, j: true }` default on all Mongoose operations.

### 2.2 Sequence Ledger Deduplication
- Compound Unique Index: `{ organizationId: 1, deviceId: 1, sessionId: 1, sequenceNumber: 1 }` with 7-day TTL.
- Ingestion checks sequence ledger prior to batch insertion.
- Identical hash $\rightarrow$ HTTP 200 `DUPLICATE_ACKNOWLEDGED`.
- Conflicting hash $\rightarrow$ HTTP 409 `SEQUENCE_PAYLOAD_MISMATCH`.

### 2.3 Socket.IO Real-Time Streaming
- Decoupled from AI inference: `telemetry:stream` broadcasts immediately upon DB commit.
- Rooms: `stream:demo` (simulated batches), `stream:live` (hardware batches).
- Events: `detection:provisional` (instant toast), `detection:finalized` (map marker), `hazard:updated` (spatial cluster aggregate).

### 2.4 Kinematic Feature Extraction (Window-Mean Subtraction)
- Window: 64 samples at 50Hz ($dt = 0.02\text{s}$).
- Window-Mean Subtraction: $\tilde{a}_z[k] = a_z[k] - \mu_w(a_z)$.
- 16 Kinematic Features:
  1. Dynamic Vertical RMS
  2. Dynamic Vertical Variance
  3. Peak-to-Peak Dynamic Amplitude
  4. Crest Factor ($\epsilon = 10^{-6}$)
  5. Mean Absolute Deviation (MAD) of $\tilde{a}_z$
  6. Dynamic Vertical Jerk RMS ($J = \Delta \tilde{a}_z / dt$)
  7. Horizontal Accel Magnitude Mean ($\mu(a_h)$)
  8. Horizontal Accel Variance ($\sigma^2(a_h)$)
  9. Roll Angular Velocity RMS ($\text{RMS}(g_x)$)
  10. Pitch Angular Velocity RMS ($\text{RMS}(g_y)$)
  11. Total Acceleration Energy (Sample-Normalized)
  12. Dominant FFT Frequency ($f_{\text{dom}}$ with Hanning window, DC bin discarded)
  13. Low-Band Spectral Energy ($1 - 5\text{Hz}$)
  14. High-Band Spectral Energy ($5 - 20\text{Hz}$)
  15. Spectral Energy Ratio ($E_{\text{high}} / (E_{\text{low}} + \epsilon)$)
  16. Jerk Zero-Crossing Rate (ZCR)

---

## 3. Work Packages Breakdown

- **WP 5.1:** Gateway Scaffold, Zod Config & Health Endpoints
- **WP 5.2:** MongoDB Schemas, WiredTiger Persistence & Restart Durability Test
- **WP 5.3:** Ingestion Pipeline, Sequence Ledger Deduplication & REST APIs
- **WP 5.4:** Socket.IO Gateway & Frontend Integration
- **WP 5.5:** Python AI Microservice Stub, Feature Parity & Verification Harness
- **Convergence Enhancements:**
  - Complete device token lifecycle (`POST /devices/:id/token`, `POST /devices/:id/revoke`)
  - Telemetry export API (`POST /export/telemetry`) with CSV streaming and RBAC guard
  - Settings persistence from frontend (`apiUpdateSettings`, PUT/PATCH route compatibility)
  - Demo reset route alias (`POST /api/v1/settings/demo-reset`)

