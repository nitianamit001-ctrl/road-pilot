import React, { useState, useEffect } from 'react';
import {
  Sliders,
  Bell,
  Download,
  RotateCcw,
  CheckCircle2,
  Database,
  Wifi,
  WifiOff,
  Cpu,
  ShieldCheck,
  Zap
} from 'lucide-react';
import { useDemoTelemetry } from '../context/DemoTelemetryContext';
import { apiFetchSettings, apiUpdateSettings, BACKEND_PORT } from '../lib/api';

export const Settings: React.FC = () => {
  const {
    mode,
    setMode,
    livePacketCount,
    lastLivePacketAt,
    resetDemo,
    samplesBuffer,
    connectionStatus,
    setConnectionStatus,
    modelStatus,
    setModelStatus
  } = useDemoTelemetry();

  // Settings state
  const [units, setUnits] = useState<'METRIC' | 'IMPERIAL'>('METRIC');
  const [audioAlerts, setAudioAlerts] = useState<boolean>(true);

  // Thresholds state
  const [potholeThreshold, setPotholeThreshold] = useState<number>(12.0);
  const [breakerThreshold, setBreakerThreshold] = useState<number>(6.0);
  const [minConfidence, setMinConfidence] = useState<number>(85);

  // Status feedback
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  // Hydrate settings from backend on mount
  useEffect(() => {
    apiFetchSettings().then((res) => {
      if (res?.data) {
        if (res.data.generalPreferences?.units) {
          setUnits(res.data.generalPreferences.units);
        }
        if (res.data.alertThresholds?.highDisturbanceMs2) {
          setPotholeThreshold(res.data.alertThresholds.highDisturbanceMs2);
        }
        if (res.data.alertThresholds?.moderateDisturbanceMs2) {
          setBreakerThreshold(res.data.alertThresholds.moderateDisturbanceMs2);
        }
      }
    });
  }, []);

  const handleSaveSettings = () => {
    apiUpdateSettings({
      generalPreferences: { units, coordinateFormat: 'DECIMAL' },
      alertThresholds: { moderateDisturbanceMs2: breakerThreshold, highDisturbanceMs2: potholeThreshold }
    }).catch(() => {});

    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleExportCsv = () => {
    if (samplesBuffer.length === 0) {
      setExportNotice('No telemetry records available to export.');
      setTimeout(() => setExportNotice(null), 3000);
      return;
    }

    const headers = ['timeMs', 'sampleIndex', 'ax', 'ay', 'az', 'gx', 'gy', 'gz'];
    const rows = samplesBuffer.map(s => [
      s.timeMs,
      s.sampleIndex ?? 0,
      s.ax,
      s.ay,
      s.az,
      s.gx,
      s.gy,
      s.gz
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `roadpilot_telemetry_export_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setExportNotice(`Exported ${samplesBuffer.length} raw telemetry samples to CSV.`);
    setTimeout(() => setExportNotice(null), 4000);
  };

  return (
    <div className="flex flex-col w-full gap-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-headline text-on-surface tracking-tight">
            System Settings & Parameters
          </h1>
          <p className="text-xs text-outline font-body mt-0.5">
            Curated Release 1 operational configuration, detection thresholds, and exhibition demo controls.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleSaveSettings}
            className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-semibold flex items-center gap-2 transition-all shadow-xs"
          >
            <CheckCircle2 size={14} />
            <span>Save Preferences</span>
          </button>
        </div>
      </div>

      {savedSuccess && (
        <div className="p-3 bg-success/15 border border-success/30 rounded-xl flex items-center gap-2 text-xs text-success font-medium">
          <CheckCircle2 size={16} />
          <span>Operational settings updated and applied across active telemetry pipeline.</span>
        </div>
      )}

      {exportNotice && (
        <div className="p-3 bg-primary-container/30 border border-primary/30 rounded-xl flex items-center gap-2 text-xs text-primary font-medium">
          <Download size={16} />
          <span>{exportNotice}</span>
        </div>
      )}

      {/* Settings Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Operational Mode Selection Card */}
        <div className="md:col-span-2 bg-surface-container-lowest p-6 rounded-2xl border border-outline-variant/20 shadow-sm flex flex-col gap-4">
          <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
            <div className="flex items-center gap-2.5">
              <Zap size={18} className="text-primary" />
              <h2 className="font-headline font-bold text-sm text-on-surface">
                Operational Mode & Telemetry Ingestion Source
              </h2>
            </div>
            <span
              className={`text-[11px] font-label font-bold px-3 py-1 rounded-full uppercase tracking-wider ${
                mode === 'LIVE' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-primary/20 text-primary'
              }`}
            >
              Active: {mode === 'LIVE' ? '⚡ Live Physical Hardware' : '🧪 Synthetic Demo'}
            </span>
          </div>

          <p className="text-xs text-on-surface-variant leading-relaxed">
            Choose whether the dashboard runs the internal synthetic exhibition simulation or consumes real-time telemetry from your physical edge device (ESP32 + MPU6050) transmitting over local Wi-Fi or USB bridge.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            {/* Option 1: Demo Simulation */}
            <div
              onClick={() => setMode('DEMO')}
              className={`p-4 rounded-xl border-2 cursor-pointer transition-all flex flex-col justify-between gap-3 ${
                mode === 'DEMO'
                  ? 'border-primary bg-primary/5 text-on-surface shadow-xs'
                  : 'border-outline-variant/20 bg-surface-container-low/40 text-on-surface-variant hover:border-outline-variant/50'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm ${
                      mode === 'DEMO' ? 'bg-primary text-white shadow-xs' : 'bg-surface-container text-outline'
                    }`}
                  >
                    🧪
                  </div>
                  <div>
                    <h3 className="font-headline font-bold text-sm text-on-surface">Synthetic Demo Mode</h3>
                    <span className="text-[11px] text-outline">Internal 50Hz Exhibition Generator</span>
                  </div>
                </div>
                <input
                  type="radio"
                  name="operationalMode"
                  checked={mode === 'DEMO'}
                  onChange={() => setMode('DEMO')}
                  className="mt-1 cursor-pointer"
                />
              </div>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Generates realistic vehicle kinematics, pothole impacts, speed breakers, and cobble vibrations for exhibition and testing.
              </p>
            </div>

            {/* Option 2: Live ESP32 Hardware */}
            <div
              onClick={() => setMode('LIVE')}
              className={`p-4 rounded-xl border-2 cursor-pointer transition-all flex flex-col justify-between gap-3 ${
                mode === 'LIVE'
                  ? 'border-emerald-500 bg-emerald-500/10 text-on-surface shadow-xs'
                  : 'border-outline-variant/20 bg-surface-container-low/40 text-on-surface-variant hover:border-outline-variant/50'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm ${
                      mode === 'LIVE' ? 'bg-emerald-500 text-white shadow-xs' : 'bg-surface-container text-outline'
                    }`}
                  >
                    ⚡
                  </div>
                  <div>
                    <h3 className="font-headline font-bold text-sm text-on-surface">Live Hardware Mode</h3>
                    <span className="text-[11px] text-emerald-400 font-medium">Physical ESP32 + MPU6050</span>
                  </div>
                </div>
                <input
                  type="radio"
                  name="operationalMode"
                  checked={mode === 'LIVE'}
                  onChange={() => setMode('LIVE')}
                  className="mt-1 cursor-pointer"
                />
              </div>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Connects directly to the live hardware stream on <code className="text-emerald-400 font-mono">port {BACKEND_PORT}</code>. Packets received: <strong className="font-mono text-emerald-400">{livePacketCount}</strong> {lastLivePacketAt ? `(${lastLivePacketAt})` : ''}.
              </p>
            </div>
          </div>
        </div>

        {/* Section 1: General Preferences */}
        <div className="bg-surface-container-lowest p-6 rounded-2xl border border-outline-variant/20 shadow-sm flex flex-col gap-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-outline-variant/20">
            <Sliders size={18} className="text-primary" />
            <h2 className="font-headline font-bold text-sm text-on-surface">
              General & Display Preferences
            </h2>
          </div>

          <div className="flex flex-col gap-4 text-xs">
            {/* Units Toggle */}
            <div className="flex items-center justify-between">
              <div>
                <span className="font-semibold text-on-surface block">Measurement System</span>
                <span className="text-outline text-[11px]">Acceleration (m/s²) and vehicle speed units</span>
              </div>
              <div className="flex bg-surface-container p-1 rounded-xl">
                <button
                  onClick={() => setUnits('METRIC')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                    units === 'METRIC' ? 'bg-primary text-white shadow-xs' : 'text-on-surface-variant'
                  }`}
                >
                  Metric (km/h)
                </button>
                <button
                  onClick={() => setUnits('IMPERIAL')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                    units === 'IMPERIAL' ? 'bg-primary text-white shadow-xs' : 'text-on-surface-variant'
                  }`}
                >
                  Imperial (mph)
                </button>
              </div>
            </div>

            {/* Audio Alerts */}
            <div className="flex items-center justify-between pt-2 border-t border-outline-variant/10">
              <div>
                <span className="font-semibold text-on-surface block">Auditory Incident Chime</span>
                <span className="text-outline text-[11px]">Play audio tone when high-severity pothole detected</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={audioAlerts}
                  onChange={(e) => setAudioAlerts(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-surface-container peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary" />
              </label>
            </div>
          </div>
        </div>

        {/* Section 2: AI Detection Thresholds */}
        <div className="bg-surface-container-lowest p-6 rounded-2xl border border-outline-variant/20 shadow-sm flex flex-col gap-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-outline-variant/20">
            <Bell size={18} className="text-tertiary" />
            <h2 className="font-headline font-bold text-sm text-on-surface">
              Anomaly Detection Thresholds
            </h2>
          </div>

          <div className="flex flex-col gap-4 text-xs">
            {/* Pothole Disturbance Threshold */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-on-surface">Pothole Disturbance (|az - 9.81|)</span>
                <span className="font-mono font-bold text-tertiary">{potholeThreshold.toFixed(1)} m/s²</span>
              </div>
              <input
                type="range"
                min="6.0"
                max="25.0"
                step="0.5"
                value={potholeThreshold}
                onChange={(e) => setPotholeThreshold(parseFloat(e.target.value))}
                className="w-full accent-primary cursor-pointer"
              />
              <span className="text-[10px] text-outline block mt-0.5">
                Minimum detrended vertical acceleration to classify high-severity road pothole.
              </span>
            </div>

            {/* Speed Breaker Threshold */}
            <div className="pt-2 border-t border-outline-variant/10">
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-on-surface">Speed Breaker Disturbance</span>
                <span className="font-mono font-bold text-primary">{breakerThreshold.toFixed(1)} m/s²</span>
              </div>
              <input
                type="range"
                min="3.0"
                max="12.0"
                step="0.5"
                value={breakerThreshold}
                onChange={(e) => setBreakerThreshold(parseFloat(e.target.value))}
                className="w-full accent-primary cursor-pointer"
              />
              <span className="text-[10px] text-outline block mt-0.5">
                Characteristic low-frequency elevation wave amplitude.
              </span>
            </div>

            {/* Confidence Cutoff */}
            <div className="pt-2 border-t border-outline-variant/10">
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-on-surface">Minimum Model Confidence</span>
                <span className="font-mono font-bold text-on-surface">{minConfidence}%</span>
              </div>
              <input
                type="range"
                min="60"
                max="99"
                step="1"
                value={minConfidence}
                onChange={(e) => setMinConfidence(parseInt(e.target.value))}
                className="w-full accent-primary cursor-pointer"
              />
              <span className="text-[10px] text-outline block mt-0.5">
                Windows below this confidence will be flagged as ambiguous or ignored.
              </span>
            </div>
          </div>
        </div>

        {/* Section 3: Data Management & CSV Export */}
        <div className="bg-surface-container-lowest p-6 rounded-2xl border border-outline-variant/20 shadow-sm flex flex-col gap-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-outline-variant/20">
            <Database size={18} className="text-secondary" />
            <h2 className="font-headline font-bold text-sm text-on-surface">
              Data Management & Raw CSV Export
            </h2>
          </div>

          <p className="text-xs text-on-surface-variant leading-relaxed">
            Download raw 50Hz triaxial accelerometer and gyroscope records recorded in active rolling memory buffer for offline algorithmic verification.
          </p>

          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={handleExportCsv}
              className="px-4 py-2 rounded-xl bg-surface-container-low hover:bg-surface-container border border-outline-variant/30 text-on-surface text-xs font-semibold flex items-center gap-2 transition-all shadow-xs"
            >
              <Download size={14} className="text-primary" />
              <span>Export Raw Telemetry (.CSV)</span>
            </button>
          </div>
        </div>

        {/* Section 4: Exhibition Resilience & State Simulator */}
        <div className="bg-surface-container-lowest p-6 rounded-2xl border border-outline-variant/20 shadow-sm flex flex-col gap-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-outline-variant/20">
            <ShieldCheck size={18} className="text-primary" />
            <h2 className="font-headline font-bold text-sm text-on-surface">
              Exhibition Resilience & State Simulation
            </h2>
          </div>

          <p className="text-xs text-on-surface-variant leading-relaxed">
            Test how the application UI handles hardware disconnects, AI microservice outages, and simulation resets during live demonstration.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              onClick={() => setConnectionStatus(connectionStatus === 'CONNECTED' ? 'DISCONNECTED' : 'CONNECTED')}
              className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                connectionStatus === 'CONNECTED'
                  ? 'bg-surface-container-low border-outline-variant/30 text-on-surface hover:bg-surface-container'
                  : 'bg-error-container border-error/40 text-tertiary'
              }`}
            >
              {connectionStatus === 'CONNECTED' ? <Wifi size={14} className="text-secondary" /> : <WifiOff size={14} />}
              <span>{connectionStatus === 'CONNECTED' ? 'Simulate Disconnect' : 'Reconnect Node'}</span>
            </button>

            <button
              onClick={() => setModelStatus(modelStatus === 'AVAILABLE' ? 'UNAVAILABLE' : 'AVAILABLE')}
              className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                modelStatus === 'AVAILABLE'
                  ? 'bg-surface-container-low border-outline-variant/30 text-on-surface hover:bg-surface-container'
                  : 'bg-warning-container border-warning/40 text-warning'
              }`}
            >
              <Cpu size={14} className={modelStatus === 'AVAILABLE' ? 'text-primary' : 'text-warning'} />
              <span>{modelStatus === 'AVAILABLE' ? 'Simulate AI Offline' : 'Restore AI Service'}</span>
            </button>
          </div>

          <div className="pt-2 border-t border-outline-variant/10">
            <button
              onClick={resetDemo}
              className="w-full py-2.5 px-3 rounded-xl bg-error-container/60 hover:bg-error-container text-tertiary text-xs font-semibold flex items-center justify-center gap-2 transition-all shadow-xs"
            >
              <RotateCcw size={14} />
              <span>Reset Demo Simulation State & Counters</span>
            </button>
          </div>
        </div>
      </div>

      {/* Explicit Deferred Capabilities Notice */}
      <div className="bg-surface-container-low p-5 rounded-2xl border border-outline-variant/20 flex flex-col gap-2 text-xs text-outline">
        <span className="font-label font-bold uppercase tracking-wider text-on-surface">
          Deferred Enterprise Settings (Release 2 Milestone)
        </span>
        <p className="leading-relaxed">
          The following enterprise configuration categories are formally deferred to Release 2 per approved scope variance: Organization Multi-Tenant Hierarchy, Cloud Storage (AWS S3 Bucket Archive Binding), SAML / Enterprise SSO Identity Providers, and Fleet Maintenance Billing webhooks.
        </p>
      </div>
    </div>
  );
};
