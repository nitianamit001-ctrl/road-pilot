import React from 'react';
import { Route, Clock, CheckCircle } from 'lucide-react';

export const RoadHealth: React.FC = () => {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] max-w-xl mx-auto text-center px-4">
      <div className="w-16 h-16 rounded-2xl bg-surface-container flex items-center justify-center text-primary mb-5 shadow-sm border border-outline-variant/30">
        <Route size={32} />
      </div>

      <span className="px-3 py-1 rounded-full text-xs font-label font-bold uppercase tracking-wider bg-secondary-fixed text-primary mb-3">
        Release 2 Milestone — In Development
      </span>

      <h1 className="text-2xl font-bold font-headline text-on-surface tracking-tight mb-2">
        Road Health Index & Degradation Analytics
      </h1>

      <p className="text-sm text-on-surface-variant font-body mb-6 leading-relaxed">
        Road health scoring requires continuous multi-pass coverage and fleet-scale degradation modeling. This specialist enterprise capability is scheduled for Release 2 deployment.
      </p>

      <div className="w-full bg-surface-container-lowest p-5 rounded-xl border border-outline-variant/20 shadow-sm text-left mb-6">
        <span className="text-xs font-label font-bold uppercase tracking-wider text-outline block mb-3">
          Upcoming Capabilities in Release 2
        </span>
        <div className="flex flex-col gap-2.5 text-xs text-on-surface">
          <div className="flex items-center gap-2">
            <CheckCircle size={15} className="text-primary shrink-0" />
            <span>Cumulative Surface Degradation Index (0 - 100 scoring per road segment)</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle size={15} className="text-primary shrink-0" />
            <span>Multi-Pass Temporal Comparison & Pothole Growth Rate Tracking</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle size={15} className="text-primary shrink-0" />
            <span>Municipal Maintenance Priority Heatmaps with Budget Planning</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs text-outline">
        <Clock size={14} />
        <span>Status: Formally deferred per approved Release 1 scope variance</span>
      </div>
    </div>
  );
};
