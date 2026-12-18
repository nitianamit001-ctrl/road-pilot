import React from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { SimulationBanner } from './SimulationBanner';
import { useDemoTelemetry } from '../../context/DemoTelemetryContext';

export const AppShell: React.FC = () => {
  const { mobileNavOpen, setMobileNavOpen } = useDemoTelemetry();

  return (
    <div className="min-h-screen bg-surface flex flex-col antialiased">
      {/* Mobile Backdrop Overlay */}
      {mobileNavOpen && (
        <div
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 bg-black/40 backdrop-blur-xs z-40 lg:hidden transition-opacity"
          aria-hidden="true"
        />
      )}

      {/* Sidebar with responsive off-canvas behavior */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="lg:pl-72 pl-0 flex flex-col min-h-screen transition-all">
        <Header />
        <main className="w-full pt-16 flex-1 flex flex-col">
          <SimulationBanner />
          <div className="p-4 sm:p-6 lg:p-8 flex-1 transition-opacity duration-300">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
