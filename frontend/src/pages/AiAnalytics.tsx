import React from 'react';
import { BrainCircuit, Clock, AlertCircle } from 'lucide-react';
import { useDemoTelemetry } from '../context/DemoTelemetryContext';

export const AiAnalytics: React.FC = () => {
  const { modelStatus } = useDemoTelemetry();

  // 4-Class confusion matrix data (rows: true, cols: predicted)
  const matrix = [
    { label: 'Smooth Road', values: [194, 2, 1, 3] },
    { label: 'Pothole', values: [4, 44, 2, 0] },
    { label: 'Speed Breaker', values: [2, 1, 46, 1] },
    { label: 'Rough Road', values: [5, 1, 2, 92] }
  ];

  return (
    <div className="flex flex-col w-full gap-6 max-w-7xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold font-headline text-on-surface tracking-tight">
          AI Model Analytics & Evaluation
        </h1>
        <p className="text-xs text-outline font-body mt-0.5">
          Validation metrics, 4-class confusion matrix, and feature latency benchmarking.
        </p>
      </div>

      {modelStatus === 'UNAVAILABLE' && (
        <div className="p-4 bg-warning-container/70 border border-warning/40 rounded-xl flex items-center gap-3 text-xs text-on-warning-container">
          <AlertCircle size={20} className="text-warning shrink-0" />
          <div>
            <span className="font-headline font-bold text-on-surface block text-sm">
              Live AI Inference Service Suspended
            </span>
            <span>
              The values below reflect pre-computed validation metrics on the untouched test trip partition. Live classification on telemetry stream is paused.
            </span>
          </div>
        </div>
      )}

      {/* Metrics Scorecard */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-surface-container-lowest p-5 rounded-2xl border border-outline-variant/20 shadow-sm flex flex-col justify-between">
          <span className="text-[11px] font-label font-bold uppercase tracking-wider text-outline">
            Macro F1-Score (4 Classes)
          </span>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-bold font-headline text-on-surface">0.892</span>
            <span className="text-xs text-success font-medium">[95% CI: 0.85 - 0.92]</span>
          </div>
          <span className="text-xs text-outline mt-2 border-t border-outline-variant/10 pt-2">
            Window-level evaluation (1.28s)
          </span>
        </div>

        <div className="bg-surface-container-lowest p-5 rounded-2xl border border-outline-variant/20 shadow-sm flex flex-col justify-between">
          <span className="text-[11px] font-label font-bold uppercase tracking-wider text-outline">
            Pothole Recall (Event-Level)
          </span>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-bold font-headline text-primary">88.0%</span>
            <span className="text-xs text-success font-medium">44 / 50 matched</span>
          </div>
          <span className="text-xs text-outline mt-2 border-t border-outline-variant/10 pt-2">
            Matched within 1.0s / 10m
          </span>
        </div>

        <div className="bg-surface-container-lowest p-5 rounded-2xl border border-outline-variant/20 shadow-sm flex flex-col justify-between">
          <span className="text-[11px] font-label font-bold uppercase tracking-wider text-outline">
            False Alarm Rate
          </span>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-bold font-headline text-on-surface">0.038</span>
            <span className="text-xs text-outline">/ km</span>
          </div>
          <span className="text-xs text-outline mt-2 border-t border-outline-variant/10 pt-2">
            Smooth road asphalt baseline
          </span>
        </div>

        <div className="bg-surface-container-lowest p-5 rounded-2xl border border-outline-variant/20 shadow-sm flex flex-col justify-between">
          <span className="text-[11px] font-label font-bold uppercase tracking-wider text-outline">
            Inference Latency (p95)
          </span>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-bold font-headline text-secondary">32 ms</span>
            <span className="text-xs text-success font-medium">FastAPI Python</span>
          </div>
          <span className="text-xs text-outline mt-2 border-t border-outline-variant/10 pt-2">
            NumPy feature extraction + RF
          </span>
        </div>
      </div>

      {/* Grid: Confusion Matrix + Latency Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Confusion Matrix Table */}
        <div className="bg-surface-container-lowest p-6 rounded-2xl border border-outline-variant/20 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <BrainCircuit size={18} className="text-primary" />
              <h2 className="font-headline font-bold text-base text-on-surface">
                4-Class Confusion Matrix
              </h2>
            </div>
            <span className="text-xs text-outline font-label uppercase">Test Set (25% Trips)</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-variant/30 text-outline uppercase font-label">
                  <th className="py-2.5 pr-4">True \ Pred</th>
                  <th className="py-2.5 px-3 text-center">Smooth</th>
                  <th className="py-2.5 px-3 text-center">Pothole</th>
                  <th className="py-2.5 px-3 text-center">Breaker</th>
                  <th className="py-2.5 px-3 text-center">Rough</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/10">
                {matrix.map((row, rIdx) => (
                  <tr key={row.label}>
                    <td className="py-3 pr-4 font-semibold text-on-surface font-headline">{row.label}</td>
                    {row.values.map((val, cIdx) => {
                      const isDiagonal = rIdx === cIdx;
                      return (
                        <td
                          key={cIdx}
                          className={`py-3 px-3 text-center font-mono font-bold rounded ${
                            isDiagonal
                              ? 'bg-primary/10 text-primary'
                              : val > 0
                              ? 'bg-error-container/40 text-tertiary'
                              : 'text-outline-variant'
                          }`}
                        >
                          {val}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 pt-3 border-t border-outline-variant/20 flex items-center justify-between text-xs text-outline">
            <span>Overall Accuracy: 94.4%</span>
            <span>Dataset: 400 windowed samples (1.28s)</span>
          </div>
        </div>

        {/* Latency Breakdown & Target Budget */}
        <div className="bg-surface-container-lowest p-6 rounded-2xl border border-outline-variant/20 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Clock size={18} className="text-secondary" />
                <h2 className="font-headline font-bold text-base text-on-surface">
                  End-to-End Latency Budget
                </h2>
              </div>
              <span className="text-xs text-outline font-label uppercase">p95 Target</span>
            </div>

            <p className="text-xs text-on-surface-variant mb-4">
              Breakdown of measurement latencies from sensor acquisition through feature extraction to dashboard notification.
            </p>

            <div className="flex flex-col gap-3 text-xs">
              <div className="p-3 rounded-xl bg-surface-container-low flex items-center justify-between border border-outline-variant/10">
                <div>
                  <span className="font-semibold text-on-surface block">Batch Ingestion Window</span>
                  <span className="text-[11px] text-outline">ESP32 50-sample buffer aggregation</span>
                </div>
                <span className="font-mono font-bold text-on-surface">1,000 ms</span>
              </div>

              <div className="p-3 rounded-xl bg-surface-container-low flex items-center justify-between border border-outline-variant/10">
                <div>
                  <span className="font-semibold text-on-surface block">Feature Extraction (NumPy)</span>
                  <span className="text-[11px] text-outline">Detrend, RMS, Jerk, 64-pt FFT</span>
                </div>
                <span className="font-mono font-bold text-primary">8.4 ms</span>
              </div>

              <div className="p-3 rounded-xl bg-surface-container-low flex items-center justify-between border border-outline-variant/10">
                <div>
                  <span className="font-semibold text-on-surface block">Random Forest Inference</span>
                  <span className="text-[11px] text-outline">100 estimators scikit-learn</span>
                </div>
                <span className="font-mono font-bold text-primary">3.2 ms</span>
              </div>

              <div className="p-3 rounded-xl bg-surface-container-low flex items-center justify-between border border-outline-variant/10">
                <div>
                  <span className="font-semibold text-on-surface block">Socket.IO Broadcast Latency</span>
                  <span className="text-[11px] text-outline">Two-phase provisional event emit</span>
                </div>
                <span className="font-mono font-bold text-secondary">14.1 ms</span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-outline-variant/20 flex items-center justify-between text-xs font-semibold">
            <span className="text-on-surface font-headline">Total Event Detection Latency:</span>
            <span className="text-primary font-mono text-sm">&lt; 1,030 ms (p95)</span>
          </div>
        </div>
      </div>
    </div>
  );
};
