import React from 'react';
import { Asset, DailyScheduleState, EvaluationMetrics } from '../types/fleet';

interface ExportCsvModalProps {
  isOpen: boolean;
  onClose: () => void;
  assets: Asset[];
  schedule: DailyScheduleState[];
  proposedMetrics: EvaluationMetrics;
  baseline1Metrics: EvaluationMetrics;
  baseline2Metrics: EvaluationMetrics;
}

export const ExportCsvModal: React.FC<ExportCsvModalProps> = ({
  isOpen,
  onClose,
  assets,
  schedule,
  proposedMetrics,
  baseline1Metrics,
  baseline2Metrics,
}) => {
  if (!isOpen) return null;

  const downloadCsv = (filename: string, csvContent: string) => {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportSensors = () => {
    const headers = [
      'asset_id', 'timestamp', 'odometer_km', 'hourmeter_hours',
      'brake_temp_c', 'brake_pad_wear_pct', 'brake_line_pressure_bar',
      'bearing_vibration_rms', 'bearing_temp_c',
      'engine_temp_c', 'engine_oil_pressure_psi', 'engine_rpm',
      'tyre_pressure_psi', 'tyre_tread_depth_mm', 'tyre_temp_c',
      'latitude', 'longitude'
    ];

    const rows: string[] = [headers.join(',')];
    assets.forEach((a) => {
      a.telemetryHistory.forEach((t) => {
        rows.push([
          a.id, `"${t.timestamp}"`, t.totalOdometerKm, t.hourmeterHours,
          t.brakeTempC, t.brakePadWearPct, t.brakeLinePressureBar,
          t.bearingVibrationRms, t.bearingTempC,
          t.engineTempC, t.engineOilPressurePsi, t.engineRpm,
          t.tyrePressurePsi, t.tyreTreadDepthMm, t.tyreTempC,
          t.latitude, t.longitude
        ].join(','));
      });
    });

    downloadCsv('dfims_sensor_telemetry_stream.csv', rows.join('\n'));
  };

  const handleExportRUL = () => {
    const headers = [
      'asset_id', 'make_model', 'overall_health_pct', 'min_rul_days', 'limiting_component',
      'brakes_rul_days', 'brakes_health_pct',
      'bearings_rul_days', 'bearings_health_pct',
      'engine_rul_days', 'engine_health_pct',
      'tyres_rul_days', 'tyres_health_pct',
      'active_anomalies_count'
    ];

    const rows: string[] = [headers.join(',')];
    assets.forEach((a) => {
      rows.push([
        a.id, `"${a.make} ${a.model}"`, a.overallHealthIndex, a.minComponentRulDays, a.limitingComponent,
        a.components.brakes.rulDays, a.components.brakes.healthIndex,
        a.components.bearings.rulDays, a.components.bearings.healthIndex,
        a.components.engine.rulDays, a.components.engine.healthIndex,
        a.components.tyres.rulDays, a.components.tyres.healthIndex,
        a.activeAnomalies.length
      ].join(','));
    });

    downloadCsv('dfims_rul_predictions.csv', rows.join('\n'));
  };

  const handleExportSchedule = () => {
    const headers = [
      'day', 'task_id', 'asset_id', 'task_type', 'target_component',
      'depot_bay', 'mechanics_required', 'reason', 'estimated_cost_usd'
    ];

    const rows: string[] = [headers.join(',')];
    schedule.forEach((dayState) => {
      dayState.maintenanceTasks.forEach((t) => {
        rows.push([
          dayState.day, t.id, t.assetId, t.taskType, t.targetComponent || 'None',
          t.depotBay, t.mechanicsRequired, `"${t.reason}"`, t.estimatedCost
        ].join(','));
      });
    });

    downloadCsv('dfims_maintenance_schedule_14d.csv', rows.join('\n'));
  };

  const handleExportBenchmark = () => {
    const headers = [
      'evaluation_metric', 'proposed_milp', 'baseline_1_fixed_calendar', 'baseline_2_decentralized', 'interpretation'
    ];

    const rows = [
      headers.join(','),
      `"Total Lost RUL (Days)",${proposedMetrics.totalLostRulDays},${baseline1Metrics.totalLostRulDays},${baseline2Metrics.totalLostRulDays},"Lower is better"`,
      `"Average Fleet Availability (Assets)",${proposedMetrics.avgFleetAvailability},${baseline1Metrics.avgFleetAvailability},${baseline2Metrics.avgFleetAvailability},"Target >= 15"`,
      `"Minimum Fleet Availability",${proposedMetrics.minFleetAvailability},${baseline1Metrics.minFleetAvailability},${baseline2Metrics.minFleetAvailability},"Worst-case day"`,
      `"Depot Bay Capacity Violations",${proposedMetrics.depotCapacityViolations},${baseline1Metrics.depotCapacityViolations},${baseline2Metrics.depotCapacityViolations},"Exceeded 3 bays"`,
      `"Mechanic Labor Violations",${proposedMetrics.mechanicLaborViolations},${baseline1Metrics.mechanicLaborViolations},${baseline2Metrics.mechanicLaborViolations},"Exceeded 5 mechanics"`,
      `"Unplanned In-Service Failures",${proposedMetrics.unplannedFailures},${baseline1Metrics.unplannedFailures},${baseline2Metrics.unplannedFailures},"Roadside breakdown"`,
      `"Scheduling Efficiency Score (%)",${proposedMetrics.schedulingEfficiencyPct},${baseline1Metrics.schedulingEfficiencyPct},${baseline2Metrics.schedulingEfficiencyPct},"Composite utilization"`,
      `"Estimated Maintenance Cost ($)",${proposedMetrics.estimatedTotalCost},${baseline1Metrics.estimatedTotalCost},${baseline2Metrics.estimatedTotalCost},"Parts + Labor + Penalties"`
    ];

    downloadCsv('dfims_evaluation_benchmark.csv', rows.join('\n'));
  };

  const datasets = [
    {
      index: '01',
      filename: 'dfims_sensor_telemetry_stream.csv',
      desc: 'Time-series vibration, brake wear, oil pressure, and TPMS records for all twenty vehicles.',
      action: handleExportSensors,
    },
    {
      index: '02',
      filename: 'dfims_rul_predictions.csv',
      desc: 'Component-level Remaining Useful Life (RUL) forecasts and health indices.',
      action: handleExportRUL,
    },
    {
      index: '03',
      filename: 'dfims_maintenance_schedule_14d.csv',
      desc: '14-day MILP depot bay slotting, task classification, and technician allocation.',
      action: handleExportSchedule,
    },
    {
      index: '04',
      filename: 'dfims_evaluation_benchmark.csv',
      desc: 'Quantitative comparison of Proposed MILP vs. Baseline 1 (Fixed) & Baseline 2 (Greedy).',
      action: handleExportBenchmark,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1c1c1c]/60 backdrop-blur-[2px]">
      <div className="bg-[#fdfcf8] border border-[#1c1c1c] w-full max-w-2xl overflow-hidden">
        <div className="flex items-baseline justify-between p-6 border-b border-[#1c1c1c]/15 bg-white">
          <div>
            <span className="v6-section-tag !mb-1">
              § Empirical Evaluation Archive
            </span>
            <h3 className="font-serif italic font-light text-3xl text-[#1c1c1c]">
              Export Research CSV Datasets
            </h3>
          </div>
          <button type="button" onClick={onClose} className="v6-btn !py-2 !px-4">
            Close
          </button>
        </div>

        <div className="p-6 space-y-4">
          {datasets.map((item) => (
            <div
              key={item.filename}
              className="bg-white border border-[#1c1c1c]/15 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <div className="font-mono text-xs text-[#1c1c1c]">
                  {item.index} · {item.filename}
                </div>
                <p className="italic text-sm text-[#1c1c1c]/70 mt-1">{item.desc}</p>
              </div>
              <button type="button" onClick={item.action} className="v6-btn-solid !py-2 !px-4 shrink-0">
                Download CSV
              </button>
            </div>
          ))}
        </div>

        <div className="p-5 border-t border-[#1c1c1c]/15 bg-white flex justify-end">
          <button type="button" onClick={onClose} className="v6-btn !py-2 !px-5">
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
