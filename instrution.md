# PRODUCT REQUIREMENTS DOCUMENT (PRD)

# RoadPilot — AI-Powered Pothole Detection & Smart Road Monitoring Platform

**Version:** 1.0  
**Status:** Proposed — Awaiting Development Approval  
**Product Type:** AI + IoT Full-Stack Web Application  
**Primary Hardware:** ESP32 + MPU6050 + optional GPS and wheel-speed sensor  
**Primary Platform:** Responsive Web Dashboard  
**Target:** Engineering exhibition MVP, extensible to real-world road monitoring

---

## 1. Executive Summary

RoadPilot is an AI-powered road monitoring platform that detects and classifies road surface anomalies using sensor data collected from an ESP32-equipped vehicle.

The system uses an MPU6050 accelerometer and gyroscope to record vehicle movement and vibration patterns. A trained machine-learning model analyzes those patterns to classify road conditions.

Supported classifications:

- Smooth Road
- Pothole
- Speed Breaker
- Rough Road

When an anomaly is detected, RoadPilot records the event and displays relevant information through a real-time web dashboard.

Where valid GPS measurements are available, the system can associate events with geographic locations.

RoadPilot must support two clearly separated operating modes:

**Demo Mode:** Uses simulated sensor measurements and detection events for development and exhibition demonstrations.

**Live Mode:** Uses actual telemetry from connected ESP32 hardware and displays genuine model outputs.

The platform must never present simulated measurements as real-world observations.

---

## 2. Problem Statement

Traditional road inspections frequently depend on manual surveys, public complaints, or costly specialized equipment.

These approaches can make continuous monitoring difficult.

RoadPilot aims to demonstrate a low-cost sensor-based alternative that can:

- Detect road surface anomalies automatically.
- Distinguish pothole-like events from normal vibration and speed breakers.
- Record the location of potential road hazards.
- Provide real-time monitoring.
- Store historical detections.
- Help operators prioritize inspection and maintenance.

**Technical limitation:** Vibration-based detection recognizes a road anomaly when a vehicle encounters it. It does not detect potholes in advance.

---

## 3. Product Goals

### Primary goals

1. Build a responsive, professional RoadPilot web dashboard.
2. Integrate telemetry from ESP32 and MPU6050 sensors.
3. Implement machine-learning-based road-condition classification.
4. Display real-time sensor measurements and predictions.
5. Store pothole events and historical records.
6. Provide GPS-based mapping when valid coordinates exist.
7. Support a functional offline demonstration through Demo Mode.
8. Design a scalable frontend, backend, database, and AI architecture.

### Success criteria

- All nine dashboard screens are functional.
- Demo Mode works without physical ESP32 hardware.
- Live Mode displays real ESP32 sensor readings.
- Detection events can be recorded and retrieved.
- AI classification is evaluated on separately collected test runs.
- Users can distinguish live, simulated, stale, and unavailable data.
- Navigation, filters, forms, and interactive controls work correctly.
- The application supports desktop, tablet, and mobile devices.

No model accuracy percentage should be promised before validation.

---

## 4. Target Users

### 4.1 System Operator

A user who needs a clear overview of road conditions, hazard reports, connected devices, and monitoring activity.

Primary screens: Dashboard, Pothole Map, Road Health, Detection History, Reports.

### 4.2 Engineer / Developer

A user who needs to inspect hardware telemetry, AI performance, sensor calibration, inference results, and debugging information.

Primary screens: Live Monitoring, AI Analytics, Devices, Settings.

### 4.3 Administrator

A user responsible for system configuration, data management, device registration, and user permissions when authentication is enabled.

---

## 5. UI/UX Design Requirements

Preserve the existing RoadPilot design language.

### Design tokens

| Element | Color |
|---|---|
| Main background | #F8FAFC |
| Cards | #FFFFFF |
| Primary blue | #2563EB |
| Main text | #0F172A |
| Secondary text | #64748B |
| Borders | #E2E8F0 |
| Success | #16A34A |
| Warning | #D97706 |
| Critical | #DC2626 |

### Layout requirements

- Persistent sidebar on desktop.
- Collapsible navigation on smaller screens.
- Consistent top application header.
- RoadPilot logo and branding.
- Clear Demo/Live mode indicator.
- Readable charts and telemetry values.
- Responsive layouts.
- Consistent 8px-based spacing.
- Accessible contrast and keyboard navigation.
- Loading, empty, offline, and error states.

The Dashboard must be concise. Specialist pages must contain the detailed functionality.

---

# 6. Website Pages and Functional Requirements

## Screen 1 — Dashboard

**Purpose:** Provide a high-level overview of RoadPilot's monitoring status.

### Required components

Four KPI cards:

1. Potholes Detected
2. Road Health Score
3. Active ESP32 Devices
4. Critical Alerts

Main sections:

- Compact Road Health Summary
- Recent Critical Alerts — maximum four events
- Recent Monitoring Activity — maximum three events
- Quick navigation shortcuts

### Interactions

- KPI cards navigate to relevant pages.
- Date range filtering.
- Alert selection opens event details.
- Quick actions navigate to specialist pages.
- Dashboard data refreshes when backend events change.

### Restrictions

Do not include detailed sensor charts, full maps, model confusion matrices, or developer diagnostics.

**Acceptance criteria:** A user can understand system status and key road conditions within a few seconds without navigating through lengthy content.

---

## Screen 2 — Live Monitoring

**Purpose:** Monitor actual or simulated vehicle telemetry and road-condition predictions.

### Required components

**AI Detection Card**

- Current predicted road condition
- Confidence score
- Event severity, when applicable
- Detection timestamp
- Model availability

**Vehicle Status**

- Vehicle speed, when measurable
- Vibration RMS
- MPU6050 connectivity
- ESP32 connectivity
- Latest sensor update
- Inference latency, when measured

**Sensor Charts**

Accelerometer:
- X, Y, and Z acceleration in m/s²
- Time-series visualization
- Axis selection

Gyroscope:
- X, Y, and Z angular velocity in degrees/second
- Vehicle motion visualization

**Additional sections**

- AI confidence distribution
- Demo simulation controls
- Collapsible Advanced Diagnostics
- Collapsible UART Developer Console

### Interactions

- Start/Pause monitoring display.
- Switch active vehicle.
- Select simulated road conditions in Demo Mode.
- Filter sensor axes.
- Expand diagnostics.
- View timestamped logs.

### Special requirements

If the ESP32 disconnects, the interface must show disconnected status and the timestamp of the last valid reading.

Simulated classifications must be identified as simulated events.

---

## Screen 3 — Pothole Map

**Purpose:** Display the geographic distribution of detected road anomalies.

### Required components

- Large interactive map.
- Vehicle locations when GPS is available.
- Pothole and road-anomaly markers.
- Hazard severity colors.
- Route history.
- Map filters.
- Marker detail drawer.
- Road Map, Heatmap, and Route History views.

### Marker details

- Event ID
- Road classification
- Severity
- GPS coordinates
- Detection time
- Vehicle speed, if available
- Acceleration or vibration measurement
- AI confidence
- Verification/review status

### Required behavior

- Users can select markers.
- Filters update displayed events.
- Map viewport supports zoom and pan.
- Event records without GPS coordinates remain in detection history but are not placed at fabricated locations.
- GPS-unavailable status is displayed when no valid fix exists.

---

## Screen 4 — AI Analytics

**Purpose:** Evaluate machine-learning performance and monitor inference behavior.

Create three tabs.

### Tab A: Model Performance

- Model name and version
- Training and test dataset information
- Accuracy
- Precision
- Recall
- F1-score
- Four-class confusion matrix
- Per-class evaluation results

All evaluation metrics must come from actual model testing or be labeled as sample demo values.

### Tab B: Inference Analysis

- Prediction distribution
- Confidence distribution
- Inference latency
- Classification history
- Model prediction summaries

### Tab C: Edge Diagnostics

- ESP32 memory utilization, if available
- Model size
- Quantization information
- Sampling frequency
- Firmware version
- Device inference timing, if measured

Separate model evaluation results from live inference statistics.

---

## Screen 5 — Road Health

**Purpose:** Summarize road condition and prioritize damaged road segments.

### Required components

- Road Health Score
- Monitored distance
- Road condition distribution
- Road segment list
- Condition trends
- Severity distribution
- High-priority inspection segments

### Road Health Score requirements

Road health must be computed using a documented methodology based on available observations.

The score must account for factors such as monitored distance, verified road-event frequency, and event severity.

Unmonitored roads must not automatically be classified as healthy.

If insufficient information exists, show "Insufficient Data" instead of generating an arbitrary health score.

---

## Screen 6 — Detection History

**Purpose:** Maintain a searchable record of detected road events.

### Required components

A table containing:

- Event ID
- Timestamp
- Device ID
- Classification
- Confidence
- Severity
- Location availability
- Data source (Live/Demo)
- Review status

### Interactions

- Search by event ID.
- Filter by date, severity, type, and device.
- Sort records.
- View event details.
- Paginate large datasets.
- Export filtered CSV data.
- Mark events as reviewed or rejected if permissions allow.

All records must be retrievable from the backend.

---

## Screen 7 — Devices

**Purpose:** Manage connected ESP32 monitoring devices.

### Required components

- Registered device list
- Device name and unique ID
- Online/Offline status
- Firmware version
- Last communication time
- MPU6050 status
- GPS status
- Sampling configuration
- Sensor calibration status
- Device details

### Interactions

- Register a device.
- Rename a device.
- Inspect device information.
- Update supported configurations.
- View connection errors.
- Disable or remove registered devices with confirmation.

Device management must use authenticated backend APIs when deployed beyond local demo use.

---

## Screen 8 — Reports

**Purpose:** Generate road monitoring summaries.

### Required components

- Reporting period selector
- Detection totals
- Road-condition distribution
- Critical event summary
- Monitored road segments
- Device activity
- Report preview
- CSV export
- PDF export

Reports must show their date range, data source, and generation timestamp.

Live and simulated datasets must not be silently mixed.

---

## Screen 9 — Settings

**Purpose:** Configure the RoadPilot application.

### Settings categories

**General**
- Language
- Time zone
- Measurement units
- Default page

**Appearance**
- Light/Dark/System mode
- Interface density
- Accessibility preferences

**Device & Sensors**
- Device selection
- Sampling frequency
- MPU6050 calibration
- GPS status

**AI Model**
- Active model version
- Supported confidence threshold
- Prediction smoothing

**Monitoring & Alerts**
- Notifications
- Alert thresholds
- Monitoring preferences

**Data & Privacy**
- Retention settings
- Data export
- Demo data clearing

**Advanced**
- Backend connection status
- Communication configuration
- Debug mode

Settings changes must be validated before saving. Device-dependent actions must be disabled when the required hardware is unavailable.

---

# 7. Hardware Requirements

## Initial hardware

- ESP32 development board
- MPU6050 accelerometer and gyroscope
- Robotic vehicle or suitable vibration-test platform
- Power supply
- USB serial connection or Wi-Fi communication

## Optional hardware

- NEO-6M GPS
- Wheel-speed encoder
- OLED display
- Buzzer
- Motor driver

The software must remain usable in Demo Mode without any connected hardware.

Optional sensors must not be shown as functioning unless their corresponding data is actually available.

---

# 8. AI and Machine Learning Requirements

## Model objective

Classify road conditions from vibration and motion sensor data.

## Input features

Potential inputs:

- Accelerometer X/Y/Z
- Gyroscope X/Y/Z
- Acceleration RMS
- Peak acceleration
- Vibration variance
- Jerk
- Frequency-domain features
- Vehicle speed, when available

## Initial model

Random Forest classifier using extracted statistical features.

Alternative future models:

- 1D CNN
- TinyML neural network
- Other lightweight embedded classifiers

## Training workflow

1. Collect labelled sensor recordings.
2. Record road condition and vehicle speed.
3. Clean and preprocess data.
4. Segment recordings into fixed-duration windows.
5. Extract features.
6. Train the model.
7. Validate on independent vehicle passes or recording sessions.
8. Measure precision, recall, F1-score, and confusion matrix.
9. Export and version the trained model.
10. Integrate the model into the inference pipeline.

## Inference requirements

The architecture should support two deployment approaches:

**Initial MVP:** ESP32 sends sensor data or extracted features to the backend, which performs inference.

**Advanced version:** A lightweight model runs locally on compatible ESP32 hardware.

Inference must return:

- Predicted class
- Class confidence values, when available
- Model version
- Prediction timestamp
- Inference duration, when measured
- Device identifier
- Data origin

Do not confuse model confidence with pothole depth or severity.

---

# 9. System Architecture

## Proposed technology stack

| Layer | Technology |
|---|---|
| Frontend | React + TypeScript + Vite |
| Styling | Tailwind CSS |
| Charts | Recharts |
| Maps | Leaflet + OpenStreetMap |
| Backend | Node.js + Express + TypeScript |
| Database | MongoDB |
| Real-time communication | Socket.IO |
| Machine-learning training | Python + scikit-learn |
| Inference | Python service initially; embedded inference later |
| API validation | Zod |
| Testing | Vitest, API tests, Postman, hardware integration tests |
| Deployment | Appropriate frontend/backend hosting and managed database |

The final technology stack must be validated against the actual repository before implementation. Existing working technologies should not be replaced without a justified reason.

## Data Flow

ESP32 sensors  
↓  
Sensor data collection  
↓  
Serial / Wi-Fi communication  
↓  
Backend ingestion API  
↓  
Input validation and preprocessing  
↓  
AI inference service  
↓  
Road-condition classification  
↓  
Detection event processing  
↓  
Database storage  
↓  
Real-time frontend update  
↓  
Dashboard, Live Monitoring, Map, Analytics, History and Reports

Demo Mode uses a separate simulated-data provider that follows compatible data structures without pretending to be a physical ESP32.

---

# 10. Backend Requirements

Implement modular backend services.

### Core modules

**Authentication**
- Login/logout when authentication is enabled
- User and role management

**Devices**
- Register devices
- Manage device metadata
- Track connection status

**Telemetry**
- Receive sensor measurements
- Validate timestamps and units
- Retrieve recent data
- Provide real-time updates

**Inference**
- Invoke the selected model
- Return predictions
- Track model versions

**Detections**
- Store road anomaly events
- Query and filter records
- Update review status

**Road Health**
- Aggregate monitored-road observations
- Compute documented health metrics

**Reports**
- Generate aggregated summaries
- Support CSV/PDF export

**Settings**
- Store validated application preferences

### Suggested REST API resources

- `/api/v1/devices`
- `/api/v1/telemetry`
- `/api/v1/detections`
- `/api/v1/models`
- `/api/v1/road-health`
- `/api/v1/reports`
- `/api/v1/settings`
- `/api/v1/dashboard/summary`
- `/health`
- `/ready`

API request and response schemas must be documented before implementation.

Real-time events may use Socket.IO for device status, sensor updates, classifications and detection notifications.

---

# 11. Database Requirements

The initial data model should include:

### Users
User identity, role and preferences, if accounts are required.

### Devices
Device ID, name, firmware, enabled sensors, connectivity and last-seen timestamp.

### Telemetry
Device ID, timestamp, accelerometer values, gyroscope values, optional speed, GPS status, coordinates and source type.

### Detection Events
Event ID, device ID, timestamp, predicted class, model version, confidence, severity, location, source type and review status.

### AI Models
Model ID, version, supported classes, input features, deployment status and verified evaluation metrics.

### Road Segments
Segment identifier, monitored distance, detection counts, condition statistics and health score when available.

### Settings
User or system preferences and authorized device configurations.

### Reports
Report metadata, generation date, filters and export information.

Use appropriate indexes for device IDs, timestamps, severity and location.

Store raw high-frequency telemetry selectively or with a defined retention period to avoid unnecessary database growth.

---

# 12. Security and Reliability

Requirements:

- HTTPS in deployed environments.
- Secure handling of device and user credentials.
- No hardcoded API keys or secrets.
- Server-side validation.
- API rate limiting.
- Role-based access where appropriate.
- Protected administrative operations.
- Safe database access.
- No sensitive values in logs.
- Confirmations before destructive actions.
- Structured error handling.
- Health and readiness endpoints.
- Dependency vulnerability checks.
- No fabricated hardware status.

Hardware, networking and ML failures must not crash the entire application.

A disconnected sensor, missing GPS fix or unavailable AI model must result in a clear and recoverable UI state.

---

# 13. Non-Functional Requirements

### Performance

- The Dashboard should load efficiently and avoid unnecessary data requests.
- Sensor charts should update smoothly without excessive re-rendering.
- Large detection histories must use pagination.
- Map markers should be clustered where necessary.
- High-frequency telemetry should be downsampled or summarized for visualization.
- Performance targets must be benchmarked using the actual deployment environment.

### Responsiveness

Support desktop, tablet and mobile layouts.

### Accessibility

Use semantic interfaces, accessible charts, keyboard controls, clear labels and sufficient color contrast.

### Maintainability

Use reusable UI components, modular backend services, documented APIs, strict TypeScript where applicable and automated tests.

### Observability

Record useful application errors, device connectivity failures and inference errors without exposing secrets.

---

# 14. MVP Scope vs Future Scope

## MVP — Required

- Functional nine-page application navigation
- Demo Mode
- Compact Dashboard
- Live Monitoring
- ESP32 sensor ingestion
- Basic trained road-condition classifier
- Detection history
- Device connection status
- Map support for events with valid GPS coordinates
- Core AI performance reporting
- Basic road health summary
- Settings
- Fundamental security and validation

## Phase 2 — Advanced

- On-device TinyML inference
- Multiple physical ESP32 devices
- Advanced road-condition analytics
- GPS route visualization
- Automated report generation
- Rich calibration tools
- More extensive user permissions
- Optimized telemetry storage
- Device fleet monitoring

## Future / Research Scope

- Camera-based forward pothole detection
- Multi-vehicle confirmation of road hazards
- Advanced road-damage severity estimation
- Predictive road-maintenance analysis
- Public road-condition reporting
- Mobile companion application

Do not implement future features until the MVP is functional and validated.

---

# 15. Development Phases

## Phase 0 — Project Analysis and Planning

- Analyze the provided Full-Stack Blueprint PDF.
- Inspect the existing RoadPilot repository.
- Review current frontend designs.
- Identify existing technologies.
- Identify completed and missing functionality.
- Map the requirements to existing code.
- Propose architecture changes.
- Present a prioritized implementation plan.

**Deliverable:** Approved technical plan. No code changes.

## Phase 1 — Frontend Foundation

- Implement the design system.
- Set up reusable components.
- Establish sidebar navigation.
- Implement responsive layouts.
- Create data contracts and UI states.

## Phase 2 — Frontend Screens

Implement the nine screens one at a time using realistic, clearly labelled demo data.

## Phase 3 — Backend and Database

- Set up backend architecture.
- Implement data schemas.
- Build API endpoints.
- Add validation and error handling.
- Connect frontend to backend.

## Phase 4 — ESP32 Integration

- Connect MPU6050.
- Collect sensor measurements.
- Implement serial/Wi-Fi telemetry transport.
- Validate and store incoming data.
- Display live sensor charts.
- Handle disconnected and invalid readings.

## Phase 5 — AI Model Development

- Collect training data.
- Train and evaluate classification model.
- Implement the inference service.
- Connect model predictions to detections.
- Store model versions and actual performance metrics.

## Phase 6 — Real-Time Integration

- Stream telemetry to the frontend.
- Update alerts and detection history.
- Integrate GPS event mapping.
- Update analytics and road health aggregates.

## Phase 7 — Testing

- Component tests
- API tests
- Database integration tests
- AI evaluation tests
- Sensor integration tests
- Connectivity failure tests
- Responsive UI tests
- Security review
- Performance review

## Phase 8 — Deployment and Documentation

- Prepare environment configuration.
- Deploy application services.
- Configure database access.
- Document installation and setup.
- Document APIs and model limitations.
- Prepare exhibition demonstration instructions.

---

# 16. Final MVP Acceptance Criteria

The MVP is ready for exhibition when:

1. Every required page renders and navigation works.
2. Dashboard metrics reflect the selected data source.
3. Demo Mode works without ESP32 hardware.
4. Live Mode reads actual MPU6050 telemetry from the ESP32.
5. Sensor graphs show correct units and timestamps.
6. A trained ML model produces road-condition classifications.
7. Model evaluation results come from an independently held-out test set.
8. Detection events are stored and displayed in history.
9. GPS events appear on the map only when valid coordinates exist.
10. Offline and error conditions are handled appropriately.
11. Settings and filters function.
12. The website remains usable on different screen sizes.
13. Sensitive settings and administrative operations are protected.
14. Simulated data is clearly distinguished from real data.
15. The application can be demonstrated repeatedly without unexpected failures.

---

# 17. Instructions for the AI Development Assistant

This document defines the product's intended behavior and functional scope.

Before implementing any feature:

1. Read the PRD and attached development blueprint.
2. Inspect the existing codebase.
3. Identify relevant files, dependencies and data structures.
4. Determine which requirements are already implemented.
5. Identify missing or incompatible requirements.
6. Recommend changes and explain why they are necessary.
7. Present the implementation sequence and testing approach.

**Do not immediately rewrite the project or install dependencies.**

First provide:

- Current project assessment
- Requirement coverage
- Missing features
- Technical architecture proposal
- File-by-file modification plan
- Dependencies and risks
- Implementation phases
- Testing strategy

**Wait for explicit user approval before making changes.**

After approval, implement one phase at a time and verify existing functionality has not regressed.

Preserve the RoadPilot brand, existing working code, and approved UI designs unless a change is specifically justified and approved.

---

**End of Product Requirements Document — RoadPilot v1.0**