import React, { useState, useEffect, useCallback } from 'react';
import { useDemoTelemetry } from '../../context/DemoTelemetryContext';
import { API_BASE, apiFetchNetworkInfo } from '../../lib/api';
import { Radio, Zap, RotateCcw, Copy, Check } from 'lucide-react';

export const SimulationBanner: React.FC = () => {
  const { mode, setMode, modeNotice, livePacketCount, lastLivePacketAt } = useDemoTelemetry();
  const [copied, setCopied] = useState(false);
  const [dynamicIngestUrl, setDynamicIngestUrl] = useState<string>(`${API_BASE}/telemetry`);

  const refreshNetworkInfo = useCallback(async () => {
    const info = await apiFetchNetworkInfo();
    if (info?.ingestUrl) {
      setDynamicIngestUrl(info.ingestUrl);
    }
  }, []);

  useEffect(() => {
    refreshNetworkInfo();
    const handleFocus = () => {
      refreshNetworkInfo();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [refreshNetworkInfo, mode]);

  const ingestUrl = dynamicIngestUrl;

  const copyEndpoint = () => {
    navigator.clipboard?.writeText(ingestUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      {/* Floating Transition Toast on Mode Switch */}
      {modeNotice && (
        <div className="fixed top-20 right-6 z-50 transition-all duration-300 ease-out transform translate-y-0 opacity-100">
          <div
            className={`flex items-center gap-3 px-4 py-3 rounded-xl shadow-xl border backdrop-blur-md text-xs font-headline ${
              modeNotice.type === 'LIVE'
                ? 'bg-emerald-950/95 text-emerald-100 border-emerald-500/60 shadow-emerald-950/40'
                : 'bg-slate-900/95 text-sky-100 border-sky-500/60 shadow-slate-950/40'
            }`}
          >
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span
                className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                  modeNotice.type === 'LIVE' ? 'bg-emerald-400' : 'bg-sky-400'
                }`}
              />
              <span
                className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                  modeNotice.type === 'LIVE' ? 'bg-emerald-400' : 'bg-sky-400'
                }`}
              />
            </span>
            <span className="leading-snug">{modeNotice.message}</span>
          </div>
        </div>
      )}

      {/* Professional Unified Global Banner */}
      <div
        className={`w-full border-b px-4 sm:px-6 py-2 flex items-center justify-between text-xs transition-colors duration-200 shadow-2xs ${
          mode === 'LIVE'
            ? 'bg-emerald-50/90 text-emerald-950 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-100 dark:border-emerald-800/50'
            : 'bg-slate-50 text-slate-800 border-slate-200 dark:bg-slate-900/70 dark:text-slate-200 dark:border-slate-800'
        }`}
      >
        <div className="flex items-center gap-2.5 flex-wrap min-w-0">
          <span
            className={`flex h-2.5 w-2.5 rounded-full shrink-0 ${
              mode === 'LIVE' ? 'bg-emerald-500 animate-pulse' : 'bg-primary animate-pulse'
            }`}
          />
          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-headline font-bold tracking-wide uppercase ${
            mode === 'LIVE'
              ? 'bg-emerald-600 text-white shadow-2xs'
              : 'bg-primary text-white shadow-2xs'
          }`}>
            {mode === 'LIVE' ? <Radio size={12} className="animate-pulse" /> : <Zap size={12} />}
            <span>{mode === 'LIVE' ? 'LIVE HARDWARE' : 'EXHIBITION DEMO'}</span>
          </span>

          <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">|</span>

          <span className="text-xs font-body truncate">
            {mode === 'LIVE' ? (
              <>
                <span className="hidden md:inline text-slate-600 dark:text-slate-300">Listening: </span>
                <button
                  onClick={copyEndpoint}
                  title="Click to copy ESP32 Ingestion URL"
                  className="inline-flex items-center gap-1 font-mono font-bold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer bg-emerald-100/70 dark:bg-emerald-900/40 px-1.5 py-0.5 rounded text-[11px]"
                >
                  <span>{ingestUrl}</span>
                  {copied ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                </button>
                <span className="ml-2 text-slate-600 dark:text-slate-400">
                  Batches: <strong className="font-mono text-emerald-700 dark:text-emerald-300 font-bold">{livePacketCount}</strong>
                  {lastLivePacketAt ? ` (Last: ${lastLivePacketAt})` : ' (Awaiting ESP32)'}
                </span>
              </>
            ) : (
              <span className="text-slate-600 dark:text-slate-300">
                Synthetic 50Hz rover kinematic demonstration telemetry active.
              </span>
            )}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0 ml-3">
          <button
            onClick={() => setMode(mode === 'LIVE' ? 'DEMO' : 'LIVE')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-headline font-semibold transition-all cursor-pointer shadow-2xs ${
              mode === 'LIVE'
                ? 'bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-900/60 dark:hover:bg-emerald-800/80 dark:text-emerald-100 dark:border-emerald-700'
                : 'bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20'
            }`}
            title={`Switch to ${mode === 'LIVE' ? 'Synthetic Demo Simulation' : 'Live ESP32 Hardware'}`}
          >
            {mode === 'LIVE' ? (
              <>
                <RotateCcw size={12} />
                <span>Switch to Demo</span>
              </>
            ) : (
              <>
                <Zap size={12} className="text-primary fill-primary" />
                <span>Switch to Live</span>
              </>
            )}
          </button>
        </div>
      </div>
    </>
  );
};
