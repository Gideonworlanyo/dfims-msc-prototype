import React from 'react';
import { UserRole } from '../types/fleet';

interface HeaderProps {
  currentRole: UserRole;
  setCurrentRole: (role: UserRole) => void;
  currentDay: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onStepNextDay: () => void;
  onResetSimulation: () => void;
  onOpenPythonModal: () => void;
  onOpenExportModal: () => void;
  activeView: 'dashboard' | 'gantt' | 'evaluation' | 'calendar';
  setActiveView: (view: 'dashboard' | 'gantt' | 'evaluation' | 'calendar') => void;
  operationalCount: number;
}

export const Header: React.FC<HeaderProps> = ({
  currentDay,
  onOpenPythonModal,
  onOpenExportModal,
  activeView,
  setActiveView,
  operationalCount,
}) => {
  const formattedDay = String(currentDay).padStart(2, '0');

  return (
    <header className="px-[5vw] pt-10 pb-7 flex flex-wrap items-baseline justify-between gap-6">
      {/* Zone 1: Single-element Brand Wordmark */}
      <button
        type="button"
        onClick={() => setActiveView('dashboard')}
        className="v6-brand cursor-pointer text-left"
      >
        Fleet Insight
      </button>

      {/* Zone 2: Clean Text Navigation Links */}
      <nav className="flex flex-wrap items-center gap-6 lg:gap-8 font-mono text-[0.7rem] uppercase tracking-[0.1em]">
        <button
          type="button"
          onClick={() => setActiveView('dashboard')}
          className={`cursor-pointer transition-colors whitespace-nowrap pb-0.5 ${
            activeView === 'dashboard'
              ? 'text-[#bc4b33] border-b border-[#bc4b33]'
              : 'text-[#1c1c1c]/70 hover:text-[#1c1c1c]'
          }`}
        >
          Synopsis &amp; Ledger
        </button>
        <button
          type="button"
          onClick={() => setActiveView('gantt')}
          className={`cursor-pointer transition-colors whitespace-nowrap pb-0.5 ${
            activeView === 'gantt'
              ? 'text-[#bc4b33] border-b border-[#bc4b33]'
              : 'text-[#1c1c1c]/70 hover:text-[#1c1c1c]'
          }`}
        >
          14-Day Schedule
        </button>
        <button
          type="button"
          onClick={() => setActiveView('calendar')}
          className={`cursor-pointer transition-colors whitespace-nowrap pb-0.5 ${
            activeView === 'calendar'
              ? 'text-[#bc4b33] border-b border-[#bc4b33]'
              : 'text-[#1c1c1c]/70 hover:text-[#1c1c1c]'
          }`}
        >
          Google Calendar
        </button>
        <button
          type="button"
          onClick={() => setActiveView('evaluation')}
          className={`cursor-pointer transition-colors whitespace-nowrap pb-0.5 ${
            activeView === 'evaluation'
              ? 'text-[#bc4b33] border-b border-[#bc4b33]'
              : 'text-[#1c1c1c]/70 hover:text-[#1c1c1c]'
          }`}
        >
          Evaluation &amp; MILP
        </button>
        <button
          type="button"
          onClick={onOpenPythonModal}
          className="cursor-pointer text-[#1c1c1c]/70 hover:text-[#bc4b33] transition-colors whitespace-nowrap hidden xl:inline-block"
        >
          Thesis Codebase
        </button>
        <button
          type="button"
          onClick={onOpenExportModal}
          className="cursor-pointer text-[#1c1c1c]/70 hover:text-[#bc4b33] transition-colors whitespace-nowrap hidden xl:inline-block"
        >
          Export CSV
        </button>
      </nav>

      {/* Zone 3: Cycle & Readiness Readout */}
      <div className="flex items-center gap-8 font-mono text-[0.7rem] uppercase tracking-[0.1em] tabular-nums">
        <span>Cycle No. {formattedDay} / 14</span>
        <span className="text-[#bc4b33]">
          Readiness · {operationalCount}/20 Active
        </span>
      </div>
    </header>
  );
};
