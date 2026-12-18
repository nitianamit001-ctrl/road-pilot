# Feature Specification: Frontend Foundation & Demo Mode (Release 1)

**Feature Branch:** `001-frontend-demo-mode`  
**Created:** 2026-10-29  
**Status:** In Progress / Convergence  
**Target Release:** Exhibition MVP Release 1  

---

## 1. Executive Summary & User Value
RoadPilot provides public works engineers, municipal fleet operators, and exhibition evaluators with a real-time road hazard detection platform. Because physical sensor hardware is currently unavailable, the frontend operates in a high-fidelity **Demo Mode** simulating realistic 100Hz IMU kinematics, vehicle velocity, and decoupled TFLite Micro edge AI inferences without requiring physical sensors.

---

## 2. Core User Scenarios

### Scenario 1: Executive Dashboard Hazard Assessment
- **User:** Municipal Fleet Director / Inspector
- **Action:** Opens the RoadPilot application.
- **Outcome:** Instantly views total verified potholes (1,248), critical alerts (4), active device health, recent high-severity impact disturbances, and quick navigation shortcuts.

### Scenario 2: Live Dual-Rack Mission Control & Anomaly Injection
- **User:** AI/IoT Systems Engineer & Exhibition Judge
- **Action:** Navigates to **Live Monitoring**.
- **Outcome:** Observes live 100Hz 3-axis accelerometer and gyroscope waveforms deflecting in real time. Can trigger 4 synthetic injection presets (`Smooth Highway`, `Pothole Strike`, `Speed Breaker`, `Rough Cobble`) to test edge classifier inference, softmax probabilities, and live UART serial logging.

### Scenario 3: Geographic Hazard Cluster Exploration
- **User:** Road Maintenance Planner
- **Action:** Navigates to **Pothole Map**.
- **Outcome:** Explores clustered road anomalies across an offline schematic coordinate grid with road corridor vectors, filters by severity/class, and selects individual hazards to view peak G impact and detection timestamps.

### Scenario 4: Edge AI Performance & Confusion Matrix Audit
- **User:** ML Evaluation Specialist
- **Action:** Navigates to **AI Analytics**.
- **Outcome:** Audits 64-sample FFT spectral power distribution, confusion matrix across the 4 classes, ROC-AUC performance curves (AUC 0.96), and edge inference latency distribution (< 15ms target).

### Scenario 5: Edge Node Status & Static Calibration
- **User:** Hardware Field Technician
- **Action:** Navigates to **Devices**.
- **Outcome:** Inspects ESP32 node connection status, battery, I2C FastMode health, and executes simulated zero-bias static calibration with offset verification.

### Scenario 6: System Preferences & Simulation Reset
- **User:** Exhibition Demonstrator
- **Action:** Navigates to **Settings**.
- **Outcome:** Toggles measurement units (Metric vs Imperial), adjusts alert disturbance thresholds (4.0 m/s² and 8.0 m/s²), and executes a one-click simulation reset.

---

## 3. Functional Requirements

- **FR-01 (App Shell & Navigation):** Persistent responsive sidebar with RoadPilot branding, active navigation indicators, mobile off-canvas drawer, top header breadcrumbs, and simulated mode banner.
- **FR-02 (Dashboard):** 4 PRD KPI cards, recent critical alerts list (max 4), recent monitoring activity feed, and quick-action navigation cards.
- **FR-03 (Live Monitoring):** Dual-monitor mission rack (AI Classifier Core + 6-DOF Telemetry Lab), 4 KPI strip (Speed, RMS, MPU6050, Latency), high-contrast oscilloscopes, 4 synthetic injection presets, collapsible hardware diagnostics drawer, and 115200 baud UART terminal.
- **FR-04 (Pothole Map):** Offline schematic grid corridor, interactive hazard markers colored by tier/class, hazard detail inspection drawer, and filter chips.
- **FR-05 (AI Analytics):** Real-time FFT frequency spectrum, confusion matrix (94.2% overall accuracy), ROC curve with multi-class breakdown, and execution latency histogram.
- **FR-06 (Detection History):** Minimal inspector table of historical observations with filtering by class, search by ID, and review status toggling (Verified / False Positive).
- **FR-07 (Device Inspector):** ESP32 node hardware status card, static calibration offset table ($\Delta a_x, \Delta a_y, \Delta a_z, \Delta g_x, \Delta g_y, \Delta g_z$), and simulated calibration trigger action.
- **FR-08 (Settings):** Operational preferences (units, disturbance thresholds, alert toggles, telemetry CSV export, and demo reset).
- **FR-09 (Resilience Overlays):** Graceful UI handling for simulated disconnection (`connectionStatus === 'DISCONNECTED'`) and model unavailability (`modelStatus === 'UNAVAILABLE'`).

---

## 4. Non-Functional & Visual Requirements
- **NFR-01 (Zero Hardware Dependency):** All screens function without physical USB serial or I2C sensors.
- **NFR-02 (Logo Preservation):** The RoadPilot logo (`logo-blue.png`, `app-icon.png`, `favicon.png`) remains unaltered.
- **NFR-03 (Responsiveness):** Flawless presentation across mobile (`375px+`), tablet (`768px+`), and desktop (`1280px+`).
- **NFR-04 (Performance):** Waveforms render smoothly via optimized SVG/Canvas without UI frame drops or memory leaks.

