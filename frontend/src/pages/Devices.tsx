import React, { useState, useEffect } from 'react';
import {
  Cpu,
  Activity,
  CheckCircle2,
  RefreshCw,
  Shield,
  Radio,
  WifiOff
} from 'lucide-react';
import { useDemoTelemetry } from '../context/DemoTelemetryContext';
import { Device } from '../types';
import { apiFetchDevices } from '../lib/api';

export const Devices: React.FC = () => {
  const { activeDevice, currentGps, connectionStatus, setConnectionStatus, mode } = useDemoTelemetry();
  const [deviceList, setDeviceList] = useState<Device[]>([activeDevice]);
  const [calibrating, setCalibrating] = useState<boolean>(false);
  const [calibratedSuccess, setCalibratedSuccess] = useState<boolean>(false);
  const [selectedDevice, setSelectedDevice] = useState<Device>(activeDevice);

  useEffect(() => {
    apiFetchDevices(mode).then((res) => {
      if (res?.data && res.data.length > 0) {
        setDeviceList(res.data);
        setSelectedDevice(res.data[0]);
      }
    });
  }, [mode]);

  const isOnline = connectionStatus === 'CONNECTED';

  const handleTriggerCalibration = () => {
    if (!isOnline) return;
    setCalibrating(true);
    setCalibratedSuccess(false);
    setTimeout(() => {
      setCalibrating(false);
      setCalibratedSuccess(true);
      const updated: Device = {
        ...selectedDevice,
        calibrationOffsets: {
          delta_ax: 0.005,
          delta_ay: -0.003,
          delta_az: 0.012,
          delta_gx: 0.001,
          delta_gy: -0.002,
          delta_gz: 0.0,
          calibratedAt: new Date().toISOString()
        }
      };
      setSelectedDevice(updated);
      setDeviceList([updated]);
      setTimeout(() => setCalibratedSuccess(false), 5000);
    }, 1500);
  };

  return (
    <div className="flex flex-col w-full gap-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-headline text-on-surface tracking-tight">
            Connected ESP32 Hardware & Sensor Nodes
          </h1>
          <p className="text-xs text-outline font-body mt-0.5">
            Minimal inspector for edge node calibration offsets, connection health, and sensor orientation.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setConnectionStatus(isOnline ? 'DISCONNECTED' : 'CONNECTED')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-all shadow-xs ${
              isOnline
                ? 'bg-surface-container text-on-surface border-outline-variant/30 hover:bg-surface-container-high'
                : 'bg-error-container text-tertiary border-error/30 hover:bg-error-container/80'
            }`}
          >
            {isOnline ? (
              <>
                <Radio size={14} className="text-secondary animate-pulse" />
                <span>1 Active Edge Node (Online)</span>
              </>
            ) : (
              <>
                <WifiOff size={14} className="text-tertiary" />
                <span>Simulate Node Offline</span>
              </>
            )}
          </button>
        </div>
      </div>

      {!isOnline && (
        <div className="p-4 bg-error-container/70 border border-error/40 rounded-xl flex items-center justify-between text-xs text-on-error-container">
          <div className="flex items-center gap-2.5">
            <WifiOff size={18} className="text-error" />
            <span>ESP32 Device Node is currently disconnected. Commands and live calibration disabled.</span>
          </div>
          <button
            onClick={() => setConnectionStatus('CONNECTED')}
            className="px-3 py-1 bg-error text-white font-semibold rounded-lg hover:bg-error/90 shadow-xs"
          >
            Reconnect Node
          </button>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Device List Column */}
        <div className="flex flex-col gap-4">
          <span className="text-xs font-label font-bold uppercase tracking-wider text-outline">
            Registered Vehicle Nodes
          </span>

          {deviceList.map((dev) => (
            <div
              key={dev.deviceId}
              onClick={() => setSelectedDevice(dev)}
              className={`p-5 rounded-2xl border transition-all cursor-pointer bg-surface-container-lowest ${
                selectedDevice.deviceId === dev.deviceId
                  ? 'border-primary shadow-sm ring-1 ring-primary/20'
                  : 'border-outline-variant/20 hover:border-outline-variant/60'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary-container text-white flex items-center justify-center font-bold">
                    <Cpu size={20} />
                  </div>
                  <div>
                    <h3 className="font-headline font-bold text-sm text-on-surface">
                      {dev.name}
                    </h3>
                    <span className="font-mono text-xs text-outline block">
                      {dev.deviceId}
                    </span>
                  </div>
                </div>

                <span
                  className={`flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-bold ${
                    isOnline ? 'bg-success/15 text-success' : 'bg-error-container text-tertiary'
                  }`}
                >
                  {isOnline ? (
                    <>
                      <span className="h-1.5 w-1.5 rounded-full bg-success animate-ping" />
                      ONLINE
                    </>
                  ) : (
                    <>
                      <WifiOff size={11} />
                      OFFLINE
                    </>
                  )}
                </span>
              </div>

              <div className="mt-4 pt-3 border-t border-outline-variant/10 grid grid-cols-2 gap-2 text-xs text-on-surface-variant">
                <div>
                  <span className="text-[10px] text-outline block font-label uppercase">Source Mode</span>
                  <span className="font-semibold text-secondary">{dev.dataSource}</span>
                </div>
                <div>
                  <span className="text-[10px] text-outline block font-label uppercase">GPS Status</span>
                  <span className="font-semibold text-on-surface">
                    {isOnline ? `${currentGps.status} (8 sats)` : 'NO SIGNAL'}
                  </span>
                </div>
              </div>
            </div>
          ))}

          {/* Architecture Reminder Card */}
          <div className="bg-surface-container-low p-4 rounded-xl border border-outline-variant/20 text-xs text-on-surface-variant">
            <div className="flex items-center gap-2 mb-2 font-semibold text-on-surface">
              <Shield size={16} className="text-primary" />
              <span>Operator Status Access</span>
            </div>
            <p className="leading-relaxed text-[11px]">
              Read-only device telemetry and status inspection is accessible to all <span className="font-mono text-primary">OPERATOR</span> roles. Hardware commands (zero-bias baseline reset, reboot) are strictly enforced server-side.
            </p>
          </div>
        </div>

        {/* Selected Device Deep Inspector (2 cols) */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          <div className="bg-surface-container-lowest p-6 rounded-2xl border border-outline-variant/20 shadow-sm flex flex-col gap-6">
            {/* Inspector Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-outline-variant/20">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-secondary-fixed text-primary flex items-center justify-center font-bold">
                  <Activity size={24} />
                </div>
                <div>
                  <h2 className="font-headline font-bold text-lg text-on-surface">
                    {selectedDevice.name}
                  </h2>
                  <div className="flex items-center gap-3 text-xs text-outline mt-0.5">
                    <span>Org: <strong className="text-on-surface">{selectedDevice.organizationId}</strong></span>
                    <span>•</span>
                    <span>Firmware: <strong className="text-on-surface">v1.2.0-esp32</strong></span>
                    <span>•</span>
                    <span>Rate: <strong className="text-secondary">50Hz (20ms)</strong></span>
                  </div>
                </div>
              </div>

              {/* Zero-Bias Calibration Button */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handleTriggerCalibration}
                  disabled={calibrating || !isOnline}
                  className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-semibold flex items-center gap-2 transition-all shadow-xs disabled:opacity-40"
                >
                  <RefreshCw size={14} className={calibrating ? 'animate-spin' : ''} />
                  <span>{calibrating ? 'Calculating Zero-Bias...' : 'Re-Calibrate Zero-Bias'}</span>
                </button>
              </div>
            </div>

            {calibratedSuccess && (
              <div className="p-3 bg-success/15 border border-success/30 rounded-lg flex items-center gap-2 text-xs text-success font-medium">
                <CheckCircle2 size={16} />
                <span>Zero-bias calibration matrix successfully updated. New static offsets applied to 50Hz sensor stream.</span>
              </div>
            )}

            {/* Calibration Offsets Matrix */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-label font-bold uppercase tracking-wider text-outline">
                  Zero-Bias Calibration Offsets Matrix
                </span>
                <span className="text-xs text-outline">
                  Last calibrated: {new Date(selectedDevice.calibrationOffsets.calibratedAt || Date.now()).toLocaleTimeString()}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Accelerometer Offsets */}
                <div className="bg-surface-container-low p-4 rounded-xl flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-on-surface font-headline">
                      Accelerometer Zero-Bias (m/s²)
                    </span>
                    <span className="text-[10px] font-mono text-outline">MPU6050 Accel</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-surface-container-lowest p-2 rounded-lg">
                      <span className="text-[10px] text-outline block">Δax</span>
                      <span className="font-mono font-bold text-xs text-on-surface">
                        {selectedDevice.calibrationOffsets.delta_ax > 0 ? '+' : ''}{selectedDevice.calibrationOffsets.delta_ax.toFixed(3)}
                      </span>
                    </div>
                    <div className="bg-surface-container-lowest p-2 rounded-lg">
                      <span className="text-[10px] text-outline block">Δay</span>
                      <span className="font-mono font-bold text-xs text-on-surface">
                        {selectedDevice.calibrationOffsets.delta_ay > 0 ? '+' : ''}{selectedDevice.calibrationOffsets.delta_ay.toFixed(3)}
                      </span>
                    </div>
                    <div className="bg-surface-container-lowest p-2 rounded-lg">
                      <span className="text-[10px] text-outline block">Δaz</span>
                      <span className="font-mono font-bold text-xs text-on-surface">
                        {selectedDevice.calibrationOffsets.delta_az > 0 ? '+' : ''}{selectedDevice.calibrationOffsets.delta_az.toFixed(3)}
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] text-outline mt-1">
                    Stationary vertical gravity baseline calibrated to 9.80665 m/s².
                  </span>
                </div>

                {/* Gyroscope Offsets */}
                <div className="bg-surface-container-low p-4 rounded-xl flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-on-surface font-headline">
                      Gyroscope Static Drift (°/s)
                    </span>
                    <span className="text-[10px] font-mono text-outline">MPU6050 Gyro</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-surface-container-lowest p-2 rounded-lg">
                      <span className="text-[10px] text-outline block">Δgx</span>
                      <span className="font-mono font-bold text-xs text-on-surface">
                        {selectedDevice.calibrationOffsets.delta_gx > 0 ? '+' : ''}{selectedDevice.calibrationOffsets.delta_gx.toFixed(3)}
                      </span>
                    </div>
                    <div className="bg-surface-container-lowest p-2 rounded-lg">
                      <span className="text-[10px] text-outline block">Δgy</span>
                      <span className="font-mono font-bold text-xs text-on-surface">
                        {selectedDevice.calibrationOffsets.delta_gy > 0 ? '+' : ''}{selectedDevice.calibrationOffsets.delta_gy.toFixed(3)}
                      </span>
                    </div>
                    <div className="bg-surface-container-lowest p-2 rounded-lg">
                      <span className="text-[10px] text-outline block">Δgz</span>
                      <span className="font-mono font-bold text-xs text-on-surface">
                        {selectedDevice.calibrationOffsets.delta_gz > 0 ? '+' : ''}{selectedDevice.calibrationOffsets.delta_gz.toFixed(3)}
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] text-outline mt-1">
                    Vehicle coordinate frame: X forward, Y lateral.
                  </span>
                </div>
              </div>
            </div>

            {/* Ingestion & Hardware Telemetry Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-surface-container-low p-4 rounded-xl flex flex-col justify-between">
                <span className="text-[11px] font-label font-bold uppercase text-outline">
                  Buffer & FIFO Health
                </span>
                <div className="mt-2">
                  <span className={`text-xl font-bold font-headline ${isOnline ? 'text-success' : 'text-outline'}`}>
                    {isOnline ? '0 Dropped' : 'Suspended'}
                  </span>
                  <span className="text-[10px] text-outline block mt-0.5">FIFO Head-Drop Buffer</span>
                </div>
                <span className="text-[10px] text-outline mt-2 pt-1 border-t border-outline-variant/10">
                  Capacity: 1500 samples (30s)
                </span>
              </div>

              <div className="bg-surface-container-low p-4 rounded-xl flex flex-col justify-between">
                <span className="text-[11px] font-label font-bold uppercase text-outline">
                  GPS Receiver Fix
                </span>
                <div className="mt-2">
                  <span className={`text-xl font-bold font-headline ${isOnline ? 'text-primary' : 'text-outline'}`}>
                    {isOnline ? '3D FIX (8 sats)' : 'NO FIX'}
                  </span>
                  <span className="text-[10px] text-outline block mt-0.5">
                    {isOnline ? 'HDOP: 1.10 (Precise)' : 'Waiting for lock'}
                  </span>
                </div>
                <span className="text-[10px] text-outline mt-2 pt-1 border-t border-outline-variant/10">
                  Update rate: 1Hz NMEA
                </span>
              </div>

              <div className="bg-surface-container-low p-4 rounded-xl flex flex-col justify-between">
                <span className="text-[11px] font-label font-bold uppercase text-outline">
                  Telemetry Backlog
                </span>
                <div className="mt-2">
                  <span className="text-xl font-bold font-headline text-on-surface">
                    {isOnline ? '< 15 ms' : '--'}
                  </span>
                  <span className="text-[10px] text-outline block mt-0.5">Batch interval: 2.0s</span>
                </div>
                <span className="text-[10px] text-outline mt-2 pt-1 border-t border-outline-variant/10">
                  {isOnline ? 'HTTP Keep-Alive Active' : 'Offline'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
