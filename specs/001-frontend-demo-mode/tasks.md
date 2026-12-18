# Actionable Tasks: Frontend Foundation & Demo Mode (Release 1)

**Feature:** `001-frontend-demo-mode`  
**Status:** In Progress / Executing  

---

## Phase 1: Quality Audit & Spec Kit Consistency Check

- [x] T01: Establish `.specify/memory/constitution.md` with non-negotiable governance principles.
- [x] T02: Generate `specs/001-frontend-demo-mode/spec.md` and `plan.md`.
- [x] T03: Verify logo assets (`logo-blue.png`, `app-icon.png`, `favicon.png`) are preserved and unaltered.
- [x] T04: Verify Live Monitoring header fix (unified action group, no chopped badges, high-contrast oscilloscope canvases).

---

## Phase 2: Screen Convergence & Interactive Enhancements

- [x] T05: **Pothole Map Polish (`PotholeMap.tsx`):**
  - Add interactive hazard selection drawer displaying hazard details (hazard ID, class, observation count, mean impact intensity, coordinates, first/last seen timestamps).
  - Add cluster overview card with hazard class counts.
  - Add quick zoom/center corridor controls.
- [x] T06: **Detection History Actions (`DetectionHistory.tsx`):**
  - Ensure "Mark Verified" and "Mark False Positive" actions update local state and display visual confirmation badges.
  - Add search and class filter responsiveness.
- [x] T07: **Settings State Persistence (`Settings.tsx`):**
  - Wire threshold adjustments and unit preference changes with immediate toast feedback.
  - Verify "Reset Demo Data" completely restores initial exhibition data in `DemoTelemetryContext`.

---

## Phase 3: Final Build & End-to-End Verification

- [x] T08: Execute `npm run build` with strict TypeScript check (0 errors required).
- [x] T09: Execute automated route audit on preview server (HTTP 200 on all 9 screens).
- [x] T10: Prepare completion summary and deliver final verified report.
