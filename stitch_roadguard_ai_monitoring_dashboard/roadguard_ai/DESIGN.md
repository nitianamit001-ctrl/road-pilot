---
name: RoadGuard AI
colors:
  surface: '#f9f9ff'
  surface-dim: '#cfdaf2'
  surface-bright: '#f9f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f0f3ff'
  surface-container: '#e7eeff'
  surface-container-high: '#dee8ff'
  surface-container-highest: '#d8e3fb'
  on-surface: '#111c2d'
  on-surface-variant: '#424656'
  inverse-surface: '#263143'
  inverse-on-surface: '#ecf1ff'
  outline: '#727687'
  outline-variant: '#c2c6d8'
  surface-tint: '#0054d6'
  primary: '#0050cb'
  on-primary: '#ffffff'
  primary-container: '#0066ff'
  on-primary-container: '#f8f7ff'
  inverse-primary: '#b3c5ff'
  secondary: '#006398'
  on-secondary: '#ffffff'
  secondary-container: '#5bb8fe'
  on-secondary-container: '#00476e'
  tertiary: '#b70011'
  on-tertiary: '#ffffff'
  tertiary-container: '#dc2626'
  on-tertiary-container: '#fff6f5'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#dae1ff'
  primary-fixed-dim: '#b3c5ff'
  on-primary-fixed: '#001849'
  on-primary-fixed-variant: '#003fa4'
  secondary-fixed: '#cce5ff'
  secondary-fixed-dim: '#93ccff'
  on-secondary-fixed: '#001d31'
  on-secondary-fixed-variant: '#004b73'
  tertiary-fixed: '#ffdad6'
  tertiary-fixed-dim: '#ffb4ab'
  on-tertiary-fixed: '#410002'
  on-tertiary-fixed-variant: '#93000b'
  background: '#f9f9ff'
  on-background: '#111c2d'
  surface-variant: '#d8e3fb'
typography:
  display-hero:
    fontFamily: Geist
    fontSize: 40px
    fontWeight: '700'
    lineHeight: 48px
    letterSpacing: -0.02em
  display-hero-mobile:
    fontFamily: Geist
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 36px
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Geist
    fontSize: 30px
    fontWeight: '600'
    lineHeight: 38px
    letterSpacing: -0.015em
  headline-lg-mobile:
    fontFamily: Geist
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Geist
    fontSize: 22px
    fontWeight: '600'
    lineHeight: 30px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Geist
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 26px
  metric-value-lg:
    fontFamily: Geist
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 38px
    letterSpacing: -0.02em
  metric-value-md:
    fontFamily: Geist
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 30px
    letterSpacing: -0.01em
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 18px
  label-caps:
    fontFamily: Geist
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.06em
  label-md:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '500'
    lineHeight: 18px
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 16px
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-lg: 1.5rem
  margin: 1rem
  margin-md: 1.5rem
  margin-lg: 2rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 0.875rem
  space-lg: 1.25rem
  space-xl: 2rem
---

## Brand & Style

This design system establishes an ultra-clean, mission-critical telemetry cockpit tuned specifically for high-acuity computer vision, road safety intelligence, and fleet operations. The aesthetic marries high-performance technical precision with an open, airy enterprise light canvas. 

Visual characteristics balance high-contrast dark typography against pristine cool-tinted surfaces (`#F4F8FF`, `#FFFFFF`, `#E8EEF8`), eliminating eye fatigue during prolonged operational monitoring. Telemetry accents—electric blues, hazard crimsons, cautionary ambers, and operational emeralds—are calibrated with surgical luminance contrast against bright backgrounds to ensure instant perceptual triage.

The visual style is **Modern Technical Precision**:
- Razor-sharp 1px structural framing with low-contrast borders.
- Tonal layering combined with ambient micro-diffusion rather than heavy drop shadows.
- Spatial breathing room to prevent telemetry dashboard density from feeling overwhelming.
- High-density tabular readouts paired with monospaced data fidelity.

## Colors

The palette employs a deliberate hierarchy designed for fast optical scanning under direct ambient illumination:

### Canvas & Surfaces
- **Base Canvas (`#F4F8FF`):** A soft, cool atmospheric tint providing depth behind primary modules.
- **Card & Component Surface (`#FFFFFF`):** Pure light emitter for telemetry readouts, graphs, and live camera feed wrappers.
- **Sub-surface / Structural Wells (`#E8EEF8`):** Inset containers, data table headers, and inactive badge backgrounds.
- **Border Definers (`#E2E8F0` / `#CBD5E1`):** Structural division lines engineered to hold shape without introducing visual noise.

### Typography & Readout Contrast
- **Primary Text (`#070D19`):** Near-black deep navy for critical headlines, high-value metrics, and active states.
- **Secondary Text (`#1E293B`):** Deep slate for data labels, table content, and card section headers.
- **Muted Text (`#475569`):** Balanced neutral for contextual descriptions and axis markings.
- **Subtle / Meta Text (`#64748B`):** Micro timestamps, unit markers, and inactive indicators.

### Telemetry Accents & State Alerts
- **Primary Telemetry Blue (`#0066FF`):** Connected states, active route vectors, and focal action triggers.
- **Telemetry Cyan (`#0284C7` / `#0099DD`):** Sensor telemetry streams, LiDAR ping indicators, and teardown overlays.
- **Hazard Crimson (`#DC2626` / `#E11D48`):** Collision alerts, lane departures, critical camera dropouts.
- **Warning Amber (`#D97706`):** Road obstacles, reduced traction flags, latency spikes.
- **Operational Emerald (`#059669`):** Safe passage clearance, system calibration nominal, GPS lock valid.

## Typography

The typographical engine leverages **Geist** for crisp, geometric headlines, numeric telemetry readouts, and uppercase tracking labels, supported by **Inter** for sustained readability in tables, telemetry logs, and dense narrative reports.

### Typographic Discipline
- **Tabular Numerics:** All dynamic numerical indicators, coordinates, velocity readouts, and latency monitors must activate tabular figures (`font-variant-numeric: tabular-nums`) to prevent horizontal jitter during real-time data streaming.
- **Telemetry Labels:** Metric section overheads utilize `label-caps` in uppercase styling with `letter-spacing: 0.06em` using `#64748B` to distinguish metric categories from live numerical outputs.
- **Hierarchy:** Pure `#070D19` is reserved for large metric digits and primary component headings, while `#1E293B` powers dense body text to maintain optimal reading contrast.

## Layout & Spacing

The layout is built upon an adaptive 12-column fluid grid system optimized for information density without visual crowding.

### Grid & Breakpoints
- **Desktop (>= 1280px):** 12-column grid, `gutter-lg` (24px), `margin-lg` (32px). Dedicated multi-pane operational console supporting simultaneous live video feeds, telemetry graphs, and incident queues.
- **Tablet (768px – 1279px):** 8-column layout, `gutter` (16px), `margin-md` (24px). Live video modules collapse to standard 16:9 aspect ratios above telemetry data stacks.
- **Mobile (< 768px):** 4-column layout, `gutter` (16px), `margin` (16px). Cards collapse into single-column vertical flows with horizontal swipe carousels for high-priority telemetry feeds.

### Spatial Rhythm
Inner-component rhythm strictly follows multiples of 4px. Structural paddings prioritize internal breathing space (`space-lg` inside main dashboard cards) paired with dense data spacing (`space-xs` and `space-sm`) inside tabular rows and badge clusters.

## Elevation & Depth

Visual hierarchy uses tonal surface contrasts paired with low-contrast outlines and micro-diffused ambient shadows. High elevation leaps are avoided to keep telemetry displays clean and planar.

### Surface Tiers
- **Base Canvas Level (Elevation 0):** `#F4F8FF`. Holds root navigation bars and background canvas.
- **Resting Surface Level (Elevation 1):** `#FFFFFF` paired with border `1px solid #E2E8F0` and micro-ambient shadow `0 1px 3px rgba(7, 13, 25, 0.03), 0 1px 2px rgba(7, 13, 25, 0.02)`. Used for all standard telemetry widgets, map cards, and data matrices.
- **Hover / Interactive Level (Elevation 2):** `#FFFFFF` with border `1px solid #CBD5E1` and ambient elevation `0 4px 12px -2px rgba(0, 102, 255, 0.06), 0 2px 6px -1px rgba(7, 13, 25, 0.04)`.
- **Flyout & Critical Overlay (Elevation 3):** `#FFFFFF` with border `1px solid #CBD5E1` and deep-diffused shadow `0 12px 32px -4px rgba(7, 13, 25, 0.08), 0 4px 12px -2px rgba(7, 13, 25, 0.03)`. Used for contextual threat inspector panels and active sensor drill-downs.
- **Telemetry HUD Overlays:** Video feeds and geospatial overlays place crisp semi-translucent cards directly over the media feed using `background: rgba(255, 255, 255, 0.88)`, `backdrop-filter: blur(8px)`, and border `1px solid rgba(255, 255, 255, 0.6)`.

## Shapes

The design system employs a **Soft** geometric shape framework (`roundedness: 1`), conveying structured engineering discipline. 

- **Containers & Dashboard Cards:** `0.5rem` (`rounded-lg`) corner radii create clean frames without organic softness.
- **Buttons, Inputs & Selectors:** `0.25rem` (`rounded-md`) standard radii preserve visual crispness and alignment with neighboring data columns.
- **Telemetry Indicators & Badges:** `0.25rem` for metric pills; alerts with dot indicators use complete circular enclosures (`rounded-full`) exclusively for the dot glyph itself.

## Components

### Buttons
- **Primary:** Solid `#0066FF` fill with pure `#FFFFFF` label text, `0.25rem` corner radius, `8px 16px` padding. Focus ring: `3px` spread of `rgba(0, 102, 255, 0.25)`.
- **Secondary:** Surface `#FFFFFF`, border `1px solid #CBD5E1`, text `#1E293B`. Hover transitions to background `#F4F8FF` and border `#0066FF`.
- **Hazard Action:** Fill `#DC2626`, text `#FFFFFF`. Used strictly for manual emergency stop or trigger overrides.
- **Ghost / Tool Action:** Transparent background, text `#475569`, hover: `#E8EEF8` background with `#070D19` text.

### Telemetry Cards & Metric Panels
- **Container:** Pure `#FFFFFF` surface, `1px solid #E2E8F0` border, `rounded-lg` radius, `space-lg` internal padding.
- **Header:** Features uppercase `label-caps` tracking title in `#64748B`, accompanied by a right-aligned live pulse beacon (`8px` circular node with an outer ambient ping ring).
- **Metric Row:** Large bold metric readout using `metric-value-lg` in `#070D19`, followed by a sub-metric trend chip.

### Telemetry Status Chips & Badges
- **Nominal (Operational):** Background `#E8F8F2`, border `1px solid #A7F3D0`, text `#059669`.
- **Caution (Warning):** Background `#FEF3C7`, border `1px solid #FDE68A`, text `#D97706`.
- **Critical (Hazard):** Background `#FEE2E2`, border `1px solid #FECACA`, text `#DC2626`.
- **Sensor Diagnostic:** Background `#E0F2FE`, border `1px solid #BAE6FD`, text `#0284C7`.
- **Formatting:** `2px 8px` padding, `label-sm` weight, `rounded-md` corners.

### Tables & Real-Time Event Logs
- **Header:** Background `#E8EEF8`, border bottom `1px solid #CBD5E1`, text `label-caps` in `#475569`.
- **Rows:** Alternating transparent and `#FFFFFF` background, standard height `40px` for high scan density, bottom border `1px solid #E2E8F0`.
- **Hover State:** Row background `#F4F8FF`.
- **Active Incident Row:** Left accent border `3px solid #DC2626` with background `rgba(254, 226, 226, 0.3)`.

### Form Fields & Inputs
- **Input Container:** Surface `#FFFFFF`, border `1px solid #CBD5E1`, text `#070D19`, placeholder `#64748B`, radius `0.25rem`.
- **Focus State:** Border `#0066FF`, ring `2px solid rgba(0, 102, 255, 0.2)`.
- **Checkboxes & Radios:** `16px` dimension, border `1.5px solid #CBD5E1`, selected background `#0066FF` with white check iconography.

### Specialized Telemetry HUD Elements
- **Live Stream Overlay Wrapper:** Inset within video/sensor viewport with a 1px border `rgba(255, 255, 255, 0.4)` and ambient drop shadow `0 2px 8px rgba(0, 0, 0, 0.12)`.
- **Bounding Box Annotation:** High-visibility bounding frame with `2px solid #0066FF` (detected vehicle) or `2px solid #DC2626` (collision risk), accompanied by micro-tag anchored at top-left corner in solid matching color with white uppercase text.