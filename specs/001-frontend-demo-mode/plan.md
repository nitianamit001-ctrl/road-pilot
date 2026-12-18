# Implementation Plan: Frontend Foundation & Demo Mode (Release 1)

**Feature:** `001-frontend-demo-mode`  
**Parent Plan:** `roadpilot_development_plan.md`  
**Status:** In Progress / Convergence  
**Target Release:** Exhibition MVP Release 1  

---

## 1. Architecture & Component Structure

```
frontend/src/
├── App.tsx                     # Router & App Shell entrypoint
├── index.css                   # Tailwind directives & base styles
├── main.tsx                    # React 18 DOM root
├── types/
│   └── index.ts                # TypeScript domain models & data contracts
├── context/
│   └── DemoTelemetryContext.tsx # Central simulation state provider
├── components/
│   └── layout/
│       ├── AppShell.tsx        # Persistent shell with mobile drawer overlay
│       ├── Header.tsx          # Top breadcrumbs, search & quick status
│       ├── Sidebar.tsx         # Navigation sidebar with official logo
│       └── SimulationBanner.tsx# Top simulated telemetry banner
└── pages/
    ├── Dashboard.tsx           # Screen 1: Executive KPI overview
    ├── LiveMonitoring.tsx       # Screen 2: Dual-Rack Mission Console
    ├── PotholeMap.tsx          # Screen 3: Offline coordinate hazard map
    ├── AiAnalytics.tsx         # Screen 4: Edge model metrics & FFT
    ├── RoadHealth.tsx          # Screen 5: Branded Coming Soon (v2)
    ├── DetectionHistory.tsx    # Screen 6: Observation inspection & verification
    ├── Devices.tsx             # Screen 7: ESP32 node health & calibration
    ├── Reports.tsx             # Screen 8: Branded Coming Soon (v2)
    └── Settings.tsx            # Screen 9: System preferences & reset
```

---

## 2. Technical Context & Data Contracts

### 2.1 State & Kinematic Simulation
- **Frequency:** 100Hz MPU-6050 rolling ring buffer (100 samples) with $a_x, a_y, a_z$ and $g_x, g_y, g_z$.
- **Detrending:** Gravity subtraction $a_z - 9.80665\ \text{m/s}^2$ for dynamic vertical disturbance.
- **Vibration RMS:** Root-mean-square calculation over 1-second rolling window.
- **Inference Latency:** Simulated INT8 quantized inference budget (3.8ms – 4.2ms).

### 2.2 Data Contracts Validation
- All data records implement mandatory `organizationId: string` and `dataSource: 'DEMO'`.
- All timestamps use ISO 8601 UTC strings.
- All geographic coordinates use Decimal Degrees format with 4 decimal places.

---

## 3. Implementation Phases & Milestones

- **Phase 1: Shell & Core Navigation (Complete)**
  - Scaffold React 18 + Vite + Tailwind CSS with strict TypeScript.
  - Implement `AppShell`, `Sidebar`, `Header`, and `SimulationBanner`.
  - Integrate official RoadPilot logo assets.

- **Phase 2: Production Screens Implementation (Complete)**
  - Implement Screens 1, 2, 3, 4, 6, 7, 9, and placeholder states for Screens 5 & 8.
  - Connect all screens to `DemoTelemetryContext`.

- **Phase 3: Live Monitoring Dual-Rack Refinement (Complete)**
  - Implement the Panoramic 50/50 Dual-Monitor Mission Rack.
  - Polish header toolbar into an aligned, unified action capsule without text wrapping.
  - Convert waveform displays into high-contrast dark radar oscilloscopes (`#070d19`).

- **Phase 4: Convergence & Cross-Screen Interactive Polish (In Progress)**
  - **Pothole Map:** Add interactive hazard selection drawer, filtering by severity and class, and map zoom/reset controls.
  - **Detection History:** Enhance inspection drawer and ensure review actions (Mark False Positive / Verified) update local and context state reactively.
  - **Settings:** Wire up units and thresholds with `DemoTelemetryContext` so changes in Settings reflect across the app.
  - **Verification:** Run `npm run build` and verify that all 9 routes return HTTP 200 on preview server.

