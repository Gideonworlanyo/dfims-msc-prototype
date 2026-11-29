import React, { useState } from 'react';
import { Asset, DailyScheduleState } from '../../types/fleet';

interface FleetManagerViewProps {
  assets: Asset[];
  schedule: DailyScheduleState[];
  currentDay: number;
  onSelectAsset: (asset: Asset) => void;
}

export const FleetManagerView: React.FC<FleetManagerViewProps> = ({
  assets,
  schedule,
  currentDay,
  onSelectAsset,
}) => {
  const [filter, setFilter] = useState<'all' | 'operational' | 'in_maintenance' | 'critical'>('all');

  const operationalAssets = assets.filter((a) => a.currentStatus === 'operational');
  const inMaintenanceAssets = assets.filter((a) => a.currentStatus === 'in_maintenance');
  const criticalAssets = assets.filter((a) => a.minComponentRulDays <= 3);

  const avgHealth = Math.round(
    assets.reduce((sum, a) => sum + a.overallHealthIndex, 0) / (assets.length || 1)
  );

  const filteredAssets = assets.filter((a) => {
    if (filter === 'operational') return a.currentStatus === 'operational';
    if (filter === 'in_maintenance') return a.currentStatus === 'in_maintenance';
    if (filter === 'critical') return a.minComponentRulDays <= 3;
    return true;
  });

  return (
    <div>
      <span className="v6-section-tag">§ 01 Synopsis</span>
      <h2 className="v6-display-h2">Readiness Profile</h2>
      <p className="v6-hero-text">
        Dynamic monitoring of twenty operational assets. Daily fulfillment requires fifteen active vehicles to satisfy current contracts.
      </p>

      {/* Metrics Bar */}
      <div className="flex flex-wrap gap-12 lg:gap-16 mb-10">
        <div className="flex flex-col">
          <span className="v6-metric-label">Total Available</span>
          <span className="v6-metric-val">
            {operationalAssets.length}/{assets.length}
          </span>
        </div>

        <div className="flex flex-col">
          <span className="v6-metric-label">Mean Health</span>
          <span className="v6-metric-val">{avgHealth}%</span>
        </div>

        <div className="flex flex-col">
          <span className="v6-metric-label">Risks</span>
          <span className="v6-metric-val text-[#bc4b33]">
            {String(criticalAssets.length).padStart(2, '0')}
          </span>
        </div>

        <div className="flex flex-col">
          <span className="v6-metric-label">Active Bays</span>
          <span className="v6-metric-val">
            {String(inMaintenanceAssets.length).padStart(2, '0')}/03
          </span>
        </div>
      </div>

      <div className="v6-divider" />

      {/* 14-Day Outlook Chart Strip */}
      <div className="flex items-baseline justify-between">
        <span className="v6-section-tag">§ 02 14-Day Outlook</span>
        <span className="font-mono text-[0.65rem] uppercase tracking-[0.1em] text-[#1c1c1c]/55 tabular-nums">
          Contractual Floor: 15 Assets
        </span>
      </div>

      <div className="mt-2 border-b border-[#1c1c1c] pb-4">
        <div className="flex h-[120px] items-end gap-[6px] relative">
          {schedule.map((dayState) => {
            const count = dayState.availableCount;
            const heightPct = Math.max(15, Math.round((count / 20) * 100));
            const isCurrent = dayState.day === currentDay;
            const isBelowThreshold = count < 15;

            return (
              <div
                key={dayState.day}
                className="flex-1 h-full flex flex-col justify-end group relative"
              >
                <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute -top-7 left-1/2 -translate-x-1/2 bg-[#1c1c1c] text-[#fdfcf8] font-mono text-[0.6rem] px-2 py-0.5 whitespace-nowrap z-20 pointer-events-none tabular-nums">
                  Day {String(dayState.day).padStart(2, '0')}: {count}/20 ({dayState.depotBaysUsed} Bays)
                </div>

                <div
                  style={{ height: `${heightPct}%` }}
                  className={`w-full transition-opacity duration-150 ${
                    isCurrent || isBelowThreshold
                      ? 'bg-[#bc4b33]'
                      : 'bg-[#eeebe6] group-hover:bg-[#d8d3c8]'
                  }`}
                />
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex justify-between items-center mt-2.5 font-mono text-[0.62rem] uppercase tracking-[0.08em] text-[#1c1c1c]/55">
        <span>Day 01 (Current Cycle)</span>
        <span>14-Day Rolling Horizon</span>
      </div>

      {/* Asset Condition Table */}
      <div className="mt-12 flex flex-wrap items-baseline justify-between gap-4">
        <span className="v6-section-tag !mb-0">§ 03 Fleet Asset Ledger</span>

        {/* Interactive Filter Tabs */}
        <div className="flex flex-wrap items-center gap-4 font-mono text-[0.65rem] uppercase tracking-[0.08em]">
          {(
            [
              { id: 'all', label: `All (${assets.length})` },
              { id: 'operational', label: `Nominal (${operationalAssets.length})` },
              { id: 'in_maintenance', label: `In Depot (${inMaintenanceAssets.length})` },
              { id: 'critical', label: `Attention (${criticalAssets.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`cursor-pointer transition-colors pb-0.5 whitespace-nowrap ${
                filter === tab.id
                  ? 'text-[#bc4b33] border-b border-[#bc4b33] font-bold'
                  : 'text-[#1c1c1c]/55 hover:text-[#1c1c1c]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto mt-4">
        <table className="v6-table">
          <thead>
            <tr>
              <th>Asset Identifier</th>
              <th>Model Type</th>
              <th>State</th>
              <th>Subsystem</th>
              <th>Remaining Life</th>
              <th>Designation</th>
            </tr>
          </thead>
          <tbody>
            {filteredAssets.map((asset) => {
              const isCritical = asset.minComponentRulDays <= 3;
              const isUnderMaint = asset.currentStatus === 'in_maintenance';

              return (
                <tr
                  key={asset.id}
                  onClick={() => onSelectAsset(asset)}
                  className="cursor-pointer"
                >
                  <td className="font-mono text-xs tracking-wide">{asset.id}</td>
                  <td>
                    <div className="text-[#1c1c1c]">
                      {asset.make} {asset.model}
                    </div>
                    <div className="font-mono text-[0.62rem] text-[#1c1c1c]/50 tabular-nums mt-0.5">
                      {asset.plateNumber} · {asset.totalMileageKm.toLocaleString()} km
                    </div>
                  </td>
                  <td className="font-mono text-xs tabular-nums">
                    {asset.overallHealthIndex}%
                  </td>
                  <td className="italic capitalize text-[#1c1c1c]/80">
                    {asset.limitingComponent}
                  </td>
                  <td
                    className={`font-mono text-xs tabular-nums ${
                      isCritical ? 'text-[#bc4b33] font-bold' : 'text-[#1c1c1c]'
                    }`}
                  >
                    {String(asset.minComponentRulDays).padStart(2, '0')} Days
                  </td>
                  <td className="text-sm">
                    {isUnderMaint ? (
                      <span className="italic text-[#bc4b33]">In Service Bay</span>
                    ) : isCritical ? (
                      <span className="text-[#bc4b33]">Attention Required</span>
                    ) : (
                      <span className="text-[#1c1c1c]/75">Nominal</span>
                    )}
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
