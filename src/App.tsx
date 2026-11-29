/**
 * DFIMS - Digital Fleet Inspection & Maintenance Monitoring System
 * Masters Thesis Research Prototype
 * Main Application Orchestrator — Variation 6 Editorial Monograph Layout
 */

import React, { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import { Asset, ComponentType, UserRole } from './types/fleet';
import { createInitialFleet } from './data/initialFleet';
import { SimulationEngine } from './services/simulationEngine';
import { SchedulerOptimizer, SolverResult } from './services/schedulerOptimizer';
import { clearCachedToken, googleSignIn, initAuth, logout } from './services/googleAuth';

import { Header } from './components/Header';
import { FleetManagerView } from './components/RoleViews/FleetManagerView';
import { MaintenanceEngineerView } from './components/RoleViews/MaintenanceEngineerView';
import { DepotSupervisorView } from './components/RoleViews/DepotSupervisorView';
import { ResearcherView } from './components/RoleViews/ResearcherView';
import { ScheduleGanttView } from './components/ScheduleGanttView';
import { GoogleCalendarView } from './components/GoogleCalendarView';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { AssetDetailModal } from './components/AssetDetailModal';
import { PythonThesisModal } from './components/PythonThesisModal';
import { ExportCsvModal } from './components/ExportCsvModal';

export default function App() {
  const [assets, setAssets] = useState<Asset[]>(() => createInitialFleet());
  const [currentDay, setCurrentDay] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentRole, setCurrentRole] = useState<UserRole>('fleet_manager');
  const [activeView, setActiveView] = useState<'dashboard' | 'gantt' | 'evaluation' | 'calendar'>('dashboard');

  // Google Workspace Auth State (access token stored strictly in memory)
  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
  const [isPythonModalOpen, setIsPythonModalOpen] = useState<boolean>(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);

  const [proposedSolver, setProposedSolver] = useState<SolverResult>(() =>
    SchedulerOptimizer.solveProposedMILP(assets, currentDay)
  );
  const [baseline1Solver, setBaseline1Solver] = useState<SolverResult>(() =>
    SchedulerOptimizer.solveBaselineFixedCalendar(assets, currentDay)
  );
  const [baseline2Solver, setBaseline2Solver] = useState<SolverResult>(() =>
    SchedulerOptimizer.solveBaselineComponentPredictive(assets, currentDay)
  );

  const reSolveAllSchedulers = () => {
    const prop = SchedulerOptimizer.solveProposedMILP(assets, currentDay);
    const b1 = SchedulerOptimizer.solveBaselineFixedCalendar(assets, currentDay);
    const b2 = SchedulerOptimizer.solveBaselineComponentPredictive(assets, currentDay);
    setProposedSolver(prop);
    setBaseline1Solver(b1);
    setBaseline2Solver(b2);
  };

  useEffect(() => {
    reSolveAllSchedulers();
  }, [currentDay]);

  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setGoogleToken(token);
        setNeedsAuth(false);
      },
      () => {
        setGoogleToken(null);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setGoogleToken(result.accessToken);
        setGoogleUser(result.user);
        setNeedsAuth(false);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      setAuthError(msg);
      setNeedsAuth(true);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleLogout = async () => {
    await logout();
    setGoogleToken(null);
    setGoogleUser(null);
    setNeedsAuth(true);
  };

  const handleTokenExpired = () => {
    clearCachedToken();
    setGoogleToken(null);
    setNeedsAuth(true);
  };

  useEffect(() => {
    if (selectedAsset) {
      const refreshed = assets.find((a) => a.id === selectedAsset.id);
      if (refreshed) setSelectedAsset(refreshed);
    }
  }, [assets]);

  const handleStepNextDay = () => {
    if (currentDay >= 14) {
      setIsPlaying(false);
      return;
    }

    const currentDayState = proposedSolver.schedule.find((s) => s.day === currentDay);
    const maintMap = new Map<
      string,
      { type: 'preventive_inspection' | 'component_replacement'; component?: ComponentType }
    >();
    if (currentDayState) {
      currentDayState.maintenanceTasks.forEach((t) => {
        maintMap.set(t.assetId, {
          type:
            t.taskType === 'preventive_inspection'
              ? 'preventive_inspection'
              : 'component_replacement',
          component: t.targetComponent,
        });
      });
    }

    const { assets: nextAssets } = SimulationEngine.simulateNextDay(assets, currentDay, maintMap);
    setAssets(nextAssets);
    setCurrentDay((prev) => Math.min(14, prev + 1));
  };

  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    if (isPlaying) {
      timer = setInterval(() => {
        setCurrentDay((prev) => {
          if (prev >= 14) {
            setIsPlaying(false);
            return prev;
          }
          return prev + 1;
        });
      }, 3000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isPlaying]);

  const handleResetSimulation = () => {
    setIsPlaying(false);
    setCurrentDay(1);
    const fresh = createInitialFleet();
    setAssets(fresh);
    const prop = SchedulerOptimizer.solveProposedMILP(fresh, 1);
    const b1 = SchedulerOptimizer.solveBaselineFixedCalendar(fresh, 1);
    const b2 = SchedulerOptimizer.solveBaselineComponentPredictive(fresh, 1);
    setProposedSolver(prop);
    setBaseline1Solver(b1);
    setBaseline2Solver(b2);
  };

  const handleInjectAnomaly = (
    assetId: string,
    component: ComponentType,
    faultType: 'bearing_defect' | 'brake_sticking' | 'engine_oil_leak' | 'tyre_puncture'
  ) => {
    const { assets: updatedAssets } = SimulationEngine.injectAnomaly(
      assets,
      { assetId, component, anomalyType: faultType },
      currentDay
    );
    setAssets(updatedAssets);
    const prop = SchedulerOptimizer.solveProposedMILP(updatedAssets, currentDay);
    const b1 = SchedulerOptimizer.solveBaselineFixedCalendar(updatedAssets, currentDay);
    const b2 = SchedulerOptimizer.solveBaselineComponentPredictive(updatedAssets, currentDay);
    setProposedSolver(prop);
    setBaseline1Solver(b1);
    setBaseline2Solver(b2);
  };

  const handleScheduleImmediateWorkOrder = (
    assetId: string,
    component: ComponentType,
    reason: string
  ) => {
    const prop = SchedulerOptimizer.solveProposedMILP(assets, currentDay);
    setProposedSolver(prop);
  };

  const operationalCount = assets.filter((a) => a.currentStatus === 'operational').length;

  // Compute live limiting component share percentages for sidebar
  const totalAssets = assets.length || 1;
  const brakeShare = Math.round(
    (assets.filter((a) => a.limitingComponent === 'brakes').length / totalAssets) * 100
  );
  const bearingShare = Math.round(
    (assets.filter((a) => a.limitingComponent === 'bearings').length / totalAssets) * 100
  );
  const engineShare = Math.round(
    (assets.filter((a) => a.limitingComponent === 'engine').length / totalAssets) * 100
  );
  const tyreShare = Math.max(0, 100 - brakeShare - bearingShare - engineShare);

  const roles: { id: UserRole; label: string }[] = [
    { id: 'fleet_manager', label: 'Fleet Manager' },
    { id: 'maintenance_engineer', label: 'Maintenance Engineer' },
    { id: 'depot_supervisor', label: 'Depot Supervisor' },
    { id: 'researcher', label: 'Researcher Lab' },
  ];

  return (
    <div className="min-h-screen bg-[#fdfcf8] text-[#1c1c1c] flex flex-col">
      {/* Top Bar */}
      <Header
        currentRole={currentRole}
        setCurrentRole={(r) => {
          setCurrentRole(r);
          setActiveView('dashboard');
        }}
        currentDay={currentDay}
        isPlaying={isPlaying}
        onTogglePlay={() => setIsPlaying(!isPlaying)}
        onStepNextDay={handleStepNextDay}
        onResetSimulation={handleResetSimulation}
        onOpenPythonModal={() => setIsPythonModalOpen(true)}
        onOpenExportModal={() => setIsExportModalOpen(true)}
        activeView={activeView}
        setActiveView={setActiveView}
        operationalCount={operationalCount}
      />

      {/* Variation 6 Main Split Workspace: Left Content Scroll + Right Control Sidebar */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[1fr_350px] xl:grid-cols-[1fr_380px] gap-12 lg:gap-[4vw] px-[5vw] pb-12 items-start">
        {/* Left Column: Primary Analytical Canvas */}
        <div className="min-w-0">
          {activeView === 'gantt' && (
            <ScheduleGanttView
              assets={assets}
              currentDay={currentDay}
              proposedSchedule={proposedSolver.schedule}
              baseline1Schedule={baseline1Solver.schedule}
              baseline2Schedule={baseline2Solver.schedule}
              onSelectAsset={(a) => setSelectedAsset(a)}
              onOpenCalendarSync={() => setActiveView('calendar')}
            />
          )}

          {activeView === 'calendar' && (
            <GoogleCalendarView
              assets={assets}
              schedule={proposedSolver.schedule}
              currentDay={currentDay}
              googleUser={googleUser}
              accessToken={googleToken}
              needsAuth={needsAuth}
              isLoggingIn={isLoggingIn}
              onLogin={handleGoogleLogin}
              onLogout={handleGoogleLogout}
              onTokenExpired={handleTokenExpired}
            />
          )}

          {activeView === 'evaluation' && (
            <ResearcherView
              assets={assets}
              currentDay={currentDay}
              proposedMetrics={proposedSolver.metrics}
              baseline1Metrics={baseline1Solver.metrics}
              baseline2Metrics={baseline2Solver.metrics}
              onInjectAnomaly={handleInjectAnomaly}
              onReSolveOptimizer={reSolveAllSchedulers}
              onOpenExportModal={() => setIsExportModalOpen(true)}
              onOpenPythonModal={() => setIsPythonModalOpen(true)}
            />
          )}

          {activeView === 'dashboard' && (
            <>
              {currentRole === 'fleet_manager' && (
                <FleetManagerView
                  assets={assets}
                  schedule={proposedSolver.schedule}
                  currentDay={currentDay}
                  onSelectAsset={(a) => setSelectedAsset(a)}
                />
              )}

              {currentRole === 'maintenance_engineer' && (
                <MaintenanceEngineerView
                  assets={assets}
                  currentDay={currentDay}
                  onSelectAsset={(a) => setSelectedAsset(a)}
                  onScheduleImmediateWorkOrder={handleScheduleImmediateWorkOrder}
                />
              )}

              {currentRole === 'depot_supervisor' && (
                <DepotSupervisorView
                  assets={assets}
                  schedule={proposedSolver.schedule}
                  currentDay={currentDay}
                  onSelectAsset={(a) => setSelectedAsset(a)}
                />
              )}

              {currentRole === 'researcher' && (
                <ResearcherView
                  assets={assets}
                  currentDay={currentDay}
                  proposedMetrics={proposedSolver.metrics}
                  baseline1Metrics={baseline1Solver.metrics}
                  baseline2Metrics={baseline2Solver.metrics}
                  onInjectAnomaly={handleInjectAnomaly}
                  onReSolveOptimizer={reSolveAllSchedulers}
                  onOpenExportModal={() => setIsExportModalOpen(true)}
                  onOpenPythonModal={() => setIsPythonModalOpen(true)}
                />
              )}
            </>
          )}
        </div>

        {/* Right Column: Variation 6 Sidebar Panel */}
        <aside className="bg-white border border-[#1c1c1c]/[0.08] p-8 lg:p-10 flex flex-col lg:sticky lg:top-6">
          <span className="v6-section-tag">Environment</span>
          <div className="flex flex-col gap-3 mb-10">
            <button
              type="button"
              onClick={() => setIsPlaying(!isPlaying)}
              className={isPlaying ? 'v6-btn-accent w-full' : 'v6-btn-solid w-full'}
            >
              {isPlaying ? 'Pause Simulation' : 'Run Simulation'}
            </button>
            <button
              type="button"
              onClick={handleStepNextDay}
              disabled={currentDay >= 14}
              className="v6-btn w-full disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Advance Horizon (+1d)
            </button>
            <button
              type="button"
              onClick={handleResetSimulation}
              className="v6-btn w-full"
            >
              Reset Cycle (Day 01)
            </button>
          </div>

          <span className="v6-section-tag">Perspective</span>
          <div className="mb-10">
            {roles.map((r) => {
              const isActive = currentRole === r.id && activeView === 'dashboard';
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setCurrentRole(r.id);
                    setActiveView('dashboard');
                  }}
                  className={`v6-role-item ${isActive ? 'active' : ''}`}
                >
                  <span>{r.label}</span>
                  {isActive && (
                    <span className="font-mono text-[0.6rem] not-italic text-[#bc4b33] uppercase tracking-[0.1em]">
                      Active
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <span className="v6-section-tag">Component Profile</span>
          <div className="italic flex flex-col gap-2 text-base mb-10 tabular-nums">
            <div className="flex justify-between">
              <span>Braking Systems</span>
              <span>{brakeShare}%</span>
            </div>
            <div className="flex justify-between">
              <span>Load Bearings</span>
              <span>{bearingShare}%</span>
            </div>
            <div className="flex justify-between">
              <span>Engine Lubrication</span>
              <span>{engineShare}%</span>
            </div>
            <div className="flex justify-between">
              <span>Tyre Traction</span>
              <span>{tyreShare}%</span>
            </div>
          </div>

          <span className="v6-section-tag">Google Workspace</span>
          <div className="mb-10 space-y-3">
            {needsAuth || !googleToken ? (
              <div className="space-y-2.5">
                <p className="text-xs text-[#1c1c1c]/70 leading-relaxed">
                  Connect Google Calendar to sync the 14-day MILP maintenance plan and check bay availability.
                </p>
                {authError && (
                  <p className="font-mono text-[0.62rem] text-[#bc4b33]">{authError}</p>
                )}
                <GoogleSignInButton
                  onClick={handleGoogleLogin}
                  disabled={isLoggingIn}
                  label={isLoggingIn ? 'Signing in...' : 'Sign in with Google'}
                />
              </div>
            ) : (
              <div className="space-y-3">
                <div className="font-mono text-[0.65rem] text-[#1c1c1c]/80">
                  Connected: <strong>{googleUser?.email || googleUser?.displayName}</strong>
                </div>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveView('calendar')}
                    className="v6-btn-solid w-full !py-2"
                  >
                    Open Google Calendar
                  </button>
                  <button
                    type="button"
                    onClick={handleGoogleLogout}
                    className="v6-btn w-full !py-2"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="font-mono text-[0.68rem] leading-[2] p-6 bg-[#1c1c1c]/[0.06] mt-auto uppercase tracking-[0.04em] tabular-nums">
            CYCLE: DAY {String(currentDay).padStart(2, '0')} OF 14
            <br />
            15 MIN_AVAIL_REQD
            <br />
            03 SERVICE_BAYS
            <br />
            05 STAFF_COUNT
          </div>
        </aside>
      </main>

      {/* Variation 6 Footer */}
      <footer className="px-[5vw] py-6 flex flex-wrap justify-between gap-4 font-mono text-[0.6rem] uppercase tracking-[0.08em] opacity-55 border-t border-[#1c1c1c]/[0.08]">
        <div>DFIMS Architecture &amp; Design Prototyping</div>
        <div>Core Engine: FastAPI · Streamlit · PuLP Optimization</div>
      </footer>

      {selectedAsset && (
        <AssetDetailModal
          asset={selectedAsset}
          onClose={() => setSelectedAsset(null)}
          onScheduleMaintenance={handleScheduleImmediateWorkOrder}
        />
      )}

      <PythonThesisModal
        isOpen={isPythonModalOpen}
        onClose={() => setIsPythonModalOpen(false)}
      />

      <ExportCsvModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        assets={assets}
        schedule={proposedSolver.schedule}
        proposedMetrics={proposedSolver.metrics}
        baseline1Metrics={baseline1Solver.metrics}
        baseline2Metrics={baseline2Solver.metrics}
      />
    </div>
  );
}
