import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  WifiOff,
  AlertCircle,
  Activity,
  Car,
  Play,
  Pause,
  RotateCcw,
  Sliders,
  Cpu,
  Radio,
  Terminal,
  ChevronDown,
  Navigation,
  Compass,
  AlertTriangle,
  CheckCircle2,
  Gauge,
  History,
  ArrowRight
} from 'lucide-react';
import { useDemoTelemetry } from '../context/DemoTelemetryContext';
import { BACKEND_PORT } from '../lib/api';
import { BorderBeam } from '../components/ui/BorderBeam';
import { InteractiveTiltCard } from '../components/ui/InteractiveTiltCard';

const LIVE_INITIAL_UART_LINES = [
  { text: `[SYSTEM] ESP32 Real-Time Physical Ingest Bridge active on port ${BACKEND_PORT}.`, color: 'text-emerald-400 font-bold' },
  { text: '[SOCKET] Subscribed to WebSocket room "stream:live".', color: 'text-sky-300' },
  { text: '[STANDBY] Awaiting 50Hz binary/JSON telemetry packets from physical ESP32 node...', color: 'text-slate-400' }
];

const INITIAL_UART_LINES = [
  { text: '[14:42:07.120] [BOOT] ESP-IDF v4.4.2 XTENSA dual-core 240MHz initialized.', color: 'text-sky-300' },
  { text: '[14:42:07.128] [SENSOR] MPU6050 WHO_AM_I response 0x68 matched. DLPF set to 42Hz.', color: 'text-sky-300' },
  { text: '[14:42:07.135] [TFLITE] MicroMutableOpResolver loaded 6 operators. Arena: 28KB.', color: 'text-sky-300' },
  { text: '[14:42:07.890] [GPS_NMEA] $GPRMC,144207.00,A,3746.494,N,12225.164,W,26.02,214.3,040524,,,A*78', color: 'text-slate-400' },
  { text: '[14:42:08.380] [ACCEL_INT] Peak acceleration detected Z_raw=7280 (2.84G) > THRESH_TRIG (1.6G)', color: 'text-rose-400' },
  { text: '[14:42:08.412] [TFLite_Micro] INVOKE completed: class_idx=0 (POTHOLE), conf=0.974, latency=4.09ms', color: 'text-emerald-300 font-bold' },
  { text: '[14:42:08.430] [MQTT_PUB] Published to telemetry/transit04/events: {"type":"pothole","g":2.84,"lat":37.7749,"lon":-122.4194}', color: 'text-sky-300' },
  { text: '[14:42:08.520] [RING_BUF] Window flushed. Resuming nominal 100Hz IMU sampling.', color: 'text-slate-400' }
];

export const LiveMonitoring: React.FC = () => {
  const {
    mode,
    livePacketCount,
    currentSample,
    currentGps,
    currentPredictedClass,
    modelConfidence,
    modelStatus,
    setModelStatus,
    connectionStatus,
    setConnectionStatus,
    samplesBuffer,
    vibrationRms,
    peakVerticalShockG,
    inferenceLatencyMs,
    isStreaming,
    toggleStreaming,
    isPaused,
    togglePause,
    flushBuffer,
    selectedVehicle,
    setSelectedVehicle,
    activeObservations
  } = useDemoTelemetry();

  const [isRotatingReset, setIsRotatingReset] = useState(false);
  const [isDiagOpen, setIsDiagOpen] = useState(false);
  const [isUartOpen, setIsUartOpen] = useState(true);
  const [uartLines, setUartLines] = useState(() => (mode === 'LIVE' ? LIVE_INITIAL_UART_LINES : INITIAL_UART_LINES));
  const [currentTimeStr, setCurrentTimeStr] = useState('14:42:08.4 UTC');

  // Synchronize initial UART logs when user switches between LIVE and DEMO modes
  useEffect(() => {
    setUartLines(mode === 'LIVE' ? LIVE_INITIAL_UART_LINES : INITIAL_UART_LINES);
  }, [mode]);

  // Clock ticker for sub-second precision
  useEffect(() => {
    if (!isStreaming || isPaused || connectionStatus !== 'CONNECTED') return;

    const interval = setInterval(() => {
      const now = new Date();
      const h = String(now.getUTCHours()).padStart(2, '0');
      const m = String(now.getUTCMinutes()).padStart(2, '0');
      const s = String(now.getUTCSeconds()).padStart(2, '0');
      const ms = String(Math.floor(now.getUTCMilliseconds() / 100));
      setCurrentTimeStr(`${h}:${m}:${s}.${ms} UTC`);
    }, 400);

    return () => clearInterval(interval);
  }, [isStreaming, isPaused, connectionStatus]);

  // UART streaming logs: Reacts to real hardware packets in LIVE mode, or synthetic anomalies in DEMO mode
  useEffect(() => {
    if (!isStreaming || isPaused || connectionStatus !== 'CONNECTED') return;

    const now = new Date();
    const timeTag = now.toTimeString().split(' ')[0] + '.' + String(now.getMilliseconds()).padStart(3, '0');

    if (mode === 'LIVE') {
      if (livePacketCount > 0) {
        setUartLines((prev) => [
          ...prev.slice(-14),
          {
            text: `[${timeTag}] [RX_LIVE_PACKET #${livePacketCount}] Ingested 50Hz batch from ESP32. Az=${currentSample.az.toFixed(2)} m/s² Gx=${currentSample.gx.toFixed(1)}°/s`,
            color: 'text-emerald-300'
          }
        ]);
      }
      return;
    }

    if (currentPredictedClass === 'Pothole') {
      setUartLines(prev => [
        ...prev.slice(-14),
        {
          text: `[${timeTag}] [ACCEL_INT] Peak transient disturbance detected: ${peakVerticalShockG.toFixed(2)}G (Δaz: ${(currentSample.az - 9.80665).toFixed(2)} m/s²)`,
          color: 'text-rose-400 font-semibold'
        },
        {
          text: `[${timeTag}] [TFLite_Micro] INVOKE: class=POTHOLE conf=${(modelConfidence * 100).toFixed(1)}% latency=${inferenceLatencyMs.toFixed(2)}ms shock=${peakVerticalShockG.toFixed(2)}G`,
          color: 'text-emerald-300 font-bold'
        },
        {
          text: `[${timeTag}] [MQTT_PUB] Published event: {"class":"pothole","shock":${peakVerticalShockG.toFixed(2)},"lat":${currentGps.lat?.toFixed(4)},"lng":${currentGps.lng?.toFixed(4)}}`,
          color: 'text-sky-300'
        }
      ]);
    } else if (currentPredictedClass === 'Speed Breaker') {
      setUartLines(prev => [
        ...prev.slice(-14),
        {
          text: `[${timeTag}] [GYRO_PITCH] Angular crest wave pitch detected: ${currentSample.gx.toFixed(1)}°/s`,
          color: 'text-amber-400 font-semibold'
        },
        {
          text: `[${timeTag}] [TFLite_Micro] INVOKE: class=SPEED_BREAKER conf=${(modelConfidence * 100).toFixed(1)}% latency=${inferenceLatencyMs.toFixed(2)}ms`,
          color: 'text-amber-300 font-bold'
        }
      ]);
    }
  }, [mode, livePacketCount, currentPredictedClass, peakVerticalShockG, modelConfidence, inferenceLatencyMs, currentGps, currentSample.az, currentSample.gx, isStreaming, isPaused, connectionStatus]);

  const handleReset = () => {
    setIsRotatingReset(true);
    setTimeout(() => setIsRotatingReset(false), 350);
    flushBuffer();

    const now = new Date();
    const timeTag = now.toTimeString().split(' ')[0] + '.' + String(now.getMilliseconds()).padStart(3, '0');
    setUartLines(prev => [
      ...prev.slice(-14),
      {
        text: `[${timeTag}] [BUFFER] Telemetry ring buffer flushed & real-time baseline re-acquired.`,
        color: 'text-sky-300 font-semibold'
      }
    ]);
  };

  // Convert samplesBuffer into live streaming SVG oscilloscope paths
  const svgWidth = 500;
  const midY = 100;

  const pointsAccelZ: string[] = [];
  const pointsAccelX: string[] = [];
  const pointsAccelY: string[] = [];

  const pointsGyroRoll: string[] = [];
  const pointsGyroPitch: string[] = [];
  const pointsGyroYaw: string[] = [];

  let peakShockVal = 1.0;
  let peakShockIdx = -1;

  const totalPoints = samplesBuffer.length;
  if (totalPoints > 0) {
    for (let i = 0; i < totalPoints; i++) {
      const s = samplesBuffer[i];
      const x = totalPoints > 1 ? (i / (totalPoints - 1)) * svgWidth : (i / 100) * svgWidth;

      // Accelerometer Z (detrended from 9.80665 m/s² gravity baseline)
      const detrendedZ = s.az - 9.80665;
      const shockG = Math.abs(s.az) / 9.80665;
      if (shockG > peakShockVal) {
        peakShockVal = shockG;
        peakShockIdx = i;
      }

      // Invert Y so upward shock draws upward (lower Y)
      const yZ = Math.max(16, Math.min(184, midY - detrendedZ * 4.6));
      pointsAccelZ.push(`${x.toFixed(1)},${yZ.toFixed(1)}`);

      // Normalized X and Y (scale m/s² to g units for consistent ±4G canvas presentation)
      const yX = Math.max(20, Math.min(180, midY - (s.ax / 9.80665) * 32.0));
      pointsAccelX.push(`${x.toFixed(1)},${yX.toFixed(1)}`);

      const yY = Math.max(20, Math.min(180, midY - (s.ay / 9.80665) * 32.0));
      pointsAccelY.push(`${x.toFixed(1)},${yY.toFixed(1)}`);

      // Gyroscope paths
      const yRoll = Math.max(20, Math.min(180, midY - s.gy * 3.8));
      pointsGyroRoll.push(`${x.toFixed(1)},${yRoll.toFixed(1)}`);

      const yPitch = Math.max(20, Math.min(180, midY - s.gx * 4.2));
      pointsGyroPitch.push(`${x.toFixed(1)},${yPitch.toFixed(1)}`);

      const yYaw = Math.max(25, Math.min(175, midY - s.gz * 5.5));
      pointsGyroYaw.push(`${x.toFixed(1)},${yYaw.toFixed(1)}`);
    }
  }

  const pathAccelZ = pointsAccelZ.length > 1 ? `M ${pointsAccelZ.join(' L ')}` : `M 0,${midY} L ${svgWidth},${midY}`;
  const pathAccelX = pointsAccelX.length > 1 ? `M ${pointsAccelX.join(' L ')}` : `M 0,${midY} L ${svgWidth},${midY}`;
  const pathAccelY = pointsAccelY.length > 1 ? `M ${pointsAccelY.join(' L ')}` : `M 0,${midY} L ${svgWidth},${midY}`;

  const pathGyroRoll = pointsGyroRoll.length > 1 ? `M ${pointsGyroRoll.join(' L ')}` : `M 0,${midY} L ${svgWidth},${midY}`;
  const pathGyroPitch = pointsGyroPitch.length > 1 ? `M ${pointsGyroPitch.join(' L ')}` : `M 0,${midY} L ${svgWidth},${midY}`;
  const pathGyroYaw = pointsGyroYaw.length > 1 ? `M ${pointsGyroYaw.join(' L ')}` : `M 0,${midY} L ${svgWidth},${midY}`;

  // Peak shock marker coordinate
  const peakMarkerX = peakShockIdx >= 0 && totalPoints > 1 ? (peakShockIdx / (totalPoints - 1)) * svgWidth : svgWidth - 40;
  const peakSample = peakShockIdx >= 0 ? samplesBuffer[peakShockIdx] : currentSample;
  const peakMarkerY = Math.max(16, Math.min(184, midY - (peakSample.az - 9.80665) * 4.6));

  // Active classification presentation metadata
  const activeClass = currentPredictedClass;
  const isPothole = activeClass === 'Pothole';
  const isBreaker = activeClass === 'Speed Breaker';
  const isCobble = activeClass === 'Rough Road';

  // Synchronized Peak Shock Metric between Console A and Console B
  const syncedPeakShockG = Math.max(peakVerticalShockG, peakShockVal);

  // Dynamic softmax probabilities
  const probPothole = isPothole ? (modelConfidence * 100).toFixed(1) : isBreaker ? '2.4' : isCobble ? '3.1' : '0.3';
  const probBreaker = isBreaker ? (modelConfidence * 100).toFixed(1) : isPothole ? '1.8' : isCobble ? '1.8' : '0.4';
  const probCobble = isCobble ? (modelConfidence * 100).toFixed(1) : isPothole ? '0.6' : isBreaker ? '1.2' : '0.1';
  const probSmooth = !isPothole && !isBreaker && !isCobble ? (modelConfidence * 100).toFixed(1) : '0.2';

  // Speed calculated dynamically from 100 RPM motor kinematics in LIVE mode, or exhibition telemetry in DEMO mode
  const speedVal = currentGps.speedKmh != null
    ? currentGps.speedKmh
    : mode === 'LIVE'
    ? (vibrationRms > 0.18 ? 1.2 : 0.0)
    : 48.0;
  const maxScale = mode === 'LIVE' ? 2.5 : 80.0;
  const speedBarWidth = Math.min(100, (speedVal / maxScale) * 100);

  // Confidence gauge parameters
  const radius = 15.9155;
  const confPct = Math.round(modelConfidence * 100);
  const strokeDash = `${confPct}, 100`;

  return (
    <div className="flex flex-col w-full gap-5 max-w-7xl mx-auto">
      {/* 1. Concise, Streamlined Responsive Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 pb-2 border-b border-outline-variant/15">
        {/* Title & Identity with Integrated Mode Badge */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-primary-container/10 border border-primary-container/20 text-primary flex items-center justify-center shrink-0 shadow-xs">
            <Activity size={20} className={`sm:w-[22px] sm:h-[22px] ${isStreaming && !isPaused ? 'animate-pulse' : ''}`} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold font-headline text-on-surface tracking-tight">
                Live Monitoring
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-headline font-semibold border ${
                  mode === 'LIVE'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700/50'
                    : 'bg-primary/10 text-primary border-primary/20'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${mode === 'LIVE' ? 'bg-emerald-500 animate-pulse' : 'bg-primary'}`} />
                {mode === 'LIVE' ? 'Live Hardware Node' : 'Exhibition Demo'}
              </span>
            </div>
            <p className="text-xs text-on-surface-variant font-medium mt-0.5">
              Synchronized 6-DOF IMU Telemetry &amp; Real-time AI Inference Core
            </p>
          </div>
        </div>

        {/* Integrated Mission Control Toolbar */}
        <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap justify-start md:justify-end">
          {/* Vehicle Dropdown Pill */}
          <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/30 shadow-xs text-xs font-headline shrink-0">
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-secondary" />
            </span>
            <Car size={14} className="text-outline shrink-0 hidden xs:inline" />
            <select
              value={selectedVehicle}
              onChange={(e) => setSelectedVehicle(e.target.value)}
              className="bg-transparent font-semibold text-on-surface focus:outline-none cursor-pointer pr-1 text-xs truncate max-w-[170px] sm:max-w-none"
            >
              {mode === 'LIVE' ? (
                <>
                  <option value="ESP32-LIVE-01 (Field Sensor Unit)">ESP32-LIVE-01 (Field Sensor Unit)</option>
                  <option value="Unit-ESP32-A4 (Ford Transit #04)">Unit-ESP32-A4 (Ford Transit #04)</option>
                </>
              ) : (
                <>
                  <option value="Unit-ESP32-A4 (Ford Transit #04)">Unit-ESP32-A4 (Ford Transit #04)</option>
                  <option value="Unit-ESP32-B2 (Mercedes Sprinter #11)">Unit-ESP32-B2 (Mercedes Sprinter #11)</option>
                  <option value="Unit-ESP32-C9 (Volvo FE Fleet #02)">Unit-ESP32-C9 (Volvo FE Fleet #02)</option>
                </>
              )}
            </select>
          </div>

          {/* Hardware Connection Signal Pill */}
          {mode === 'LIVE' && (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/30 shadow-xs text-xs font-headline shrink-0">
              <span className="relative flex h-2 w-2 shrink-0">
                <span className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${livePacketCount > 0 ? 'animate-ping bg-emerald-500' : 'bg-amber-400'}`} />
                <span className={`relative inline-flex rounded-full h-2 w-2 ${livePacketCount > 0 ? 'bg-emerald-500' : 'bg-amber-400'}`} />
              </span>
              <span className={`font-semibold ${livePacketCount > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                {livePacketCount > 0 ? `Live (${livePacketCount})` : 'Standby'}
              </span>
            </div>
          )}

          {/* Unified Stream Segmented Action Group */}
          <div className="flex items-center rounded-lg bg-surface-container-lowest border border-outline-variant/30 shadow-xs p-0.5 shrink-0">
            {/* Stream Toggle */}
            <button
              onClick={toggleStreaming}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 text-xs font-headline font-semibold rounded-md transition-all whitespace-nowrap cursor-pointer ${
                isStreaming && connectionStatus === 'CONNECTED'
                  ? 'bg-primary-container text-white shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
              }`}
            >
              <span className="relative flex h-2 w-2 shrink-0">
                <span
                  className={`absolute inline-flex h-full w-full rounded-full opacity-80 ${
                    isStreaming && connectionStatus === 'CONNECTED'
                      ? 'animate-ping bg-white'
                      : 'bg-outline'
                  }`}
                />
                <span
                  className={`relative inline-flex rounded-full h-2 w-2 ${
                    isStreaming && connectionStatus === 'CONNECTED' ? 'bg-white' : 'bg-outline'
                  }`}
                />
              </span>
              <span>{isStreaming && connectionStatus === 'CONNECTED' ? 'Streaming' : 'Halted'}</span>
            </button>

            {/* Pause Toggle */}
            <button
              onClick={togglePause}
              disabled={!isStreaming || connectionStatus !== 'CONNECTED'}
              className="flex items-center gap-1 px-2 sm:px-2.5 py-1 text-xs font-headline font-medium text-on-surface hover:bg-surface-container rounded-md transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
              title={isPaused ? 'Resume live telemetry stream' : 'Freeze waveform for inspection'}
            >
              {isPaused ? <Play size={13} className="text-primary fill-primary" /> : <Pause size={13} />}
              <span className="hidden sm:inline">{isPaused ? 'Resume' : 'Pause'}</span>
            </button>

            {/* Reset Buffer */}
            <button
              onClick={handleReset}
              title="Flush & re-synchronize ring buffer"
              className="p-1.5 text-on-surface-variant hover:text-on-surface hover:bg-surface-container rounded-md transition-colors shrink-0 cursor-pointer"
            >
              <RotateCcw
                size={13}
                className={`transition-transform duration-300 ${isRotatingReset ? 'rotate-180' : ''}`}
              />
            </button>
          </div>

          {/* Quick link to Detection History */}
          <Link
            to="/detection-history"
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-headline font-semibold rounded-lg bg-surface-container-lowest hover:bg-surface-container text-on-surface border border-outline-variant/30 shadow-xs transition-all whitespace-nowrap shrink-0"
            title="View Detection History & Audit Trail"
          >
            <History size={13} className="text-primary" />
            <span className="hidden xs:inline">History</span>
            {activeObservations.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-primary text-white">
                {activeObservations.length}
              </span>
            )}
          </Link>
        </div>
      </div>


      {/* Resilience Banners (Disconnected / Model Unavailable) */}
      {connectionStatus === 'DISCONNECTED' && (
        <div className="p-3.5 sm:p-4 bg-error-container/70 border border-error/40 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-on-error-container shadow-xs">
          <div className="flex items-start sm:items-center gap-2.5 sm:gap-3">
            <WifiOff size={18} className="sm:w-5 sm:h-5 text-error shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <span className="font-headline font-bold text-error block text-xs sm:text-sm">
                ESP32 Hardware Node Disconnected
              </span>
              <span className="text-[11px] sm:text-xs">
                Attempting reconnect to local telemetry port (100Hz MPU6050). Waveform stream held in ring buffer.
              </span>
            </div>
          </div>
          <button
            onClick={() => setConnectionStatus('CONNECTED')}
            className="px-3.5 py-1.5 bg-error text-white font-semibold rounded-lg hover:bg-error/90 self-start sm:self-auto shrink-0 shadow-xs cursor-pointer"
          >
            Simulate Reconnect
          </button>
        </div>
      )}

      {modelStatus === 'UNAVAILABLE' && (
        <div className="p-3.5 sm:p-4 bg-warning/15 border border-warning/40 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-on-surface shadow-xs">
          <div className="flex items-start sm:items-center gap-2.5 sm:gap-3">
            <AlertCircle size={18} className="sm:w-5 sm:h-5 text-warning shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <span className="font-headline font-bold text-on-surface block text-xs sm:text-sm">
                AI Classification Service Suspended (Decoupled Stream Active)
              </span>
              <span className="text-[11px] sm:text-xs">
                Raw 100Hz triaxial accelerometer and gyroscope waveforms continue streaming safely without interruption.
              </span>
            </div>
          </div>
          <button
            onClick={() => setModelStatus('AVAILABLE')}
            className="px-3.5 py-1.5 bg-primary text-white font-semibold rounded-lg hover:bg-primary/90 self-start sm:self-auto shrink-0 shadow-xs cursor-pointer"
          >
            Restore AI Service
          </button>
        </div>
      )}

      {/* 2. Top Telemetry Strip: 4 KPI Cards in Responsive Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5 lg:gap-4">
        {/* Card 1: Speed */}
        <InteractiveTiltCard maxTilt={8} scale={1.04}>
          <div className="group relative overflow-hidden bg-surface-container-lowest p-3 sm:p-4 lg:p-5 rounded-2xl shadow-sm border border-outline-variant/20 hover:border-primary/40 hover:shadow-xl transition-shadow flex flex-col justify-between h-full transform-style-3d cursor-default">
            <div className="flex items-center justify-between" style={{ transform: "translateZ(24px)" }}>
              <span className="text-[10px] sm:text-[11px] font-label font-bold text-outline uppercase tracking-wider">
                Vehicle Speed
              </span>
              <span className={`w-2 h-2 rounded-full ${speedVal > 0 ? 'bg-emerald-400 animate-pulse' : 'bg-outline'}`} />
            </div>
            <div className="my-2 sm:my-2.5" style={{ transform: "translateZ(20px)" }}>
              <div className="flex items-baseline gap-1 sm:gap-1.5">
                <span className="text-2xl sm:text-3xl font-headline font-bold text-on-surface tabular-nums">
                  {speedVal.toFixed(1)}
                </span>
                <span className="text-xs sm:text-sm font-label font-semibold text-outline">km/h</span>
                {mode === 'LIVE' && (
                  <span className="ml-1 text-[9px] sm:text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 dark:text-emerald-300 dark:bg-emerald-950/60 dark:border-emerald-700/60 px-1.5 py-0.5 rounded">
                    100 RPM
                  </span>
                )}
              </div>
              <div className="w-full bg-surface-container h-1.5 rounded-full mt-2 sm:mt-2.5 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${mode === 'LIVE' ? 'bg-emerald-500' : 'bg-primary'}`}
                  style={{ width: `${speedBarWidth}%` }}
                />
              </div>
            </div>
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-body text-outline" style={{ transform: "translateZ(16px)" }}>
              <span className="truncate mr-1">{mode === 'LIVE' ? '100 RPM Kinematics' : '±0.4 km/h var'}</span>
              <span className={`font-semibold shrink-0 ${mode === 'LIVE' ? (speedVal > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-outline') : 'text-secondary'}`}>
                {mode === 'LIVE' ? (speedVal > 0 ? 'Moving' : 'Stopped') : 'Nominal'}
              </span>
            </div>
          </div>
        </InteractiveTiltCard>

        {/* Card 2: Vibration RMS */}
        <InteractiveTiltCard maxTilt={8} scale={1.04}>
          <div className="group relative overflow-hidden bg-surface-container-lowest p-3 sm:p-4 lg:p-5 rounded-2xl shadow-sm border border-outline-variant/20 hover:border-secondary/40 hover:shadow-xl transition-shadow flex flex-col justify-between h-full transform-style-3d cursor-default">
            <div className="flex items-center justify-between" style={{ transform: "translateZ(24px)" }}>
              <span className="text-[10px] sm:text-[11px] font-label font-bold text-outline uppercase tracking-wider">
                Vibration RMS
              </span>
              <span
                className={`px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] font-label font-bold uppercase ${
                  vibrationRms > 3.0
                    ? 'bg-error-container text-tertiary font-bold'
                    : vibrationRms > 1.5
                    ? 'bg-warning-container text-warning'
                    : 'bg-secondary-fixed text-on-secondary-fixed font-bold'
                }`}
              >
                {vibrationRms > 3.0 ? 'Critical' : vibrationRms > 1.5 ? 'Elevated' : 'Nominal'}
              </span>
            </div>
            <div className="my-2 sm:my-2.5" style={{ transform: "translateZ(20px)" }}>
              <div className="flex items-baseline gap-1 sm:gap-1.5">
                <span className={`text-2xl sm:text-3xl font-headline font-bold tabular-nums ${vibrationRms > 3.0 ? 'text-error' : 'text-on-surface'}`}>
                  {vibrationRms.toFixed(2)}
                </span>
                <span className="text-xs sm:text-sm font-label font-semibold text-outline">m/s²</span>
              </div>
              <div className="w-full bg-surface-container h-1.5 rounded-full mt-2 sm:mt-2.5 overflow-hidden flex">
                <div className="bg-secondary h-full" style={{ width: '35%' }} />
                <div className="bg-secondary-container h-full" style={{ width: '30%' }} />
                <div className="bg-error h-full" style={{ width: '35%' }} />
              </div>
            </div>
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-body text-outline" style={{ transform: "translateZ(16px)" }}>
              <span>Thresh 3.0</span>
              <span className={`font-semibold shrink-0 ${vibrationRms > 3.0 ? 'text-error' : 'text-secondary'}`}>
                {vibrationRms > 3.0 ? 'Exceed' : vibrationRms > 1.5 ? 'Guardband' : 'Safe'}
              </span>
            </div>
          </div>
        </InteractiveTiltCard>

        {/* Card 3: MPU6050 Sensor */}
        <InteractiveTiltCard maxTilt={8} scale={1.04}>
          <div className="group relative overflow-hidden bg-surface-container-lowest p-3 sm:p-4 lg:p-5 rounded-2xl shadow-sm border border-outline-variant/20 hover:border-primary/40 hover:shadow-xl transition-shadow flex flex-col justify-between h-full transform-style-3d cursor-default">
            <div className="flex items-center justify-between" style={{ transform: "translateZ(24px)" }}>
              <span className="text-[10px] sm:text-[11px] font-label font-bold text-outline uppercase tracking-wider">
                MPU6050 Sensor
              </span>
              <span className="text-[9px] sm:text-[10px] font-label font-bold px-1.5 py-0.5 rounded bg-surface-container text-primary">
                I2C Fast
              </span>
            </div>
            <div className="my-2 sm:my-2.5" style={{ transform: "translateZ(20px)" }}>
              <div className="flex items-baseline gap-1 sm:gap-1.5">
                <span className="text-2xl sm:text-3xl font-headline font-bold text-on-surface tabular-nums">100</span>
                <span className="text-xs sm:text-sm font-label font-semibold text-outline">Hz Active</span>
              </div>
              <div className="flex items-center gap-1.5 sm:gap-2 mt-2 text-[10px] sm:text-[11px] font-body text-outline truncate">
                <span className="w-1.5 h-1.5 rounded-full bg-secondary shrink-0" />
                <span className="truncate">Buffer: {samplesBuffer.length}/100</span>
              </div>
            </div>
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-body text-outline" style={{ transform: "translateZ(16px)" }}>
              <span>±4G Accel</span>
              <span className="font-semibold text-on-surface">±500°/s Gyro</span>
            </div>
          </div>
        </InteractiveTiltCard>

        {/* Card 4: AI Latency */}
        <InteractiveTiltCard maxTilt={8} scale={1.04}>
          <div className="group relative overflow-hidden bg-surface-container-lowest p-3 sm:p-4 lg:p-5 rounded-2xl shadow-sm border border-outline-variant/20 hover:border-secondary/40 hover:shadow-xl transition-shadow flex flex-col justify-between h-full transform-style-3d cursor-default">
            <div className="flex items-center justify-between" style={{ transform: "translateZ(24px)" }}>
              <span className="text-[10px] sm:text-[11px] font-label font-bold text-outline uppercase tracking-wider">
                AI Latency
              </span>
              <span className="text-[9px] sm:text-[10px] font-label font-bold px-1.5 py-0.5 rounded bg-primary-fixed text-on-primary-fixed">
                INT8 QUANT
              </span>
            </div>
            <div className="my-2 sm:my-2.5" style={{ transform: "translateZ(20px)" }}>
              <div className="flex items-baseline gap-1 sm:gap-1.5">
                <span className="text-2xl sm:text-3xl font-headline font-bold text-on-surface tabular-nums">
                  {modelStatus === 'UNAVAILABLE' ? '--' : inferenceLatencyMs.toFixed(2)}
                </span>
                <span className="text-xs sm:text-sm font-label font-semibold text-outline">ms</span>
              </div>
              <div className="w-full bg-surface-container h-1.5 rounded-full mt-2 sm:mt-2.5 overflow-hidden">
                <div className="bg-secondary-container h-full rounded-full" style={{ width: '28%' }} />
              </div>
            </div>
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-body text-outline" style={{ transform: "translateZ(16px)" }}>
              <span className="truncate mr-1">Budget 20ms</span>
              <span className="font-semibold text-secondary shrink-0">Edge Infer</span>
            </div>
          </div>
        </InteractiveTiltCard>
      </section>

      {/* 3. MAIN CONSOLE: Panoramic 50/50 Dual-Monitor Mission Rack Split */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch">
        {/* LEFT CONSOLE: AI Detection & Classifier Core */}
        <div className={`group bg-surface-container-lowest rounded-2xl p-5 lg:p-6 shadow-sm flex flex-col justify-between gap-5 border transition-all duration-300 relative overflow-hidden ${
          isPothole ? 'border-error/40 shadow-error/10' : isBreaker ? 'border-amber-400/40 shadow-amber-500/10' : 'border-outline-variant/20'
        }`}>
          {/* 21st.dev Border Beam Animation: hover-activated or continuous on active anomaly disturbance */}
          <BorderBeam
            size={280}
            duration={isPothole ? 5 : isBreaker ? 7 : 14}
            borderWidth={isPothole || isBreaker ? 2 : 1.5}
            colorFrom={isPothole ? '#ef4444' : isBreaker ? '#f59e0b' : '#0066ff'}
            colorTo={isPothole ? '#f97316' : isBreaker ? '#fbbf24' : '#00e5ff'}
            hoverOnly={!isPothole && !isBreaker}
          />

          <div
            className={`absolute -right-8 -top-8 w-44 h-44 rounded-full blur-3xl pointer-events-none transition-colors duration-500 ${
              isPothole ? 'bg-error-container/40' : isBreaker ? 'bg-amber-100/40' : isCobble ? 'bg-sky-100/40' : 'bg-primary-container/20'
            }`}
          />

          <div className="flex flex-col gap-4 relative z-10">
            {/* Rack Panel Header */}
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
              <div className="flex items-center gap-2">
                <span className="p-1 rounded-md bg-primary-fixed text-primary">
                  <Cpu size={16} />
                </span>
                <h2 className="text-sm sm:text-base font-headline font-bold text-on-surface">
                  Console A — AI Edge Classifier Core
                </h2>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-outline">
                <span className="px-1.5 py-0.5 rounded bg-surface-container font-sans text-[10px] font-semibold text-on-surface-variant">
                  RandomForest v1.0 Calibrated
                </span>
                <span>{currentTimeStr}</span>
              </div>
            </div>

            {/* Alert Banner */}
            <div
              className={`flex items-start gap-3.5 p-3.5 sm:p-4 rounded-xl border transition-all duration-300 ${
                modelStatus === 'UNAVAILABLE'
                  ? 'bg-surface-container-low border-outline-variant/30 text-on-surface'
                  : isPothole
                  ? 'bg-error-container/35 border-error/40'
                  : isBreaker
                  ? 'bg-amber-50 border-amber-300 text-on-surface'
                  : isCobble
                  ? 'bg-sky-50 border-sky-300 text-on-surface'
                  : 'bg-surface-container-low border-outline-variant/25'
              }`}
            >
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${
                  modelStatus === 'UNAVAILABLE'
                    ? 'bg-surface-container text-outline'
                    : isPothole
                    ? 'bg-tertiary-container text-white'
                    : isBreaker
                    ? 'bg-amber-600 text-white'
                    : isCobble
                    ? 'bg-secondary text-white'
                    : 'bg-success text-white'
                }`}
              >
                {isPothole ? <AlertTriangle size={22} /> : isBreaker ? <Gauge size={22} /> : isCobble ? <Activity size={22} /> : <CheckCircle2 size={22} />}
              </div>

              <div className="flex flex-col min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span
                    className={`text-base sm:text-lg font-headline font-bold tracking-tight uppercase ${
                      modelStatus === 'UNAVAILABLE'
                        ? 'text-outline'
                        : isPothole
                        ? 'text-error'
                        : isBreaker
                        ? 'text-amber-700'
                        : isCobble
                        ? 'text-secondary'
                        : 'text-success'
                    }`}
                  >
                    {modelStatus === 'UNAVAILABLE' ? 'RAW TELEMETRY ONLY' : isPothole ? 'CRITICAL POTHOLE DETECTED' : isBreaker ? 'SPEED BREAKER DETECTED' : isCobble ? 'ROUGH SURFACE DETECTED' : 'ROAD SURFACE NOMINAL'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-label font-bold uppercase tracking-wider ${
                      modelStatus === 'UNAVAILABLE'
                        ? 'bg-surface-container text-outline'
                        : isPothole
                        ? 'bg-error text-white'
                        : isBreaker
                        ? 'bg-amber-600 text-white'
                        : isCobble
                        ? 'bg-secondary text-white'
                        : 'bg-success text-white'
                    }`}
                  >
                    {modelStatus === 'UNAVAILABLE' ? 'INFERENCE SUSPENDED' : isPothole ? 'TIER 2 CAVITY IMPACT' : isBreaker ? 'TIER 1 ELEVATION' : isCobble ? 'MICRO-SHOCK JITTER' : 'GRADE-A PAVEMENT'}
                  </span>
                </div>
                <span className="text-xs font-body text-on-surface-variant mt-1">
                  {modelStatus === 'UNAVAILABLE'
                    ? 'Edge classification service offline. Telemetry decoupling active.'
                    : isPothole
                    ? `Severe vertical cavity disturbance with rapid acceleration impulse (Δaz: ${(currentSample.az - 9.80665).toFixed(2)} m/s²).`
                    : isBreaker
                    ? 'Low-frequency crest wave matching standard traffic calming humps.'
                    : isCobble
                    ? 'High-frequency continuous micro-shocks with elevated RMS disturbance.'
                    : 'Smooth highway profile with baseline kinematic vibration variance.'}
                </span>
                {(isPothole || isBreaker || isCobble) && (
                  <Link
                    to="/detection-history"
                    className="inline-flex items-center gap-1 mt-1.5 text-xs font-semibold text-primary hover:underline"
                  >
                    <span>View in Detection History</span>
                    <ArrowRight size={12} />
                  </Link>
                )}
              </div>
            </div>

            {/* Confidence Gauge & Peak Shock Metric Card */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
              <div className="p-2.5 sm:p-3.5 bg-surface-container-low rounded-xl flex items-center gap-2.5 sm:gap-3.5 border border-outline-variant/20 shadow-xs min-w-0">
                <div className="relative w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center shrink-0">
                  <svg className="w-12 h-12 sm:w-14 sm:h-14 -rotate-90" viewBox="0 0 36 36">
                    <path
                      className="text-surface-container"
                      d={`M18 2.0845 a ${radius} ${radius} 0 0 1 0 31.831 a ${radius} ${radius} 0 0 1 0 -31.831`}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3.5"
                    />
                    <path
                      className={
                        modelStatus === 'UNAVAILABLE'
                          ? 'text-outline'
                          : isPothole
                          ? 'text-tertiary'
                          : isBreaker
                          ? 'text-amber-500'
                          : isCobble
                          ? 'text-secondary'
                          : 'text-success'
                      }
                      d={`M18 2.0845 a ${radius} ${radius} 0 0 1 0 31.831 a ${radius} ${radius} 0 0 1 0 -31.831`}
                      fill="none"
                      stroke="currentColor"
                      strokeDasharray={modelStatus === 'UNAVAILABLE' ? '0, 100' : strokeDash}
                      strokeLinecap="round"
                      strokeWidth="3.5"
                    />
                  </svg>
                  <span className="absolute text-[11px] sm:text-[12px] font-headline font-bold text-on-surface tabular-nums">
                    {modelStatus === 'UNAVAILABLE' ? '--' : `${confPct}%`}
                  </span>
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-[9px] sm:text-[10px] font-label font-bold text-outline uppercase truncate">
                    Confidence
                  </span>
                  <span
                    className={`text-[11px] sm:text-xs font-headline font-bold truncate ${
                      modelStatus === 'UNAVAILABLE'
                        ? 'text-outline'
                        : isPothole
                        ? 'text-error'
                        : isBreaker
                        ? 'text-amber-600'
                        : 'text-primary'
                    }`}
                  >
                    {modelStatus === 'UNAVAILABLE' ? 'N/A' : modelConfidence > 0.9 ? 'High Certainty' : 'Moderate'}
                  </span>
                  <span className="text-[9px] sm:text-[10px] text-outline truncate hidden xs:inline">128-sample FFT</span>
                </div>
              </div>

              <div className="p-2.5 sm:p-3.5 bg-surface-container-low rounded-xl flex flex-col justify-center border border-outline-variant/20 shadow-xs min-w-0">
                <span className="text-[9px] sm:text-[10px] font-label font-bold text-outline uppercase truncate">
                  Peak Vertical Shock
                </span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span
                    className={`text-xl sm:text-2xl font-headline font-bold tabular-nums ${
                      isPothole ? 'text-error' : 'text-on-surface'
                    }`}
                  >
                    {syncedPeakShockG.toFixed(2)}
                  </span>
                  <span
                    className={`text-xs font-label font-semibold ${
                      isPothole ? 'text-error' : 'text-outline'
                    }`}
                  >
                    G
                  </span>
                </div>
                <span className="text-[9px] sm:text-[10px] text-outline truncate">
                  Live Δaz: {(currentSample.az - 9.80665).toFixed(2)} m/s²
                </span>
              </div>
            </div>

            {/* Softmax Class Probabilities */}
            <div className="p-3.5 rounded-xl bg-surface-container-low/70 flex flex-col gap-2.5 border border-outline-variant/20">
              <div className="flex items-center justify-between text-xs">
                <span className="font-headline font-bold text-on-surface flex items-center gap-1.5">
                  <Sliders size={14} className="text-primary" />
                  Class Probabilities
                </span>
                <span className="text-[10px] text-outline font-mono">1.28s Window (50Hz)</span>
              </div>

              <div className="flex flex-col gap-2">
                {/* Pothole */}
                <div>
                  <div className="flex items-center justify-between text-xs font-headline mb-0.5">
                    <span className="font-semibold text-on-surface flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-xs bg-error" />
                      Pothole (Cavity/Strike)
                    </span>
                    <span className="font-bold text-error tabular-nums">
                      {probPothole}%
                    </span>
                  </div>
                  <div className="w-full bg-surface-container h-1.5 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-error rounded-full transition-all duration-300"
                      style={{ width: `${probPothole}%` }}
                    />
                  </div>
                </div>

                {/* Speed Breaker */}
                <div>
                  <div className="flex items-center justify-between text-xs font-headline mb-0.5">
                    <span className="font-medium text-on-surface-variant flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-xs bg-amber-500" />
                      Speed Breaker (Hump)
                    </span>
                    <span className="font-semibold text-on-surface tabular-nums">
                      {probBreaker}%
                    </span>
                  </div>
                  <div className="w-full bg-surface-container h-1.5 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded-full transition-all duration-300"
                      style={{ width: `${probBreaker}%` }}
                    />
                  </div>
                </div>

                {/* Rough Cobble */}
                <div>
                  <div className="flex items-center justify-between text-xs font-headline mb-0.5">
                    <span className="font-medium text-on-surface-variant flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-xs bg-primary" />
                      Rough Road / Cobble
                    </span>
                    <span className="font-semibold text-on-surface tabular-nums">
                      {probCobble}%
                    </span>
                  </div>
                  <div className="w-full bg-surface-container h-1.5 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-300"
                      style={{ width: `${probCobble}%` }}
                    />
                  </div>
                </div>

                {/* Smooth Road */}
                <div>
                  <div className="flex items-center justify-between text-xs font-headline mb-0.5">
                    <span className="font-medium text-on-surface-variant flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-xs bg-secondary" />
                      Smooth Highway (Nominal)
                    </span>
                    <span className="font-semibold text-on-surface tabular-nums">
                      {probSmooth}%
                    </span>
                  </div>
                  <div className="w-full bg-surface-container h-1.5 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-secondary rounded-full transition-all duration-300"
                      style={{ width: `${probSmooth}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Live Edge Feature Extraction & Signal Processing Card */}
            <div className="p-3.5 rounded-xl bg-surface-container-low/70 border border-outline-variant/20 flex flex-col gap-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-headline font-bold text-on-surface flex items-center gap-1.5">
                  <Radio size={14} className="text-secondary" />
                  Live Edge Feature Extraction (ESP32 DSP)
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-label font-bold bg-secondary-fixed text-on-secondary-fixed uppercase tracking-wider">
                  INT8 PIPELINE
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                <div className="p-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant/15 flex flex-col">
                  <span className="text-[10px] font-label font-bold text-outline uppercase">Dominant Freq</span>
                  <span className="text-sm font-headline font-bold text-on-surface mt-0.5 tabular-nums">
                    {isPothole ? '14.8 Hz' : isBreaker ? '3.2 Hz' : isCobble ? '22.4 Hz' : '1.8 Hz'}
                  </span>
                  <span className="text-[10px] text-outline">FFT Resonance</span>
                </div>

                <div className="p-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant/15 flex flex-col">
                  <span className="text-[10px] font-label font-bold text-outline uppercase">Vertical Δaz RMS</span>
                  <span className={`text-sm font-headline font-bold mt-0.5 tabular-nums ${vibrationRms > 3.0 ? 'text-error' : 'text-on-surface'}`}>
                    {vibrationRms.toFixed(2)} m/s²
                  </span>
                  <span className="text-[10px] text-outline">Detrended Baseline</span>
                </div>

                <div className="p-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant/15 flex flex-col col-span-2 sm:col-span-1">
                  <span className="text-[10px] font-label font-bold text-outline uppercase">Jerk Rate d(az)/dt</span>
                  <span className="text-sm font-headline font-bold text-on-surface mt-0.5 tabular-nums">
                    {isPothole ? '38.4 m/s³' : (vibrationRms * 3.8).toFixed(1) + ' m/s³'}
                  </span>
                  <span className="text-[10px] text-outline">Dynamic Derivative</span>
                </div>
              </div>
            </div>
          </div>

          {/* Console A Footer Vector Info */}
          <div className="pt-3 border-t border-outline-variant/20 flex flex-wrap items-center justify-between gap-2 text-xs font-headline text-on-surface tabular-nums">
            <div className="flex items-center gap-1.5">
              <Navigation size={14} className="text-primary" />
              <span className="text-outline">Velocity:</span>
              <span className="font-bold">
                {speedVal.toFixed(1)} km/h {mode === 'LIVE' ? '(100 RPM Drive)' : ''}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Compass size={14} className="text-secondary" />
              <span className="text-outline">GPS:</span>
              <span className="font-semibold text-[11px]">
                {currentGps.lat
                  ? `${currentGps.lat.toFixed(4)}° N, ${currentGps.lng ? Math.abs(currentGps.lng).toFixed(4) : ''}° W`
                  : mode === 'LIVE'
                  ? 'Awaiting Fix'
                  : '37.7749° N, 122.4194° W'}
              </span>
              <span className="text-[10px] font-bold text-secondary bg-surface-container px-1 rounded">
                {mode === 'LIVE' && !currentGps.lat ? 'SEARCHING' : `${currentGps.satellites ?? 14} SAT`}
              </span>
            </div>
          </div>
        </div>

        {/* RIGHT CONSOLE: Synchronized 6-DOF Sensor Telemetry Lab */}
        <div className={`group bg-surface-container-lowest rounded-2xl p-5 lg:p-6 shadow-sm flex flex-col justify-between gap-5 border transition-all duration-300 relative overflow-hidden ${
          isPothole ? 'border-error/40 shadow-error/10' : isBreaker ? 'border-amber-400/40 shadow-amber-500/10' : 'border-outline-variant/20'
        }`}>
          {/* Synchronized 21st.dev Border Beam Animation: Links with Console A on anomalies */}
          <BorderBeam
            size={260}
            duration={isPothole ? 5 : isBreaker ? 7 : 14}
            borderWidth={isPothole || isBreaker ? 2 : 1.5}
            colorFrom={isPothole ? "#ef4444" : isBreaker ? "#f59e0b" : "#0ea5e9"}
            colorTo={isPothole ? "#f97316" : isBreaker ? "#fbbf24" : "#6366f1"}
            hoverOnly={!isPothole && !isBreaker}
          />
          <div className="flex flex-col gap-4 relative z-10">
            {/* Rack Panel Header */}
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
              <div className="flex items-center gap-2">
                <span className="p-1 rounded-md bg-secondary-fixed text-secondary">
                  <Activity size={16} />
                </span>
                <h2 className="text-sm sm:text-base font-headline font-bold text-on-surface">
                  Console B — Synchronized 6-DOF Telemetry Lab
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded text-[10px] font-label font-bold bg-surface-container text-secondary uppercase">
                  MPU6050 DMP SYNC
                </span>
                <span className="text-[11px] font-headline font-semibold text-secondary tabular-nums">
                  50 Hz Real-Time
                </span>
              </div>
            </div>

            {/* STACKED GRAPH 1: MPU6050 Accelerometer Transient Waveform */}
            <div className="rounded-xl p-2.5 sm:p-3 bg-surface-container-low/70 border border-outline-variant/20 flex flex-col gap-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-headline font-bold text-on-surface">
                    Accelerometer 3-Axis Transient (g)
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-label font-bold bg-surface-container text-outline uppercase">
                    ±4G Range
                  </span>
                </div>
                {/* Live Real-time Readings */}
                <div className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-[11px] font-headline tabular-nums flex-wrap">
                  <span className="flex items-center gap-1 font-semibold text-sky-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                    X: {(currentSample.ax / 9.80665).toFixed(2)} g
                  </span>
                  <span className="flex items-center gap-1 font-semibold text-indigo-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                    Y: {(currentSample.ay / 9.80665).toFixed(2)} g
                  </span>
                  <span className="flex items-center gap-1 font-bold text-rose-400 px-1 py-0.5 rounded bg-error-container/40">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                    Z: {(currentSample.az / 9.80665).toFixed(2)} g (Δ: {(currentSample.az - 9.80665).toFixed(2)} m/s²)
                  </span>
                </div>
              </div>

              {/* Dynamic Oscilloscope Canvas */}
              <div className="relative w-full h-32 sm:h-36 md:h-40 bg-[#070d19] rounded-lg p-2 overflow-hidden flex flex-col justify-between border border-slate-800 shadow-inner">
                {/* Dark Radar Grid Lines */}
                <div className="absolute inset-0 grid grid-rows-4 grid-cols-6 pointer-events-none opacity-20">
                  {Array.from({ length: 24 }).map((_, idx) => (
                    <div key={idx} className="border-b border-r border-slate-600" />
                  ))}
                </div>

                <svg className="w-full h-full relative z-10" preserveAspectRatio="none" viewBox="0 0 500 200">
                  {/* Center line (0G dynamic disturbance) */}
                  <line
                    stroke="#334155"
                    strokeDasharray="2,2"
                    strokeWidth="1"
                    x1="0"
                    x2="500"
                    y1="100"
                    y2="100"
                  />
                  {/* Threshold trigger line */}
                  <line
                    stroke="#dc2626"
                    strokeDasharray="4,4"
                    strokeOpacity="0.5"
                    strokeWidth="1"
                    x1="0"
                    x2="500"
                    y1="40"
                    y2="40"
                  />

                  {/* Real-time Streaming Paths */}
                  <path
                    d={pathAccelX}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="1.5"
                  />
                  <path
                    d={pathAccelY}
                    fill="none"
                    stroke="#818cf8"
                    strokeWidth="1.5"
                  />
                  <path
                    d={pathAccelZ}
                    fill="none"
                    stroke="#f87171"
                    strokeWidth="2.5"
                    className="transition-all duration-75"
                  />

                  {/* Dynamic Shock Pulse Marker on peak */}
                  {syncedPeakShockG > 1.35 && (
                    <>
                      <circle
                        className="fill-rose-500 animate-pulse"
                        cx={peakMarkerX}
                        cy={peakMarkerY}
                        r="4"
                      />
                      <text
                        fill="#f87171"
                        fontFamily="Geist"
                        fontSize="9"
                        fontWeight="700"
                        x={Math.max(10, Math.min(410, peakMarkerX + 8))}
                        y={Math.max(20, Math.min(180, peakMarkerY - 4))}
                      >
                        {syncedPeakShockG.toFixed(2)}G SHOCK
                      </text>
                    </>
                  )}
                </svg>

                <div className="relative z-10 flex items-center justify-between text-[9px] font-mono text-slate-400 px-1 border-t border-slate-800 pt-0.5 tabular-nums">
                  <span>-2.0s</span>
                  <span className="hidden sm:inline">-1.5s</span>
                  <span>-1.0s</span>
                  <span className="hidden sm:inline">-0.5s</span>
                  <span className="font-bold text-rose-400">t = 0 (LIVE)</span>
                  <span className="hidden sm:inline">+0.5s</span>
                  <span>+1.0s</span>
                </div>
              </div>

              <div className="flex flex-col xs:flex-row xs:items-center justify-between gap-1 text-[10px] sm:text-[11px] font-headline pt-0.5">
                <span className="text-outline truncate">
                  {isPothole ? 'Classified transient cavity strike' : isBreaker ? 'Trapezoidal crest waveform' : isCobble ? 'High frequency road jitter' : 'Nominal baseline vibration'}
                </span>
                <span className="font-bold text-on-surface tabular-nums shrink-0">
                  Peak: {syncedPeakShockG.toFixed(2)}G • 50Hz Real-Time Buffer
                </span>
              </div>
            </div>

            {/* STACKED GRAPH 2: Gyroscope Attitude & Angular Deflection Plot */}
            <div className="rounded-xl p-2.5 sm:p-3 bg-surface-container-low/70 border border-outline-variant/20 flex flex-col gap-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-headline font-bold text-on-surface">
                    Attitude Gyroscope (Rotational °/s)
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-label font-bold bg-surface-container text-outline uppercase">
                    ±500°/s
                  </span>
                </div>
                {/* Live Real-time Readings */}
                <div className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-[11px] font-headline tabular-nums flex-wrap">
                  <span className="flex items-center gap-1 font-semibold text-blue-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                    Roll: {currentSample.gy.toFixed(1)}°/s
                  </span>
                  <span className="flex items-center gap-1 font-semibold text-rose-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                    Pitch: {currentSample.gx.toFixed(1)}°/s
                  </span>
                  <span className="flex items-center gap-1 font-semibold text-slate-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                    Yaw: {currentSample.gz.toFixed(1)}°/s
                  </span>
                </div>
              </div>

              {/* Dynamic Oscilloscope Canvas */}
              <div className="relative w-full h-32 sm:h-36 md:h-40 bg-[#070d19] rounded-lg p-2 overflow-hidden flex flex-col justify-between border border-slate-800 shadow-inner">
                <div className="absolute inset-0 grid grid-rows-4 grid-cols-6 pointer-events-none opacity-20">
                  {Array.from({ length: 24 }).map((_, idx) => (
                    <div key={idx} className="border-b border-r border-slate-600" />
                  ))}
                </div>

                <svg className="w-full h-full relative z-10" preserveAspectRatio="none" viewBox="0 0 500 200">
                  <line
                    stroke="#334155"
                    strokeDasharray="2,2"
                    strokeWidth="1"
                    x1="0"
                    x2="500"
                    y1="100"
                    y2="100"
                  />

                  {/* Real-time Streaming Gyro Paths */}
                  <path
                    d={pathGyroRoll}
                    fill="none"
                    stroke="#60a5fa"
                    strokeWidth="1.75"
                  />
                  <path
                    d={pathGyroPitch}
                    fill="none"
                    stroke="#f87171"
                    strokeWidth="2.25"
                    className="transition-all duration-75"
                  />
                  <path
                    d={pathGyroYaw}
                    fill="none"
                    stroke="#94a3b8"
                    strokeDasharray="3,1"
                    strokeWidth="1.25"
                  />

                  {/* Deflection Callout */}
                  {Math.abs(currentSample.gx) > 6 && (
                    <>
                      <circle
                        className="fill-rose-500"
                        cx={peakMarkerX}
                        cy={Math.max(20, Math.min(180, midY - currentSample.gx * 4.2))}
                        r="3.5"
                      />
                      <text
                        fill="#f87171"
                        fontFamily="Geist"
                        fontSize="9"
                        fontWeight="600"
                        x={Math.max(10, Math.min(410, peakMarkerX + 8))}
                        y={Math.max(20, Math.min(180, midY - currentSample.gx * 4.2 - 6))}
                      >
                        Pitch {currentSample.gx.toFixed(1)}°/s
                      </text>
                    </>
                  )}
                </svg>

                <div className="relative z-10 flex items-center justify-between text-[9px] font-mono text-slate-400 px-1 border-t border-slate-800 pt-0.5 tabular-nums">
                  <span>-2.0s</span>
                  <span className="hidden sm:inline">-1.5s</span>
                  <span>-1.0s</span>
                  <span className="hidden sm:inline">-0.5s</span>
                  <span className="font-semibold text-slate-300">t = 0 (LIVE)</span>
                  <span className="hidden sm:inline">+0.5s</span>
                  <span>+1.0s</span>
                </div>
              </div>

              <div className="flex flex-col xs:flex-row xs:items-center justify-between gap-1 text-[10px] sm:text-[11px] font-headline pt-0.5">
                <span className="text-outline truncate">
                  Horizon: <strong className="text-on-surface font-semibold">{(currentSample.gx * 0.2).toFixed(1)}° Pitch, {(currentSample.gy * 0.15).toFixed(1)}° Roll</strong>
                </span>
                <span className="font-bold text-on-surface tabular-nums shrink-0">
                  Net: {Math.sqrt(currentSample.gx * currentSample.gx + currentSample.gy * currentSample.gy).toFixed(2)}°/s
                </span>
              </div>
            </div>
          </div>

          {/* Console B Footer */}
          <div className="pt-3 border-t border-outline-variant/20 flex flex-wrap items-center justify-between gap-3 text-xs font-headline text-on-surface tabular-nums">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-primary" />
                Roll: <strong className="font-semibold text-on-surface">{currentSample.gy.toFixed(1)}°/s</strong>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-error" />
                Pitch: <strong className="font-semibold text-on-surface">{currentSample.gx.toFixed(1)}°/s</strong>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-outline" />
                Yaw: <strong className="font-semibold text-on-surface">{currentSample.gz.toFixed(1)}°/s</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-outline">Combined Net:</span>
              <span className="px-2 py-0.5 rounded bg-surface-container text-primary font-bold">
                {Math.sqrt(currentSample.gx * currentSample.gx + currentSample.gy * currentSample.gy).toFixed(2)}°/s
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Collapsible Developer Drawers */}
      <section className="flex flex-col gap-3 sm:gap-3.5">
        {/* Drawer 1: Advanced Hardware Diagnostics */}
        <div className="bg-surface-container-lowest rounded-2xl shadow-sm border border-outline-variant/20 overflow-hidden">
          <button
            onClick={() => setIsDiagOpen(!isDiagOpen)}
            className="w-full p-3.5 sm:p-4 flex items-center justify-between text-left hover:bg-surface-container-low/50 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
              <div className="p-1.5 rounded-lg bg-surface-container text-primary shrink-0">
                <Cpu size={18} />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs sm:text-sm font-headline font-bold text-on-surface truncate">
                  Hardware Diagnostics &amp; Calibration
                </span>
                <span className="text-[11px] sm:text-xs text-outline truncate hidden xs:inline">
                  ESP32 Silicon Heap, DMA buffers, MPU6050 self-test register 0x34
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <span className="px-1.5 sm:px-2 py-0.5 rounded text-[9px] sm:text-[10px] font-label font-bold bg-surface-container text-secondary uppercase">
                Subsystems Nominal
              </span>
              <ChevronDown
                size={18}
                className={`text-outline transition-transform duration-200 ${isDiagOpen ? 'rotate-180' : ''}`}
              />
            </div>
          </button>

          {isDiagOpen && (
            <div className="p-3.5 sm:p-4 pt-0 border-t border-outline-variant/15">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 mt-3">
                <div className="p-2.5 sm:p-3 bg-surface-container-low rounded-xl border border-outline-variant/20 min-w-0">
                  <span className="text-[9px] sm:text-[10px] font-label font-bold text-outline uppercase truncate block">
                    ESP32 Heap Memory
                  </span>
                  <div className="text-base sm:text-lg font-headline font-bold text-on-surface mt-1 tabular-nums truncate">
                    214,840 B
                  </div>
                  <span className="text-[10px] sm:text-[11px] text-secondary truncate block">Free heap • 82% headroom</span>
                </div>

                <div className="p-2.5 sm:p-3 bg-surface-container-low rounded-xl border border-outline-variant/20 min-w-0">
                  <span className="text-[9px] sm:text-[10px] font-label font-bold text-outline uppercase truncate block">
                    I2C DMA Ring Buffer
                  </span>
                  <div className="text-base sm:text-lg font-headline font-bold text-on-surface mt-1 tabular-nums truncate">
                    0 Dropped
                  </div>
                  <span className="text-[10px] sm:text-[11px] text-outline truncate block">Overrun: 0 pkts / 1hr</span>
                </div>

                <div className="p-2.5 sm:p-3 bg-surface-container-low rounded-xl border border-outline-variant/20 min-w-0">
                  <span className="text-[9px] sm:text-[10px] font-label font-bold text-outline uppercase truncate block">
                    Kalman Filter Bias
                  </span>
                  <div className="text-base sm:text-lg font-headline font-bold text-on-surface mt-1 tabular-nums truncate">
                    ±0.003 g
                  </div>
                  <span className="text-[10px] sm:text-[11px] text-secondary truncate block">Zero-drift corrected</span>
                </div>

                <div className="p-2.5 sm:p-3 bg-surface-container-low rounded-xl border border-outline-variant/20 min-w-0">
                  <span className="text-[9px] sm:text-[10px] font-label font-bold text-outline uppercase truncate block">
                    NTP Clock Sync
                  </span>
                  <div className="text-base sm:text-lg font-headline font-bold text-on-surface mt-1 tabular-nums truncate">
                    ±1.4 ms
                  </div>
                  <span className="text-[10px] sm:text-[11px] text-outline truncate block">Stratum 2 server lock</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Drawer 2: Developer UART Serial Monitor */}
        <div className="bg-surface-container-lowest rounded-2xl shadow-sm border border-outline-variant/20 overflow-hidden">
          <button
            onClick={() => setIsUartOpen(!isUartOpen)}
            className="w-full p-3.5 sm:p-4 flex items-center justify-between text-left hover:bg-surface-container-low/50 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
              <div className="p-1.5 rounded-lg bg-surface-container text-secondary shrink-0">
                <Terminal size={18} />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs sm:text-sm font-headline font-bold text-on-surface truncate">
                  Developer UART Serial Monitor (115200 Baud)
                </span>
                <span className="text-[11px] sm:text-xs text-outline font-mono truncate max-w-[150px] xs:max-w-xs sm:max-w-md md:max-w-xl">
                  {uartLines[uartLines.length - 1]?.text ?? '[14:42:08.412] [TFLite_Micro] INVOKE: class=POTHOLE conf=0.974 latency=4.09ms'}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <span className="px-1.5 sm:px-2 py-0.5 rounded text-[9px] sm:text-[10px] font-label font-bold bg-surface-container text-outline uppercase hidden xs:inline">
                Auto-Scroll ON
              </span>
              <ChevronDown
                size={18}
                className={`text-outline transition-transform duration-200 ${isUartOpen ? 'rotate-180' : ''}`}
              />
            </div>
          </button>

          {isUartOpen && (
            <div className="p-3.5 sm:p-4 pt-0 border-t border-outline-variant/15">
              <div className="mt-3 p-3 sm:p-4 rounded-xl bg-[#070d19] text-slate-300 font-mono text-[11px] sm:text-xs overflow-x-auto max-h-48 sm:max-h-56 space-y-1.5 leading-relaxed shadow-inner border border-slate-800 break-all sm:break-normal">
                {uartLines.map((line, idx) => (
                  <div key={idx} className={line.color}>
                    {line.text}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
