import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Search,
  ArrowUpRight,
  RotateCw,
  Zap,
  Radio,
  X,
  Gauge,
  Activity,
  ChevronRight,
  ShieldCheck
} from 'lucide-react';
import { useDemoTelemetry } from '../context/DemoTelemetryContext';
import { DetectionObservation, ReviewStatus } from '../types';
import { apiReviewDetection, apiFetchDetections, BACKEND_PORT } from '../lib/api';

export const DetectionHistory: React.FC = () => {
  const {
    activeObservations,
    mode,
    setMode,
    livePacketCount,
    lastLivePacketAt
  } = useDemoTelemetry();

  const [selectedObs, setSelectedObs] = useState<DetectionObservation | null>(null);
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [localObservations, setLocalObservations] = useState<DetectionObservation[]>([]);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isMobileModalOpen, setIsMobileModalOpen] = useState<boolean>(false);

  // Hydrate observations from backend database on mount & mode switch
  const fetchObservations = async () => {
    setIsRefreshing(true);
    try {
      const res = await apiFetchDetections(1, 50, mode);
      if (res?.data) {
        setLocalObservations(res.data);
      } else {
        setLocalObservations([]);
      }
    } catch {
      setLocalObservations([]);
    } finally {
      setTimeout(() => setIsRefreshing(false), 300);
    }
  };

  useEffect(() => {
    fetchObservations();
  }, [mode]);

  // Merge live incoming observations dynamically from active WebSocket stream
  useEffect(() => {
    if (activeObservations.length > 0) {
      setLocalObservations((prev) => {
        // Filter by active mode
        const relevantNew = activeObservations.filter((o) =>
          mode === 'LIVE' ? o.dataSource === 'LIVE' : o.dataSource !== 'LIVE'
        );
        const existingIds = new Set(prev.map((o) => o.observationId));
        const newOnes = relevantNew.filter((o) => !existingIds.has(o.observationId));
        if (newOnes.length === 0) return prev;
        return [...newOnes, ...prev];
      });
    }
  }, [activeObservations, mode]);

  const handleUpdateStatus = (obsId: string, newStatus: ReviewStatus) => {
    if (newStatus === 'VERIFIED' || newStatus === 'REJECTED') {
      apiReviewDetection(obsId, newStatus, 'Reviewed in Detection History').catch(() => {});
    }

    setLocalObservations((prev) =>
      prev.map((obs) => {
        if (obs.observationId === obsId) {
          return {
            ...obs,
            reviewStatus: newStatus,
            reviewedBy: 'Exhibition Operator',
            reviewedAt: new Date().toISOString()
          };
        }
        return obs;
      })
    );

    if (selectedObs && selectedObs.observationId === obsId) {
      setSelectedObs((prev) =>
        prev
          ? {
              ...prev,
              reviewStatus: newStatus,
              reviewedBy: 'Exhibition Operator',
              reviewedAt: new Date().toISOString()
            }
          : null
      );
    }
  };

  const openInspector = (obs: DetectionObservation) => {
    setSelectedObs(obs);
    setIsMobileModalOpen(true);
  };

  const closeInspector = () => {
    setIsMobileModalOpen(false);
  };

  const filtered = localObservations.filter((obs) => {
    if (classFilter !== 'ALL' && obs.predictedClass.toUpperCase() !== classFilter) {
      return false;
    }
    if (statusFilter !== 'ALL' && obs.reviewStatus !== statusFilter) {
      return false;
    }
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      const matchId = obs.observationId.toLowerCase().includes(q);
      const matchWindow = obs.windowId?.toLowerCase().includes(q);
      const matchDevice = obs.deviceId?.toLowerCase().includes(q);
      const matchClass = obs.predictedClass?.toLowerCase().includes(q);
      if (!matchId && !matchWindow && !matchDevice && !matchClass) return false;
    }
    return true;
  });

  return (
    <div className="flex flex-col w-full gap-4 sm:gap-6 max-w-7xl mx-auto pb-8">
      {/* 1. Header & Live Mission Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold font-headline text-on-surface tracking-tight">
              Detection History & Audit Trail
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-primary/10 text-primary border border-primary/20">
              {mode} Mode
            </span>
          </div>
          <p className="text-xs text-outline font-body mt-0.5">
            Audit recorded road surface anomalies, verify AI classifications, and inspect physical kinematics.
          </p>
        </div>

        {/* Action Controls & Navigation to Live Monitoring */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Mode Switcher */}
          <button
            onClick={() => setMode(mode === 'DEMO' ? 'LIVE' : 'DEMO')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-headline font-bold rounded-lg border transition-all cursor-pointer shadow-xs ${
              mode === 'LIVE'
                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40 hover:bg-emerald-500/25'
                : 'bg-primary/10 text-primary border-primary/20 hover:bg-primary/20'
            }`}
            title="Toggle between Synthetic Demo and Live ESP32 Hardware mode"
          >
            <Zap size={13} className={mode === 'LIVE' ? 'text-emerald-400 fill-emerald-400' : 'text-primary'} />
            <span>{mode === 'LIVE' ? 'Live Hardware' : 'Demo Mode'}</span>
          </button>

          {/* Refresh Feed */}
          <button
            onClick={fetchObservations}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface border border-outline-variant/30 transition-all shadow-xs cursor-pointer disabled:opacity-50"
            title="Refresh feed from MongoDB"
          >
            <RotateCw size={13} className={`text-outline ${isRefreshing ? 'animate-spin text-primary' : ''}`} />
            <span className="hidden xs:inline">Refresh</span>
          </button>

          {/* Direct Link to Live Monitoring */}
          <Link
            to="/live-monitoring"
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold font-headline bg-primary text-white hover:bg-primary/90 transition-all shadow-xs"
          >
            <Radio size={14} className={mode === 'LIVE' ? 'animate-pulse text-emerald-300' : ''} />
            <span>Live Monitoring</span>
            <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>

      {/* 2. Live Monitoring Connection Ribbon */}
      <div
        className={`p-3 sm:p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-xs transition-all ${
          mode === 'LIVE'
            ? 'bg-emerald-500/10 border-emerald-500/30 text-on-surface'
            : 'bg-surface-container-lowest border-outline-variant/25 text-on-surface'
        }`}
      >
        <div className="flex items-center gap-2.5 sm:gap-3">
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span
              className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${
                mode === 'LIVE' && livePacketCount > 0 ? 'animate-ping bg-emerald-400' : 'bg-primary'
              }`}
            />
            <span
              className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                mode === 'LIVE' && livePacketCount > 0 ? 'bg-emerald-400' : 'bg-primary'
              }`}
            />
          </span>

          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
            <span className="font-headline font-bold text-xs flex items-center gap-1.5">
              {mode === 'LIVE' ? (
                <>
                  <span className="text-emerald-400 font-mono">LIVE FEED SYNC:</span>
                  <span>{livePacketCount > 0 ? 'ESP32 Ingestion Active' : 'Standby for Hardware Batches'}</span>
                </>
              ) : (
                <>
                  <span className="text-primary font-mono">DEMO SYNC:</span>
                  <span>Calibrated Synthetic Stream Active</span>
                </>
              )}
            </span>

            {mode === 'LIVE' && (
              <span className="text-[11px] text-outline font-mono">
                {livePacketCount > 0
                  ? `${livePacketCount} batches received (50Hz) • Last: ${lastLivePacketAt || 'Just now'}`
                  : `Awaiting sensor packets on port ${BACKEND_PORT}`}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-surface-container text-outline">
            {filtered.length} Events Listed
          </span>
          <Link
            to="/live-monitoring"
            className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
          >
            <span>View Live Oscilloscopes</span>
            <ChevronRight size={13} />
          </Link>
        </div>
      </div>

      {/* 3. Search and Multi-Criteria Filter Bar */}
      <div className="bg-surface-container-lowest p-3.5 sm:p-4 rounded-xl border border-outline-variant/20 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 sm:gap-4">
        {/* Search */}
        <div className="relative flex-1 max-w-full md:max-w-md">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-outline" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by ID, Window, Device, or Class..."
            className="w-full pl-9 pr-8 py-2 text-xs bg-surface-container-low rounded-lg text-on-surface placeholder-outline focus:outline-none focus:ring-2 focus:ring-primary/20 border-none"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface p-0.5"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Filter Chips Container */}
        <div className="flex items-center flex-wrap gap-2">
          {/* Class Filters */}
          <div className="flex items-center gap-1 bg-surface-container-low p-1 rounded-lg overflow-x-auto max-w-full">
            <span className="text-[10px] font-bold uppercase tracking-wider text-outline px-1.5 shrink-0">
              Class:
            </span>
            {['ALL', 'POTHOLE', 'SPEED BREAKER', 'ROUGH ROAD'].map((cls) => (
              <button
                key={cls}
                onClick={() => setClassFilter(cls)}
                className={`px-2 sm:px-2.5 py-1 rounded text-[10px] sm:text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  classFilter === cls
                    ? 'bg-primary text-white shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {cls}
              </button>
            ))}
          </div>

          {/* Audit Filters */}
          <div className="flex items-center gap-1 bg-surface-container-low p-1 rounded-lg overflow-x-auto max-w-full">
            <span className="text-[10px] font-bold uppercase tracking-wider text-outline px-1.5 shrink-0">
              Audit:
            </span>
            {['ALL', 'UNREVIEWED', 'VERIFIED', 'REJECTED'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-2 sm:px-2.5 py-1 rounded text-[10px] sm:text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === st
                    ? 'bg-secondary text-white shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4. Main Responsive Content: Dual Mobile Card & Desktop Table Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left Container: Events List (2 Cols on Desktop, Full Width on Mobile) */}
        <div className="lg:col-span-2 flex flex-col gap-3">
          {/* A. Mobile View: Responsive Cards (< 1024px) */}
          <div className="block lg:hidden space-y-2.5">
            {filtered.length === 0 ? (
              <div className="p-8 text-center bg-surface-container-lowest rounded-xl border border-outline-variant/20 shadow-xs">
                {mode === 'LIVE' ? (
                  <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto">
                    <span className="relative flex h-3 w-3">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
                    </span>
                    <span className="font-headline font-bold text-sm text-on-surface">
                      Live ESP32 Telemetry Feed Active
                    </span>
                    <p className="text-xs text-outline leading-relaxed">
                      No road surface defects currently logged in LIVE mode. Disturbance events will stream here automatically.
                    </p>
                    <Link
                      to="/live-monitoring"
                      className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary text-white"
                    >
                      <Radio size={13} />
                      <span>Open Live Monitor</span>
                    </Link>
                  </div>
                ) : (
                  <span className="text-xs text-outline">No detection events match the selected criteria.</span>
                )}
              </div>
            ) : (
              filtered.map((obs) => {
                const isSelected = selectedObs?.observationId === obs.observationId;
                const isPothole = obs.predictedClass === 'Pothole';
                const isBreaker = obs.predictedClass === 'Speed Breaker';
                const isRough = obs.predictedClass === 'Rough Road';

                return (
                  <div
                    key={obs.observationId}
                    onClick={() => openInspector(obs)}
                    className={`p-3.5 rounded-xl border bg-surface-container-lowest transition-all cursor-pointer shadow-xs flex flex-col gap-2.5 ${
                      isSelected
                        ? 'border-primary ring-2 ring-primary/20 bg-primary/5'
                        : 'border-outline-variant/20 hover:border-outline-variant/40'
                    }`}
                  >
                    {/* Card Top: Class, Severity Tier, Source, and Time */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold ${
                            isPothole
                              ? 'bg-error-container text-on-error-container'
                              : isBreaker
                              ? 'bg-amber-100 text-amber-800'
                              : isRough
                              ? 'bg-secondary-container text-on-secondary-container'
                              : 'bg-surface-container text-on-surface'
                          }`}
                        >
                          {isPothole ? <AlertTriangle size={12} /> : isBreaker ? <Gauge size={12} /> : <Activity size={12} />}
                          {obs.predictedClass}
                        </span>

                        <span
                          className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase ${
                            obs.measuredImpactIntensity.relativeTier === 'HIGH'
                              ? 'bg-error-container text-error'
                              : 'bg-surface-container text-outline'
                          }`}
                        >
                          {obs.measuredImpactIntensity.relativeTier}
                        </span>

                        {obs.dataSource === 'LIVE' && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-400 font-mono">
                            LIVE
                          </span>
                        )}
                      </div>

                      <span className="text-[11px] font-mono text-outline">
                        {new Date(obs.timestamp).toLocaleTimeString()}
                      </span>
                    </div>

                    {/* Card Middle: Key Telemetry Strip */}
                    <div className="grid grid-cols-3 gap-2 p-2 rounded-lg bg-surface-container-low text-xs">
                      <div>
                        <span className="text-[10px] text-outline block">Peak Disturbance</span>
                        <span className="font-bold tabular-nums text-on-surface">
                          {obs.measuredImpactIntensity.peakVerticalAccelDisturbance.toFixed(2)}{' '}
                          <span className="text-[10px] font-normal text-outline">m/s²</span>
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] text-outline block">Confidence</span>
                        <span className="font-bold tabular-nums text-on-surface">
                          {(obs.modelConfidence * 100).toFixed(0)}%
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] text-outline block truncate">Coordinates</span>
                        <span className="font-mono text-[10px] text-on-surface block truncate">
                          {obs.location.lat ? `${obs.location.lat.toFixed(3)}, ${obs.location.lng?.toFixed(3)}` : 'No GPS'}
                        </span>
                      </div>
                    </div>

                    {/* Card Bottom: Review Status & Actions */}
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-outline-variant/15 text-xs">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                            obs.reviewStatus === 'VERIFIED'
                              ? 'bg-success/15 text-success'
                              : obs.reviewStatus === 'REJECTED'
                              ? 'bg-error-container/40 text-error'
                              : 'bg-surface-container text-outline'
                          }`}
                        >
                          {obs.reviewStatus === 'VERIFIED' && <CheckCircle2 size={11} />}
                          {obs.reviewStatus === 'REJECTED' && <XCircle size={11} />}
                          {obs.reviewStatus === 'UNREVIEWED' && <HelpCircle size={11} />}
                          {obs.reviewStatus}
                        </span>

                        <span className="text-[10px] font-mono text-outline truncate max-w-[120px]">
                          {obs.deviceId}
                        </span>
                      </div>

                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          title="Verify Anomaly"
                          onClick={() => handleUpdateStatus(obs.observationId, 'VERIFIED')}
                          className="px-2 py-1 rounded-md text-[11px] font-semibold bg-success/15 text-success hover:bg-success hover:text-white transition-all flex items-center gap-1"
                        >
                          <CheckCircle2 size={13} />
                          <span>Verify</span>
                        </button>
                        <button
                          title="Reject False Positive"
                          onClick={() => handleUpdateStatus(obs.observationId, 'REJECTED')}
                          className="px-2 py-1 rounded-md text-[11px] font-semibold bg-error/15 text-error hover:bg-error hover:text-white transition-all flex items-center gap-1"
                        >
                          <XCircle size={13} />
                          <span>Reject</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* B. Desktop View: Full Data Table (>= 1024px) */}
          <div className="hidden lg:block bg-surface-container-lowest rounded-xl border border-outline-variant/20 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-container-low border-b border-outline-variant/20 text-outline font-label uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Observation</th>
                    <th className="py-3 px-3">Class & Confidence</th>
                    <th className="py-3 px-3">Impact (m/s²)</th>
                    <th className="py-3 px-3">Location & Time</th>
                    <th className="py-3 px-3">Review Status</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/10 text-on-surface">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-outline">
                        {mode === 'LIVE' ? (
                          <div className="flex flex-col items-center justify-center gap-2 max-w-md mx-auto">
                            <span className="relative flex h-3 w-3">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                              <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
                            </span>
                            <span className="font-headline font-bold text-sm text-on-surface">
                              Live ESP32 Telemetry Feed Active
                            </span>
                            <p className="text-xs text-outline leading-relaxed">
                              No physical road defects detected yet in LIVE mode. The edge node is actively streaming IMU telemetry — verified disturbances will appear here in real-time.
                            </p>
                            <Link
                              to="/live-monitoring"
                              className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary text-white"
                            >
                              <Radio size={13} />
                              <span>Open Live Monitor</span>
                            </Link>
                          </div>
                        ) : (
                          <span>No detection events match the selected criteria.</span>
                        )}
                      </td>
                    </tr>
                  ) : (
                    filtered.map((obs) => {
                      const isSelected = selectedObs?.observationId === obs.observationId;
                      return (
                        <tr
                          key={obs.observationId}
                          onClick={() => setSelectedObs(obs)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-primary-container/20'
                              : 'hover:bg-surface-container-low'
                          }`}
                        >
                          <td className="py-3 px-4 font-mono font-medium text-primary">
                            <div className="flex items-center gap-1.5">
                              <span>{obs.observationId.substring(0, 16)}</span>
                              {obs.dataSource === 'LIVE' && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-400 font-mono">
                                  LIVE
                                </span>
                              )}
                            </div>
                            <span className="block text-[10px] text-outline font-sans">
                              {obs.deviceId}
                            </span>
                          </td>

                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${
                                obs.predictedClass === 'Pothole'
                                  ? 'bg-error-container text-on-error-container'
                                  : obs.predictedClass === 'Speed Breaker'
                                  ? 'bg-warning-container text-on-warning-container'
                                  : 'bg-surface-container text-on-surface'
                              }`}
                            >
                              <AlertTriangle size={12} />
                              {obs.predictedClass}
                            </span>
                            <span className="block text-[10px] text-outline mt-0.5 tabular-nums">
                              {(obs.modelConfidence * 100).toFixed(0)}% confidence
                            </span>
                          </td>

                          <td className="py-3 px-3">
                            <span className="font-semibold tabular-nums text-on-surface">
                              {obs.measuredImpactIntensity.peakVerticalAccelDisturbance.toFixed(2)}
                            </span>
                            <span
                              className={`ml-1.5 px-1.5 py-0.2 rounded text-[9px] font-bold uppercase ${
                                obs.measuredImpactIntensity.relativeTier === 'HIGH'
                                  ? 'bg-error-container text-tertiary'
                                  : 'bg-surface-container text-outline'
                              }`}
                            >
                              {obs.measuredImpactIntensity.relativeTier}
                            </span>
                          </td>

                          <td className="py-3 px-3">
                            <span className="font-mono text-[11px] text-on-surface block">
                              {obs.location.lat
                                ? `${obs.location.lat.toFixed(4)}, ${obs.location.lng?.toFixed(4)}`
                                : 'No GPS'}
                            </span>
                            <span className="text-[10px] text-outline">
                              {new Date(obs.timestamp).toLocaleTimeString()}
                            </span>
                          </td>

                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                obs.reviewStatus === 'VERIFIED'
                                  ? 'bg-success/15 text-success'
                                  : obs.reviewStatus === 'REJECTED'
                                  ? 'bg-tertiary-container/20 text-tertiary'
                                  : 'bg-surface-container text-outline'
                              }`}
                            >
                              {obs.reviewStatus === 'VERIFIED' && <CheckCircle2 size={11} />}
                              {obs.reviewStatus === 'REJECTED' && <XCircle size={11} />}
                              {obs.reviewStatus === 'UNREVIEWED' && <HelpCircle size={11} />}
                              {obs.reviewStatus}
                            </span>
                          </td>

                          <td className="py-3 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1">
                              <button
                                title="Mark Verified"
                                onClick={() => handleUpdateStatus(obs.observationId, 'VERIFIED')}
                                className="p-1.5 rounded hover:bg-success/20 text-success transition-colors cursor-pointer"
                              >
                                <CheckCircle2 size={15} />
                              </button>
                              <button
                                title="Reject False Positive"
                                onClick={() => handleUpdateStatus(obs.observationId, 'REJECTED')}
                                className="p-1.5 rounded hover:bg-tertiary/20 text-tertiary transition-colors cursor-pointer"
                              >
                                <XCircle size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Container: Observation Inspector Drawer (Desktop Sticky Sidebar) */}
        <div className="hidden lg:flex lg:sticky lg:top-6 bg-surface-container-lowest p-5 rounded-xl border border-outline-variant/20 shadow-xs flex-col gap-4">
          <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
            <span className="text-xs font-label font-bold uppercase tracking-wider text-outline flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-primary" />
              Observation Inspector
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-surface-container text-outline">
              {selectedObs?.dataSource ?? mode}
            </span>
          </div>

          {selectedObs ? (
            <div className="flex flex-col gap-3 text-xs">
              <div className="bg-surface-container-low p-3 rounded-lg">
                <span className="text-[10px] font-label font-bold uppercase text-outline block">Observation ID</span>
                <span className="font-mono font-semibold text-primary text-xs break-all">
                  {selectedObs.observationId}
                </span>
                <span className="text-[10px] text-outline font-sans block mt-1">
                  Device: {selectedObs.deviceId} • Session: {selectedObs.sessionId || 'active'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-surface-container-low p-3 rounded-lg">
                  <span className="text-[10px] font-label font-bold uppercase text-outline block">Predicted Class</span>
                  <span className="font-bold text-on-surface text-sm block mt-0.5">
                    {selectedObs.predictedClass}
                  </span>
                  <span className="text-[10px] text-outline block mt-0.5">
                    Tier: {selectedObs.measuredImpactIntensity.relativeTier}
                  </span>
                </div>

                <div className="bg-surface-container-low p-3 rounded-lg">
                  <span className="text-[10px] font-label font-bold uppercase text-outline block">Model Confidence</span>
                  <span className="font-bold text-on-surface text-sm block mt-0.5">
                    {(selectedObs.modelConfidence * 100).toFixed(1)}%
                  </span>
                  <span className="text-[10px] text-success block mt-0.5">ExtraTrees Calibrated</span>
                </div>
              </div>

              <div className="bg-surface-container-low p-3 rounded-lg flex flex-col gap-1.5">
                <span className="text-[10px] font-label font-bold uppercase text-outline">Physical Dynamics</span>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-outline">Peak Vertical Disturbance:</span>
                  <span className="font-semibold text-tertiary">
                    {selectedObs.measuredImpactIntensity.peakVerticalAccelDisturbance.toFixed(2)} m/s²
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-outline">Peak Jerk RMS:</span>
                  <span className="font-semibold text-on-surface">
                    {selectedObs.measuredImpactIntensity.peakJerkRms.toFixed(1)} m/s³
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-outline">Window Duration:</span>
                  <span className="font-semibold text-on-surface font-mono">
                    64 samples (1.28s)
                  </span>
                </div>
              </div>

              <div className="bg-surface-container-low p-3 rounded-lg flex flex-col gap-1.5">
                <span className="text-[10px] font-label font-bold uppercase text-outline">GPS Telemetry</span>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-outline">Coordinates:</span>
                  <span className="font-mono text-on-surface">
                    {selectedObs.location.lat
                      ? `${selectedObs.location.lat.toFixed(5)}, ${selectedObs.location.lng?.toFixed(5)}`
                      : 'No GPS Fix'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-outline">Fix Status:</span>
                  <span className="font-semibold text-on-surface">
                    {selectedObs.location.gpsStatus} (HDOP: {selectedObs.location.hdop ?? '1.1'})
                  </span>
                </div>
              </div>

              {/* Live Link Affordance */}
              <Link
                to="/live-monitoring"
                className="p-2.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 text-on-surface flex items-center justify-between text-xs font-semibold transition-all"
              >
                <span className="flex items-center gap-1.5">
                  <Radio size={14} className="text-primary" />
                  <span>View Waveform in Live Monitor</span>
                </span>
                <ArrowUpRight size={13} className="text-outline" />
              </Link>

              {/* Review Audit Controls */}
              <div className="pt-2 border-t border-outline-variant/20 flex flex-col gap-2">
                <span className="text-[10px] font-label font-bold uppercase text-outline">Audit Review</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleUpdateStatus(selectedObs.observationId, 'VERIFIED')}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      selectedObs.reviewStatus === 'VERIFIED'
                        ? 'bg-success text-white shadow-xs'
                        : 'bg-surface-container-low text-on-surface hover:bg-success/20 hover:text-success'
                    }`}
                  >
                    <CheckCircle2 size={14} />
                    Verified
                  </button>

                  <button
                    onClick={() => handleUpdateStatus(selectedObs.observationId, 'REJECTED')}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      selectedObs.reviewStatus === 'REJECTED'
                        ? 'bg-tertiary text-white shadow-xs'
                        : 'bg-surface-container-low text-on-surface hover:bg-tertiary/20 hover:text-tertiary'
                    }`}
                  >
                    <XCircle size={14} />
                    Reject
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-outline text-xs leading-relaxed">
              Select an observation from the events table to inspect kinematic wave details, coordinates, and audit history.
            </div>
          )}
        </div>
      </div>

      {/* 5. Mobile Inspector Bottom Sheet Modal (< 1024px) */}
      {isMobileModalOpen && selectedObs && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end justify-center p-0 sm:p-4">
          <div
            className="w-full max-w-lg bg-surface-container-lowest rounded-t-2xl sm:rounded-2xl p-4 sm:p-5 border border-outline-variant/30 shadow-xl max-h-[85vh] overflow-y-auto flex flex-col gap-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-2.5 border-b border-outline-variant/20">
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-primary" />
                <h3 className="font-headline font-bold text-sm text-on-surface">
                  Observation Inspector
                </h3>
              </div>
              <button
                onClick={closeInspector}
                className="p-1.5 rounded-lg hover:bg-surface-container text-outline hover:text-on-surface transition-all cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="bg-surface-container-low p-3 rounded-lg">
              <span className="text-[10px] font-label font-bold uppercase text-outline block">Observation ID</span>
              <span className="font-mono font-semibold text-primary text-xs break-all">
                {selectedObs.observationId}
              </span>
              <span className="text-[10px] text-outline font-sans block mt-1">
                Device: {selectedObs.deviceId} • {new Date(selectedObs.timestamp).toLocaleString()}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-surface-container-low p-2.5 rounded-lg">
                <span className="text-[10px] font-label font-bold uppercase text-outline block">Class & Severity</span>
                <span className="font-bold text-on-surface text-sm block mt-0.5">
                  {selectedObs.predictedClass}
                </span>
                <span className="text-[10px] text-outline">
                  Tier: {selectedObs.measuredImpactIntensity.relativeTier}
                </span>
              </div>

              <div className="bg-surface-container-low p-2.5 rounded-lg">
                <span className="text-[10px] font-label font-bold uppercase text-outline block">AI Confidence</span>
                <span className="font-bold text-on-surface text-sm block mt-0.5">
                  {(selectedObs.modelConfidence * 100).toFixed(1)}%
                </span>
                <span className="text-[10px] text-success">ExtraTrees v1.0</span>
              </div>
            </div>

            <div className="bg-surface-container-low p-3 rounded-lg flex flex-col gap-1.5 text-xs">
              <span className="text-[10px] font-label font-bold uppercase text-outline">Physical Dynamics</span>
              <div className="flex items-center justify-between">
                <span className="text-outline">Peak Vertical Disturbance:</span>
                <span className="font-semibold text-tertiary">
                  {selectedObs.measuredImpactIntensity.peakVerticalAccelDisturbance.toFixed(2)} m/s²
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-outline">Peak Jerk RMS:</span>
                <span className="font-semibold text-on-surface">
                  {selectedObs.measuredImpactIntensity.peakJerkRms.toFixed(1)} m/s³
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-outline">GPS Location:</span>
                <span className="font-mono text-on-surface">
                  {selectedObs.location.lat
                    ? `${selectedObs.location.lat.toFixed(4)}, ${selectedObs.location.lng?.toFixed(4)}`
                    : 'No GPS'}
                </span>
              </div>
            </div>

            {/* Jump to Live Monitoring */}
            <Link
              to="/live-monitoring"
              onClick={closeInspector}
              className="p-2.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 text-on-surface flex items-center justify-between text-xs font-semibold"
            >
              <span className="flex items-center gap-1.5">
                <Radio size={14} className="text-primary" />
                <span>Open in Live Monitoring</span>
              </span>
              <ArrowUpRight size={13} className="text-outline" />
            </Link>

            {/* Modal Footer Controls */}
            <div className="pt-2 border-t border-outline-variant/20 flex items-center gap-2">
              <button
                onClick={() => {
                  handleUpdateStatus(selectedObs.observationId, 'VERIFIED');
                  closeInspector();
                }}
                className={`flex-1 py-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  selectedObs.reviewStatus === 'VERIFIED'
                    ? 'bg-success text-white'
                    : 'bg-success/20 text-success hover:bg-success hover:text-white'
                }`}
              >
                <CheckCircle2 size={15} />
                <span>Verify</span>
              </button>

              <button
                onClick={() => {
                  handleUpdateStatus(selectedObs.observationId, 'REJECTED');
                  closeInspector();
                }}
                className={`flex-1 py-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  selectedObs.reviewStatus === 'REJECTED'
                    ? 'bg-error text-white'
                    : 'bg-error/20 text-error hover:bg-error hover:text-white'
                }`}
              >
                <XCircle size={15} />
                <span>Reject</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
