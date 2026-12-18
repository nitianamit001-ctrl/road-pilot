# RoadPilot — Architectural Specification & Approval-Gated Implementation Plan

> **Document Status:** Approved Baseline  
> **Mode:** Approval-Gated Execution (Stage 1 Active)  
> **Role:** Senior Full-Stack Architect & AI/IoT Systems Engineer Review  
> **Target:** Engineering Exhibition MVP & Extensible Road Monitoring Platform  

---

## 1. Verified Evidence & Requirements Baseline

### 1.1 Inspected Workspace Artifacts & Evidence
The local workspace at `c:\Users\kumar\Desktop\roadpoilt` was inspected directly via filesystem tools:

| Source Artifact | Inspected Path | Verified Content & Status |
|---|---|---|
| **PRD (v1.0)** | `instrution.md` (25,664 bytes, 941 lines) | Complete functional requirements, 9 screens, dual operating modes (Live vs Demo), 4 classification classes, hardware specs, and MVP acceptance criteria. |
| **Blueprint PDF (v2.2)** | `# Full-Stack Project Blueprint & Prompt Sheet - Google Docs.pdf` (205,323 bytes, 34 pages) | MERN + TypeScript architecture guide, security checklist, and testing standards. (Successfully extracted and verified). |
| **Approved UI Mockups** | `stitch_roadguard_ai_monitoring_dashboard/` | **4 approved screens:** Dashboard, Live Monitoring, AI Analytics, Pothole Map. Standalone static HTML prototypes with Tailwind CDN and Google Fonts. |
| **Design System** | `stitch_roadguard_ai_monitoring_dashboard/roadguard_ai/DESIGN.md` | Material Design 3 token definitions: surface containers, primary `#0050cb`, Geist & Inter typography. |
| **Brand Assets** | `logo/` | RoadPilot vector assets and icons. |

> [!IMPORTANT]
> **Workspace Verification Statement:** Beyond the four static HTML prototypes, PRD, Blueprint PDF, and logo files listed above, the current workspace contains **zero application code, zero `package.json`, zero backend server, zero database schemas, zero firmware files, and zero sensor recordings**. All application scaffolding remains strictly gated.

### 1.2 Missing Source Material, Scope Reduction Variance & Inconsistencies Resolved

#### 1. Scope Reduction Variance (Awaiting User Approval)
* **PRD Baseline:** The PRD specifies nine fully functional screens.
* **Proposed Scope Reduction:** Full visual HTML mockups exist solely for Screens 1–4. To meet the engineering exhibition timeline with maximum stability, the following phased delivery is baselined:
  - **Release 1 Core Production Screens:** Screen 1 (Dashboard), Screen 2 (Live Monitoring), Screen 3 (Pothole Map), Screen 4 (AI Analytics), and essential Screen 9 (Settings).
  - **Release 1 Minimal Inspectors:** Screen 6 (Detection History) and Screen 7 (Device Status) are implemented as minimal, read-only functional inspectors to enable immediate data and hardware verification during exhibition evaluations.
  - **Release 1 Branded "Coming Soon" States:** Screens 5 (Road Health) and 8 (Reports) are rendered within the application layout shell as branded "Coming Soon / Fleet v2 Preview" cards, explicitly documented as a temporary scope variance.
  - **Release 2 Specialist Screens (Separately Approved):** Full multi-filter verification workflows for Screen 6, device mesh provisioning for Screen 7, full road degradation modeling for Screen 5, and automated inspection report generation for Screen 8 are formally deferred to Release 2.

#### 2. Settings Screen Scope Alignment
* **PRD Alignment:** Screen 9 in Release 1 is aligned with the PRD Section 6 specification, focusing on essential operational categories:
  1. *General Preferences:* Measurement units (Metric $\text{km/h}, \text{m/s}^2$ vs Imperial), coordinate display formats.
  2. *Appearance:* Light/Dark theme toggle.
  3. *Device & Sensors:* View current static zero-bias offsets ($\Delta a_x, \Delta a_y, \Delta a_z, \Delta g_x, \Delta g_y, \Delta g_z$) and trigger manual static calibration command.
  4. *Monitoring & Alerts:* Adjustable acceleration disturbance thresholds for Moderate (Tier 1) and High (Tier 2) impact alerts.
  5. *Data & Privacy:* One-click button to clear demo data and reset simulation state.
* **Deferred Advanced Settings (Release 2):** Advanced debug modes, complex notification routing, and multi-language localization are deferred to Release 2.

#### 3. Dashboard KPI Baseline Alignment
* **PRD Dashboard KPIs:** Section 6 (Screen 1 — Dashboard) of the PRD specifies four distinct KPI cards:
  1. **Potholes Detected:** Cumulative count of unique verified and active pothole hazards.
  2. **Road Health Score:** Displayed cleanly with an informative badge: **"Not available in Release 1"** (pending multi-pass road coverage and Release 2 degradation algorithms).
  3. **Active ESP32 Devices:** Total number of online ESP32 hardware units transmitting active heartbeats.
  4. **Critical Alerts:** Count of unresolved high-intensity impact disturbances detected during active monitoring.

---

## 2. Technical Audit & Correction of Reference Materials

### 2.1 Correction of Reference Inaccuracies

#### 1. Express 5 Input Sanitization vs Non-Writable `req.query`
* **Technical Reality:** Under the official Express 5 migration guide, `req.query` is defined via a getter and is no longer a writable property. Code attempting to reassign `req.query` (`req.query = ...`) throws a runtime TypeError or fails silently. Therefore, middleware libraries that sanitize inputs by mutating/reassigning `req.query` are incompatible.
* **Architectural Correction:** We eliminate reliance on mutating middleware for NoSQL injection prevention. Instead, we establish a **strict Zod parsing boundary** at the controller level:
  ```typescript
  // Controller pattern: strictly parsed DTOs into dedicated local typed variables
  const query = DeviceQuerySchema.parse(req.query);
  // Service pattern: explicit parameterized MongoDB queries
  const records = await DeviceModel.find({
    organizationId: req.user.organizationId,
    dataSource: req.user.role === 'DEMO_VIEWER' ? 'DEMO' : query.dataSource,
    status: query.status,
    registeredAt: { $gte: query.from, $lte: query.to }
  }).exec();
  ```
  No raw `req.query`, `req.body`, or `req.params` object is ever passed directly into a Mongoose filter or MongoDB command.

#### 2. Timing-Safe Comparison: String Length vs Buffer Byte Length
* **Technical Nuance:** JavaScript's `string.length` measures UTF-16 code units. However, `crypto.timingSafeEqual` operates on raw memory `Buffer` byte lengths. If strings contain multi-byte UTF-8 sequences, character lengths may match while byte lengths differ, triggering an unhandled `ERR_BUFFER_LENGTH_MISMATCH` exception.
* **Architectural Correction:** We normalize token comparisons by hashing both inputs with SHA-256 before comparison:
  ```typescript
  export function safeTokenCompare(provided: string, expected: string): boolean {
    const hashA = crypto.createHash('sha256').update(provided).digest();
    const hashB = crypto.createHash('sha256').update(expected).digest();
    return crypto.timingSafeEqual(hashA, hashB); // Guaranteed identical 32-byte buffers
  }
  ```

#### 3. Authentication & Google OAuth Scope
* **Verification:** The blueprint explicitly notes: `// Google OAuth (optional — remove if not using)`.
* **Architectural Resolution:** For the exhibition MVP, external OAuth presents a fatal reliability risk (venue captive portals, firewall policies, missing internet). We **completely exclude Google OAuth** from the MVP deployment. The system will use local JWT email/password authentication alongside a pre-seeded, one-click **"Booth Demo Access"** bypass.

#### 4. Sensor Sampling vs HTTP Transmission Frequency & HTTP 429 Protocol
* **Technical Reality:** The ESP32 samples the MPU6050 at **50 Hz (every 20 ms)** into an onboard circular buffer, and batches these measurements into a single payload transmitted **once every 1.0 second (or 2.0 seconds)**.
* **Rate Limits & Backpressure:**
  - Strict Auth Limiter: `10 req / min` on `/api/v1/auth`
  - Standard Client Query Limiter: `120 req / min` on dashboard endpoints
  - Dedicated Device Ingestion Limiter: `120 req / min per Device Token` on `/api/v1/telemetry`, isolated from browser traffic.
* **HTTP 429 Handling:** When rate limits are exceeded, the server responds with **HTTP 429 Too Many Requests** and includes a `Retry-After: <seconds>` header. The firmware parses this header, pauses transmission for the specified seconds (clamped to a maximum of $10\text{ seconds}$), and continues buffering samples into its SRAM FIFO.

#### 5. Ecosystem & Library Modernization
* **Sentry SDK (v8+):** The blueprint’s `Sentry.Handlers.requestHandler()` is removed in modern Sentry. Modern Sentry utilizes OpenTelemetry instrumentation via `Sentry.init()` and `Sentry.setupExpressErrorHandler(app)`.
* **Styling & Build Pipeline:** The approved mockups use Tailwind CSS via CDN. For the React + Vite SPA, we will use modern **Tailwind CSS v4** (utilizing `@theme` directives matching `DESIGN.md`) or **Tailwind v3.4 + PostCSS**, completely eliminating the CDN dependency.
* **React Version:** The project will standardize on **stable React 18.3** with Vite, with exact package versions verified against official documentation and tested for ecosystem compatibility upon implementation authorization.

---

## 3. Core System Architecture & Design Decisions

### 3.1 Recommended Technology Stack & Boundary Decisions

```mermaid
graph TD
    subgraph Edge ["Hardware / Ingestion Layer"]
        ESP32["ESP32 + MPU6050 + GPS (Live Mode)"]
        Simulator["Simulated Telemetry Engine (Demo Mode)"]
        SerialBridge["Local USB Serial Bridge (CLI Fallback)"]
    end

    subgraph BackendGateway ["Backend API & Ingestion (Node.js + Express + TS)"]
        IngestRoute["POST /api/v1/telemetry (X-Device-Token Auth)"]
        REST["REST API /api/v1/... (JWT RBAC Auth)"]
        SocketServer["Socket.IO Server (Role & Source Guarded Rooms)"]
        RecoveryWorker["Unprocessed Telemetry Recovery Worker"]
        SeqLedger["Ingestion Sequence Ledger (7-Day TTL)"]
    end

    subgraph AIService ["AI Microservice (Python + FastAPI)"]
        FeatureExtractor["Windowing & Feature Extractor (Window-Mean Subtraction)"]
        RFModel["Random Forest 4-Class Classifier"]
    end

    subgraph Storage ["Persistence Layer (Standalone MongoDB with Journaling)"]
        DB_Telemetry[(Telemetry Batches - 48h TTL, {w:1, j:true})]
        DB_Observations[(Detection Observations - Permanent)]
        DB_Hazards[(Mapped Hazards - Permanent)]
        DB_Devices[(Device Registry & Credentials)]
        DB_Config[(Application Settings)]
    end

    subgraph FrontendSPA ["Client Application (React + Vite + TypeScript)"]
        State["TanStack Query + Socket.IO Client"]
        Shell["App Shell: Sidebar, TopNav, Mode Banner"]
        ScreenViews["Screens 1-4, 9 + Inspectors 6, 7 + Coming Soon 5, 8"]
    end

    ESP32 -->|Wi-Fi HTTP Batch (1Hz)| IngestRoute
    SerialBridge -->|Local HTTP POST| IngestRoute
    Simulator -->|Internal Generator| IngestRoute
    IngestRoute -->|Journal Commit w:1, j:true| DB_Telemetry
    IngestRoute -->|Deduplication Record| SeqLedger
    IngestRoute -.->|Immediate Waveform Emit| SocketServer
    IngestRoute -->|Async Ingest Trigger| FeatureExtractor
    FeatureExtractor --> RFModel
    RFModel -->|Inference Result| IngestRoute
    IngestRoute -->|Anomaly Detected| DB_Observations
    DB_Observations -->|Spatial Clustering| DB_Hazards
    IngestRoute --> SocketServer
    SocketServer --> State
    REST --> Storage
    State --> ScreenViews
    Shell --> ScreenViews
```

### 3.2 Resolved Architectural Decisions

#### Decision 1: Initial Transport Protocol — HTTP Batch Ingestion over Wi-Fi
* **Recommendation:** **HTTP POST with 1.0-second JSON batches** over local Wi-Fi, accompanied by a **local USB Serial-to-HTTP bridge script** for offline bench testing.
* **Rationale:** HTTP POST requires zero external broker infrastructure. Native HTTP response codes provide clean backpressure. The USB serial bridge guarantees that if venue Wi-Fi is congested or unavailable, the hardware connects directly via USB to the backend host.

#### Decision 2: AI Inference Deployment — Python FastAPI Microservice
* **Recommendation:** **Python FastAPI microservice** hosted locally on port 5001, accessed by Node.js over internal HTTP (`http://127.0.0.1:5001/predict`).
* **Rationale:** Machine learning feature extraction (FFT, spectral energy, RMS, peak-to-peak jerk) relies on NumPy and SciPy. Running a dedicated Python service ensures structural parity between training scripts and real-time inference, verified via an automated test harness.

#### Decision 3: Deployment Boundary, Offline Resilience & Map Licensing (Awaiting Approval)
* **Deployment Topology:** Localhost / Local Area Network (LAN). All services run on a single demonstration machine or local portable router.
* **Zero External Dependencies:** Fonts bundled locally as WOFF2, icons bundled as SVG sprites, local JWT authentication.
* **Map Licensing Compliance (Recommended — Awaiting User Approval):**
  - Public OpenStreetMap tile servers strictly prohibit bulk downloading or offline scraping.
  - *Recommendation:* For simulated demo coordinates, render on a **clearly labeled schematic coordinate grid** (Canvas/SVG vector grid). If geographic coordinates are demonstrated offline, use pre-rendered vector map tiles packaged via an authorized offline format (e.g., self-hosted PMTiles / Protomaps container with mandatory ODbL attribution).

#### Decision 4: Role-Based Access Control, Route Isolation & Exhibition Gating
The application implements three explicit user roles:
1. `DEMO_VIEWER`: Dedicated role intended for public exhibition evaluators and booth guests.
2. `OPERATOR`: Authorized engineering personnel monitoring vehicles and road hazards.
3. `ADMIN`: System administrator managing devices, thresholds, and configurations.

##### Route-Level Separation: Read-Only Inspectors vs Admin Commands
To resolve previous route conflicts, endpoints under `/api/v1/devices` are explicitly partitioned:
* **Read-Only Device Status Endpoints (`OPERATOR`, `ADMIN`):**
  - `GET /api/v1/devices`: Lists active devices and connectivity status.
  - `GET /api/v1/devices/:id/status`: Reports heartbeat, calibration status, GPS lock, and last-seen timestamp.
  - *Note:* When accessed by `DEMO_VIEWER`, these endpoints strictly return simulated device status records (`{ dataSource: 'DEMO' }`).
* **Administrative Mutation Endpoints (Strictly `ADMIN` Only):**
  - `POST /api/v1/devices`: Register new hardware.
  - `POST /api/v1/devices/:id/token`: Generate or reveal device API keys.
  - `POST /api/v1/devices/:id/revoke`: Revoke device credentials.
  - `POST /api/v1/devices/:id/calibrate`: Trigger remote calibration routine.
  - Requests from `OPERATOR` or `DEMO_VIEWER` to mutation endpoints return `403 Forbidden` (`FORBIDDEN_ADMIN_REQUIRED`).

##### Server-Side Data Isolation for `DEMO_VIEWER`
* **Live Route Denial:** Access to `/api/v1/telemetry/live/*`, live detection queries, and live history endpoints returns `403 Forbidden`.
* **Socket Room Isolation:** `DEMO_VIEWER` is strictly prevented from joining `stream:live` or `device:status:live`.
* **Data Source Forcing:** When `req.user.role === 'DEMO_VIEWER'`, all query handlers hardcode `{ dataSource: 'DEMO' }` into database filter criteria.

##### Exhibition Mode Gating (`EXHIBITION_MODE`)
* Controlled by an environment variable: `EXHIBITION_MODE=true` / `false`.
* When `EXHIBITION_MODE=false`, the 1-click **"Booth Demo Access"** button is completely removed from the frontend DOM, and backend endpoint `POST /api/v1/auth/demo-login` returns `404 Not Found`.

#### Decision 5: Data Isolation & Server-Side Ingestion Credential Binding
To prevent synthetic demo data or spoofed inputs from polluting live hazard aggregates:
1. **Server-Side Ingestion Binding:**
   - When an ingestion request arrives at `POST /api/v1/telemetry`, the server authenticates the `X-Device-Token` header against the `Device` collection in MongoDB.
   - The server **derives `deviceId`, `organizationId`, and `dataSource` directly from the authenticated device record**.
   - **Payload fields claiming device identity or data source are completely ignored**, eliminating spoofing vulnerabilities.
2. **Explicit Schema Enforcement:**
   - Every `TelemetryBatch`, `DetectionObservation`, `MappedHazard`, `Device`, and `Settings` record strictly includes `organizationId` and `dataSource`.
   - All database queries, spatial clustering aggregations, export handlers, and settings responses enforce `{ organizationId, dataSource }`.
3. **Socket Stream Scoping:**
   - Socket rooms are partitioned by source: `stream:live`, `stream:demo`, `device:status:live`, and `device:status:demo`.

#### Decision 6: Durability Contract, Complete Restart Recovery & Bounded Guarantees

##### 1. Journal Acknowledgment Durability Contract
* **MongoDB Write Concern:** For the standalone MongoDB deployment, memory acknowledgment (`{ w: 1 }` with `j: false`) risks losing acknowledged data if the server loses power before flushing to disk. We explicitly require **Journal Acknowledgment**:
  ```javascript
  // Mongoose connection & collection write concern
  { w: 1, j: true }
  ```
* **ACK Timing:** When the ESP32 posts a batch to `POST /api/v1/telemetry`:
  1. Authenticate token and derive `deviceId`, `organizationId`, `dataSource`.
  2. Compute payload checksum ($\text{SHA-256}$).
  3. Commit batch to `telemetry_batches` and record sequence in `ingestion_sequence_ledger` with `{ w: 1, j: true }`.
  4. Return **HTTP 201 Created** to the device.
* **Bounded Latency Target:** Acknowledgment latency is targeted at **$\le 35\text{ ms}$ p95** on local LAN under standard operation, bounded by local SSD disk journal flush time.

##### 2. Decoupled Deduplication Retention (`ingestion_sequence_ledger`)
* To prevent deleting deduplication state when raw 50Hz telemetry expires:
  - Raw 50Hz sensor batches in `telemetry_batches` expire via a **48-hour TTL index**:
    `db.telemetry_batches.createIndex({ createdAt: 1 }, { expireAfterSeconds: 172800 });`
  - Deduplication state is stored in a dedicated, lightweight collection `ingestion_sequence_ledger`:
    ```typescript
    interface IngestionSequenceRecord {
      organizationId: string;
      deviceId: string;
      sessionId: string;
      sequenceNumber: number;
      payloadHash: string;
      acknowledgedAt: Date;
      createdAt: Date; // TTL index: 7 days (604,800 seconds)
    }
    ```
  - Backed by compound unique index `{ organizationId: 1, deviceId: 1, sessionId: 1, sequenceNumber: 1 }` and a **7-day TTL index** on `createdAt`.
  - Retries arriving up to 7 days after transmission are correctly recognized and acknowledged without re-inserting expired raw samples.

##### 3. Duplicate Resolution & In-Memory Hash Cache
* The server maintains an LRU cache of the last 1,000 sequence entries per active device session, storing `(sequenceNumber, payloadHash)`.
* When an incoming batch matches an existing `(deviceId, sessionId, sequenceNumber)`:
  - **Case A: Exact Hash Match (`incoming.payloadHash === existing.payloadHash`):**
    Classified as a benign network retry (ACK was lost in transit). Server returns **HTTP 200 OK** (`{ success: true, status: "DUPLICATE_ACKNOWLEDGED" }`) without re-running ML inference.
  - **Case B: Hash Mismatch (`incoming.payloadHash !== existing.payloadHash`):**
    Classified as a sequence reuse conflict. Server rejects with **HTTP 409 Conflict** (`{ success: false, error: { code: "SEQUENCE_PAYLOAD_MISMATCH" } }`), routes payload to `telemetry_quarantine`, and triggers a session renegotiation alert.

##### 4. Complete Restart Recovery, Sample Positions & Idempotent Hazard Totals
* **Absolute Sample Position Tracking:**
  - Each individual 20ms sample carries a monotonic absolute index within its active session:
    $$\text{sampleIndex} = \text{sequenceNumber} \times 50 + k \quad (k \in [0, 49])$$
  - Sliding window $m$ (1.28s = 64 samples at 50Hz, 50% overlap = 32 sample step) spans absolute positions $[\text{startSampleIndex}, \text{endSampleIndex}] = [m \times 32, m \times 32 + 63]$.
  - The window identifier is strictly deterministic:
    $$\text{windowId} = \text{deviceId} + ":" + \text{sessionId} + ":" + \text{startSampleIndex} + ":" + \text{endSampleIndex}$$
  - Because absolute positions are persisted in `telemetry_batches`, restarting the backend reconstructs mathematically identical windows regardless of process restarts.
* **Stable Finalized Event ID:**
  - When an anomaly encounter settles ($> 0.5\text{s}$ baseline return), the finalized physical road event receives a permanent, stable identifier:
    $$\text{observationId} = \text{SHA256}(\text{deviceId} + ":" + \text{sessionId} + ":" + \text{windowId} + ":" + \text{predictedClass})$$
* **Interrupted Write Recovery & Idempotent Hazard Totals:**
  - To prevent server restarts or retries from corrupting hazard aggregates when a crash occurs between database writes:
    1. Batches are durably committed with `{ analyzed: false }` under journaled write concern `{ w: 1, j: true }`.
    2. During recovery, the worker queries unanalyzed batches ordered by `sequenceNumber ASC`.
    3. Observations are inserted via an atomic upsert:
       ```typescript
       const obsResult = await DetectionObservationModel.updateOne(
         { observationId },
         { $setOnInsert: observationDoc },
         { upsert: true }
       );
       ```
    4. **Hazard Total Protection:** Hazard `observationCount` is incremented **only if a new observation was actually inserted**:
       ```typescript
       if (obsResult.upsertedCount === 1) {
         await MappedHazardModel.updateOne(
           { hazardId: targetHazardId },
           { 
             $inc: { observationCount: 1 }, 
             $set: { lastObservedAt: observationDoc.timestamp } 
           }
         );
       }
       ```
       If recovery re-runs after the observation was written, `upsertedCount === 0` (`matchedCount === 1`), so `observationCount` is **not incremented twice**, guaranteeing absolute aggregate integrity.
    5. The batch is marked `{ analyzed: true, inferenceStatus: 'ANALYZED' }`.
* **Preceding Sample Reconstruction for 50% Overlap:**
  - A 64-sample window evaluated on `sequenceNumber` requires 32 preceding samples (indices $[S \times 50 - 32, S \times 50 - 1]$).
  - If the server restarts and its in-memory buffer is empty, the recovery worker queries `telemetry_batches` for `{ deviceId, sessionId, sequenceNumber: currentSeq - 1 }`.
  - It extracts `samples.slice(-32)` to re-seed the sliding window before running inference on `currentSeq`. If `sequenceNumber - 1` does not exist or has a sequence gap, the window resets cleanly to sample 0 of the current batch.

##### 5. Bounded Firmware Buffering & FIFO Head-Drop Policy
* **SRAM Buffer Capacity:** ESP32 maintains a 10-slot circular FIFO buffer in SRAM (buffering up to 10 seconds of 50Hz telemetry during Wi-Fi drops).
* **Bounded Guarantee:** The system explicitly does not claim "zero telemetry is lost" under arbitrary disconnect durations. Data loss is explicitly bounded and permitted during outages $> 10\text{ seconds}$.
* **FIFO Head-Drop Policy:**
  - When the 10-slot buffer fills, the device drops the oldest batch at the head of the circular buffer (unbiased FIFO drop; no selective non-anomaly filtering).
  - The firmware tracks dropped ranges and reports them in the next successful transmission:
    `droppedSequenceRange: { from: 104, to: 107 }, droppedBatchesCount: 4`
  - Incomplete recordings with sequence gaps are flagged in metadata and **strictly excluded from ML training and continuous coverage benchmark datasets**.

---

## 4. End-to-End Sensor-to-Detection Pipeline

```mermaid
sequenceDiagram
    participant S as MPU6050 Sensor (50Hz)
    participant E as ESP32 Firmware
    participant B as Node.js Ingestion Buffer
    participant DB as MongoDB Persistence ({w:1, j:true})
    participant UI as React Dashboard (Socket.IO)
    participant AI as Python Feature Extractor & RF Model

    Note over S,E: 50Hz Sampling (dt = 20ms)
    S->>E: Raw Accel (ax, ay, az) & Gyro (gx, gy, gz)
    Note over E: Static Zero-Bias Offsets & SI Units (m/s², deg/s)
    Note over E: Batch 50 Samples (1.0s window) + GPS Fix
    E->>B: HTTP POST /api/v1/telemetry (JSON Batch)
    Note over B: Authenticate Token & Derive Device Identity
    Note over B: Validate Schema (Zod) & Deduplicate (Hash Cache)
    B->>DB: Durable Journal Commit ({w:1, j:true}) & Seq Ledger
    B-->>E: HTTP 201 Created (Target <= 35ms p95)
    
    rect rgb(240, 248, 255)
        Note over B,UI: Decoupled Real-Time Telemetry Stream
        B->>UI: Emit Socket "telemetry:stream" (Immediate)
        Note over UI: Waveform Charts Deflect at 50Hz (Independent of AI)
    end

    rect rgb(255, 250, 240)
        Note over B,AI: Asynchronous ML Classification Pipeline
        B->>AI: Async POST /predict (64-sample window)
        alt AI Service Available
            Note over AI: Window-Mean Subtraction & 16 Features
            Note over AI: RF Classification (4 Classes)
            AI-->>B: Prediction { class: "Pothole", confidence: 0.92 }
            Note over B: Emit "detection:provisional" (Alert Toast <= 1.2s)
            Note over B: Settle Event Boundary (0.5s settle window)
            Note over B: Spatial Clustering (10m radius, heading matched)
            B->>DB: Store Observation (observationId) & Update MappedHazard
            B->>UI: Emit Socket "detection:finalized" (Marker & History <= 2.0s)
        else AI Service Unavailable / Timeout
            Note over B: Mark Batch { analyzed: false, inferenceStatus: 'PENDING' }
            B->>UI: Emit Socket "ai:status" { modelStatus: 'UNAVAILABLE' }
            Note over UI: Display "Model Unavailable" Badge; Waveform Continues
        end
    end
```

### 4.1 Physical Units, Sensor Calibration & Coordinate Kinematics
* **Physical Units:** Acceleration is strictly measured in $\text{m/s}^2$ across axes $X, Y, Z$. Angular velocity is measured in $\text{deg/s}$ across Roll, Pitch, Yaw.
* **Coordinate Kinematics & Constrained Mounting:**
  - Sensor chip axes $(X_s, Y_s, Z_s)$ are aligned to standard vehicle dynamics (SAE J670):
    - **$X$-Axis (Forward / Longitudinal):** Vehicle travel direction. Angular rotation around $X$ is **Roll ($\omega_x$, roll rate $g_x$)**.
    - **$Y$-Axis (Lateral / Left-to-Right):** Transverse direction. Angular rotation around $Y$ is **Pitch ($\omega_y$, pitch rate $g_y$)**.
    - **$Z$-Axis (Vertical / Normal to Road):** Upward vertical. Angular rotation around $Z$ is **Yaw ($\omega_z$, yaw rate $g_z$)**.
  - Prototype constraint: Hardware is rigidly mounted flat to vehicle chassis. Dynamic software reorientation for arbitrary tilt angles is deferred to Phase 2.
* **Static Zero-Bias Calibration Protocol:**
  - Vehicle remains stationary on level surface for 2.0 seconds (100 samples) upon startup or admin command (`POST /api/v1/devices/:id/calibrate`).
  - Baseline offsets are computed and saved to ESP32 NVS:
    $$\Delta a_x = \frac{1}{N}\sum a_x, \quad \Delta a_y = \frac{1}{N}\sum a_y, \quad \Delta a_z = \left(\frac{1}{N}\sum a_z\right) - 9.80665$$
    $$\Delta g_x = \frac{1}{N}\sum g_x, \quad \Delta g_y = \frac{1}{N}\sum g_y, \quad \Delta g_z = \frac{1}{N}\sum g_z$$
* **Gravity Removal & Detrending (Window-Mean Subtraction):**
  - To prevent static $1g$ DC offset from corrupting vertical vibration metrics without introducing filter-state transient instability across dropped packets, vertical acceleration is detrended via **Window-Mean Subtraction**:
    $$\tilde{a}_z[k] = a_z[k] - \mu_w(a_z), \quad \text{where } \mu_w(a_z) = \frac{1}{N}\sum_{i=1}^{N} a_z[i]$$
  - All dynamic vertical metrics (RMS, variance, crest factor, FFT spectral energy, and impact disturbance) are computed strictly on $\tilde{a}_z$.

### 4.2 Windowing, Feature Extraction & Parity Verification
* **Window Duration:** **1.28 seconds (64 samples at 50 Hz)** with **50% overlap (32 samples / 0.64s step)**.
* **Speed Missingness Strategy:** Speed is omitted from the initial 4-class classifier. Missing GPS never masquerades as stationary vehicle state (`0.0`). The classifier operates strictly on 6-axis IMU vibration dynamics.
* **Numerical Safeguards:**
  - *Jitter Resampling:* Resample 50Hz samples onto uniform 20ms grid via linear interpolation if jitter $\le 100\text{ ms}$. If gap $> 100\text{ ms}$, reset sliding buffer.
  - *FFT Preprocessing:* Apply Hanning window prior to FFT; discard DC bin ($f = 0\text{ Hz}$).
  - *Zero-Division Protection:* Introduce numerical stabilizer $\epsilon = 10^{-6}$ in all ratio features.
* **Extracted Feature Vector (16 Kinematic Features):**
  1. Dynamic Vertical RMS: $\text{RMS}(\tilde{a}_z) = \sqrt{\frac{1}{N}\sum \tilde{a}_z^2}$
  2. Dynamic Vertical Variance: $\sigma_{\tilde{a}_z}^2$
  3. Peak-to-Peak Dynamic Amplitude: $\max(\tilde{a}_z) - \min(\tilde{a}_z)$
  4. Crest Factor: $\frac{\max(|\tilde{a}_z|)}{\text{RMS}(\tilde{a}_z) + \epsilon}$
  5. Mean Absolute Deviation (MAD) of $\tilde{a}_z$
  6. Dynamic Vertical Jerk RMS: $\sqrt{\frac{1}{N-1}\sum \left(\frac{\tilde{a}_z[k+1] - \tilde{a}_z[k]}{\Delta t}\right)^2}$
  7. Horizontal Accel Magnitude Mean: $\mu(a_h) = \frac{1}{N}\sum \sqrt{a_x^2 + a_y^2}$
  8. Horizontal Accel Variance: $\sigma^2(a_h)$
  9. **Roll Angular Velocity RMS (Rotation around $X$):** $\text{RMS}(g_x)$
  10. **Pitch Angular Velocity RMS (Rotation around $Y$):** $\text{RMS}(g_y)$
  11. Total Acceleration Energy (Sample-Normalized): $\frac{1}{N}\sum (a_x^2 + a_y^2 + \tilde{a}_z^2) \quad [\text{m}^2/\text{s}^4]$
  12. Dominant FFT Frequency in Dynamic Vertical Acceleration ($f_{\text{dom}}$)
  13. Spectral Energy in Low-Frequency Band ($1-5\text{ Hz}$): suspension pitch/bounce
  14. Spectral Energy in High-Frequency Band ($5-20\text{ Hz}$): pavement impact
  15. Spectral Energy Ratio: $\frac{E_{5-20\text{Hz}}}{E_{1-5\text{Hz}} + \epsilon}$
  16. Zero-Crossing Rate of dynamic vertical jerk
* **Automated Parity Test Harness:** An automated unit test verifies feature parity between offline Python training code and live FastAPI inference microservice to within floating-point tolerance ($\le 10^{-5}$).

### 4.3 Pipeline Entities: Window $\rightarrow$ Provisional Alert $\rightarrow$ Finalized Hazard
1. **Prediction Window (1.28s):** Evaluated by classifier $\rightarrow \hat{y} \in \{\text{'Smooth'}, \text{'Pothole'}, \text{'Speed Breaker'}, \text{'Rough'}\}, P(\hat{y})$.
2. **Provisional Anomaly Alert (`detection:provisional`):** If $\hat{y} \neq \text{'Smooth'}$, a provisional alert is immediately emitted to the UI ($\le 1.2\text{ s}$ p95 from physical encounter), triggering a transient notification toast.
3. **Physical Event Finalization & Settle Boundary (`detection:finalized`):**
   - The pipeline monitors $\tilde{a}_z$ for a **0.5-second settling window**. If disturbance settles for $> 0.5\text{ s}$, the event boundary is sealed.
   - Computes finalized peak metrics ($\Delta a_z$, jerk RMS) and generates deterministic `observationId`.
   - Durably stored in `detection_observations`.
4. **Mapped Hazard Aggregation:**
   - Observations cluster into existing `MappedHazard` records only if:
     1. `organizationId` and `dataSource` match exactly.
     2. Predicted class matches exactly.
     3. Spatial distance $\le 10\text{ meters}$.
     4. Heading matches within $90^\circ$ (preventing lane-crossing mergers).
   - Raw observations are permanently preserved; `MappedHazard` maintains running aggregates (`observationCount`, `lastObservedAt`, `meanImpactIntensity`).

### 4.4 Measured Impact Intensity (Experimental)
* **Model Confidence ($P \in [0, 1]$):** Algorithmic probability of class assignment, distinct from physical impact severity.
* **Measured Impact Intensity (Experimental):** Quantifies observed kinematic disturbance:
  $$\Delta a_z = \max_{k \in \text{window}} |\tilde{a}_z[k]| = \max_{k \in \text{window}} |a_z[k] - \mu_w(a_z)| \quad [\text{m/s}^2]$$
* **Removal of Damage Claims:** Vehicle damage claims (e.g. rim failure, alignment loss) are unvalidated and excluded. Visual tiers (Tier 1 Moderate / Tier 2 High) are treated as **vehicle-relative telemetry** configured per vehicle profile in Settings.

### 4.5 Latency Targets & Clock Mapping Specification
Latency contracts are evaluated at p95 on demonstration host hardware:
1. **Telemetry Display Latency (Sensor $\rightarrow$ Waveform Chart):** Target **$\le 1.5\text{ s}$ p95** on local Wi-Fi (or **$< 150\text{ ms}$** via USB serial). Operates independently of ML inference.
2. **Provisional Anomaly Alert Latency (Bump $\rightarrow$ UI Toast):** Target **$\le 1.2\text{ s}$ p95**.
3. **Finalized Hazard Event Latency (Bump $\rightarrow$ Clustered Marker & History):** Target **$\le 2.0\text{ s}$ p95** (incorporating the 0.5s settling period).
4. **Transit Latency Clock Mapping:** Server receipt timestamp cannot measure transit latency without synchronized clocks. Transit latency ($\Delta t_{\text{transit}}$) is marked **"Unavailable / Uncalibrated Clock"** unless valid GPS UTC time or NTP synchronization is explicitly present in the batch header. Server-side processing latency ($\Delta t_{\text{proc}} = t_{\text{ack}} - t_{\text{receive}}$) is monitored for ingestion health.

---

## 5. Machine Learning Validation & Measurable Claims

### 5.1 Dataset Collection Standards & Grouped Partitioning
* **Provisional Collection Targets (Subject to Track Availability):**
  - ~50 pothole encounters ($15–40\text{ km/h}$)
  - ~50 speed breaker crossings ($15–35\text{ km/h}$)
  - ~100 rough road / unpaved segments
  - ~200 smooth road baseline segments
* **Strict Trip-Level Partitioning:**
  - **Development Partition (75% of recorded trips):** Used for feature selection, hyperparameter tuning, and decision threshold calibration. Evaluated using **Grouped K-Fold Cross-Validation (`GroupKFold` grouped by `tripId`)**.
  - **Held-Out Test Partition (25% of recorded trips):** Blind, untouched partition evaluated strictly once with frozen thresholds.

### 5.2 Evaluation Metrics: Window-Level Macro F1 vs Anomaly Event Metrics
* **Window-Level / Segment-Level Evaluation:**
  - Smooth Road is a continuous background state, not a discrete impulse event.
  - Therefore, **Four-Class Macro F1 is defined strictly over labeled 1.28s windows (or 10m road segments)**.
* **Event-Level Anomaly Evaluation:**
  - Evaluated strictly for physical anomaly events (Potholes, Speed Breakers, Rough Road sections).
  - Report **Anomaly-Event Recall** (e.g. Pothole Recall) and **Event-Level False Alarms per Kilometer** separately.
* **Class-Compatible One-to-One Event Matching:**
  - An event detection is matched to a ground-truth hazard only if:
    1. It occurs within the same trip/pass (`tripId === groundTruth.tripId`).
    2. Predicted class matches ground-truth class (`predictedClass === groundTruth.class`).
    3. If GPS is locked: matched within temporal window $[t_{\text{start}} - 0.5\text{s}, t_{\text{end}} + 0.5\text{s}]$ AND spatial radius $\le 10\text{ meters}$.
    4. If GPS is unavailable: matched within temporal window $[t_{\text{start}} - 0.5\text{s}, t_{\text{end}} + 0.5\text{s}]$ on elapsed trip monotonic clock.
  - Greedy one-to-one matching: each ground-truth hazard matches at most one coalesced detection event.

### 5.3 Baseline Comparison, Frozen Thresholds & Paired Bootstrapping
* **Frozen Threshold Rule:** Decision thresholds are tuned strictly on the Development Partition and **frozen before testing**. Thresholds are never retuned on the held-out test set.
* **Heuristic Baseline:** A classic threshold heuristic ($|\tilde{a}_z| > \text{threshold}$ and vertical jerk RMS) is calibrated on development data to match the ML model's event recall ($85\%$).
* **Trip-Level Paired Bootstrapping ($B = 1,000$ Trips):**
  - Resample whole trips with replacement to preserve within-trip temporal autocorrelation.
  - Evaluate the paired difference in False Alarm Rate on each bootstrap resample:
    $$\Delta \text{FAR}^{(b)} = \text{FAR}_{\text{heuristic}}^{(b)} - \text{FAR}_{\text{ML}}^{(b)}$$
  - The ML model is statistically superior if the 95% bootstrap confidence interval of $\Delta \text{FAR}$ lies strictly above zero ($\theta_{2.5\%} > 0$).
* **Hypotheses Statement:** The proposed targets ($\ge 35\%$ reduction in false alarms, $\le 0.05\text{ false alarms / km}$ on smooth asphalt) are treated as **formal research hypotheses** requiring adequate sample size and distance in Stage 5, rather than foregone conclusions.

---

## 6. Design System Reconciliation & Screen Categorization

### 6.1 Reconciled Design Tokens (Ground Truth)
The approved HTML mockups and `DESIGN.md` serve as visual ground truth:

| Token Category | Token Name | Hex Value | Role / Usage |
|---|---|---|---|
| **Surfaces** | `surface` | `#f9f9ff` | Application body background |
| | `surface-container-lowest` | `#ffffff` | Primary cards, table backgrounds, sidebar |
| | `surface-container-low` | `#f0f3ff` | Top simulation banner, search inputs |
| | `surface-container` | `#e7eeff` | Dropdown backgrounds, secondary pills |
| | `surface-container-high` | `#dee8ff` | Card hover states, border highlights |
| **Brand & UI** | `primary` | `#0050cb` | Primary buttons, active indicators |
| | `primary-container` | `#0066ff` | Active navigation menu item background |
| | `secondary` | `#006398` | Live pulse indicators, mesh sync badges |
| | `secondary-fixed` | `#cce5ff` | Demo mode indicator badge background |
| **Typography** | Display & Headline | `Geist` (400, 600, 700) | Card titles, KPI values, section headers |
| | Body | `Inter` (400, 500, 600) | Table cells, body text, data values |
| **Status / Alerts**| `tertiary-container` | `#dc2626` | High-intensity impact events, pulsating alerts |
| | `warning` | `#d97706` | Moderate-intensity impact events, warnings |
| | `success` | `#16a34a` | System healthy, calibration complete |

### 6.2 Screen Categorization: Release 1 vs Release 2

```
┌────────────────────────────────────────────────────────────────────────┐
│                        RELEASE 1: ACTIVE PRODUCTION SCREENS            │
│                                                                        │
│  [Screen 1: Dashboard]         - Executive overview, 4 KPIs, alerts   │
│  [Screen 2: Live Monitoring]   - Real-time waveforms, dual-mode badge  │
│  [Screen 3: Pothole Map]       - Clustered GPS markers, detail drawer │
│  [Screen 4: AI Analytics]      - Confusion matrix, latency, metrics   │
│  [Screen 9: Settings (Subset)] - System prefs, thresholds, demo reset  │
├────────────────────────────────────────────────────────────────────────┤
│                   RELEASE 1: MINIMAL FUNCTIONAL INSPECTORS             │
│                                                                        │
│  [Screen 6: Detection History] - Minimal read-only paginated table of  │
│                                  stored events (timestamp, class,      │
│                                  intensity, GPS fix, data source)      │
│  [Screen 7: Devices]           - Minimal hardware connection inspector │
│                                  (ESP32 ID, online status, calibration,│
│                                  last-seen heartbeat, GPS fix)         │
├────────────────────────────────────────────────────────────────────────┤
│                    RELEASE 1: BRANDED "COMING SOON" VIEWS              │
│                                                                        │
│  [Screen 5: Road Health]       - "Coming Soon" (Fleet v2 Analytics)   │
│  [Screen 8: Reports]           - "Coming Soon" (Automated PDF Engine)  │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 7. Approval-Gated Implementation Roadmap (Revised: Frontend Demo-First)

Every stage is strictly bounded, produces verifiable evidence, and terminates at an **explicit approval gate**. Implementation cannot advance to the next stage without review and approval.

```
Stage 1: Requirements & MVP Scope Baseline  [APPROVED]
   └── [Gate 1 Approval — Completed]
Stage 2: Data Contracts, RBAC & Core UI Specifications  [APPROVED]
   └── [Gate 2 Approval — Completed]
Stage 3: Frontend Shell, Shared Layout & Demo-Mode Navigation  [APPROVED]
   └── [Gate 3 Approval — Completed]
Stage 4: Release 1 Production Screens (One at a Time with Demo Data)  [COMPLETED]
   ├── 4.1 Screen 1 (Dashboard)
   ├── 4.2 Screen 2 (Live Monitoring)
   ├── 4.3 Screen 3 (Pothole Map)
   ├── 4.4 Screen 4 (AI Analytics)
   ├── 4.5 Screen 9 (Settings Curated Subset)
   └── 4.6 Minimal Inspectors (Screens 6 & 7) + Coming Soon (Screens 5 & 8)
   └── [Stage 4 Report Generated — stage4_completion_report.md]
   └── [Gate 4 Approval — Formally Completed & Ready for User Review]
Stage 5: Hardware Verification, Firmware & Sensor Recording Proof (Deferred until hardware available)
   └── [Gate 5 Approval]
Stage 6: Backend Gateway, Persistence & Live Microservice Integration
   └── [Gate 6 Approval]
Stage 7: Release 1 Hardening, Offline Exhibition Rehearsal & Deployment Sign-Off
   └── [Final Release 1 Exhibition Sign-Off]
Stage 8: Specialist Management Screens (Separately Approved Release 2)
   └── [Release 2 Planning & Expansion Gate]
```

---

### Stage 1: Requirements, Evidence & MVP Scope Baseline [COMPLETED]
* **Objective:** Establish unambiguous functional scope, dependencies, and environment setup without writing application code.
* **Deliverables & Evidence:** System environment readiness report, verified dependency manifest, scope reduction approval for Release 1, and baselined PRD KPIs.
* **Gate 1 Status:** **Formally Approved by User.**

---

### Stage 2: Data Contracts, RBAC & Core UI Specifications [COMPLETED]
* **Objective:** Finalize all schemas, REST/Socket contracts, RBAC middleware, Screen 9 (Settings subset) design, and minimal inspector specifications.
* **Deliverables & Evidence:** TypeScript interfaces and Zod schemas with mandatory `organizationId` and `dataSource`, Ingestion Sequence Ledger (7-day TTL), route-level separation (read-only for `OPERATOR` vs mutation for `ADMIN`), server-side credential derivation from `X-Device-Token`, and complete UI specifications.
* **Gate 2 Status:** **Formally Approved by User.**

---

### Stage 3: Frontend Shell, Shared Layout & Demo-Mode Navigation [COMPLETED]
* **Objective:** Scaffold the React 18.3 + Vite + Tailwind CSS frontend shell and implement the persistent application layout with active Demo Mode state.
* **Scope & Deliverables:**
  - Initialize React + Vite + Tailwind CSS frontend shell adhering to the Stage 1 dependency manifest.
  - Implement the **App Shell**: persistent sidebar navigation with active navigation styling, top application header with RoadPilot logo and breadcrumbs, and responsive layout.
  - Implement the persistent **Demo / Live Mode Banner** prominently displaying `"DEMO MODE — Simulated Sensor Telemetry"` with clear visual differentiation.
  - Implement client-side routing across all nine screens with active link highlighting.
  - Implement the **Demo Mode Telemetry Provider** generating high-fidelity simulated vehicle dynamics, vibration signatures, and simulated hazard encounters.
* **Testing & Verification:** Verify all routes navigate seamlessly without 404s, responsive sidebar collapses correctly on smaller screens, and Demo Mode indicator is persistently visible across all views.
* **Evidence Presented:** Interactive browser walkthrough of the shared layout, navigation transitions, and active Demo Mode state.
* **Approval Gate 3:** **Formally Approved by User.**

---

### Stage 4: Release 1 Production Screens (One at a Time with Demo Data) [COMPLETED & AUDITED VIA SPEC KIT]
* **Objective:** Implement the approved Release 1 screens sequentially, powered by the high-fidelity Demo Mode provider.
* **Scope & Deliverables:**
  - **Stage 4.1: Screen 1 — Dashboard:** PRD 4 KPI cards (Potholes Detected, Road Health Score *"Not available in Release 1"*, Active ESP32 Devices, Critical Alerts), recent critical alerts list (max 4), recent monitoring activity (max 3), and quick navigation action shortcuts.
  - **Stage 4.2: Screen 2 — Live Monitoring:** Real-time dual-rack mission console ($a_x, a_y, a_z$ and gyro) with high-contrast radar oscilloscopes, 4 synthetic injection presets, TFLite Micro edge classifier stream, decoupled streaming resilience, and collapsible diagnostics + UART monitor.
  - **Stage 4.3: Screen 3 — Pothole Map:** Offline schematic vector coordinate grid, cluster metrics ribbon, interactive hazard detail drawer, and zoom/recenter controls.
  - **Stage 4.4: Screen 4 — AI Analytics:** 4-class confusion matrix, performance metrics scorecard (Macro F1, recall, false alarm rate), and latency distribution profile.
  - **Stage 4.5: Screen 9 — Settings (Essential PRD Subset):** General preferences (units, coordinates), Appearance (theme toggle), Device & Sensors (zero-bias offsets display and manual calibration trigger), Monitoring & Alerts (disturbance sliders), and Data & Privacy (demo data clear button).
  - **Stage 4.6: Minimal Functional Inspectors & Coming Soon Views:**
    - Screen 6 (Detection History Minimal Inspector): Read-only paginated table of stored observations with review status actions (Verify/Reject).
    - Screen 7 (Device Status Minimal Inspector): Hardware connection card displaying ESP32 ID, Online heartbeat pulse, calibration status, and GPS fix state.
    - Screens 5 (Road Health) & 8 (Reports): Branded "Coming Soon / Fleet v2 Preview" cards.
* **Spec Kit Audit Status:** **100% Passed. All 10 tasks in `specs/001-frontend-demo-mode/tasks.md` completed.**
* **Testing & Verification:** Visual audit against `DESIGN.md` tokens, strict TypeScript type checking (`npm run build` passed with 0 errors), and automated route audit (all 9 screens HTTP 200 OK on preview server). Logo assets intact.
* **Approval Gate 4:** **Completed, Spec-Kit Audited & Verified — Ready for User Gate 4 Sign-Off.**

---

### Stage 5: Hardware Verification, Firmware & Sensor Recording Proof (Deferred until hardware available)
* **Objective:** Prove hardware telemetry capture from physical ESP32 + MPU6050 and establish recording corpus once physical devices are connected.
* **Scope & Deliverables:**
  - ESP32 C++ firmware reading MPU6050 at 50Hz with static zero-offset calibration, circular FIFO buffer with head-drop overflow, and sequence gap reporting.
  - Local USB Serial CLI bridge script & Wi-Fi HTTP batch ingestion.
  - Handling of HTTP 429 and `Retry-After`.
* **Testing & Verification:** Validate sample rates (50 samples $\pm 2$ per second) and verify calibration centers $a_z$ at $9.81\text{ m/s}^2$ and gyro at $0.0\text{ deg/s}$.
* **Evidence Presented:** 60-second raw sensor CSV log and time-series verification plot.
* **Approval Gate 5:** User review and confirmation of hardware data fidelity.

---

### Stage 6: Backend Gateway, Persistence & Live Microservice Integration
* **Objective:** Connect the frontend application to the Node.js backend gateway, journaled MongoDB persistence, and Python FastAPI ML microservice.
* **Scope & Deliverables:**
  - Node.js ingestion endpoint (`POST /api/v1/telemetry`) with `X-Device-Token` authentication, `{ w: 1, j: true }` write concern, and decoupled Socket.IO real-time emission.
  - Ingestion Sequence Ledger with 7-day TTL index and duplicate payload hash resolution.
  - Python FastAPI inference microservice (`/predict`) with zero-phase window-mean subtraction and parity test harness ($\le 10^{-5}$).
  - Restart recovery worker verifying trailing 32-sample window reconstruction and `$setOnInsert` hazard count protection.
* **Testing & Verification:** End-to-end integration tests connecting live hardware to the dashboard; crash recovery simulation and AI microservice outage resilience verification.
* **Evidence Presented:** End-to-end live hardware data streaming through backend into dashboard waveforms with AI classification.
* **Approval Gate 6:** User approval of live hardware-to-cloud integration.

---

### Stage 7: Release 1 Hardening, Offline Exhibition Rehearsal & Deployment Sign-Off
* **Objective:** Harden Release 1 for 100% offline exhibition booth resilience, verify hardware inspection, and execute dry-run demonstrations.
* **Scope & Deliverables:**
  - Complete offline assets bundling (local fonts, local SVG icons, offline schematic vector grid).
  - 1-Click "Booth Demo Access" authentication bypass gated by `EXHIBITION_MODE=true`.
  - Single-command orchestration (`npm run start:all`).
  - Exhibition Runbook detailing booth setup, demonstration script, and hardware troubleshooting.
* **Testing & Verification:** Full rehearsal with network physically disabled: verify all navigation paths, simulated telemetry, serial hardware bridge, minimal inspectors, and map markers function without internet.
* **Evidence Presented:** Offline execution demonstration and emergency troubleshooting guide.
* **Approval Gate 7:** Final sign-off for engineering exhibition presentation of Release 1.

---

### Stage 8: Specialist Management Screens (Separately Approved Release 2)
* **Objective:** Build and integrate the remaining specialist management screens (Screens 5–8 full surface) as a separately approved milestone following exhibition completion.
* **Scope & Deliverables:**

  - Wireframe approval and full implementation of Screen 5 (Road Health), full Screen 6 (Detection History) multi-filter/verification workflows, full Screen 7 (Devices) mesh provisioning, and Screen 8 (Reports) automated PDF engine.
* **Testing & Verification:** Datalake queries, large-table pagination tests, and hardware configuration commands.
* **Evidence Presented:** Full 9-screen enterprise production walkthrough report.
* **Approval Gate 8:** User approval of complete enterprise surface for Release 2.

---

## 8. Summary of Changes & Corrections

1. **Approval Record Corrected:** Changed all pending decisions from "Approved" to **"Recommended — awaiting user approval"**.
2. **Explicit Scope Reduction Variance Recorded:** Formally documented Release 1 scope reduction (Screens 1–4, Screen 9 subset, minimal inspectors 6 & 7, Coming Soon 5 & 8) awaiting user sign-off.
3. **Settings Scope Inconsistency Resolved:** Explicitly defined Screen 9 in Release 1 as a curated configuration subset, documenting the omission of PRD enterprise tabs for Release 2.
4. **Dashboard Road Health Fallback / Replacement Defined:** Specified "Insufficient Data" fallback state and proposed replacement KPI ("Active Monitored Distance") for approval.
5. **Durability Contract Narrowed:** Selected journal acknowledgment (`{ w: 1, j: true }`) for standalone MongoDB, guaranteeing disk commitment before HTTP 201 ACK.
6. **Deterministic Identifiers for Restart Recovery:** Defined deterministic `windowId` and `observationId` (SHA-256) ensuring restart recovery cannot duplicate events or double-count hazard stats.
7. **Overlapping Window Reconstruction:** Specified recovery worker seeding the 50% overlap sliding buffer using trailing 32 samples from `sequenceNumber - 1` in MongoDB.
8. **Decoupled Deduplication State:** Retained sequence deduplication records in `ingestion_sequence_ledger` with a 7-day TTL index, decoupled from the 48-hour raw telemetry TTL.
9. **In-Memory Duplicate Cache with Hash Comparison:** Upgraded LRU cache to store both sequence number and payload hash, properly rejecting conflicting payloads with HTTP 409 Conflict.
10. **Bounded Guarantees:** Replaced "zero telemetry is lost" and "deterministic <35 ms" with bounded guarantees: SRAM FIFO permits dropped data during extended outages (>10s), target p95 ACK latency $\le 35\text{ ms}$.
11. **Explicit Data Isolation in Schemas:** Added `dataSource` and `organizationId` across all schemas, enforced in queries, clustering, exports, and socket rooms. Derived device identity server-side from `X-Device-Token`.
12. **Separated Device Routes:** Separated read-only device status endpoints (`OPERATOR`, `ADMIN`) from mutation/credential endpoints (strictly `ADMIN`).
13. **Decoupled Waveform Streaming:** Reordered pipeline to validate $\rightarrow$ persist $\rightarrow$ ACK $\rightarrow$ **immediately emit `telemetry:stream`**, running ML classification asynchronously. Retained independent "Model Unavailable" state and moved persistence/recovery verification to Stage 4.
14. **Standardized Window-Mean Detrending:** Unified vertical acceleration preprocessing on zero-phase Window-Mean Subtraction $\tilde{a}_z = a_z - \mu_w(a_z)$, removing vague Butterworth phrasing.
15. **Consistent Impact Intensity Definition:** Unified impact definition on peak dynamic acceleration $\Delta a_z = \max |\tilde{a}_z|$.
16. **Corrected Coordinate Kinematics:** Corrected Feature 9 to Roll Angular Velocity RMS ($g_x$) and Feature 10 to Pitch Angular Velocity RMS ($g_y$).
17. **Disaggregated Latency & Provisional Alerts:** Separated Provisional Anomaly Alerts ($\le 1.2\text{ s}$ p95) from Finalized Events ($\le 2.0\text{ s}$ p95 including 0.5s settling). Marked transit latency unavailable without verified clock mapping.
18. **Tightened ML Evaluation Protocol:** Specified class-compatible one-to-one event matching within the same trip/pass; defined 4-class Macro F1 over labeled windows/segments and anomaly recall/false alarms separately; froze thresholds on development partition; introduced whole-trip paired bootstrap evaluation ($\Delta \text{FAR} > 0$); and treated performance claims as testable hypotheses.
19. **Unbiased FIFO Head-Drop Policy:** Removed biased "selective drop" firmware policy; implemented standard FIFO Head-Drop, reporting dropped sequence ranges, excluding gapped runs from continuous training sets, and handling HTTP 429 / `Retry-After`.

---

## 9. Record of Approved Baseline Decisions

The following foundational decisions were formally approved by the user as the baseline for implementation:

1. **Release 1 Scope Reduction Variance:**
   - *Status:* **Approved.**
   - *Baseline:* Scope is formally baselined on Release 1 comprising Screens 1–4, Screen 9 (Settings curated subset), minimal functional inspectors for Screens 6 (Detection History) & 7 (Device Status), and branded Coming Soon states for Screens 5 & 8. Full specialist management workflows are deferred to Release 2.
2. **Dashboard KPIs Baseline:**
   - *Status:* **Approved.**
   - *Baseline:* Screen 1 (Dashboard) adopts the PRD 4 KPI cards: 1. **Potholes Detected**, 2. **Road Health Score** (clearly displayed with status *"Not available in Release 1"*), 3. **Active ESP32 Devices**, and 4. **Critical Alerts**.
3. **ML Evaluation Protocol & Hypothesis Targets:**
   - *Status:* **Approved.**
   - *Baseline:* Evaluation is baselined on window-level 4-class Macro F1, class-compatible one-to-one event matching within the same pass, frozen development decision thresholds, and whole-trip paired bootstrap evaluation ($\Delta \text{FAR} > 0$).
4. **Offline Map Licensing Compliance:**
   - *Status:* **Approved.**
   - *Baseline:* Offline visualization is baselined on a clearly labeled schematic vector grid for simulated coordinates, and pre-rendered offline vector tile containers (PMTiles / Protomaps with mandatory ODbL attribution) for geographic coordinates, strictly avoiding public OSM tile scraping.

---

## 10. Compact Contract Appendix

### 10.1 Accounts & Role-Based Access Control (RBAC) Matrix

| Permission / Route Scope | `DEMO_VIEWER` | `OPERATOR` | `ADMIN` |
|---|:---:|:---:|:---:|
| View Dashboard, Live Monitoring, Pothole Map, AI Analytics | ✅ (Demo only) | ✅ (Live & Demo) | ✅ (All) |
| Access Simulated Streams (`stream:demo`, `device:status:demo`) | ✅ | ✅ | ✅ |
| Access Live Streams (`stream:live`, `device:status:live`) | ❌ (403 Forbidden) | ✅ | ✅ |
| View Device Status & Stored Event History (Minimal Inspectors) | ✅ (Demo only) | ✅ (Live & Demo) | ✅ (All) |
| Access Settings (Read-Only Preferences) | ✅ | ✅ | ✅ |
| Mutate Settings (Calibration Offsets, Thresholds, Demo Reset) | ❌ (403 Forbidden) | ❌ (403 Forbidden) | ✅ |
| View / Generate Device Tokens (`X-Device-Token`) | ❌ (403 Forbidden) | ❌ (403 Forbidden) | ✅ |
| Trigger Device Calibration Commands | ❌ (403 Forbidden) | ❌ (403 Forbidden) | ✅ |
| Trigger Raw Telemetry Data Export (PRD Screen 9) | ❌ (403 Forbidden) | ✅ | ✅ |

### 10.2 Device Credentials, Ingestion & Server-Side Derivation
* **Header Authentication:** Devices transmit an assigned API key in the HTTP header:
  `X-Device-Token: rpd_live_<64_char_hex>`
* **Server Verification & Derivation:**
  - Tokens are stored as SHA-256 hashes in MongoDB (`Device` collection).
  - The server authenticates the token and **derives `deviceId`, `organizationId`, and `dataSource` directly from the authenticated database record**.
  - Any `deviceId` or `dataSource` field sent in the client payload JSON is strictly ignored.
* **Revocation:** Admin can revoke a device token instantly (`POST /api/v1/devices/:id/revoke`), terminating further telemetry ingestion.

### 10.3 Recording Sessions & Trip Metadata
```typescript
interface RecordingSession {
  sessionId: string;            // UUID v4
  tripId: string;               // e.g. "TRIP-2026-10-28-A"
  organizationId: string;       // Tenant / Account scope
  deviceId: string;             // Foreign key to Device
  dataSource: 'LIVE' | 'DEMO' | 'REPLAY';
  vehicleType: string;          // e.g. "Test Sedan - Stiff Suspension"
  mountingPosition: string;     // e.g. "Chassis Rigid Mount - Front Axle"
  startedAt: Date;
  endedAt?: Date;
  sampleCount: number;
  droppedBatchesCount: number;
  droppedSequenceRanges: Array<{ from: number; to: number }>;
}
```

### 10.4 Timestamps, Monotonic Clocks & Transit Latency
* **Sensor Sample Timestamp:** ESP32 microsecond counter `timeMs` recorded at the instant of ADC/I2C reading.
* **Batch Header Timestamp:** ISO 8601 UTC timestamp generated by the ESP32 (from GPS RTC or NTP sync) or by the server upon receipt.
* **Transit Latency Mapping:** Transit latency ($\Delta t_{\text{transit}} = t_{\text{receive}} - t_{\text{batch}}$) is marked **"Unavailable / Uncalibrated Clock"** unless valid GPS UTC time or NTP synchronization is explicitly present in the batch header (`gpsStatus === 'LOCKED'` with valid `gpsUtcTime`). Internal server processing latency ($\Delta t_{\text{proc}} = t_{\text{ack}} - t_{\text{receive}}$) is monitored for ingestion health.

### 10.5 Model & Preprocessing Versioning
```typescript
interface ModelProvenance {
  modelVersion: string;          // e.g. "rf-v1.0.0"
  featureExtractorVersion: string; // e.g. "fe-v1.0.0"
  trainingRunHash: string;       // SHA-256 hash of training dataset + script
  featureNames: string[];        // 16 feature identifiers in exact vector order
}
```

### 10.6 Hazard, Observation & Settings Schemas
```typescript
interface DetectionObservation {
  observationId: string;         // Deterministic SHA-256(deviceId:sessionId:windowId:class)
  hazardId?: string;             // Foreign key to MappedHazard if clustered
  organizationId: string;        // Tenant / Account scope
  deviceId: string;
  sessionId: string;
  windowId: string;              // Deterministic deviceId:sessionId:startSeq:endSeq:startIdx:endIdx
  dataSource: 'LIVE' | 'DEMO' | 'REPLAY';
  timestamp: Date;
  predictedClass: 'Smooth Road' | 'Pothole' | 'Speed Breaker' | 'Rough Road';
  modelConfidence: number;       // [0.0, 1.0]
  measuredImpactIntensity: {
    peakVerticalAccelDisturbance: number; // m/s² (max |ãz|)
    peakJerkRms: number;                 // m/s³
    relativeTier: 'MODERATE' | 'HIGH';
  };
  location: {
    lat: number | null;
    lng: number | null;
    gpsStatus: 'LOCKED' | 'NO_FIX';
    headingDeg?: number;
    hdop?: number;
  };
  reviewStatus: 'UNREVIEWED' | 'VERIFIED' | 'REJECTED';
  reviewedBy?: string;           // Operator ID
  reviewedAt?: Date;
  reviewNotes?: string;
}

interface MappedHazard {
  hazardId: string;              // UUID v4
  organizationId: string;        // Tenant / Account scope
  dataSource: 'LIVE' | 'DEMO' | 'REPLAY';
  anomalyClass: 'Pothole' | 'Speed Breaker' | 'Rough Road';
  centerLat: number;
  centerLng: number;
  observationCount: number;
  firstDetectedAt: Date;
  lastObservedAt: Date;
  meanImpactIntensity: number;
  travelHeadingDeg?: number;
}

interface Device {
  deviceId: string;
  organizationId: string;
  dataSource: 'LIVE' | 'DEMO';
  tokenHash: string;             // SHA-256 hash of X-Device-Token
  status: 'ONLINE' | 'OFFLINE';
  lastSeenAt: Date;
  calibrationOffsets: {
    delta_ax: number;
    delta_ay: number;
    delta_az: number;
    delta_gx: number;
    delta_gy: number;
    delta_gz: number;
    calibratedAt?: Date;
  };
  gpsStatus: 'LOCKED' | 'NO_FIX';
}

interface Settings {
  organizationId: string;
  dataSource: 'LIVE' | 'DEMO';
  generalPreferences: {
    theme: 'LIGHT' | 'DARK';
    units: 'METRIC' | 'IMPERIAL';
    coordinateFormat: 'DECIMAL' | 'DMS';
  };
  alertThresholds: {
    moderateDisturbanceMs2: number; // Default: 4.0 m/s²
    highDisturbanceMs2: number;     // Default: 8.0 m/s²
  };
}
```

### 10.7 Calibration Command & Acknowledgment Payload
* **Admin Command Payload (`POST /api/v1/devices/:id/calibrate`):**
  `{ "action": "START_STATIC_CALIBRATION", "durationSeconds": 2.0, "samples": 100 }`
* **Device Acknowledgment Payload:**
  ```json
  {
    "deviceId": "ESP32-UNIT-01",
    "status": "CALIBRATION_SUCCESS",
    "timestamp": "2026-10-28T10:00:00Z",
    "offsets": {
      "delta_ax": 0.042,
      "delta_ay": -0.018,
      "delta_az": 0.115,
      "delta_gx": -0.002,
      "delta_gy": 0.004,
      "delta_gz": 0.001
    }
  }
  ```

### 10.8 Authenticated Socket Subscriptions & Namespaces
* **Handshake Authentication:** Socket connections supply JWT token in auth header or handshake query (`auth: { token: "<jwt>" }`).
* **Role & Source Guards:**
  - `stream:live`: High-frequency live 50Hz waveform metrics and live alerts. (Rejected for `DEMO_VIEWER`).
  - `stream:demo`: High-frequency simulated demo metrics and synthetic alerts.
  - `device:status:live`: Live hardware device heartbeats. (Rejected for `DEMO_VIEWER`).
  - `device:status:demo`: Simulated demo device status.

### 10.9 Ingestion Sequence Ledger & Data Retention Policy
* **Ingestion Sequence Ledger (`ingestion_sequence_ledger`):**
  - Stores deduplication records with a **7-day TTL index**:
    `db.ingestion_sequence_ledger.createIndex({ createdAt: 1 }, { expireAfterSeconds: 604800 });`
  - Backed by compound unique index `{ organizationId: 1, deviceId: 1, sessionId: 1, sequenceNumber: 1 }`.
* **Raw 50Hz Telemetry:** Stored in `telemetry_batches` with journaled write concern `{ w: 1, j: true }` and a **48-hour TTL index**:
  `db.telemetry_batches.createIndex({ createdAt: 1 }, { expireAfterSeconds: 172800 });`
* **Permanent Training Datasets:** Curated calibration runs and labeled road recording sessions in `training_recordings` are **never subject to TTL expiry**.
* **Detection Observations & Hazards:** Stored permanently in `detection_observations` and `mapped_hazards` without expiration.
