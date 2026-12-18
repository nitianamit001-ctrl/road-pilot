# Feature Specification: Backend Gateway, Persistence & AI Foundation (Stage 5)

**Feature Branch:** `002-backend-gateway-persistence`  
**Created:** 2026-11-01  
**Status:** In Progress / Convergence  
**Target Release:** Exhibition MVP Release 1  

---

## 1. Executive Summary & Architecture Value

Stage 5 delivers the software-only backend foundation, persistent database storage, deduplication sequence ledger, real-time WebSocket distribution, and local Python AI microservice for the **RoadPilot** road anomaly monitoring platform.

While physical sensor hardware (ESP32 and MPU-6050) remains deferred to Stages 6 & 7, the backend provides complete, production-grade endpoints conforming strictly to the approved Stage 2 Data Contracts (`stage2_data_contracts_and_ui_spec.md`). All synthetic demo data is explicitly labeled as `dataSource: 'DEMO'`, preventing simulated data from ever masquerading as physical road observations.

---

## 2. Core User & System Scenarios

### Scenario 1: Hardware Batch Ingestion & Idempotent Deduplication
- **Actor:** Edge Telemetry Node (ESP32 / Simulator)
- **Action:** Submits a 50Hz batch (50 samples at $dt = 20\text{ ms}$) via `POST /api/v1/telemetry` with `X-Device-Token`.
- **System Outcome:**
  - Derives `deviceId`, `organizationId`, and `dataSource` server-side from the authenticated token.
  - Queries `ingestion_sequence_ledger`. If duplicate sequence with identical hash arrives, returns `HTTP 200 DUPLICATE_ACKNOWLEDGED`.
  - If identical sequence arrives with differing payload hash, returns `HTTP 409 SEQUENCE_PAYLOAD_MISMATCH`.
  - Commits to `telemetry_batches` with journaled write concern `{ w: 1, j: true }` (target $\le 35\text{ ms}$ p95).
  - Immediately broadcasts `telemetry:stream` to Socket.IO room for zero-lag waveform rendering.

### Scenario 2: Exhibition Booth Guest 1-Click Access
- **Actor:** Exhibition Evaluator / Booth Visitor
- **Action:** Submits `POST /api/v1/auth/demo-login` when `EXHIBITION_MODE=true`.
- **System Outcome:** Instantly receives guest JWT with role `DEMO_VIEWER` scoped strictly to `dataSource: 'DEMO'`. Mutating hardware endpoints return `HTTP 403 Forbidden`. If `EXHIBITION_MODE=false`, endpoint returns `HTTP 404 Not Found`.

### Scenario 3: Decoupled Real-Time Streaming & Live Anomaly Injection
- **Actor:** Exhibition Demonstrator / React Frontend Client
- **Action:** Frontend connects via Socket.IO to `http://localhost:5000` and joins `stream:demo`. Triggers synthetic anomaly injection.
- **System Outcome:** Background generator streams 50Hz samples. Injected anomaly passes through spatial clustering ($\le 10\text{m}$ radius, $\le 90^\circ$ heading), creates `DetectionObservation` and `MappedHazard`, and emits `detection:provisional`, `detection:finalized`, and `hazard:updated` events.

### Scenario 4: Ground-Truth Audit Workflow
- **Actor:** Municipal Operator / Public Works Director
- **Action:** Navigates to Screen 6 (Detection History) and clicks "Verify" or "Reject" on an observation.
- **System Outcome:** Dispatches `PATCH /api/v1/detections/:id/review`. Server authenticates user (`OPERATOR` or `ADMIN`), persists review status, reviewer ID, and review timestamp to MongoDB, and returns updated record.

### Scenario 5: Kinematic Feature Extraction & Synthetic Inference
- **Actor:** Local Python AI Microservice (`ai_service`)
- **Action:** Accepts 64-sample window via `POST /predict`.
- **System Outcome:** Computes Window-Mean Subtraction ($\tilde{a}_z = a_z - \mu_w(a_z)$), extracts 16 kinematic features (FFT spectral energy bands, jerk RMS, crest factor, etc.), applies baseline 4-class classifier, and returns prediction with `modelStatus: 'SYNTHETIC_DEMO'`.

---

## 3. Functional Requirements

- **FR-01 (Backend Gateway Shell):** Express 4.21.2 server with Helmet, CORS, rate limiting, and Zod environment validation (`PORT`, `HOST`, `EXHIBITION_MODE`, `TELEMETRY_RETENTION_HOURS`, `MONGODB_URI`, `JWT_SECRET`, `AI_SERVICE_URL`).
- **FR-02 (Health Endpoints):** `GET /health` (liveness check) and `GET /ready` (readiness check verifying MongoDB connectivity).
- **FR-03 (Persistent WiredTiger Storage):** Configurable embedded runner (`mongodb-memory-server`) with storage engine `storageEngine: 'wiredTiger'` in `./.mongo-data` that survives process termination and restart with 100% data intact. Seamless migration to external URI via `MONGODB_URI`.
- **FR-04 (Mongoose Schemas & Write Concern):** Mandatory `{ w: 1, j: true }` write concern across all collections:
  - `telemetry_batches` (TTL index 48h/168h on `createdAt`)
  - `ingestion_sequence_ledger` (Compound unique index `{ organizationId, deviceId, sessionId, sequenceNumber }`, 7-day TTL)
  - `detection_observations` (Unique index on `observationId`, 2dsphere index)
  - `mapped_hazards` (Compound unique index `{ organizationId, dataSource, hazardId }`)
  - `devices` and `settings`
- **FR-05 (Deduplication Sequence Ledger):** Exact payload hash match returns `HTTP 200 DUPLICATE_ACKNOWLEDGED`; mismatch returns `HTTP 409 SEQUENCE_PAYLOAD_MISMATCH`.
- **FR-06 (Spatial Hazard Clustering):** Clusters observations into existing hazards if within 10 meters and matching heading ($\le 90^\circ$).
- **FR-07 (REST APIs):** Full endpoints for Dashboard (`/dashboard/summary`), Detections (`/detections`), Hazards (`/hazards`), Devices (`/devices`), Settings (`/settings`), Active Models (`/models/active`), and Data Export (`/export/telemetry`).
- **FR-08 (Role-Based Access Control):** Role hierarchy (`DEMO_VIEWER`, `OPERATOR`, `ADMIN`). `DEMO_VIEWER` strictly scoped to `dataSource: 'DEMO'` with mutation restrictions.
- **FR-09 (Socket.IO Hub):** Decoupled streaming hub with partitioned rooms (`stream:demo`, `stream:live`) broadcasting `telemetry:stream` immediately upon DB commit.
- **FR-10 (Python AI Microservice):** FastAPI server on port 5001 with `/health` and `/predict`, implementing the 16 kinematic features with Window-Mean Subtraction and synthetic 4-class classification labeled `SYNTHETIC_DEMO`.

---

## 4. Non-Functional & Verification Requirements

- **NFR-01 (Tier 1 - Build & Types):** Clean TypeScript compilation (`tsc`) for backend, Vite build for frontend, and Pytest suite for AI microservice with 0 errors.
- **NFR-02 (Tier 2 - Contract Compliance):** Strict runtime validation using Zod schemas matching Stage 2 contracts.
- **NFR-03 (Tier 3 - Data Durability):** Automated process reboot test asserting data and indexes survive database stop and restart.
- **NFR-04 (Tier 4 - Latency Targets):** Measured loopback ingestion latency and Socket.IO broadcast latency (target $\le 50\text{ ms}$ p95).
- **NFR-05 (Scope Boundary):** Physical hardware verification, ESP32 flashing, and real model training deferred until physical hardware is connected in Stages 6 & 7.

