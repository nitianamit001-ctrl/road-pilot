import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { DemoTelemetryProvider } from './context/DemoTelemetryContext';
import { AppShell } from './components/layout/AppShell';
import { Dashboard } from './pages/Dashboard';
import { LiveMonitoring } from './pages/LiveMonitoring';
import { PotholeMap } from './pages/PotholeMap';
import { AiAnalytics } from './pages/AiAnalytics';
import { RoadHealth } from './pages/RoadHealth';
import { DetectionHistory } from './pages/DetectionHistory';
import { Devices } from './pages/Devices';
import { Reports } from './pages/Reports';
import { Settings } from './pages/Settings';

export const App: React.FC = () => {
  return (
    <DemoTelemetryProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<AppShell />}>
            <Route index element={<Dashboard />} />
            <Route path="live-monitoring" element={<LiveMonitoring />} />
            <Route path="pothole-map" element={<PotholeMap />} />
            <Route path="ai-analytics" element={<AiAnalytics />} />
            <Route path="road-health" element={<RoadHealth />} />
            <Route path="detection-history" element={<DetectionHistory />} />
            <Route path="devices" element={<Devices />} />
            <Route path="reports" element={<Reports />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </DemoTelemetryProvider>
  );
};

export default App;

