import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ShieldAlert,
  Cpu,
  ArrowUpRight,
  Activity,
  WifiOff,
  CheckCircle2
} from 'lucide-react';
import { useDemoTelemetry } from '../context/DemoTelemetryContext';
import { InteractiveTiltCard } from '../components/ui/InteractiveTiltCard';

export const Dashboard: React.FC = () => {
  const { mode, setMode, kpis, currentGps, activeObservations, connectionStatus, setConnectionStatus } = useDemoTelemetry();

  return (
    <div className="flex flex-col w-full gap-6 max-w-7xl mx-auto">
      {/* 1. Dashboard Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <img
            src="/app-icon.png"
            alt="RoadPilot Icon"
            className="w-11 h-11 rounded-xl object-contain shadow-xs shrink-0"
          />
          <div className="flex flex-col">
            <h1 className="text-2xl font-bold font-headline text-on-surface tracking-tight">
              RoadPilot Dashboard
            </h1>
            <p className="text-xs text-outline font-body mt-0.5">
              Real-time road hazard surveillance and edge telemetry overview.
            </p>
          </div>
        </div>

        {/* Operational Controls */}
        <div className="flex items-center flex-wrap gap-2.5">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-container-lowest shadow-xs border border-outline-variant/30">
            {connectionStatus === 'CONNECTED' ? (
              <>
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-secondary" />
                </span>
                <span className="text-xs font-medium text-on-surface font-headline">Telemetry Active</span>
              </>
            ) : (
              <>
                <span className="h-2 w-2 rounded-full bg-error" />
                <span className="text-xs font-medium text-error font-headline">Node Offline</span>
              </>
            )}
          </div>

          <button
            onClick={() => setMode(mode === 'DEMO' ? 'LIVE' : 'DEMO')}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-label font-bold uppercase tracking-wider transition-all cursor-pointer border ${
              mode === 'LIVE'
                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40 hover:bg-emerald-500/25'
                : 'bg-primary/10 text-primary border-primary/20 hover:bg-primary/20'
            }`}
            title="Click to toggle between Demo Simulation and Live Physical ESP32 Hardware mode"
          >
            {mode === 'LIVE' ? '⚡ LIVE HARDWARE' : '🧪 DEMO MODE'}
          </button>

          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-lowest text-xs text-on-surface-variant font-body shadow-xs border border-outline-variant/30">
            <span>Speed:</span>
            <span className="font-semibold text-on-surface">
              {currentGps.speedKmh ? `${currentGps.speedKmh} km/h` : '0.0 km/h'}
            </span>
            {mode === 'LIVE' && (
              <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/30 border border-emerald-500/20 px-1 rounded">
                100 RPM
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 2. Disconnected Banner if node is offline */}
      {connectionStatus === 'DISCONNECTED' && (
        <div className="p-4 bg-error-container/60 border border-error/30 rounded-xl flex items-center justify-between text-xs text-on-error-container">
          <div className="flex items-center gap-2.5">
            <WifiOff size={18} className="text-error" />
            <span>
              ESP32 Telemetry Node offline. Retaining cached exhibition hazard totals and historical detection records.
            </span>
          </div>
          <button
            onClick={() => setConnectionStatus('CONNECTED')}
            className="px-3 py-1 bg-error text-white font-semibold rounded-lg hover:bg-error/90 shadow-xs"
          >
            Reconnect
          </button>
        </div>
      )}

      {/* 3. Four PRD KPI Cards with 3D Tilt Physics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Potholes Detected */}
        <InteractiveTiltCard maxTilt={8} scale={1.04}>
          <Link
            to="/pothole-map"
            className="group relative overflow-hidden bg-surface-container-lowest p-5 rounded-2xl shadow-sm border border-outline-variant/20 hover:border-primary/40 hover:shadow-xl transition-shadow flex flex-col justify-between h-full transform-style-3d"
          >
            <div className="flex items-start justify-between" style={{ transform: "translateZ(24px)" }}>
              <div className="flex flex-col">
                <span className="text-[11px] font-label font-semibold uppercase tracking-wider text-outline">
                  Potholes Detected
                </span>
                <div className="flex items-baseline gap-2 mt-1.5">
                  <span className="text-2xl font-bold font-headline text-on-surface tracking-tight tabular-nums">
                    {kpis.potholesDetected.toLocaleString()}
                  </span>
                  <span className="text-[11px] font-medium text-tertiary-container font-headline bg-error-container/60 px-1.5 py-0.5 rounded tabular-nums">
                    +{kpis.potholesChangePct}%
                  </span>
                </div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-surface-container-low flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-white transition-colors shadow-xs">
                <AlertTriangle size={18} />
              </div>
            </div>
            <div className="mt-4 pt-2.5 flex items-center justify-between border-t border-outline-variant/10 text-xs" style={{ transform: "translateZ(16px)" }}>
              <span className="text-tertiary font-medium">{kpis.criticalPotholesCount} critical impacts</span>
              <span className="font-label font-medium text-primary group-hover:translate-x-0.5 transition-transform flex items-center gap-0.5">
                Map view <ArrowUpRight size={13} />
              </span>
            </div>
          </Link>
        </InteractiveTiltCard>

        {/* KPI 2: Road Health Score */}
        <InteractiveTiltCard maxTilt={8} scale={1.04}>
          <div className="group relative overflow-hidden bg-surface-container-lowest p-5 rounded-2xl shadow-sm border border-outline-variant/20 hover:shadow-xl transition-shadow flex flex-col justify-between h-full transform-style-3d cursor-default">
            <div className="flex items-start justify-between" style={{ transform: "translateZ(24px)" }}>
              <div className="flex flex-col">
                <span className="text-[11px] font-label font-semibold uppercase tracking-wider text-outline">
                  Road Health Score
                </span>
                <div className="flex items-baseline gap-2 mt-1.5">
                  <span className="text-lg font-semibold font-headline text-outline tracking-tight">
                    -- / 100
                  </span>
                </div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-surface-container-low flex items-center justify-center text-outline shadow-xs">
                <Activity size={18} />
              </div>
            </div>
            <div className="mt-4 pt-2.5 flex items-center justify-between border-t border-outline-variant/10 text-xs" style={{ transform: "translateZ(16px)" }}>
              <span className="px-2 py-0.5 rounded text-[11px] font-label font-medium bg-surface-container text-outline">
                Not available in Release 1
              </span>
            </div>
          </div>
        </InteractiveTiltCard>

        {/* KPI 3: Active ESP32 Devices */}
        <InteractiveTiltCard maxTilt={8} scale={1.04}>
          <Link
            to="/devices"
            className="group relative overflow-hidden bg-surface-container-lowest p-5 rounded-2xl shadow-sm border border-outline-variant/20 hover:border-secondary/40 hover:shadow-xl transition-shadow flex flex-col justify-between h-full transform-style-3d"
          >
            <div className="flex items-start justify-between" style={{ transform: "translateZ(24px)" }}>
              <div className="flex flex-col">
                <span className="text-[11px] font-label font-semibold uppercase tracking-wider text-outline">
                  Active ESP32 Devices
                </span>
                <div className="flex items-baseline gap-2 mt-1.5">
                  <span className="text-2xl font-bold font-headline text-on-surface tracking-tight tabular-nums">
                    {connectionStatus === 'CONNECTED' ? kpis.activeDevicesCount : 0}
                  </span>
                  <span className="text-xs text-outline font-normal">
                    / {kpis.totalRegisteredDevices} registered
                  </span>
                </div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-surface-container-low flex items-center justify-center text-secondary group-hover:bg-secondary group-hover:text-white transition-colors shadow-xs">
                <Cpu size={18} />
              </div>
            </div>
            <div className="mt-4 pt-2.5 flex items-center justify-between border-t border-outline-variant/10 text-xs" style={{ transform: "translateZ(16px)" }}>
              <span className="text-secondary font-medium flex items-center gap-1.5">
                {connectionStatus === 'CONNECTED' ? (
                  <>
                    <span className="h-2 w-2 rounded-full bg-secondary animate-pulse" /> ESP32-01 Online
                  </>
                ) : (
                  <>
                    <span className="h-2 w-2 rounded-full bg-error" /> Unit Offline
                  </>
                )}
              </span>
              <span className="font-label font-medium text-primary group-hover:translate-x-0.5 transition-transform flex items-center gap-0.5">
                Inspect <ArrowUpRight size={13} />
              </span>
            </div>
          </Link>
        </InteractiveTiltCard>

        {/* KPI 4: Critical Alerts */}
        <InteractiveTiltCard maxTilt={8} scale={1.04}>
          <Link
            to="/detection-history"
            className="group relative overflow-hidden bg-surface-container-lowest p-5 rounded-2xl shadow-sm border border-outline-variant/20 hover:border-tertiary-container/40 hover:shadow-xl transition-shadow flex flex-col justify-between h-full transform-style-3d"
          >
            <div className="flex items-start justify-between" style={{ transform: "translateZ(24px)" }}>
              <div className="flex flex-col">
                <span className="text-[11px] font-label font-semibold uppercase tracking-wider text-outline">
                  Critical Alerts
                </span>
                <div className="flex items-baseline gap-2 mt-1.5">
                  <span className="text-2xl font-bold font-headline text-tertiary tracking-tight tabular-nums">
                    {kpis.criticalAlertsCount}
                  </span>
                  <span className="text-[11px] font-medium text-tertiary-container font-headline bg-error-container/60 px-1.5 py-0.5 rounded tabular-nums">
                    Needs Action
                  </span>
                </div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-error-container/60 flex items-center justify-center text-tertiary group-hover:bg-tertiary group-hover:text-white transition-colors shadow-xs">
                <ShieldAlert size={18} />
              </div>
            </div>
            <div className="mt-4 pt-2.5 flex items-center justify-between border-t border-outline-variant/10 text-xs" style={{ transform: "translateZ(16px)" }}>
              <span className="text-outline font-medium">Unreviewed events</span>
              <span className="font-label font-medium text-tertiary group-hover:translate-x-0.5 transition-transform flex items-center gap-0.5">
                Review history <ArrowUpRight size={13} />
              </span>
            </div>
          </Link>
        </InteractiveTiltCard>
      </div>

      {/* 4. Main Grid: Recent Critical Alerts & Quick Navigation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-2">
        {/* Recent Critical Alerts (PRD max 4 events) */}
        <div className="bg-surface-container-lowest p-6 rounded-2xl shadow-sm border border-outline-variant/20 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <ShieldAlert size={18} className="text-tertiary" />
                <h2 className="font-headline font-bold text-base text-on-surface">Recent Critical Alerts</h2>
              </div>
              <span className="text-xs text-outline font-label uppercase">Max 4 Events</span>
            </div>

            <div className="flex flex-col divide-y divide-outline-variant/15">
              {activeObservations.slice(0, 4).map((obs) => (
                <div key={obs.observationId} className="py-3 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <span className="w-2 h-2 rounded-full bg-tertiary-container shrink-0" />
                    <div className="flex flex-col">
                      <span className="font-semibold text-on-surface font-headline">{obs.predictedClass}</span>
                      <span className="text-outline font-mono text-[11px]">
                        Δaz: {obs.measuredImpactIntensity.peakVerticalAccelDisturbance} m/s²
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-error-container text-on-error-container">
                      HIGH TIER
                    </span>
                    <span className="text-outline tabular-nums">
                      {new Date(obs.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                </div>
              ))}
              {activeObservations.length === 0 && (
                <div className="py-8 text-center text-xs text-outline flex flex-col items-center gap-2">
                  <CheckCircle2 size={24} className="text-emerald-500/80" />
                  <span>
                    {mode === 'LIVE'
                      ? 'Road surface nominal. 0 physical anomalies detected by live ESP32 node.'
                      : 'Road surface nominal. Real-time anomalies will appear here as vehicle progresses.'}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-outline-variant/15 flex items-center justify-between text-xs">
            <span className="text-outline">Severity Tiers: High / Moderate</span>
            <Link to="/detection-history" className="text-primary font-semibold flex items-center gap-1 hover:underline">
              View History <ArrowUpRight size={13} />
            </Link>
          </div>
        </div>

        {/* Quick Navigation & Monitoring Health */}
        <div className="bg-surface-container-lowest p-6 rounded-2xl shadow-sm border border-outline-variant/20 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Activity size={18} className="text-primary" />
                <h2 className="font-headline font-bold text-base text-on-surface">Quick Navigation</h2>
              </div>
              <span className="text-xs text-outline font-label uppercase">Shortcuts</span>
            </div>

            <p className="text-xs text-on-surface-variant mb-4">
              Access real-time telemetry waveforms, spatial map clusters, model analytics, or calibration tools.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <Link
                to="/live-monitoring"
                className="p-3 rounded-xl bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-primary transition-colors flex items-center justify-between border border-outline-variant/20"
              >
                <span>Live Waveforms</span>
                <ArrowUpRight size={14} />
              </Link>
              <Link
                to="/pothole-map"
                className="p-3 rounded-xl bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-primary transition-colors flex items-center justify-between border border-outline-variant/20"
              >
                <span>Pothole Map</span>
                <ArrowUpRight size={14} />
              </Link>
              <Link
                to="/ai-analytics"
                className="p-3 rounded-xl bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-primary transition-colors flex items-center justify-between border border-outline-variant/20"
              >
                <span>AI Performance</span>
                <ArrowUpRight size={14} />
              </Link>
              <Link
                to="/settings"
                className="p-3 rounded-xl bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-primary transition-colors flex items-center justify-between border border-outline-variant/20"
              >
                <span>Settings & Calibration</span>
                <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-outline-variant/15 flex items-center justify-between text-xs text-outline">
            <span>Simulated Rate: 50Hz</span>
            <span>Batch Window: 1.28s (64 samples)</span>
          </div>
        </div>
      </div>
    </div>
  );
};
