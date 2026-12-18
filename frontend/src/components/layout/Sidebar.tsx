import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Activity,
  Map,
  BrainCircuit,
  Route,
  History,
  Cpu,
  FileText,
  Settings,
  X
} from 'lucide-react';
import { useDemoTelemetry } from '../../context/DemoTelemetryContext';

interface NavItem {
  name: string;
  path: string;
  icon: React.ReactNode;
  badge?: string;
  hasPulse?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { name: 'Dashboard', path: '/', icon: <LayoutDashboard size={19} /> },
  { name: 'Live Monitoring', path: '/live-monitoring', icon: <Activity size={19} />, hasPulse: true },
  { name: 'Pothole Map', path: '/pothole-map', icon: <Map size={19} /> },
  { name: 'AI Analytics', path: '/ai-analytics', icon: <BrainCircuit size={19} /> },
  { name: 'Road Health', path: '/road-health', icon: <Route size={19} />, badge: 'v2' },
  { name: 'Detection History', path: '/detection-history', icon: <History size={19} /> },
  { name: 'Devices', path: '/devices', icon: <Cpu size={19} /> },
  { name: 'Reports', path: '/reports', icon: <FileText size={19} />, badge: 'v2' },
  { name: 'Settings', path: '/settings', icon: <Settings size={19} /> },
];

export const Sidebar: React.FC = () => {
  const { mobileNavOpen, setMobileNavOpen } = useDemoTelemetry();

  return (
    <aside
      className={`fixed left-0 top-0 h-screen w-72 bg-surface-container-lowest shadow-[0_1px_8px_rgba(0,0,0,0.04)] z-50 flex flex-col justify-between border-r border-outline-variant/30 transition-transform duration-300 ease-in-out lg:translate-x-0 ${
        mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <div className="flex flex-col overflow-y-auto">
        {/* Brand Header */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-outline-variant/20 shrink-0">
          <NavLink
            to="/"
            onClick={() => setMobileNavOpen(false)}
            className="flex items-center hover:opacity-90 transition-opacity"
          >
            <img
              src="/logo-blue.png"
              alt="RoadPilot Logo"
              className="h-8 w-auto object-contain"
            />
          </NavLink>

          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-label font-bold uppercase tracking-wider bg-surface-container text-primary shrink-0">
              v1.0 MVP
            </span>
            {/* Mobile close button */}
            <button
              onClick={() => setMobileNavOpen(false)}
              className="p-1 rounded-md text-on-surface-variant hover:bg-surface-container lg:hidden"
              aria-label="Close navigation"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Section Label */}
        <div className="px-6 pt-5 pb-2">
          <span className="text-[11px] font-label font-bold uppercase tracking-wider text-outline">
            Operational Telemetry
          </span>
        </div>

        {/* Navigation Items */}
        <nav className="flex flex-col gap-1 px-4">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              onClick={() => setMobileNavOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm transition-all duration-150 ${
                  isActive
                    ? 'bg-primary-container text-on-primary-container font-semibold shadow-sm'
                    : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                }`
              }
            >
              <span className="shrink-0">{item.icon}</span>
              <span className="font-medium truncate">{item.name}</span>

              {item.hasPulse && (
                <span className="ml-auto h-2 w-2 rounded-full bg-tertiary-container animate-pulse" />
              )}

              {item.badge && (
                <span className="ml-auto px-1.5 py-0.2 rounded text-[10px] font-label font-bold uppercase bg-surface-container text-outline">
                  {item.badge}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Sidebar Footer Widget */}
      <div className="p-4 border-t border-outline-variant/20 bg-surface-container-lowest shrink-0">
        <div className="bg-surface-container-low rounded-lg p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <img src="/app-icon.png" alt="Node Icon" className="w-4 h-4 rounded object-contain" />
              <span className="text-[11px] font-label font-bold uppercase tracking-wider text-outline">
                Telemetry Status
              </span>
            </div>
            <span className="text-xs font-semibold text-secondary font-headline">
              Calibrated
            </span>
          </div>
          <div className="w-full bg-surface-container-high h-1.5 rounded-full overflow-hidden">
            <div className="bg-secondary h-full rounded-full w-[99%]" />
          </div>
          <div className="flex items-center justify-between text-[11px] text-on-surface-variant">
            <span>Active Unit: ESP32-01</span>
            <span>Freq: 50Hz</span>
          </div>
        </div>
      </div>
    </aside>
  );
};
