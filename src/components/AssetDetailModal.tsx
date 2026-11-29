import React, { useState } from 'react';
import { Asset, ComponentType } from '../types/fleet';

interface AssetDetailModalProps {
  asset: Asset | null;
  onClose: () => void;
  onScheduleMaintenance: (assetId: string, component: ComponentType, reason: string) => void;
}

export const AssetDetailModal: React.FC<AssetDetailModalProps> = ({
  asset,
  onClose,
  onScheduleMaintenance,
}) => {
  const [activeChartTab, setActiveChartTab] = useState<ComponentType>('bearings');

  if (!asset) return null;

  const history = asset.telemetryHistory || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1c1c1c]/60 backdrop-blur-[2px]">
      <div className="bg-[#fdfcf8] border border-[#1c1c1c] w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-baseline justify-between p-6 border-b border-[#1c1c1c]/15 bg-white">
          <div>
            <span className="v6-section-tag !mb-1">
              § Asset Telemetry Dossier · {asset.plateNumber} · {asset.year}
            </span>
            <h2 className="font-serif italic font-light text-4xl text-[#1c1c1c]">
              {asset.id} — {asset.make} {asset.model}
            </h2>
          </div>

          <button type="button" onClick={onClose} className="v6-btn !py-2 !px-4">
            Close
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {/* Top Metrics */}
          <div className="flex flex-wrap gap-12 border-b border-[#1c1c1c]/12 pb-6">
            <div className="flex flex-col">
              <span className="v6-metric-label">Overall State</span>
              <span className="v6-metric-val">{asset.overallHealthIndex}%</span>
            </div>

            <div className="flex flex-col">
              <span className="v6-metric-label">Remaining Useful Life</span>
              <span className="v6-metric-val text-[#bc4b33]">
                {String(asset.minComponentRulDays).padStart(2, '0')} Days
              </span>
            </div>

            <div className="flex flex-col">
              <span className="v6-metric-label">Limiting Subsystem</span>
              <span className="font-serif italic text-3xl text-[#1c1c1c] capitalize">
                {asset.limitingComponent}
              </span>
            </div>

            <div className="flex flex-col">
              <span className="v6-metric-label">Cumulative Mileage</span>
              <span className="font-serif text-3xl font-light text-[#1c1c1c] tabular-nums">
                {asset.totalMileageKm.toLocaleString()} km
              </span>
            </div>
          </div>

          {/* 4 Subsystem Selector Cards */}
          <div>
            <span className="v6-section-tag">§ Subsystem Condition &amp; Degradation Physics</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {(
                [
                  {
                    id: 'brakes',
                    title: 'Braking Systems',
                    model: 'Linear Wear',
                    rul: asset.components.brakes.rulDays,
                    primary: `${asset.currentTelemetry.brakePadWearPct}% wear`,
                    secondary: `${asset.currentTelemetry.brakeTempC}°C · Max 95%`,
                  },
                  {
                    id: 'bearings',
                    title: 'Load Bearings',
                    model: 'Exponential',
                    rul: asset.components.bearings.rulDays,
                    primary: `${asset.currentTelemetry.bearingVibrationRms} mm/s`,
                    secondary: `${asset.currentTelemetry.bearingTempC}°C · Max 6.5 mm/s`,
                  },
                  {
                    id: 'engine',
                    title: 'Engine Lubrication',
                    model: 'Random Walk',
                    rul: asset.components.engine.rulDays,
                    primary: `${asset.currentTelemetry.engineOilPressurePsi} psi`,
                    secondary: `${asset.currentTelemetry.engineTempC}°C · Min 22 psi`,
                  },
                  {
                    id: 'tyres',
                    title: 'Tyre Traction',
                    model: 'Linear + Leak',
                    rul: asset.components.tyres.rulDays,
                    primary: `${asset.currentTelemetry.tyreTreadDepthMm} mm`,
                    secondary: `${asset.currentTelemetry.tyrePressurePsi} psi · Min 1.6 mm`,
                  },
                ] as {
                  id: ComponentType;
                  title: string;
                  model: string;
                  rul: number;
                  primary: string;
                  secondary: string;
                }[]
              ).map((item) => {
                const isActive = activeChartTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveChartTab(item.id)}
                    className={`p-4 text-left border cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#1c1c1c] text-[#fdfcf8] border-[#1c1c1c]'
                        : 'bg-white text-[#1c1c1c] border-[#1c1c1c]/15 hover:border-[#1c1c1c]'
                    }`}
                  >
                    <div className="font-serif italic text-lg">{item.title}</div>
                    <div
                      className={`font-mono text-[0.6rem] uppercase tracking-[0.08em] ${
                        isActive ? 'text-[#bc4b33]' : 'text-[#1c1c1c]/50'
                      }`}
                    >
                      {item.model}
                    </div>
                    <div className="font-serif text-3xl font-light mt-2 tabular-nums">
                      {String(item.rul).padStart(2, '0')}d RUL
                    </div>
                    <div className="font-mono text-xs mt-1 tabular-nums">{item.primary}</div>
                    <div
                      className={`font-mono text-[0.6rem] mt-0.5 tabular-nums ${
                        isActive ? 'text-[#fdfcf8]/70' : 'text-[#1c1c1c]/55'
                      }`}
                    >
                      {item.secondary}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* SVG Time-Series Waveform */}
          <div className="bg-white border border-[#1c1c1c]/15 p-5">
            <div className="flex items-baseline justify-between border-b border-[#1c1c1c]/12 pb-3 mb-4">
              <div>
                <span className="font-mono text-xs uppercase tracking-[0.08em] text-[#1c1c1c]">
                  Fig. 1 — {activeChartTab} Degradation Trajectory
                </span>
                <p className="italic text-sm text-[#1c1c1c]/65 mt-0.5">
                  {activeChartTab === 'bearings' &&
                    'Exponential vibration amplitude V(t) = V(0)·exp(α·t) against critical threshold 6.5 mm/s'}
                  {activeChartTab === 'brakes' &&
                    'Linear friction pad wear W(t) against maximum threshold 95.0%'}
                  {activeChartTab === 'engine' &&
                    'Random walk with negative drift P_oil(t) against minimum threshold 22.0 psi'}
                  {activeChartTab === 'tyres' &&
                    'Linear tread wear depth against statutory minimum 1.6 mm'}
                </p>
              </div>
              <span className="font-mono text-[0.62rem] uppercase tracking-[0.08em] text-[#bc4b33]">
                Failure Limit
              </span>
            </div>

            <div className="h-44 w-full pt-3">
              <svg className="w-full h-full overflow-visible" viewBox="0 0 500 120" preserveAspectRatio="none">
                <line x1="0" y1="25" x2="500" y2="25" stroke="#bc4b33" strokeDasharray="4 4" strokeWidth="1.5" />
                <line x1="0" y1="65" x2="500" y2="65" stroke="rgba(28,28,28,0.08)" strokeWidth="1" />
                <line x1="0" y1="105" x2="500" y2="105" stroke="rgba(28,28,28,0.18)" strokeWidth="1" />

                {history.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#1c1c1c"
                    strokeWidth="1.75"
                    points={history
                      .map((rec, idx) => {
                        const x = (idx / (history.length - 1)) * 460 + 20;
                        let val = 60;
                        if (activeChartTab === 'bearings') {
                          val = 105 - ((rec.bearingVibrationRms - 0.8) / 6.0) * 80;
                        } else if (activeChartTab === 'brakes') {
                          val = 105 - (rec.brakePadWearPct / 100) * 80;
                        } else if (activeChartTab === 'engine') {
                          val = 105 - ((rec.engineOilPressurePsi - 15) / 40) * 80;
                        } else {
                          val = 105 - ((rec.tyreTreadDepthMm - 1.0) / 7.0) * 80;
                        }
                        return `${x},${Math.max(15, Math.min(110, val))}`;
                      })
                      .join(' ')}
                  />
                )}

                {history.map((rec, idx) => {
                  const x = (idx / Math.max(1, history.length - 1)) * 460 + 20;
                  let val = 60;
                  let label = '';
                  if (activeChartTab === 'bearings') {
                    val = 105 - ((rec.bearingVibrationRms - 0.8) / 6.0) * 80;
                    label = `${rec.bearingVibrationRms}`;
                  } else if (activeChartTab === 'brakes') {
                    val = 105 - (rec.brakePadWearPct / 100) * 80;
                    label = `${rec.brakePadWearPct}%`;
                  } else if (activeChartTab === 'engine') {
                    val = 105 - ((rec.engineOilPressurePsi - 15) / 40) * 80;
                    label = `${rec.engineOilPressurePsi}`;
                  } else {
                    val = 105 - ((rec.tyreTreadDepthMm - 1.0) / 7.0) * 80;
                    label = `${rec.tyreTreadDepthMm}`;
                  }
                  const y = Math.max(15, Math.min(110, val));

                  return (
                    <g key={idx}>
                      <circle cx={x} cy={y} r="3.5" fill="#bc4b33" />
                      <text
                        x={x}
                        y={y - 8}
                        fill="#1c1c1c"
                        fontSize="9"
                        textAnchor="middle"
                        fontFamily="Space Mono, monospace"
                      >
                        {label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Active Anomalies */}
          {asset.activeAnomalies.length > 0 && (
            <div className="bg-white border-l-2 border-[#bc4b33] p-4 space-y-2">
              <div className="font-mono text-xs uppercase tracking-[0.08em] text-[#bc4b33] font-bold">
                Flagged Isolation Forest Outliers ({asset.activeAnomalies.length})
              </div>
              {asset.activeAnomalies.map((a) => (
                <div key={a.id} className="text-sm text-[#1c1c1c]/85">
                  <strong>{a.sensorName}:</strong> {a.description} —{' '}
                  <em className="text-[#1c1c1c]/65">{a.recommendedAction}</em>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-5 border-t border-[#1c1c1c]/15 bg-white flex flex-wrap items-center justify-between gap-4">
          <span className="font-mono text-xs text-[#1c1c1c]/60 tabular-nums">
            Coordinates: {asset.currentTelemetry.latitude.toFixed(4)}° N, {asset.currentTelemetry.longitude.toFixed(4)}° W · Hourmeter {asset.currentTelemetry.hourmeterHours}h
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onScheduleMaintenance(
                  asset.id,
                  asset.limitingComponent,
                  `Scheduled overhaul of ${asset.limitingComponent}`
                );
                onClose();
              }}
              className="v6-btn-solid !py-2.5 !px-5"
            >
              Dispatch Overhaul ({asset.limitingComponent})
            </button>
            <button type="button" onClick={onClose} className="v6-btn !py-2.5 !px-5">
              Dismiss
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
