# RoadPilot System Constitution & Project Principles

> **Project:** RoadPilot — Autonomous Road Hazard Detection & Edge Telemetry Platform  
> **Target:** Engineering Exhibition MVP & Scalable IoT Edge Architecture  
> **Status:** Ratified & Active  

---

## 1. Non-Negotiable Governance Principles

### Principle 1: Scope Boundary & Hardware Deferral (MUST)
- Physical hardware sensor integration (ESP32 C++ firmware flashing, I2C pullups, MPU-6050 wiring, GPS NMEA UART hardware streams) is strictly deferred until hardware is physically connected.
- All frontend interfaces MUST operate with high-fidelity, clearly labeled **Demo Mode** simulated data that faithfully reflects real 50Hz/100Hz IMU physical kinematics and TFLite Micro inference.
- Every simulated telemetry payload must conform to the approved Stage 2 data contracts.

### Principle 2: Brand & Visual Identity Integrity (MUST)
- The official RoadPilot logo (`logo-blue.png`, `app-icon.png`, `favicon.png`) and branding in `frontend/public/` and `Sidebar.tsx` MUST NEVER be replaced, altered, or deleted.
- Material Design 3 and Geist/Inter typography tokens defined in `tailwind.config.js` and `DESIGN.md` MUST remain consistent across all screens.

### Principle 3: Single Source of Truth for Data Contracts (MUST)
- All entity models (`TelemetrySample`, `DetectionObservation`, `MappedHazard`, `Device`, `Settings`) must maintain strict type safety in `frontend/src/types/index.ts`.
- Mandatory multi-tenant isolation with `organizationId` and provenance tracking with `dataSource: 'LIVE' | 'DEMO'` MUST be enforced on all data payloads.

### Principle 4: Telemetry Decoupling & Failure Resilience (MUST)
- Live sensor telemetry streams and AI classification services MUST be decoupled.
- In the event of model service failure (`modelStatus === 'UNAVAILABLE'`), raw accelerometer and gyroscope waveform streaming MUST continue uninterrupted.
- When hardware is disconnected (`connectionStatus === 'DISCONNECTED'`), cached exhibition data must be retained and clear reconnection affordances presented.

### Principle 5: High-Density, Executive-Grade UI Polish (MUST)
- Every screen must be fully responsive across mobile (`w-full`), tablet, and widescreen desktop.
- No awkward word breaks or squeezed badges (`whitespace-nowrap` on badges).
- Information density must follow mission-control standards: high-contrast telemetry charts, tabular numerals (`tabular-nums`), and clean visual hierarchy.

---

## 2. Release 1 Phased Delivery Mapping
- **Core Production Screens (Release 1):** Screen 1 (Dashboard), Screen 2 (Live Monitoring), Screen 3 (Pothole Map), Screen 4 (AI Analytics), Screen 9 (Settings).
- **Minimal Inspectors (Release 1):** Screen 6 (Detection History) and Screen 7 (Device Status) as read-only functional inspectors.
- **Branded Placeholders (Release 1):** Screen 5 (Road Health) and Screen 8 (Reports) rendered as branded "Coming Soon / Fleet v2 Preview" cards.

