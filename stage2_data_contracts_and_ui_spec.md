# RoadPilot — Stage 2: Data Contracts, RBAC & Core UI Specifications

> **Gate Status:** Gate 2 Approval Awaiting User Sign-Off  
> **Phase:** Stage 2 (Data Contracts, API Protocols & UI Specifications)  
> **Target:** Engineering Exhibition MVP & Extensible Road Monitoring Platform  

---

## 1. Overview & Stage 2 Objectives

This document establishes the binding architectural contracts, TypeScript types, Zod validation schemas, REST API endpoints, Socket.IO namespaces, and detailed UI specifications for **Stage 2 of the RoadPilot development roadmap**.

All definitions strictly enforce the approved foundational principles:
1. **Explicit Data Isolation:** Mandatory `organizationId` and `dataSource` (`'LIVE' | 'DEMO' | 'REPLAY'`) across all persistent entities and socket channels.
2. **Server-Side Ingestion Binding:** `deviceId`, `organizationId`, and `dataSource` derived strictly from the authenticated `X-Device-Token`, ignoring client payload claims.
3. **Decoupled Real-Time Waveform Delivery:** `telemetry:stream` published immediately upon journaled commit (`{ w: 1, j: true }`), while classification runs asynchronously.
4. **Deterministic Restart Recovery:** Deterministic `windowId` and `observationId` ensuring idempotent recovery without duplicate events or count inflation.
5. **Route-Level RBAC Separation:** Read-only device status queries available to `OPERATOR` and `ADMIN`, while hardware mutations and tokens strictly require `ADMIN`.

---

## 2. Shared Data Contracts & TypeScript Schemas

All types are paired with **Zod schemas** that serve as the runtime validation boundary across the REST API, Socket.IO gateway, and database adapters.

### 2.1 Primitive Enums & Shared Types

```typescript
import { z } from 'zod';

export const DataSourceSchema = z.enum(['LIVE', 'DEMO', 'REPLAY']);
export type DataSource = z.infer<typeof DataSourceSchema>;

export const UserRoleSchema = z.enum(['DEMO_VIEWER', 'OPERATOR', 'ADMIN']);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const AnomalyClassSchema = z.enum(['Smooth Road', 'Pothole', 'Speed Breaker', 'Rough Road']);
export type AnomalyClass = z.infer<typeof AnomalyClassSchema>;

export const GpsStatusSchema = z.enum(['LOCKED', 'NO_FIX']);
export type GpsStatus = z.infer<typeof GpsStatusSchema>;

export const ReviewStatusSchema = z.enum(['UNREVIEWED', 'VERIFIED', 'REJECTED']);
export type ReviewStatus = z.infer<typeof ReviewStatusSchema>;

export const ImpactTierSchema = z.enum(['MODERATE', 'HIGH']);
export type ImpactTier = z.infer<typeof ImpactTierSchema>;
```

---

### 2.2 Telemetry Ingestion Contract (`TelemetryBatch`)

The ESP32 samples at 50Hz and transmits once per second (50 samples per batch).

```typescript
export const TelemetrySampleSchema = z.object({
  timeMs: z.number().int().nonnegative(), // Microsecond or millisecond offset
  sampleIndex: z.number().int().nonnegative().optional(), // Absolute monotonic index within session
  ax: z.number().min(-156.96).max(156.96), // Range: +/- 16g in m/s²
  ay: z.number().min(-156.96).max(156.96),
  az: z.number().min(-156.96).max(156.96),
  gx: z.number().min(-2000).max(2000),     // Range: +/- 2000 deg/s (Roll Rate)
  gy: z.number().min(-2000).max(2000),     // Pitch Rate
  gz: z.number().min(-2000).max(2000)      // Yaw Rate
});
export type TelemetrySample = z.infer<typeof TelemetrySampleSchema>;

export const GpsFixSchema = z.object({
  status: GpsStatusSchema,
  lat: z.number().min(-90).max(90).nullable(),
  lng: z.number().min(-180).max(180).nullable(),
  speedKmh: z.number().min(0).max(300).nullable(),
  headingDeg: z.number().min(0).max(360).nullable(),
  hdop: z.number().min(0).max(50).nullable(),
  satellites: z.number().int().min(0).max(32).nullable(),
  gpsUtcTime: z.string().datetime().optional() // Present only when RTC/GPS locked
});
export type GpsFix = z.infer<typeof GpsFixSchema>;

export const DroppedSequenceRangeSchema = z.object({
  from: z.number().int().nonnegative(),
  to: z.number().int().nonnegative()
});

export const TelemetryBatchIngestDtoSchema = z.object({
  sessionId: z.string().uuid(),
  sequenceNumber: z.number().int().nonnegative(),
  payloadHash: z.string().length(64), // SHA-256 of raw samples string
  droppedBatchesCount: z.number().int().min(0).default(0),
  droppedSequenceRange: DroppedSequenceRangeSchema.nullable().optional(),
  samples: z.array(TelemetrySampleSchema).min(1).max(120),
  gpsFix: GpsFixSchema
});
export type TelemetryBatchIngestDto = z.infer<typeof TelemetryBatchIngestDtoSchema>;

// Full database entity stored in MongoDB
export interface TelemetryBatchEntity {
  _id?: string;
  organizationId: string; // Derived server-side from X-Device-Token
  deviceId: string;       // Derived server-side from X-Device-Token
  sessionId: string;
  sequenceNumber: number;
  dataSource: DataSource; // Derived server-side from X-Device-Token
  payloadHash: string;
  samples: TelemetrySample[];
  gpsFix: GpsFix;
  droppedBatchesCount: number;
  droppedSequenceRange?: { from: number; to: number } | null;
  analyzed: boolean;
  inferenceStatus: 'PENDING' | 'ANALYZED' | 'FAILED';
  receivedAt: Date;
  createdAt: Date;        // TTL Index: expires after 48 hours (172,800 seconds)
}
```

---

### 2.3 Ingestion Sequence Ledger (`IngestionSequenceLedger`)

Decoupled sequence record enabling duplicate resolution up to 7 days, independent of 48-hour raw telemetry expiry.

```typescript
export interface IngestionSequenceLedgerEntity {
  _id?: string;
  organizationId: string;
  deviceId: string;
  sessionId: string;
  sequenceNumber: number;
  payloadHash: string;
  acknowledgedAt: Date;
  createdAt: Date; // TTL Index: expires after 7 days (604,800 seconds)
}

// Compound Unique Index Definition
// db.ingestion_sequence_ledger.createIndex(
//   { organizationId: 1, deviceId: 1, sessionId: 1, sequenceNumber: 1 },
//   { unique: true }
// );
```

---

### 2.4 Detection Observation Contract (`DetectionObservation`)

Stores every individual positive anomaly encounter with deterministic identifiers.

```typescript
export const MeasuredImpactIntensitySchema = z.object({
  peakVerticalAccelDisturbance: z.number().nonnegative(), // max |ãz| in m/s²
  peakJerkRms: z.number().nonnegative(),                  // in m/s³
  relativeTier: ImpactTierSchema                          // MODERATE or HIGH
});
export type MeasuredImpactIntensity = z.infer<typeof MeasuredImpactIntensitySchema>;

export const DetectionObservationSchema = z.object({
  observationId: z.string(), // Deterministic: SHA256(deviceId:sessionId:windowId:predictedClass)
  hazardId: z.string().uuid().optional(), // Clustered parent hazard foreign key
  organizationId: z.string(),
  deviceId: z.string(),
  sessionId: z.string(),
  windowId: z.string(),      // Deterministic: deviceId:sessionId:startSampleIdx:endSampleIdx
  windowStartSampleIndex: z.number().int().nonnegative(), // Absolute monotonic index of window start
  windowEndSampleIndex: z.number().int().nonnegative(),   // Absolute monotonic index of window end
  dataSource: DataSourceSchema,
  timestamp: z.coerce.date(),
  predictedClass: AnomalyClassSchema,
  modelConfidence: z.number().min(0).max(1),
  measuredImpactIntensity: MeasuredImpactIntensitySchema,
  location: z.object({
    lat: z.number().min(-90).max(90).nullable(),
    lng: z.number().min(-180).max(180).nullable(),
    gpsStatus: GpsStatusSchema,
    headingDeg: z.number().min(0).max(360).optional(),
    hdop: z.number().min(0).max(50).optional()
  }),
  reviewStatus: ReviewStatusSchema.default('UNREVIEWED'),
  reviewedBy: z.string().optional(),
  reviewedAt: z.coerce.date().optional(),
  reviewNotes: z.string().max(500).optional(),
  createdAt: z.coerce.date().default(() => new Date())
});
export type DetectionObservation = z.infer<typeof DetectionObservationSchema>;
```

---

### 2.5 Mapped Hazard Contract (`MappedHazard`)

Spatially clustered road surface hazards with running aggregate statistics.

```typescript
export const MappedHazardSchema = z.object({
  hazardId: z.string().uuid(),
  organizationId: z.string(),
  dataSource: DataSourceSchema,
  anomalyClass: z.enum(['Pothole', 'Speed Breaker', 'Rough Road']),
  centerLat: z.number().min(-90).max(90),
  centerLng: z.number().min(-180).max(180),
  observationCount: z.number().int().min(1),
  firstDetectedAt: z.coerce.date(),
  lastObservedAt: z.coerce.date(),
  meanImpactIntensity: z.number().nonnegative(),
  travelHeadingDeg: z.number().min(0).max(360).optional(),
  createdAt: z.coerce.date().default(() => new Date())
});
export type MappedHazard = z.infer<typeof MappedHazardSchema>;
```

---

### 2.6 Device Registry Contract (`Device`)

```typescript
export const CalibrationOffsetsSchema = z.object({
  delta_ax: z.number(),
  delta_ay: z.number(),
  delta_az: z.number(),
  delta_gx: z.number(),
  delta_gy: z.number(),
  delta_gz: z.number(),
  calibratedAt: z.coerce.date().optional()
});
export type CalibrationOffsets = z.infer<typeof CalibrationOffsetsSchema>;

export const DeviceSchema = z.object({
  deviceId: z.string().min(3).max(64),
  organizationId: z.string(),
  name: z.string().min(1).max(100),
  dataSource: z.enum(['LIVE', 'DEMO']),
  tokenHash: z.string().length(64), // SHA-256 hash of API token
  status: z.enum(['ONLINE', 'OFFLINE']),
  lastSeenAt: z.coerce.date(),
  calibrationOffsets: CalibrationOffsetsSchema,
  gpsStatus: GpsStatusSchema,
  registeredAt: z.coerce.date().default(() => new Date())
});
export type Device = z.infer<typeof DeviceSchema>;
```

---

### 2.7 Settings Contract (`Settings`) — Curated Release 1 Subset

```typescript
export const SettingsSchema = z.object({
  organizationId: z.string(),
  dataSource: z.enum(['LIVE', 'DEMO']),
  generalPreferences: z.object({
    theme: z.enum(['LIGHT', 'DARK']).default('LIGHT'),
    units: z.enum(['METRIC', 'IMPERIAL']).default('METRIC'),
    coordinateFormat: z.enum(['DECIMAL', 'DMS']).default('DECIMAL')
  }),
  alertThresholds: z.object({
    moderateDisturbanceMs2: z.number().min(1.0).max(20.0).default(4.0), // m/s²
    highDisturbanceMs2: z.number().min(2.0).max(40.0).default(8.0)       // m/s²
  }),
  updatedAt: z.coerce.date().default(() => new Date())
});
export type Settings = z.infer<typeof SettingsSchema>;
```

---

## 3. REST API Specification & Route Separation

### 3.1 Authentication & Route Partitioning Matrix

| HTTP Method | Route Path | Access / Role Required | Description & Derivation Logic |
|---|---|:---:|---|
| `POST` | `/api/v1/auth/login` | Public | Standard JWT email/password login. |
| `POST` | `/api/v1/auth/demo-login` | Public (`EXHIBITION_MODE=true` only) | 1-Click booth guest login as `DEMO_VIEWER`. Returns 404 if disabled. |
| `POST` | `/api/v1/telemetry` | `X-Device-Token` Header | Hardware batch ingestion. **Server derives `deviceId`, `organizationId`, and `dataSource` directly from token.** |
| `GET` | `/api/v1/devices` | `OPERATOR`, `ADMIN`, `DEMO_VIEWER` | List devices. `DEMO_VIEWER` strictly receives simulated device list. |
| `GET` | `/api/v1/devices/:id/status`| `OPERATOR`, `ADMIN`, `DEMO_VIEWER` | Read-only device status (heartbeat, calibration, GPS lock, last-seen). |
| `POST` | `/api/v1/devices` | `ADMIN` Only | Register new hardware unit. |
| `POST` | `/api/v1/devices/:id/token`| `ADMIN` Only | Generate or regenerate device API token. |
| `POST` | `/api/v1/devices/:id/revoke`| `ADMIN` Only | Revoke device API token immediately. |
| `POST` | `/api/v1/devices/:id/calibrate`| `ADMIN` Only | Dispatch static zero-bias calibration command. |
| `GET` | `/api/v1/hazards` | `OPERATOR`, `ADMIN`, `DEMO_VIEWER` | Query clustered mapped hazards (auto-filtered by user's `dataSource`). |
| `GET` | `/api/v1/hazards/:id` | `OPERATOR`, `ADMIN`, `DEMO_VIEWER` | Fetch hazard details and clustered observation list. |
| `GET` | `/api/v1/observations` | `OPERATOR`, `ADMIN`, `DEMO_VIEWER` | Query paginated detection observations (Minimal Inspector Screen 6). |
| `PATCH`| `/api/v1/observations/:id` | `OPERATOR`, `ADMIN` | Update review status (`VERIFIED` / `REJECTED`). Returns 403 to `DEMO_VIEWER`. |
| `GET` | `/api/v1/settings` | `OPERATOR`, `ADMIN`, `DEMO_VIEWER` | Fetch curated application preferences and thresholds. |
| `PUT` | `/api/v1/settings` | `ADMIN` Only | Update settings and thresholds. Returns 403 to `OPERATOR` and `DEMO_VIEWER`. |
| `POST` | `/api/v1/settings/demo-reset`| `ADMIN` Only | Purge demo records and reset simulated vehicle state. |
| `POST` | `/api/v1/export/telemetry` | `OPERATOR`, `ADMIN` | Export raw telemetry records as CSV (PRD Screen 9 Data & Privacy). Returns 403 to `DEMO_VIEWER`. |

---

### 3.2 Key Request / Response Payloads

#### 1. Ingestion Request & Response (`POST /api/v1/telemetry`)
* **Headers:**
  ```http
  POST /api/v1/telemetry HTTP/1.1
  Host: 127.0.0.1:5000
  Content-Type: application/json
  X-Device-Token: rpd_live_e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
  ```
* **Success Response (HTTP 201 Created):**
  ```json
  {
    "success": true,
    "status": "COMMITTED",
    "sequenceNumber": 421,
    "acknowledgedAt": "2026-10-28T15:45:10.124Z"
  }
  ```
* **Duplicate Acknowledged Response (HTTP 200 OK):**
  ```json
  {
    "success": true,
    "status": "DUPLICATE_ACKNOWLEDGED",
    "sequenceNumber": 421,
    "acknowledgedAt": "2026-10-28T15:45:10.124Z"
  }
  ```
* **Sequence Payload Mismatch (HTTP 409 Conflict):**
  ```json
  {
    "success": false,
    "error": {
      "code": "SEQUENCE_PAYLOAD_MISMATCH",
      "message": "Sequence number already committed with differing payload hash."
    }
  }
  ```
* **Rate Limit Exceeded (HTTP 429 Too Many Requests):**
  ```http
  HTTP/1.1 429 Too Many Requests
  Retry-After: 4
  Content-Type: application/json

  {
    "success": false,
    "error": {
      "code": "RATE_LIMIT_EXCEEDED",
      "message": "Too many telemetry batches from this device. Please pause transmission.",
      "retryAfterSeconds": 4
    }
  }
  ```

---

## 4. Socket.IO Namespaces, Rooms & Event Matrix

### 4.1 Channel & Authorization Architecture

Socket connections authenticate via JWT in the connection handshake:
```typescript
const socket = io('http://localhost:5000', {
  auth: { token: userJwtToken }
});
```

* **Room Access Control:**
  - `stream:live`: Emits live 50Hz waveform samples and live hazard detections. Rejects `DEMO_VIEWER` with error `FORBIDDEN_SOCKET_ROOM`.
  - `stream:demo`: Emits simulated 50Hz waveform samples and demo hazard detections.
  - `device:status:live`: Emits live hardware connectivity heartbeats. Rejects `DEMO_VIEWER`.
  - `device:status:demo`: Emits simulated device heartbeats.

---

### 4.2 Decoupled Two-Phase Event Delivery

```mermaid
sequenceDiagram
    participant ESP as ESP32 Device
    participant Srv as Node.js Ingestion
    participant Sock as Socket.IO Hub
    participant UI as React Client
    participant AI as Python AI Service

    ESP->>Srv: HTTP POST /api/v1/telemetry
    Note over Srv: Commit {w:1, j:true}
    Srv-->>ESP: HTTP 201 Created (Target <= 35ms)
    
    rect rgb(240, 248, 255)
        Note over Srv,UI: Phase 1: Immediate Waveform Broadcast
        Srv->>Sock: emit "telemetry:stream", { samples, gpsFix }
        Sock->>UI: Render 50Hz Waveform Chart Deflection
    end

    rect rgb(255, 250, 240)
        Note over Srv,UI: Phase 2: Asynchronous AI Pipeline
        Srv->>AI: Internal POST /predict
        alt Anomaly Classified
            AI-->>Srv: { class: "Pothole", confidence: 0.92 }
            Srv->>Sock: emit "detection:provisional", { class, confidence }
            Sock->>UI: Flash Provisional Alert Toast (<= 1.2s p95)
            Note over Srv: Settle Boundary (0.5s settle window)
            Srv->>Sock: emit "detection:finalized", observationDto
            Sock->>UI: Plot Map Marker & Append to History (<= 2.0s p95)
        else AI Offline / Timeout
            Srv->>Sock: emit "ai:status", { modelStatus: "UNAVAILABLE" }
            Sock->>UI: Show "Model Unavailable" Status Badge (Waveform continues)
        end
    end
```

* **Socket Event Signatures:**
  1. `telemetry:stream`:
     `Payload: { deviceId: string, timestamp: string, samples: TelemetrySample[], gpsFix: GpsFix }`
  2. `detection:provisional`:
     `Payload: { provisionalId: string, predictedClass: AnomalyClass, confidence: number, timestamp: string }`
  3. `detection:finalized`:
     `Payload: DetectionObservation`
  4. `ai:status`:
     `Payload: { modelStatus: 'AVAILABLE' | 'UNAVAILABLE', latencyMs?: number }`
  5. `device:heartbeat`:
     `Payload: { deviceId: string, status: 'ONLINE' | 'OFFLINE', lastSeenAt: string, gpsStatus: GpsStatus }`

---

## 5. Core UI Layout & Component Specifications

### 5.1 Screen 9: Settings (Curated Release 1 Subset)

* **Layout:** Rendered within the primary application shell (`surface: #f9f9ff`) with a clean card container (`surface-container-lowest: #ffffff`).
* **Visual Hierarchy:**
  1. **Header:** Title *"System Preferences & Device Settings"*, Subtitle *"Configure local exhibition parameters, calibration offsets, and telemetry sensitivity."*
  2. **Section 1: General Preferences (Read/Write for ADMIN, Read-Only for OPERATOR/DEMO_VIEWER):**
     - Theme Toggle: `Light` (Default) vs `Dark`.
     - Unit System: `Metric (km/h, m/s²)` vs `Imperial (mph, g)`.
     - Coordinates: `Decimal Degrees (DD.DDDD)` vs `Degrees Minutes Seconds (DMS)`.
  3. **Section 2: Sensor Calibration & Zero-Bias Status:**
     - Displays current active calibration offsets:
       $\Delta a_x$, $\Delta a_y$, $\Delta a_z$ in $\text{m/s}^2$ and $\Delta g_x$, $\Delta g_y$, $\Delta g_z$ in $\text{deg/s}$.
     - Last Calibrated: Timestamp badge (e.g. *"Calibrated 2 hours ago"* or *"Uncalibrated Default"*).
     - Action Button: **"Run Static Zero-Bias Calibration"** (Primary blue `#0050cb`, disabled if vehicle speed $> 0$ or role $\neq$ `ADMIN`). Triggers modal instructions: *"Keep vehicle stationary for 2.0 seconds"*.
  4. **Section 3: Alert Sensitivity Thresholds:**
     - Slider / Stepper: **Moderate Impact Threshold (Tier 1)**: Default $4.0\text{ m/s}^2$ (Range $1.0 - 20.0\text{ m/s}^2$).
     - Slider / Stepper: **High Impact Threshold (Tier 2)**: Default $8.0\text{ m/s}^2$ (Range $2.0 - 40.0\text{ m/s}^2$).
     - Visual indicator previewing the alert color badges (`warning: #d97706`, `tertiary-container: #dc2626`).
  5. **Section 4: Exhibition Demo Data Reset (ADMIN Only):**
     - Button: **"Reset Demo Simulation"** (Red outline button).
     - Action: Purges synthetic records from `detection_observations` (`{ dataSource: 'DEMO' }`) and resets the vehicle coordinate path to origin.

---

### 5.2 Screen 6: Detection History (Minimal Read-Only Inspector)

* **Layout:** Clean data table embedded within the standard page container, displaying historical stored observations without waiting for Release 2 advanced batch workflows.
* **Table Columns:**
  1. **Event ID / Time:** Short UUID (`#obs-8f2a`) + Formatted Timestamp (`10:42:15 AM, Oct 28`).
  2. **Anomaly Class:** Badge with class color:
     - `Pothole`: Red container (`#fee2e2`, text `#dc2626`)
     - `Speed Breaker`: Orange container (`#ffedd5`, text `#d97706`)
     - `Rough Road`: Yellow container (`#fef9c3`, text `#ca8a04`)
  3. **Measured Impact Intensity:** Peak disturbance $\Delta a_z$ in $\text{m/s}^2$ + Tier Badge (`MODERATE` / `HIGH`).
  4. **Location / GPS:** Formatted `lat, lng` with clickable link to center on Pothole Map, or `"No GPS Fix"` badge.
  5. **Data Origin:** Badge indicating `'LIVE'` (Blue `#0050cb`) or `'DEMO'` (Cyan `#006398`).
  6. **Review Status:** Status pill: `UNREVIEWED` (Gray), `VERIFIED` (Green `#16a34a`), `REJECTED` (Red).
* **Controls:** Paginated footer (10 / 25 / 50 rows per page), filter chips by class (`All`, `Potholes`, `Speed Breakers`, `Rough`).

---

### 5.3 Screen 7: Device Status (Minimal Hardware Connection Inspector)

* **Layout:** Grid of hardware status cards displaying active and simulated telemetry providers.
* **Card Anatomy:**
  1. **Header:** Device Name (e.g. *"ESP32 Road Unit 01"*), Device ID (`ESP32-LIVE-7A`), and Connection Status Pulse (`ONLINE` green pulse `#16a34a` vs `OFFLINE` gray).
  2. **Telemetry Heartbeat:** Last-seen timestamp with live elapsed counter (e.g. *"Last packet: 0.8s ago"*).
  3. **Sensor Calibration Status:** Status badge (`CALIBRATED` with delta offsets vs `UNCALIBRATED`).
  4. **GPS Satellites & Fix:** Status (`LOCKED (8 Sats)` vs `SEARCHING / NO FIX`) and HDOP value ($1.2$).
  5. **Network Packet Health:** Packets received, dropped sequence ranges count, and transmission rate ($1.0\text{ Hz}$).

---

### 5.4 Branded "Coming Soon" View Template (Screens 5 & 8)

* **Specification:** Screens 5 (Road Health) and 8 (Reports) render inside the standard application layout shell, ensuring zero navigation breakage.
* **Visual Component Anatomy:**
  - Container: Centered card (`surface-container-lowest: #ffffff`, border `#dee8ff`, rounded-2xl, max-w-xl).
  - Icon: Branded feature icon in a soft primary container circle (`#e7eeff`).
  - Title: *"Road Health Index Analytics"* (Screen 5) / *"Automated Compliance & Inspection Reports"* (Screen 8).
  - Subtitle: *"This specialist capability is scheduled for Release 2 deployment."*
  - Capability Highlights: 3 bullet points outlining upcoming enterprise features (e.g. Road Degradation Curves, Multi-Pass Heatmaps, Automated Municipal PDF Generation).
  - Status Tag: Pill badge *"Release 2 Milestone — In Development"* (`secondary-fixed: #cce5ff`, text `#0050cb`).

---

## 6. Contract Validation & Test Matrix

To guarantee strict compliance before implementation, the following automated validation tests are specified:

| Test ID | Contract / Component | Test Scenario & Verification Criteria |
|---|---|---|
| `TC-CON-01` | `TelemetryBatchSchema` | Validates that a 50Hz batch with 50 valid accelerometer/gyro samples parses successfully with zero errors. |
| `TC-CON-02` | `TelemetryBatchSchema` | Asserts that out-of-range acceleration ($|a_z| > 156.96\text{ m/s}^2$) or invalid timestamps throw strict Zod validation errors. |
| `TC-CON-03` | Ingestion Derivation | Verifies that passing `{ deviceId: "HACKED" }` in the request body is overwritten by the authenticated `X-Device-Token` device record. |
| `TC-CON-04` | Duplicate Detection | Asserts that an identical payload hash returns HTTP 200 `DUPLICATE_ACKNOWLEDGED`, while a differing payload hash on the same sequence returns HTTP 409 `SEQUENCE_PAYLOAD_MISMATCH`. |
| `TC-CON-05` | RBAC Isolation | Confirms that a `DEMO_VIEWER` JWT token requesting `/api/v1/telemetry/live` or attempting to join `stream:live` is rejected with `403 Forbidden` (`FORBIDDEN_DEMO_SCOPE`). |
| `TC-CON-06` | Device Route Separation | Verifies that an `OPERATOR` role can execute `GET /api/v1/devices` and `GET /api/v1/devices/:id/status`, but receives `403 Forbidden` when calling `POST /api/v1/devices/:id/token`. |
| `TC-CON-07` | Deterministic ID Generation | Verifies that identical window coordinates and predicted class generate the exact same `observationId = SHA256(...)` across consecutive server invocations. |

---

## 7. Gate 2 Approval Checklist

- [x] All TypeScript interfaces and Zod schemas defined with mandatory `organizationId` and `dataSource`.
- [x] Ingestion Sequence Ledger defined with 7-day TTL index.
- [x] REST API routes partitioned into read-only inspector vs administrative mutation tiers.
- [x] Server-side credential derivation from `X-Device-Token` specified.
- [x] Socket.IO decoupled two-phase delivery and independent "Model Unavailable" state defined.
- [x] UI layout and component specifications for Screen 9 (Settings subset), Screen 6 (History), Screen 7 (Devices), and Coming Soon views completed.
- [x] Contract validation test suite defined.
- [x] **User Gate 2 Sign-Off Completed (Proceeding to Stage 3: Frontend Shell, Shared Layout & Demo-Mode Navigation).**
