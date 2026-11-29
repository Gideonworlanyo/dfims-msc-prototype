import React, { useState } from 'react';
import { Asset, DailyScheduleState, MaintenanceTask } from '../types/fleet';

interface ScheduleGanttViewProps {
  assets: Asset[];
  currentDay: number;
  proposedSchedule: DailyScheduleState[];
  baseline1Schedule: DailyScheduleState[];
  baseline2Schedule: DailyScheduleState[];
  onSelectAsset: (asset: Asset) => void;
  onOpenCalendarSync?: () => void;
}

export const ScheduleGanttView: React.FC<ScheduleGanttViewProps> = ({
  assets,
  currentDay,
  proposedSchedule,
  baseline1Schedule,
  baseline2Schedule,
  onSelectAsset,
  onOpenCalendarSync,
}) => {
  const [selectedPolicy, setSelectedPolicy] = useState<'proposed' | 'baseline1' | 'baseline2'>('proposed');

  const activeSchedule =
    selectedPolicy === 'proposed'
      ? proposedSchedule
      : selectedPolicy === 'baseline1'
      ? baseline1Schedule
      : baseline2Schedule;

  const days = Array.from({ length: 14 }, (_, i) => i + 1);

  const getAssetTaskOnDay = (assetId: string, day: number): MaintenanceTask | null => {
    const dayState = activeSchedule.find((s) => s.day === day);
    if (!dayState) return null;
    return dayState.maintenanceTasks.find((t) => t.assetId === assetId) || null;
  };

  return (
    <div>
      <span className="v6-section-tag">§ 01 14-Day Horizon</span>
      <h2 className="v6-display-h2">Maintenance Schedule</h2>
      <p className="v6-hero-text">
        Rolling 14-day assignment of preventive inspections and predictive component overhauls across twenty vehicles, constrained by three service bays and five technicians.
      </p>

      {/* Policy Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedPolicy('proposed')}
            className={
              selectedPolicy === 'proposed'
                ? 'v6-btn-solid !py-2 !px-4'
                : 'v6-btn !py-2 !px-4'
            }
          >
            Proposed MILP
          </button>
          <button
            type="button"
            onClick={() => setSelectedPolicy('baseline1')}
            className={
              selectedPolicy === 'baseline1'
                ? 'v6-btn-solid !py-2 !px-4'
                : 'v6-btn !py-2 !px-4'
            }
          >
            Baseline 1: Fixed Calendar
          </button>
          <button
            type="button"
            onClick={() => setSelectedPolicy('baseline2')}
            className={
              selectedPolicy === 'baseline2'
                ? 'v6-btn-solid !py-2 !px-4'
                : 'v6-btn !py-2 !px-4'
            }
          >
            Baseline 2: Decentralized
          </button>
          {onOpenCalendarSync && (
            <button
              type="button"
              onClick={onOpenCalendarSync}
              className="v6-btn-accent !py-2 !px-4"
            >
              Sync to Google Calendar
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-5 font-mono text-[0.65rem] uppercase tracking-[0.06em]">
          <span>
            <strong className="inline-block px-1.5 py-0.5 bg-[#bc4b33] text-white mr-1.5">M</strong>
            Overhaul (2 Staff)
          </span>
          <span>
            <strong className="inline-block px-1.5 py-0.5 bg-[#1c1c1c] text-[#fdfcf8] mr-1.5">I</strong>
            Inspection (1 Staff)
          </span>
          <span className="text-[#1c1c1c]/55">· Operational</span>
        </div>
      </div>

      {/* Gantt Table */}
      <div className="bg-white border border-[#1c1c1c]/20 overflow-x-auto">
        <table className="w-full border-collapse font-mono text-xs tabular-nums">
          <thead>
            <tr className="border-b border-[#1c1c1c] bg-[#fdfcf8]">
              <th className="py-3 px-3 text-left text-[0.6rem] uppercase tracking-[0.08em] text-[#1c1c1c]/65 border-r border-[#1c1c1c]/12 sticky left-0 bg-[#fdfcf8] z-10 min-w-[130px]">
                Asset
              </th>
              <th className="py-3 px-2 text-center text-[0.6rem] uppercase tracking-[0.08em] text-[#1c1c1c]/65 border-r border-[#1c1c1c]/12 min-w-[60px]">
                RUL
              </th>
              {days.map((d) => (
                <th
                  key={d}
                  className={`py-2.5 px-1 text-center text-[0.6rem] border-r border-[#1c1c1c]/10 min-w-[42px] ${
                    d === currentDay
                      ? 'bg-[#bc4b33] text-white font-bold'
                      : 'text-[#1c1c1c]/65 font-normal'
                  }`}
                >
                  D{String(d).padStart(2, '0')}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-[#1c1c1c]/08">
            {assets.map((asset) => (
              <tr
                key={asset.id}
                onClick={() => onSelectAsset(asset)}
                className="hover:bg-[#fdfcf8] cursor-pointer transition-colors"
              >
                <td className="py-2 px-3 border-r border-[#1c1c1c]/12 sticky left-0 bg-white z-10">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#1c1c1c]">{asset.id}</span>
                    <span className="text-[0.58rem] text-[#1c1c1c]/45">{asset.make}</span>
                  </div>
                </td>

                <td
                  className={`py-2 px-2 text-center border-r border-[#1c1c1c]/12 ${
                    asset.minComponentRulDays <= 3 ? 'text-[#bc4b33] font-bold' : 'text-[#1c1c1c]'
                  }`}
                >
                  {String(asset.minComponentRulDays).padStart(2, '0')}d
                </td>

                {days.map((d) => {
                  const task = getAssetTaskOnDay(asset.id, d);
                  const isToday = d === currentDay;

                  return (
                    <td
                      key={d}
                      className={`py-1.5 px-1 text-center border-r border-[#1c1c1c]/08 ${
                        isToday ? 'bg-[#bc4b33]/05' : ''
                      }`}
                    >
                      {task ? (
                        task.taskType === 'component_replacement' ? (
                          <div
                            title={`${asset.id} Day ${d}: ${task.reason} (Bay 0${task.depotBay}, 2 Staff)`}
                            className="w-8 h-6 mx-auto bg-[#bc4b33] text-white text-[0.6rem] flex items-center justify-center"
                          >
                            M·B{task.depotBay}
                          </div>
                        ) : (
                          <div
                            title={`${asset.id} Day ${d}: Weekly Preventive Inspection (Bay 0${task.depotBay}, 1 Staff)`}
                            className="w-8 h-6 mx-auto bg-[#1c1c1c] text-[#fdfcf8] text-[0.6rem] flex items-center justify-center"
                          >
                            I·B{task.depotBay}
                          </div>
                        )
                      ) : (
                        <span className="text-[#1c1c1c]/25 text-[0.65rem]">·</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>

          {/* Constraint Summary Rows */}
          <tfoot className="border-t border-[#1c1c1c] bg-[#fdfcf8] text-[0.62rem]">
            <tr className="border-b border-[#1c1c1c]/10">
              <td className="py-2 px-3 font-bold sticky left-0 bg-[#fdfcf8] border-r border-[#1c1c1c]/12">
                AVAIL (MIN 15)
              </td>
              <td className="py-2 px-2 text-center border-r border-[#1c1c1c]/12">—</td>
              {days.map((d) => {
                const dayS = activeSchedule.find((s) => s.day === d);
                const count = dayS?.availableCount ?? 20;
                const isViolated = count < 15;
                return (
                  <td
                    key={d}
                    className={`py-2 px-1 text-center border-r border-[#1c1c1c]/10 ${
                      isViolated ? 'bg-[#bc4b33] text-white font-bold' : 'text-[#1c1c1c]'
                    }`}
                  >
                    {count}
                  </td>
                );
              })}
            </tr>

            <tr className="border-b border-[#1c1c1c]/10">
              <td className="py-2 px-3 sticky left-0 bg-[#fdfcf8] border-r border-[#1c1c1c]/12 text-[#1c1c1c]/70">
                BAYS (MAX 03)
              </td>
              <td className="py-2 px-2 text-center border-r border-[#1c1c1c]/12">—</td>
              {days.map((d) => {
                const dayS = activeSchedule.find((s) => s.day === d);
                const bays = dayS?.depotBaysUsed ?? 0;
                const isViolated = bays > 3;
                return (
                  <td
                    key={d}
                    className={`py-2 px-1 text-center border-r border-[#1c1c1c]/10 ${
                      isViolated ? 'bg-[#bc4b33] text-white font-bold' : 'text-[#1c1c1c]/65'
                    }`}
                  >
                    {bays}/3
                  </td>
                );
              })}
            </tr>

            <tr>
              <td className="py-2 px-3 sticky left-0 bg-[#fdfcf8] border-r border-[#1c1c1c]/12 text-[#1c1c1c]/70">
                STAFF (MAX 05)
              </td>
              <td className="py-2 px-2 text-center border-r border-[#1c1c1c]/12">—</td>
              {days.map((d) => {
                const dayS = activeSchedule.find((s) => s.day === d);
                const mechs = dayS?.mechanicsUsed ?? 0;
                const isViolated = mechs > 5;
                return (
                  <td
                    key={d}
                    className={`py-2 px-1 text-center border-r border-[#1c1c1c]/10 ${
                      isViolated ? 'bg-[#bc4b33] text-white font-bold' : 'text-[#1c1c1c]/65'
                    }`}
                  >
                    {mechs}/5
                  </td>
                );
              })}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};
