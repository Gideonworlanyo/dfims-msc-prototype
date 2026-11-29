import React, { useState } from 'react';
import { Asset, ComponentType, EvaluationMetrics } from '../../types/fleet';

interface ResearcherViewProps {
  assets: Asset[];
  currentDay: number;
  proposedMetrics: EvaluationMetrics;
  baseline1Metrics: EvaluationMetrics;
  baseline2Metrics: EvaluationMetrics;
  onInjectAnomaly: (
    assetId: string,
    component: ComponentType,
    faultType: 'bearing_defect' | 'brake_sticking' | 'engine_oil_leak' | 'tyre_puncture'
  ) => void;
  onReSolveOptimizer: () => void;
  onOpenExportModal: () => void;
  onOpenPythonModal: () => void;
}

export const ResearcherView: React.FC<ResearcherViewProps> = ({
  assets,
  proposedMetrics,
  baseline1Metrics,
  baseline2Metrics,
  onInjectAnomaly,
  onReSolveOptimizer,
  onOpenExportModal,
  onOpenPythonModal,
}) => {
  const [selectedAssetId, setSelectedAssetId] = useState('VH-003');
  const [faultType, setFaultType] = useState<
    'bearing_defect' | 'brake_sticking' | 'engine_oil_leak' | 'tyre_puncture'
  >('bearing_defect');
  const [injectionSuccess, setInjectionSuccess] = useState(false);

  const handleInject = () => {
    let comp: ComponentType = 'bearings';
    if (faultType === 'brake_sticking') comp = 'brakes';
    if (faultType === 'engine_oil_leak') comp = 'engine';
    if (faultType === 'tyre_puncture') comp = 'tyres';

    onInjectAnomaly(selectedAssetId, comp, faultType);
    setInjectionSuccess(true);
    setTimeout(() => setInjectionSuccess(false), 3000);
  };

  const benchmarkRows = [
    {
      metric: 'Total Lost RUL (Days)',
      proposed: `${proposedMetrics.totalLostRulDays} Days`,
      baseline1: `${baseline1Metrics.totalLostRulDays} Days`,
      baseline2: `${baseline2Metrics.totalLostRulDays} Days`,
      note: 'Remaining component life discarded via early replacement',
    },
    {
      metric: 'Mean Fleet Availability',
      proposed: `${proposedMetrics.avgFleetAvailability} / 20`,
      baseline1: `${baseline1Metrics.avgFleetAvailability} / 20`,
      baseline2: `${baseline2Metrics.avgFleetAvailability} / 20`,
      note: 'Average daily vehicles ready for operational deployment',
    },
    {
      metric: 'Minimum Daily Availability',
      proposed: `${proposedMetrics.minFleetAvailability} Assets`,
      baseline1: `${baseline1Metrics.minFleetAvailability} Assets`,
      baseline2: `${baseline2Metrics.minFleetAvailability} Assets`,
      note: 'Contractual demand floor requires >= 15 operational assets',
    },
    {
      metric: 'Depot Bay Capacity Violations',
      proposed: `${proposedMetrics.depotCapacityViolations}`,
      baseline1: `${baseline1Metrics.depotCapacityViolations}`,
      baseline2: `${baseline2Metrics.depotCapacityViolations}`,
      note: 'Days exceeding physical 3-bay maintenance limit',
    },
    {
      metric: 'Mechanic Labor Violations',
      proposed: `${proposedMetrics.mechanicLaborViolations}`,
      baseline1: `${baseline1Metrics.mechanicLaborViolations}`,
      baseline2: `${baseline2Metrics.mechanicLaborViolations}`,
      note: 'Days exceeding 5-technician daily labor pool',
    },
    {
      metric: 'Unplanned Roadside Failures',
      proposed: `${proposedMetrics.unplannedFailures}`,
      baseline1: `${baseline1Metrics.unplannedFailures}`,
      baseline2: `${baseline2Metrics.unplannedFailures}`,
      note: 'Instances where component RUL reached 0 during active service',
    },
    {
      metric: 'Scheduling Efficiency Score',
      proposed: `${proposedMetrics.schedulingEfficiencyPct}%`,
      baseline1: `${baseline1Metrics.schedulingEfficiencyPct}%`,
      baseline2: `${baseline2Metrics.schedulingEfficiencyPct}%`,
      note: 'Composite utilization across depot capacity and RUL preservation',
    },
    {
      metric: 'Estimated Total Horizon Cost',
      proposed: `$${proposedMetrics.estimatedTotalCost.toLocaleString()}`,
      baseline1: `$${baseline1Metrics.estimatedTotalCost.toLocaleString()}`,
      baseline2: `$${baseline2Metrics.estimatedTotalCost.toLocaleString()}`,
      note: 'Inspection ($150) + Overhaul ($450) + Breakdown Penalty ($2,000)',
    },
  ];

  return (
    <div>
      <span className="v6-section-tag">§ 01 Empirical Evaluation</span>
      <h2 className="v6-display-h2">Policy Benchmarking</h2>
      <p className="v6-hero-text">
        Comparative validation of the proposed Mixed-Integer Linear Programming (MILP) schedule against fixed-interval and decentralized predictive baselines.
      </p>

      {/* Top Summary Metrics */}
      <div className="flex flex-wrap gap-12 lg:gap-16 mb-8">
        <div className="flex flex-col">
          <span className="v6-metric-label">MILP Lost RUL</span>
          <span className="v6-metric-val text-[#bc4b33]">
            {proposedMetrics.totalLostRulDays}d
          </span>
        </div>

        <div className="flex flex-col">
          <span className="v6-metric-label">Fixed Calendar Lost RUL</span>
          <span className="v6-metric-val">{baseline1Metrics.totalLostRulDays}d</span>
        </div>

        <div className="flex flex-col">
          <span className="v6-metric-label">Efficiency Score</span>
          <span className="v6-metric-val">{proposedMetrics.schedulingEfficiencyPct}%</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-6">
        <button type="button" onClick={onReSolveOptimizer} className="v6-btn-solid !py-2.5 !px-5">
          Re-Solve Optimization Models
        </button>
        <button type="button" onClick={onOpenExportModal} className="v6-btn !py-2.5 !px-5">
          Export Benchmark CSV
        </button>
        <button type="button" onClick={onOpenPythonModal} className="v6-btn !py-2.5 !px-5">
          Inspect Python Codebase
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="v6-table">
          <thead>
            <tr>
              <th>Evaluation Metric</th>
              <th>Proposed MILP</th>
              <th>Baseline 1 (Fixed)</th>
              <th>Baseline 2 (Greedy)</th>
              <th>Thesis Finding</th>
            </tr>
          </thead>
          <tbody>
            {benchmarkRows.map((row, idx) => (
              <tr key={idx}>
                <td className="font-medium text-[#1c1c1c]">{row.metric}</td>
                <td className="font-mono text-xs font-bold text-[#bc4b33] tabular-nums">
                  {row.proposed}
                </td>
                <td className="font-mono text-xs text-[#1c1c1c]/80 tabular-nums">
                  {row.baseline1}
                </td>
                <td className="font-mono text-xs text-[#1c1c1c]/80 tabular-nums">
                  {row.baseline2}
                </td>
                <td className="italic text-sm text-[#1c1c1c]/70">{row.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="v6-divider" />

      {/* Section 2: Synthetic Fault Injection & Mathematical Formulation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
        <div>
          <span className="v6-section-tag">§ 02 Perturbation Sandbox</span>
          <div className="bg-white border border-[#1c1c1c]/12 p-6 space-y-5">
            <p className="text-sm text-[#1c1c1c]/75 leading-relaxed">
              Inject synthetic physical degradation anomalies into any asset to test Isolation Forest outlier flagging and dynamic MILP re-scheduling.
            </p>

            <div>
              <label className="v6-metric-label">Target Fleet Vehicle</label>
              <select
                value={selectedAssetId}
                onChange={(e) => setSelectedAssetId(e.target.value)}
                className="w-full bg-[#fdfcf8] border border-[#1c1c1c]/25 px-3 py-2.5 font-mono text-xs text-[#1c1c1c] focus:outline-none focus:border-[#1c1c1c]"
              >
                {assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.id} — {a.make} {a.model} (RUL: {a.minComponentRulDays}d, {a.limitingComponent})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="v6-metric-label">Failure Mode</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(
                  [
                    {
                      id: 'bearing_defect',
                      title: 'Bearing Race Flaking',
                      desc: 'Vibration spikes to 6.85 mm/s',
                    },
                    {
                      id: 'brake_sticking',
                      title: 'Brake Caliper Sticking',
                      desc: 'Thermal surge 255°C · 94% wear',
                    },
                    {
                      id: 'engine_oil_leak',
                      title: 'Oil Gallery Pressure Drop',
                      desc: 'Pressure falls to 16 psi',
                    },
                    {
                      id: 'tyre_puncture',
                      title: 'Pneumatic Tread Puncture',
                      desc: 'TPMS drops to 20.2 psi',
                    },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setFaultType(mode.id)}
                    className={`p-3 text-left border cursor-pointer transition-colors ${
                      faultType === mode.id
                        ? 'bg-[#1c1c1c] text-[#fdfcf8] border-[#1c1c1c]'
                        : 'bg-[#fdfcf8] text-[#1c1c1c] border-[#1c1c1c]/15 hover:border-[#1c1c1c]'
                    }`}
                  >
                    <div className="font-mono text-xs">{mode.title}</div>
                    <div
                      className={`font-mono text-[0.6rem] mt-1 ${
                        faultType === mode.id ? 'text-[#fdfcf8]/75' : 'text-[#1c1c1c]/55'
                      }`}
                    >
                      {mode.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleInject}
              className="v6-btn-accent w-full"
            >
              Inject Anomaly Into {selectedAssetId}
            </button>

            {injectionSuccess && (
              <div className="border-l-2 border-[#bc4b33] pl-3 py-1 font-mono text-xs text-[#bc4b33]">
                Anomaly injected on {selectedAssetId}. RUL updated to 01 Day and MILP schedule re-computed.
              </div>
            )}
          </div>
        </div>

        <div>
          <span className="v6-section-tag">§ 03 Governing Equations</span>
          <div className="bg-white border border-[#1c1c1c]/12 p-6 space-y-4 font-mono text-xs">
            <div className="pb-3 border-b border-[#1c1c1c]/10">
              <span className="v6-metric-label">MILP Objective Function</span>
              <div className="text-[#1c1c1c]">
                min Σ_i Σ_t [ max(0, RUL_i - t) · x_(i,t) + 0.5 · y_(i,t) ]
              </div>
            </div>

            <div className="pb-3 border-b border-[#1c1c1c]/10">
              <span className="v6-metric-label">Brakes · Linear Wear</span>
              <div className="text-[#1c1c1c]">
                W(t) = W(t-1) + β · d_km + ε,   β = 0.012%/km
              </div>
            </div>

            <div className="pb-3 border-b border-[#1c1c1c]/10">
              <span className="v6-metric-label">Bearings · Exponential Degradation</span>
              <div className="text-[#1c1c1c]">
                V(t) = V(0) · exp(α · t) + ε,   V_crit = 6.5 mm/s
              </div>
            </div>

            <div className="pb-3 border-b border-[#1c1c1c]/10">
              <span className="v6-metric-label">Engine · Random Walk With Drift</span>
              <div className="text-[#1c1c1c]">
                P_oil(t) = P_oil(t-1) - δ + N(0, σ²),   P_crit = 22.0 psi
              </div>
            </div>

            <div>
              <span className="v6-metric-label">Tyres · Linear Wear + Leakage</span>
              <div className="text-[#1c1c1c]">
                Tread(t) = Tread(t-1) - γ · d_km;   P_tpms(t) = P_tpms(t-1) - λ
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
