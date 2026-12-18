# Actionable Tasks: Backend Gateway, Persistence & AI Foundation (Stage 5)

**Feature:** `002-backend-gateway-persistence`  
**Parent Plan:** `work_review_and_future_implementation_plan.md`  
**Status:** In Progress / Convergence  

---

## Phase 1: Gateway Scaffold, Persistence & Durability (WP 5.1 & WP 5.2)

- [x] T01: Scaffold `backend/` with Express 4.21.2, TypeScript 5.7.2, Helmet, CORS, and Zod env validator (`backend/src/config/env.ts`).
- [x] T02: Implement health endpoints `GET /health` and `GET /ready` in `backend/src/app.ts`.
- [x] T03: Configure configurable database connection in `backend/src/config/db.ts` with persistent WiredTiger runner (`.mongo-data`) and external URI support.
- [x] T04: Implement Mongoose schemas enforcing `{ w: 1, j: true }` write concerns: `telemetry_batches`, `ingestion_sequence_ledger`, `detection_observations`, `mapped_hazards`, `devices`, `settings`.
- [x] T05: Implement automated process reboot durability test in `backend/src/models/models.test.ts` verifying data, indexes, and calibration offsets survive server stop and restart.

---

## Phase 2: Ingestion Pipeline, Sequence Ledger & REST APIs (WP 5.3)

- [x] T06: Implement `POST /api/v1/telemetry` with `X-Device-Token` authentication and sequence ledger deduplication.
- [x] T07: Implement exact payload hash retry acknowledging with `HTTP 200 DUPLICATE_ACKNOWLEDGED`.
- [x] T08: Implement sequence collision rejection with `HTTP 409 SEQUENCE_PAYLOAD_MISMATCH`.
- [x] T09: Implement synthetic ingestion routes `POST /api/v1/telemetry/demo` and `POST /api/v1/telemetry/inject-anomaly` enforcing `dataSource: 'DEMO'`.
- [x] T10: Implement spatial clustering in `backend/src/services/clustering.ts` ($\le 10\text{m}$ radius, $\le 90^\circ$ heading).
- [x] T11: Implement REST endpoints: `/dashboard/summary`, `/detections`, `/hazards`, `/devices`, `/settings`, `/models/active`, `/auth/demo-login`.
- [x] T12: Implement RBAC middleware enforcing `DEMO_VIEWER`, `OPERATOR`, and `ADMIN` boundaries.

---

## Phase 3: Socket.IO Gateway & Frontend Integration (WP 5.4)

- [x] T13: Initialize Socket.IO hub with room partitioning (`stream:demo`, `stream:live`) in `backend/src/services/socketManager.ts`.
- [x] T14: Broadcast `telemetry:stream` immediately upon DB commit for zero-lag waveform rendering.
- [x] T15: Broadcast anomaly events `detection:provisional`, `detection:finalized`, and `hazard:updated`.
- [x] T16: Implement background synthetic demo generator worker in `backend/src/services/demoGenerator.ts` streaming 50Hz batches.
- [x] T17: Create typed API client in `frontend/src/lib/api.ts` and integrate into `DemoTelemetryContext.tsx`.
- [x] T18: Wire Detection History audit buttons (`Verify` / `Reject`) to dispatch `PATCH /api/v1/detections/:id/review` to MongoDB.

---

## Phase 4: Python AI Microservice Stub & Verification Harness (WP 5.5)

- [x] T19: Scaffold `ai_service/` with FastAPI app on port 5001 (`/health`, `/predict`).
- [x] T20: Implement 16 kinematic feature extraction formulas with Window-Mean Subtraction ($\tilde{a}_z = a_z - \mu_w(a_z)$) in `ai_service/features.py`.
- [x] T21: Implement unit tests in `ai_service/test_features.py` verifying mathematical properties and baselines to $\le 10^{-5}$ tolerance.
- [x] T22: Implement integration test in `ai_service/test_api.py` validating schema parsing and synthetic inference labeling (`SYNTHETIC_DEMO`).
- [x] T23: Implement full-stack integration runner in `tools/integration_runner.ts` and Vitest test `backend/src/integrationHarness.test.ts`.

---

## Phase 5: Convergence Enhancements & Contract Completeness

- [x] T24: **Device Token Management (`backend/src/controllers/devicesController.ts` & `devicesRoutes.ts`):**
  - Implement `POST /api/v1/devices/:id/token` (generate/regenerate device token, `ADMIN` only).
  - Implement `POST /api/v1/devices/:id/revoke` (revoke device token, `ADMIN` only).
- [x] T25: **Telemetry CSV Export API (`backend/src/controllers/exportController.ts` & `routes/`):**
  - Implement `POST /api/v1/export/telemetry` (stream raw batches as CSV, `OPERATOR`/`ADMIN` only, returns `HTTP 403` to `DEMO_VIEWER`).
- [x] T26: **Settings Routing & Frontend State Sync (`backend/src/routes/settingsRoutes.ts` & `frontend/`):**
  - Support `PUT /api/v1/settings` in addition to `PATCH`.
  - Add route alias `POST /api/v1/settings/demo-reset` matching Stage 2 spec.
  - Implement `apiUpdateSettings` in `frontend/src/lib/api.ts` and wire `handleSaveSettings` in `frontend/src/pages/Settings.tsx`.
- [x] T27: **Environment Documentation:**
  - Update `backend/.env.example` with `MONGOMS_DOWNLOAD_DIR`.
- [x] T28: **Full Verification Run:**
  - Run Vitest suite (27/27 passed), Pytest suite (9/9 passed), and frontend/backend production builds (0 errors).

---

## Phase 6: Four-Iteration Hardware & Ingestion Convergence

- [x] T29: **Live Hardware AI Inference Pipeline (`backend/src/controllers/telemetryController.ts`):**
  - Implemented asynchronous non-blocking window preparation and AI inference forwarding (`triggerBatchAnomalyInference`) from incoming physical batches to `http://127.0.0.1:5001/predict`.
  - Automatically clustered detected road defects into `MappedHazard` and `DetectionObservation` with `dataSource: 'LIVE'`.
  - Emitted real-time `detection:provisional`, `detection:finalized`, and `hazard:updated` to `stream:live`.
- [x] T30: **ESP32 Session ID Compatibility (`backend/src/schemas/telemetry.ts`):**
  - Expanded `sessionId` schema validation from strict RFC 4122 UUID to flexible alphanumeric session IDs (`z.string().min(4).max(64)`) to accommodate ESP32 firmware chip-derived sessions (`sess-04A1B2C3-1428`).
- [x] T31: **Physical Device Seeding & Ingestion Token (`backend/src/services/demoGenerator.ts` & `firmware/`):**
  - Seeded dedicated physical hardware device `ESP32-LIVE-01` (`dataSource: 'LIVE'`) with token `rpd_live_hw_key`.
  - Synchronized `firmware/roadpilot_esp32_mpu6050.ino` and `tools/serial_bridge.py` to use `rpd_live_hw_key`.
- [x] T32: **Frontend Devices & Multi-Source Filtering (`frontend/src/lib/api.ts` & `pages/`):**
  - Implemented `apiFetchDevices()` in API client and wired dynamic node loading in `frontend/src/pages/Devices.tsx`.
  - Extended `apiFetchHazards` and `apiFetchDetections` to support `dataSource` query filtering (`LIVE` vs `DEMO`).
  - Added live hardware mode switches and badges across Header, Dashboard, Live Monitoring, Pothole Map, and Settings.
- [x] T33: **End-to-End Hardware Ingestion Test Suite:**
  - Built `tools/test_live_hardware_ingest.mjs` verifying HTTP POST ingestion, AI feature extraction, MongoDB persistence, and Socket.IO broadcast.
  - Validated full test suites: Vitest (27/27 passed), Pytest (9/9 passed), TypeScript builds (0 errors).
