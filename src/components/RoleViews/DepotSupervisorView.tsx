import React from 'react';
import { Asset, DailyScheduleState } from '../../types/fleet';

interface DepotSupervisorViewProps {
  assets: Asset[];
  schedule: DailyScheduleState[];
  currentDay: number;
  onSelectAsset: (asset: Asset) => void;
}

export const DepotSupervisorView: React.FC<DepotSupervisorViewProps> = ({
  assets,
  schedule,
  currentDay,
  onSelectAsset,
}) => {
  const currentDayState = schedule.find((s) => s.day === currentDay) || {
    day: currentDay,
    operationalAssetIds: [],
    maintenanceTasks: [],
    availableCount: 20,
    mechanicsUsed: 0,
    depotBaysUsed: 0,
    isDemandMet: true,
    isCapacityMet: true,
    isLaborMet: true,
  };

  const tasksToday = currentDayState.maintenanceTasks;
  const baysUsedCount = tasksToday.length;
  const mechsUsedCount = tasksToday.reduce((sum, t) => sum + t.mechanicsRequired, 0);

  const bays = [1, 2, 3].map((bayNum) => {
    const task = tasksToday.find((t) => t.depotBay === bayNum);
    const asset = task ? assets.find((a) => a.id === task.assetId) : null;
    return {
      bayNum,
      isOccupied: !!task,
      task,
      asset,
    };
  });

  const mechanics = [
    { id: 'M-01', name: 'Dave Miller', specialty: 'Wheel Bearings & Suspension' },
    { id: 'M-02', name: 'Sarah Chen', specialty: 'Powertrain & Engine Lubrication' },
    { id: 'M-03', name: 'Marcus Brody', specialty: 'Braking & Hydraulic Actuation' },
    { id: 'M-04', name: 'Elena Rostova', specialty: 'Weekly Safety & Diagnostics' },
    { id: 'M-05', name: 'Alex Patel', specialty: 'Tyres, Alignment & TPMS' },
  ];

  const expandedAssignments: { bay: number; assetId: string; reason: string }[] = [];
  tasksToday.forEach((t) => {
    for (let k = 0; k < t.mechanicsRequired; k++) {
      expandedAssignments.push({
        bay: t.depotBay,
        assetId: t.assetId,
        reason: t.reason,
      });
    }
  });

  const mechanicAssignments = mechanics.map((m, idx) => {
    const assigned = expandedAssignments[idx];
    return {
      ...m,
      status: assigned ? 'Dispatched' : 'Standby Reserve',
      assignment: assigned
        ? `Bay 0${assigned.bay} · ${assigned.assetId} (${assigned.reason})`
        : 'Available for emergency dispatch',
    };
  });

  const upcomingSchedule = schedule.filter((s) => s.day > currentDay && s.day <= currentDay + 3);

  return (
    <div>
      <span className="v6-section-tag">§ 01 Depot Operations</span>
      <h2 className="v6-display-h2">Resource &amp; Bay Allocation</h2>
      <p className="v6-hero-text">
        Daily coordination of three physical maintenance bays and five specialist technicians, enforcing operational demand floors across the planning horizon.
      </p>

      {/* Metrics Bar */}
      <div className="flex flex-wrap gap-12 lg:gap-16 mb-10">
        <div className="flex flex-col">
          <span className="v6-metric-label">Depot Bay Load</span>
          <span className="v6-metric-val">
            {String(baysUsedCount).padStart(2, '0')}/03
          </span>
        </div>

        <div className="flex flex-col">
          <span className="v6-metric-label">Personnel Dispatched</span>
          <span className="v6-metric-val">
            {String(mechsUsedCount).padStart(2, '0')}/05
          </span>
        </div>

        <div className="flex flex-col">
          <span className="v6-metric-label">Active Fleet Readiness</span>
          <span className="v6-metric-val">{currentDayState.availableCount}/20</span>
        </div>
      </div>

      <div className="v6-divider" />

      {/* 3 Physical Depot Bays */}
      <span className="v6-section-tag">
        § 02 Service Bay Stations (Cycle Day {String(currentDay).padStart(2, '0')})
      </span>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
        {bays.map((bay) => (
          <div
            key={bay.bayNum}
            className={`p-6 border ${
              bay.isOccupied
                ? 'bg-white border-[#1c1c1c]/30'
                : 'bg-[#fdfcf8] border-[#1c1c1c]/12'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#1c1c1c]/10 mb-4 font-mono text-[0.65rem] uppercase tracking-[0.1em]">
              <span>Service Bay 0{bay.bayNum}</span>
              <span className={bay.isOccupied ? 'text-[#bc4b33] font-bold' : 'text-[#1c1c1c]/50'}>
                {bay.isOccupied ? 'Occupied' : 'Open'}
              </span>
            </div>

            {bay.isOccupied && bay.task ? (
              <div className="space-y-3">
                <div className="flex items-baseline justify-between">
                  <span className="font-serif text-3xl font-light text-[#1c1c1c]">
                    {bay.task.assetId}
                  </span>
                  {bay.asset && (
                    <button
                      type="button"
                      onClick={() => onSelectAsset(bay.asset!)}
                      className="font-mono text-[0.62rem] uppercase tracking-[0.08em] text-[#bc4b33] hover:underline cursor-pointer"
                    >
                      Inspect Dossier
                    </button>
                  )}
                </div>
                <p className="text-sm text-[#1c1c1c]/80">{bay.task.reason}</p>
                <div className="font-mono text-[0.62rem] text-[#1c1c1c]/55 pt-2 border-t border-[#1c1c1c]/10 flex justify-between">
                  <span>{bay.task.mechanicsRequired} Technicians</span>
                  <span>{bay.task.durationDays} Day Slot</span>
                </div>
              </div>
            ) : (
              <div className="py-6">
                <p className="font-serif italic text-xl text-[#1c1c1c]/45">
                  Unassigned Bay
                </p>
                <p className="font-mono text-[0.62rem] text-[#1c1c1c]/40 mt-1">
                  Ready for scheduled intake
                </p>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="v6-divider" />

      {/* Technician Roster Table */}
      <span className="v6-section-tag">§ 03 Technician Shift Roster</span>

      <div className="overflow-x-auto mt-2">
        <table className="v6-table">
          <thead>
            <tr>
              <th>Identifier</th>
              <th>Technician</th>
              <th>Specialty</th>
              <th>Status</th>
              <th>Assignment</th>
            </tr>
          </thead>
          <tbody>
            {mechanicAssignments.map((tech) => (
              <tr key={tech.id}>
                <td className="font-mono text-xs">{tech.id}</td>
                <td className="font-medium">{tech.name}</td>
                <td className="italic text-[#1c1c1c]/75">{tech.specialty}</td>
                <td
                  className={`font-mono text-xs ${
                    tech.status === 'Dispatched' ? 'text-[#bc4b33] font-bold' : 'text-[#1c1c1c]/60'
                  }`}
                >
                  {tech.status}
                </td>
                <td className="text-sm text-[#1c1c1c]/80">{tech.assignment}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Upcoming 3-Day Queue */}
      {upcomingSchedule.length > 0 && (
        <>
          <div className="v6-divider" />
          <span className="v6-section-tag">§ 04 Rolling 3-Day Intake Outlook</span>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {upcomingSchedule.map((dayS) => (
              <div key={dayS.day} className="bg-white border border-[#1c1c1c]/12 p-5 space-y-3">
                <div className="flex items-center justify-between font-mono text-[0.65rem] uppercase tracking-[0.08em] border-b border-[#1c1c1c]/10 pb-2">
                  <strong>Cycle Day {String(dayS.day).padStart(2, '0')}</strong>
                  <span className="text-[#1c1c1c]/55 tabular-nums">
                    {dayS.depotBaysUsed}/03 Bays · {dayS.mechanicsUsed}/05 Staff
                  </span>
                </div>
                {dayS.maintenanceTasks.length > 0 ? (
                  <div className="space-y-2 text-sm">
                    {dayS.maintenanceTasks.map((t) => (
                      <div key={t.id} className="flex items-baseline justify-between gap-2">
                        <span>
                          <strong className="font-mono text-xs">{t.assetId}</strong> —{' '}
                          <span className="italic text-[#1c1c1c]/80">{t.reason}</span>
                        </span>
                        <span className="font-mono text-[0.62rem] text-[#bc4b33] shrink-0">
                          B0{t.depotBay}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="italic text-sm text-[#1c1c1c]/50">
                    No depot maintenance scheduled.
                  </p>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
