import React, { useState } from 'react';
import { Asset, ComponentType, AnomalyAlert } from '../../types/fleet';

interface MaintenanceEngineerViewProps {
  assets: Asset[];
  currentDay: number;
  onSelectAsset: (asset: Asset) => void;
  onScheduleImmediateWorkOrder: (assetId: string, component: ComponentType, reason: string) => void;
}

export const MaintenanceEngineerView: React.FC<MaintenanceEngineerViewProps> = ({
  assets,
  onSelectAsset,
  onScheduleImmediateWorkOrder,
}) => {
  const [selectedComponentFilter, setSelectedComponentFilter] = useState<ComponentType | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const allActiveAnomalies: AnomalyAlert[] = [];
  assets.forEach((a) => {
    a.activeAnomalies.forEach((alert) => allActiveAnomalies.push(alert));
  });

  const filteredAssets = assets.filter((a) => {
    const matchesSearch =
      a.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.plateNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.model.toLowerCase().includes(searchTerm.toLowerCase());
    if (!matchesSearch) return false;
    if (selectedComponentFilter === 'all') return true;
    return a.limitingComponent === selectedComponentFilter;
  });

  return (
    <div>
      <span className="v6-section-tag">§ 01 Engineering Diagnostics</span>
      <h2 className="v6-display-h2">Subsystem Degradation</h2>
      <p className="v6-hero-text">
        Continuous telemetry estimation of Remaining Useful Life across four critical mechanical assemblies, paired with multivariate Isolation Forest outlier detection.
      </p>

      {/* Subsystem Physical Failure Thresholds */}
      <div className="flex flex-wrap gap-12 lg:gap-16 mb-10">
        <div className="flex flex-col">
          <span className="v6-metric-label">Brakes (Linear Wear)</span>
          <span className="v6-metric-val">95%</span>
          <span className="font-mono text-[0.6rem] text-[#1c1c1c]/50 mt-1">
            PAD WEAR LIMIT · 180°C
          </span>
        </div>

        <div className="flex flex-col">
          <span className="v6-metric-label">Bearings (Exponential)</span>
          <span className="v6-metric-val">6.5</span>
          <span className="font-mono text-[0.6rem] text-[#1c1c1c]/50 mt-1">
            MM/S VIBRATION RMS
          </span>
        </div>

        <div className="flex flex-col">
          <span className="v6-metric-label">Engine (Random Walk)</span>
          <span className="v6-metric-val">22</span>
          <span className="font-mono text-[0.6rem] text-[#1c1c1c]/50 mt-1">
            PSI OIL PRESSURE FLOOR
          </span>
        </div>

        <div className="flex flex-col">
          <span className="v6-metric-label">Tyres (Linear + Leak)</span>
          <span className="v6-metric-val">1.6</span>
          <span className="font-mono text-[0.6rem] text-[#1c1c1c]/50 mt-1">
            MM STATUTORY TREAD
          </span>
        </div>
      </div>

      <div className="v6-divider" />

      {/* Isolation Forest Anomaly Queue */}
      <span className="v6-section-tag">
        § 02 Isolation Forest Outliers ({String(allActiveAnomalies.length).padStart(2, '0')})
      </span>

      {allActiveAnomalies.length === 0 ? (
        <p className="italic text-[#1c1c1c]/60 mb-10">
          All twenty vehicles currently operate within expected multivariate sensor envelopes.
        </p>
      ) : (
        <div className="space-y-4 mb-10">
          {allActiveAnomalies.map((alert) => (
            <div
              key={alert.id}
              className="bg-white border border-[#1c1c1c]/12 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="font-mono text-[0.68rem] uppercase tracking-[0.06em] flex flex-wrap items-center gap-2">
                  <strong className="text-[#1c1c1c]">{alert.assetId}</strong>
                  <span>·</span>
                  <span className="text-[#bc4b33] font-bold">{alert.severity}</span>
                  <span>·</span>
                  <span className="text-[#1c1c1c]/65">{alert.sensorName}</span>
                  <span className="text-[#1c1c1c]/45">(Score {alert.anomalyScore})</span>
                </div>
                <p className="text-base text-[#1c1c1c]">{alert.description}</p>
                <p className="italic text-sm text-[#1c1c1c]/65">{alert.recommendedAction}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const target = assets.find((x) => x.id === alert.assetId);
                    if (target) onSelectAsset(target);
                  }}
                  className="v6-btn !py-2 !px-3.5 !text-[0.65rem]"
                >
                  Waveform
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onScheduleImmediateWorkOrder(alert.assetId, alert.component, alert.description)
                  }
                  className="v6-btn-solid !py-2 !px-3.5 !text-[0.65rem]"
                >
                  Dispatch Overhaul
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="v6-divider" />

      {/* Component Telemetry Ledger */}
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <span className="v6-section-tag !mb-0">§ 03 Component Telemetry Matrix</span>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-3 font-mono text-[0.65rem] uppercase tracking-[0.08em]">
            {(['all', 'brakes', 'bearings', 'engine', 'tyres'] as const).map((comp) => (
              <button
                key={comp}
                type="button"
                onClick={() => setSelectedComponentFilter(comp)}
                className={`cursor-pointer transition-colors pb-0.5 capitalize whitespace-nowrap ${
                  selectedComponentFilter === comp
                    ? 'text-[#bc4b33] border-b border-[#bc4b33] font-bold'
                    : 'text-[#1c1c1c]/55 hover:text-[#1c1c1c]'
                }`}
              >
                {comp}
              </button>
            ))}
          </div>

          <input
            type="text"
            placeholder="Search Asset ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="bg-white border border-[#1c1c1c]/20 px-3 py-1.5 font-mono text-xs text-[#1c1c1c] placeholder-[#1c1c1c]/40 focus:outline-none focus:border-[#1c1c1c] w-44"
          />
        </div>
      </div>

      <div className="overflow-x-auto mt-4">
        <table className="v6-table">
          <thead>
            <tr>
              <th>Asset</th>
              <th>Brakes (Wear / Temp)</th>
              <th>Bearings (Vib / Temp)</th>
              <th>Engine (Oil / Temp)</th>
              <th>Tyres (Tread / TPMS)</th>
              <th>Limiting RUL</th>
            </tr>
          </thead>
          <tbody>
            {filteredAssets.map((asset) => {
              const t = asset.currentTelemetry;
              return (
                <tr
                  key={asset.id}
                  onClick={() => onSelectAsset(asset)}
                  className="cursor-pointer"
                >
                  <td className="font-mono text-xs">
                    <div className="font-bold text-[#1c1c1c]">{asset.id}</div>
                    <div className="text-[0.62rem] text-[#1c1c1c]/50">{asset.model}</div>
                  </td>

                  <td className="font-mono text-xs tabular-nums">
                    <span className={t.brakePadWearPct > 85 ? 'text-[#bc4b33] font-bold' : ''}>
                      {t.brakePadWearPct}%
                    </span>
                    <span className="text-[#1c1c1c]/40"> · </span>
                    <span>{t.brakeTempC}°C</span>
                    <div className="text-[0.6rem] text-[#1c1c1c]/50">
                      {asset.components.brakes.rulDays}d RUL
                    </div>
                  </td>

                  <td className="font-mono text-xs tabular-nums">
                    <span className={t.bearingVibrationRms > 4.5 ? 'text-[#bc4b33] font-bold' : ''}>
                      {t.bearingVibrationRms} mm/s
                    </span>
                    <span className="text-[#1c1c1c]/40"> · </span>
                    <span>{t.bearingTempC}°C</span>
                    <div className="text-[0.6rem] text-[#1c1c1c]/50">
                      {asset.components.bearings.rulDays}d RUL
                    </div>
                  </td>

                  <td className="font-mono text-xs tabular-nums">
                    <span className={t.engineOilPressurePsi < 25 ? 'text-[#bc4b33] font-bold' : ''}>
                      {t.engineOilPressurePsi} psi
                    </span>
                    <span className="text-[#1c1c1c]/40"> · </span>
                    <span>{t.engineTempC}°C</span>
                    <div className="text-[0.6rem] text-[#1c1c1c]/50">
                      {asset.components.engine.rulDays}d RUL
                    </div>
                  </td>

                  <td className="font-mono text-xs tabular-nums">
                    <span className={t.tyreTreadDepthMm < 2.2 ? 'text-[#bc4b33] font-bold' : ''}>
                      {t.tyreTreadDepthMm} mm
                    </span>
                    <span className="text-[#1c1c1c]/40"> · </span>
                    <span>{t.tyrePressurePsi} psi</span>
                    <div className="text-[0.6rem] text-[#1c1c1c]/50">
                      {asset.components.tyres.rulDays}d RUL
                    </div>
                  </td>

                  <td
                    className={`font-mono text-xs tabular-nums ${
                      asset.minComponentRulDays <= 3 ? 'text-[#bc4b33] font-bold' : ''
                    }`}
                  >
                    {String(asset.minComponentRulDays).padStart(2, '0')}d ({asset.limitingComponent})
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
