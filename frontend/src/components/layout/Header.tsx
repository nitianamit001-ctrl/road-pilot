import React, { useState, useEffect } from 'react';
import { Search, Bell, User, Clock, Menu, WifiOff, Cpu } from 'lucide-react';
import { useDemoTelemetry } from '../../context/DemoTelemetryContext';

export const Header: React.FC = () => {
  const {
    mode,
    setMode,
    kpis,
    connectionStatus,
    setConnectionStatus,
    modelStatus,
    setModelStatus,
    setMobileNavOpen
  } = useDemoTelemetry();
  const [timeStr, setTimeStr] = useState<string>('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTimeStr(now.toTimeString().split(' ')[0] + ' UTC');
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <header className="fixed top-0 left-0 lg:left-72 right-0 h-16 bg-surface-container-lowest/95 backdrop-blur-xl border-b border-outline-variant/20 shadow-[0_1px_8px_rgba(0,0,0,0.04)] z-40 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 transition-all">
      {/* Mobile Menu Button + Search Input */}
      <div className="flex items-center gap-3 flex-1 max-w-xl">
        <button
          onClick={() => setMobileNavOpen(true)}
          className="p-2 -ml-2 rounded-lg text-on-surface hover:bg-surface-container-low lg:hidden shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>

        <div className="relative w-full max-w-md">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-outline shrink-0" />
          <input
            type="search"
            placeholder="Search devices, nodes, logs..."
            className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm bg-surface-container-low rounded-lg text-on-surface placeholder:text-outline/70 focus:outline-none focus:ring-2 focus:ring-primary/20 border-none transition-all"
          />
        </div>
      </div>

      {/* Header Controls & Status Badges */}
      <div className="flex items-center gap-2 sm:gap-4 shrink-0">
        {/* Connection State Toggle Pill (For Exhibition Demo) */}
        <button
          onClick={() =>
            setConnectionStatus(connectionStatus === 'CONNECTED' ? 'DISCONNECTED' : 'CONNECTED')
          }
          title="Click to toggle simulated sensor connection status"
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
            connectionStatus === 'CONNECTED'
              ? 'bg-surface-container-low text-on-surface border-outline-variant/30 hover:bg-surface-container'
              : 'bg-error-container text-tertiary border-error/30 hover:bg-error-container/80'
          }`}
        >
          {connectionStatus === 'CONNECTED' ? (
            <>
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-secondary" />
              </span>
              <span className="hidden sm:inline text-on-surface font-headline">Node Online</span>
            </>
          ) : (
            <>
              <WifiOff size={13} className="text-tertiary" />
              <span className="text-tertiary font-headline font-bold">Node Disconnected</span>
            </>
          )}
        </button>

        {/* Model Status Toggle Pill (Decoupled State Testing) */}
        <button
          onClick={() =>
            setModelStatus(modelStatus === 'AVAILABLE' ? 'UNAVAILABLE' : 'AVAILABLE')
          }
          title="Click to simulate AI service failure while raw telemetry streams"
          className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
            modelStatus === 'AVAILABLE'
              ? 'bg-surface-container-low text-on-surface border-outline-variant/30 hover:bg-surface-container'
              : 'bg-warning-container text-warning border-warning/30 hover:bg-warning-container/80'
          }`}
        >
          <Cpu size={13} className={modelStatus === 'AVAILABLE' ? 'text-primary' : 'text-warning'} />
          <span className="font-headline">
            {modelStatus === 'AVAILABLE' ? 'AI Model Online' : 'AI Service Offline'}
          </span>
        </button>

        {/* Interactive Mode Toggle Pill (Demo Simulation <-> Live Hardware) */}
        <button
          onClick={() => setMode(mode === 'DEMO' ? 'LIVE' : 'DEMO')}
          title="Click to toggle between Synthetic Demo Simulation and Live Physical ESP32 Hardware mode"
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-headline font-bold border transition-all cursor-pointer shadow-2xs ${
            mode === 'LIVE'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700/60'
              : 'bg-surface-container-low text-on-surface border-outline-variant/30 hover:bg-surface-container'
          }`}
        >
          <span className="relative flex h-2 w-2">
            <span
              className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                mode === 'LIVE' ? 'bg-emerald-500' : 'bg-primary'
              }`}
            />
            <span
              className={`relative inline-flex rounded-full h-2 w-2 ${
                mode === 'LIVE' ? 'bg-emerald-500' : 'bg-primary'
              }`}
            />
          </span>
          <span className="tracking-wide uppercase text-[10px] sm:text-[11px]">
            {mode === 'LIVE' ? 'Live Hardware' : 'Demo Mode'}
          </span>
        </button>

        {/* Time Capsule */}
        <div className="hidden xl:flex items-center gap-1.5 text-on-surface-variant font-label text-[11px] px-2.5 py-1 rounded-lg bg-surface-container-low border border-outline-variant/30">
          <Clock size={13} className="text-outline" />
          <span className="tabular-nums font-mono">{timeStr}</span>
        </div>

        {/* Notifications Icon with Badge */}
        <div className="relative">
          <button
            title="Notifications"
            className="w-8 sm:w-9 h-8 sm:h-9 rounded-lg bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-on-surface transition-colors cursor-pointer"
          >
            <Bell size={17} />
          </button>
          {kpis.criticalAlertsCount > 0 && (
            <span className="absolute -top-1 -right-1 h-4 min-w-[1.1rem] px-1 bg-rose-600 text-white rounded-full text-[10px] font-bold flex items-center justify-center shadow-xs ring-2 ring-surface-container-lowest">
              {kpis.criticalAlertsCount > 99 ? '99+' : kpis.criticalAlertsCount}
            </span>
          )}
        </div>

        <div className="h-7 w-px bg-outline-variant/30 hidden sm:block" />

        {/* User Account Capsule */}
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-white shrink-0">
            <User size={15} />
          </div>
          <div className="hidden sm:flex flex-col text-left">
            <span className="text-xs font-semibold text-on-surface font-headline leading-none">
              Exhibition Operator
            </span>
            <span className="text-[10px] text-on-surface-variant leading-tight mt-0.5">
              Engineering Guest
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
