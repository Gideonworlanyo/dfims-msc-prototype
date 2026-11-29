import React, { useState, useEffect, useCallback } from 'react';
import { User } from 'firebase/auth';
import { Asset, DailyScheduleState, MaintenanceTask } from '../types/fleet';
import { GoogleSignInButton } from './GoogleSignInButton';
import {
  CalendarAuthError,
  CreateCalendarEventPayload,
  FreeBusyInterval,
  GoogleCalendarEvent,
  GoogleCalendarListEntry,
  createCalendarEvent,
  createSecondaryCalendar,
  deleteCalendarEvent,
  listCalendars,
  listEvents,
  queryFreeBusy,
  updateCalendarEvent,
} from '../services/googleCalendarService';

interface GoogleCalendarViewProps {
  assets: Asset[];
  schedule: DailyScheduleState[];
  currentDay: number;
  googleUser: User | null;
  accessToken: string | null;
  needsAuth: boolean;
  isLoggingIn: boolean;
  onLogin: () => Promise<void>;
  onLogout: () => Promise<void>;
  onTokenExpired: () => void;
}

interface PendingConfirmation {
  title: string;
  description: string;
  details: string[];
  confirmLabel: string;
  isDestructive?: boolean;
  onConfirm: () => Promise<void>;
}

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysToDateString(baseDateStr: string, offsetDays: number): string {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + offsetDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function formatEventTime(event: GoogleCalendarEvent): string {
  if (event.start.date) {
    return `${event.start.date} (All Day)`;
  }
  if (event.start.dateTime) {
    const startDt = new Date(event.start.dateTime);
    const endDt = event.end.dateTime ? new Date(event.end.dateTime) : null;
    const datePart = startDt.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const startTime = startDt.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    });
    const endTime = endDt
      ? endDt.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
      : '';
    return endTime ? `${datePart} · ${startTime} – ${endTime}` : `${datePart} · ${startTime}`;
  }
  return 'Unscheduled';
}

export const GoogleCalendarView: React.FC<GoogleCalendarViewProps> = ({
  assets,
  schedule,
  currentDay,
  googleUser,
  accessToken,
  needsAuth,
  isLoggingIn,
  onLogin,
  onLogout,
  onTokenExpired,
}) => {
  const [calendars, setCalendars] = useState<GoogleCalendarListEntry[]>([]);
  const [selectedCalendarId, setSelectedCalendarId] = useState<string>('primary');
  const [events, setEvents] = useState<GoogleCalendarEvent[]>([]);
  const [busyIntervals, setBusyIntervals] = useState<FreeBusyInterval[]>([]);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(false);
  const [isMutating, setIsMutating] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Sync configuration
  const [horizonStartDate, setHorizonStartDate] = useState<string>(() => getTodayDateString());
  const [syncTaskFilter, setSyncTaskFilter] = useState<'all' | 'repairs' | 'inspections'>('all');

  // Custom single event composer
  const [customAssetId, setCustomAssetId] = useState<string>(assets[0]?.id || 'VH-001');
  const [customTitle, setCustomTitle] = useState<string>('');
  const [customDate, setCustomDate] = useState<string>(() => getTodayDateString());
  const [customStartTime, setCustomStartTime] = useState<string>('09:00');
  const [customDurationHours, setCustomDurationHours] = useState<number>(2);
  const [customNotes, setCustomNotes] = useState<string>('');

  // Inline event editing state
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editingSummary, setEditingSummary] = useState<string>('');

  // Explicit confirmation modal state for all mutating/destructive operations
  const [pendingConfirmation, setPendingConfirmation] = useState<PendingConfirmation | null>(null);

  const localTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  const selectedCalendarObj = calendars.find((c) => c.id === selectedCalendarId);
  const selectedCalendarLabel = selectedCalendarObj?.summary || 'Primary Calendar';

  // Flatten MILP tasks across the 14-day planning horizon
  const allMilpTasks: MaintenanceTask[] = schedule.flatMap((d) => d.maintenanceTasks);
  const tasksToSync = allMilpTasks.filter((t) => {
    if (syncTaskFilter === 'repairs') return t.taskType === 'component_replacement';
    if (syncTaskFilter === 'inspections') return t.taskType === 'preventive_inspection';
    return true;
  });

  const loadCalendarWorkspace = useCallback(async () => {
    if (!accessToken || needsAuth) return;

    setIsLoadingData(true);
    setErrorMsg(null);
    try {
      const calList = await listCalendars(accessToken);
      setCalendars(calList);

      // Ensure selectedCalendarId exists in user's calendar list or default to primary
      let targetId = selectedCalendarId;
      if (targetId !== 'primary' && !calList.some((c) => c.id === targetId)) {
        const primaryCal = calList.find((c) => c.primary) || calList[0];
        targetId = primaryCal?.id || 'primary';
        setSelectedCalendarId(targetId);
      }

      const [y, m, d] = horizonStartDate.split('-').map(Number);
      const timeMin = new Date(y, m - 1, d, 0, 0, 0).toISOString();
      const timeMax = new Date(y, m - 1, d + 15, 23, 59, 59).toISOString();

      const [fetchedEvents, freeBusyMap] = await Promise.all([
        listEvents(accessToken, targetId, timeMin, timeMax),
        queryFreeBusy(accessToken, [targetId], timeMin, timeMax),
      ]);

      setEvents(fetchedEvents);
      setBusyIntervals(freeBusyMap[targetId] || []);
    } catch (err: unknown) {
      if (err instanceof CalendarAuthError) {
        onTokenExpired();
        setErrorMsg(err.message);
      } else {
        const msg = err instanceof Error ? err.message : 'Unable to load Google Calendar data.';
        setErrorMsg(msg);
      }
    } finally {
      setIsLoadingData(false);
    }
  }, [accessToken, needsAuth, selectedCalendarId, horizonStartDate, onTokenExpired]);

  useEffect(() => {
    if (accessToken && !needsAuth) {
      loadCalendarWorkspace();
    }
  }, [accessToken, needsAuth, loadCalendarWorkspace]);

  const executeConfirmedAction = async () => {
    if (!pendingConfirmation) return;
    setIsMutating(true);
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      await pendingConfirmation.onConfirm();
      setPendingConfirmation(null);
      await loadCalendarWorkspace();
    } catch (err: unknown) {
      setPendingConfirmation(null);
      if (err instanceof CalendarAuthError) {
        onTokenExpired();
        setErrorMsg(err.message);
      } else {
        const msg = err instanceof Error ? err.message : 'Google Calendar operation failed.';
        setErrorMsg(msg);
      }
    } finally {
      setIsMutating(false);
    }
  };

  // Handler 1: Create a dedicated secondary calendar for DFIMS Fleet Maintenance
  const requestCreateDfimsCalendar = () => {
    if (!accessToken) return;
    setPendingConfirmation({
      title: 'Create Dedicated Fleet Maintenance Calendar?',
      description:
        'This will create a new secondary calendar in your Google Calendar account named "DFIMS Fleet Maintenance".',
      details: [
        'Calendar Title: DFIMS Fleet Maintenance',
        `Time Zone: ${localTimeZone}`,
        'Purpose: Isolate 14-day fleet inspection and component overhaul schedules from personal events.',
      ],
      confirmLabel: 'Create Calendar',
      onConfirm: async () => {
        const created = await createSecondaryCalendar(
          accessToken,
          'DFIMS Fleet Maintenance',
          'Automated 14-day MILP inspection and predictive maintenance schedule generated by DFIMS.',
          localTimeZone
        );
        setSelectedCalendarId(created.id);
        setStatusNotice(`Created secondary calendar "${created.summary}" and selected it.`);
      },
    });
  };

  // Handler 2: Sync MILP 14-day schedule to selected Google Calendar
  const requestSyncMilpSchedule = () => {
    if (!accessToken || tasksToSync.length === 0) return;

    const endDateStr = addDaysToDateString(horizonStartDate, 13);
    const repairCount = tasksToSync.filter((t) => t.taskType === 'component_replacement').length;
    const inspCount = tasksToSync.filter((t) => t.taskType === 'preventive_inspection').length;

    setPendingConfirmation({
      title: `Sync ${tasksToSync.length} Maintenance Events to Google Calendar?`,
      description: `You are about to create ${tasksToSync.length} calendar events on "${selectedCalendarLabel}" covering the 14-day planning horizon.`,
      details: [
        `Target Calendar: ${selectedCalendarLabel}`,
        `Horizon Window: ${horizonStartDate} to ${endDateStr}`,
        `Breakdown: ${repairCount} Component Overhauls · ${inspCount} Preventive Inspections`,
        'Slot Timing: Bay 01 (08:00), Bay 02 (10:30), Bay 03 (13:30)',
      ],
      confirmLabel: `Create ${tasksToSync.length} Events`,
      onConfirm: async () => {
        for (const task of tasksToSync) {
          const dayOffset = Math.max(0, task.scheduledDay - currentDay);
          const dateStr = addDaysToDateString(horizonStartDate, dayOffset);
          const bayStartHour = task.depotBay === 1 ? '08' : task.depotBay === 2 ? '10' : '13';
          const bayStartMin = task.depotBay === 1 ? '00' : '30';
          const startDt = new Date(`${dateStr}T${bayStartHour}:${bayStartMin}:00`);
          const durationHrs = task.taskType === 'component_replacement' ? 4 : 2;
          const endDt = new Date(startDt.getTime() + durationHrs * 3600 * 1000);

          const asset = assets.find((a) => a.id === task.assetId);
          const taskLabel =
            task.taskType === 'component_replacement'
              ? `Overhaul (${task.targetComponent || 'Component'})`
              : 'Weekly Inspection';

          const payload: CreateCalendarEventPayload = {
            summary: `[DFIMS] ${task.assetId} · ${taskLabel}`,
            location: `Depot Service Bay 0${task.depotBay}`,
            description: [
              `Vehicle: ${task.assetId}${asset ? ` (${asset.make} ${asset.model} · ${asset.plateNumber})` : ''}`,
              `Scheduled Day: Day ${String(task.scheduledDay).padStart(2, '0')} of 14`,
              `Depot Bay: Bay 0${task.depotBay}`,
              `Technicians Assigned: ${task.mechanicsRequired}`,
              `Reason: ${task.reason}`,
              `Estimated Cost: $${task.estimatedCost}`,
            ].join('\n'),
            start: {
              dateTime: startDt.toISOString(),
              timeZone: localTimeZone,
            },
            end: {
              dateTime: endDt.toISOString(),
              timeZone: localTimeZone,
            },
            extendedProperties: {
              private: {
                dfimsTaskId: task.id,
                dfimsAssetId: task.assetId,
              },
            },
          };

          await createCalendarEvent(accessToken, selectedCalendarId, payload);
        }
        setStatusNotice(
          `Successfully synced ${tasksToSync.length} maintenance events to "${selectedCalendarLabel}".`
        );
      },
    });
  };

  // Handler 3: Create custom single appointment
  const requestCreateCustomEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    const asset = assets.find((a) => a.id === customAssetId);
    const summaryText =
      customTitle.trim() ||
      `[DFIMS] ${customAssetId} · Manual Depot Inspection`;
    const startDt = new Date(`${customDate}T${customStartTime}:00`);
    const endDt = new Date(startDt.getTime() + customDurationHours * 3600 * 1000);

    setPendingConfirmation({
      title: 'Create Maintenance Event in Google Calendar?',
      description: `Confirm creating "${summaryText}" on "${selectedCalendarLabel}".`,
      details: [
        `Target Calendar: ${selectedCalendarLabel}`,
        `Asset: ${customAssetId}${asset ? ` (${asset.make} ${asset.model})` : ''}`,
        `Start: ${customDate} at ${customStartTime} (${customDurationHours}h duration)`,
      ],
      confirmLabel: 'Create Event',
      onConfirm: async () => {
        await createCalendarEvent(accessToken, selectedCalendarId, {
          summary: summaryText,
          location: 'DFIMS Fleet Maintenance Depot',
          description:
            customNotes.trim() ||
            `Scheduled inspection for ${customAssetId}. Current RUL: ${asset?.minComponentRulDays ?? 'N/A'} days.`,
          start: { dateTime: startDt.toISOString(), timeZone: localTimeZone },
          end: { dateTime: endDt.toISOString(), timeZone: localTimeZone },
        });
        setCustomTitle('');
        setCustomNotes('');
        setStatusNotice(`Created event "${summaryText}" on "${selectedCalendarLabel}".`);
      },
    });
  };

  // Handler 4: Reschedule (+1 Day) an existing event
  const requestShiftEventPlusOneDay = (event: GoogleCalendarEvent) => {
    if (!accessToken) return;

    let patch: Partial<CreateCalendarEventPayload> = {};
    let newTimeDesc = '';

    if (event.start.dateTime && event.end.dateTime) {
      const nextStart = new Date(new Date(event.start.dateTime).getTime() + 24 * 3600 * 1000);
      const nextEnd = new Date(new Date(event.end.dateTime).getTime() + 24 * 3600 * 1000);
      patch = {
        start: { dateTime: nextStart.toISOString(), timeZone: localTimeZone },
        end: { dateTime: nextEnd.toISOString(), timeZone: localTimeZone },
      };
      newTimeDesc = nextStart.toLocaleString();
    } else if (event.start.date && event.end.date) {
      const nextStart = addDaysToDateString(event.start.date, 1);
      const nextEnd = addDaysToDateString(event.end.date, 1);
      patch = {
        start: { date: nextStart },
        end: { date: nextEnd },
      };
      newTimeDesc = `${nextStart} (All Day)`;
    } else {
      return;
    }

    setPendingConfirmation({
      title: 'Reschedule Google Calendar Event (+1 Day)?',
      description: `Confirm moving "${event.summary || 'Untitled Event'}" by +24 hours on "${selectedCalendarLabel}".`,
      details: [
        `Event: ${event.summary || 'Untitled Event'}`,
        `Current Time: ${formatEventTime(event)}`,
        `New Start Time: ${newTimeDesc}`,
      ],
      confirmLabel: 'Confirm Reschedule',
      onConfirm: async () => {
        await updateCalendarEvent(accessToken, selectedCalendarId, event.id, patch);
        setStatusNotice(`Rescheduled "${event.summary || 'Event'}" by +1 day.`);
      },
    });
  };

  // Handler 5: Save updated event title
  const requestUpdateEventTitle = (event: GoogleCalendarEvent) => {
    if (!accessToken || !editingSummary.trim()) return;
    const newTitle = editingSummary.trim();

    setPendingConfirmation({
      title: 'Update Google Calendar Event Title?',
      description: `Confirm renaming event on "${selectedCalendarLabel}".`,
      details: [
        `Previous Title: ${event.summary || 'Untitled Event'}`,
        `Updated Title: ${newTitle}`,
      ],
      confirmLabel: 'Save Update',
      onConfirm: async () => {
        await updateCalendarEvent(accessToken, selectedCalendarId, event.id, {
          summary: newTitle,
        });
        setEditingEventId(null);
        setEditingSummary('');
        setStatusNotice(`Updated event title to "${newTitle}".`);
      },
    });
  };

  // Handler 6: Delete an existing event
  const requestDeleteEvent = (event: GoogleCalendarEvent) => {
    if (!accessToken) return;
    setPendingConfirmation({
      title: 'Delete Event from Google Calendar?',
      description: `Are you sure you want to permanently delete "${event.summary || 'Untitled Event'}" from "${selectedCalendarLabel}"? This action cannot be undone.`,
      details: [
        `Calendar: ${selectedCalendarLabel}`,
        `Event: ${event.summary || 'Untitled Event'}`,
        `Scheduled: ${formatEventTime(event)}`,
      ],
      confirmLabel: 'Delete Event',
      isDestructive: true,
      onConfirm: async () => {
        await deleteCalendarEvent(accessToken, selectedCalendarId, event.id);
        setStatusNotice(`Deleted "${event.summary || 'Event'}" from "${selectedCalendarLabel}".`);
      },
    });
  };

  // Render Sign-In Gate if not authenticated
  if (needsAuth || !accessToken) {
    return (
      <div>
        <span className="v6-section-tag">§ 01 Google Workspace Integration</span>
        <h2 className="v6-display-h2">Calendar Synchronization</h2>
        <p className="v6-hero-text">
          Connect your Google Calendar account to inspect depot bay availability, check FreeBusy technician conflicts, and publish the 14-day MILP maintenance schedule.
        </p>

        <div className="bg-white border border-[#1c1c1c]/15 p-8 max-w-2xl space-y-6">
          <div className="space-y-2">
            <span className="v6-metric-label">Authentication Required</span>
            <p className="text-base text-[#1c1c1c]/80 leading-relaxed">
              Sign in with Google to authorize client-side access to your calendars and events. Your OAuth token is cached strictly in memory for the current session.
            </p>
          </div>

          {errorMsg && (
            <div className="border-l-2 border-[#bc4b33] pl-3 py-1 font-mono text-xs text-[#bc4b33]">
              {errorMsg}
            </div>
          )}

          <div className="pt-2">
            <GoogleSignInButton
              onClick={onLogin}
              disabled={isLoggingIn}
              label={isLoggingIn ? 'Signing in...' : 'Sign in with Google'}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <span className="v6-section-tag">§ 01 Google Workspace Integration</span>
      <h2 className="v6-display-h2">Calendar Synchronization</h2>
      <p className="v6-hero-text">
        Live integration with Google Calendar API v3 for depot scheduling, FreeBusy conflict detection, and appointment management across your 14-day planning horizon.
      </p>

      {/* Account & Calendar Selector Ribbon */}
      <div className="bg-white border border-[#1c1c1c]/15 p-6 mb-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-3 flex-1">
          <div className="font-mono text-[0.65rem] uppercase tracking-[0.08em] text-[#1c1c1c]/60">
            Connected Account ·{' '}
            <strong className="text-[#1c1c1c]">
              {googleUser?.displayName || googleUser?.email || 'Google Workspace User'}
            </strong>
            {googleUser?.email && ` (${googleUser.email})`}
          </div>

          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-[260px] flex-1 max-w-md">
              <label className="v6-metric-label">Active Google Calendar</label>
              <select
                value={selectedCalendarId}
                onChange={(e) => setSelectedCalendarId(e.target.value)}
                className="w-full bg-[#fdfcf8] border border-[#1c1c1c]/25 px-3 py-2.5 font-mono text-xs text-[#1c1c1c] focus:outline-none focus:border-[#1c1c1c]"
              >
                {calendars.length === 0 ? (
                  <option value="primary">Primary Calendar</option>
                ) : (
                  calendars.map((cal) => (
                    <option key={cal.id} value={cal.id}>
                      {cal.summary} {cal.primary ? '(Primary)' : ''} · {cal.accessRole || 'reader'}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="v6-metric-label">Horizon Start Date</label>
              <input
                type="date"
                value={horizonStartDate}
                onChange={(e) => setHorizonStartDate(e.target.value)}
                className="bg-[#fdfcf8] border border-[#1c1c1c]/25 px-3 py-2 font-mono text-xs text-[#1c1c1c] focus:outline-none focus:border-[#1c1c1c]"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={loadCalendarWorkspace}
            disabled={isLoadingData}
            className="v6-btn !py-2.5 !px-4"
          >
            {isLoadingData ? 'Refreshing...' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={requestCreateDfimsCalendar}
            disabled={isMutating}
            className="v6-btn !py-2.5 !px-4"
          >
            + New DFIMS Calendar
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="v6-btn !py-2.5 !px-4 border-[#bc4b33] text-[#bc4b33] hover:bg-[#bc4b33] hover:text-white"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Feedback Notices */}
      {errorMsg && (
        <div className="mb-6 bg-white border-l-2 border-[#bc4b33] p-4 font-mono text-xs text-[#bc4b33]">
          {errorMsg}
        </div>
      )}
      {statusNotice && (
        <div className="mb-6 bg-white border-l-2 border-[#1c1c1c] p-4 font-mono text-xs text-[#1c1c1c]">
          {statusNotice}
        </div>
      )}

      {/* Metrics Bar */}
      <div className="flex flex-wrap gap-12 lg:gap-16 mb-10">
        <div className="flex flex-col">
          <span className="v6-metric-label">Calendars Accessible</span>
          <span className="v6-metric-val">{String(calendars.length).padStart(2, '0')}</span>
        </div>
        <div className="flex flex-col">
          <span className="v6-metric-label">14-Day Events Loaded</span>
          <span className="v6-metric-val">{String(events.length).padStart(2, '0')}</span>
        </div>
        <div className="flex flex-col">
          <span className="v6-metric-label">FreeBusy Blocks</span>
          <span className="v6-metric-val text-[#bc4b33]">
            {String(busyIntervals.length).padStart(2, '0')}
          </span>
        </div>
        <div className="flex flex-col">
          <span className="v6-metric-label">MILP Tasks Ready</span>
          <span className="v6-metric-val">{String(tasksToSync.length).padStart(2, '0')}</span>
        </div>
      </div>

      <div className="v6-divider" />

      {/* Section 02: Sync 14-Day MILP Plan & Custom Appointment */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start mb-12">
        {/* Left: Batch Sync MILP Schedule */}
        <div>
          <span className="v6-section-tag">§ 02 Publish 14-Day MILP Plan</span>
          <div className="bg-white border border-[#1c1c1c]/15 p-6 space-y-5">
            <p className="text-sm text-[#1c1c1c]/75 leading-relaxed">
              Push the optimized 14-day fleet maintenance and weekly inspection schedule to{' '}
              <strong>{selectedCalendarLabel}</strong>. Each task maps to its assigned Depot Bay time slot.
            </p>

            <div>
              <span className="v6-metric-label">Task Filter</span>
              <div className="flex flex-wrap gap-2 mt-1">
                {(
                  [
                    { id: 'all', label: `All Tasks (${allMilpTasks.length})` },
                    {
                      id: 'repairs',
                      label: `Overhauls (${allMilpTasks.filter((t) => t.taskType === 'component_replacement').length})`,
                    },
                    {
                      id: 'inspections',
                      label: `Inspections (${allMilpTasks.filter((t) => t.taskType === 'preventive_inspection').length})`,
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSyncTaskFilter(opt.id)}
                    className={
                      syncTaskFilter === opt.id
                        ? 'v6-btn-solid !py-1.5 !px-3 !text-[0.65rem]'
                        : 'v6-btn !py-1.5 !px-3 !text-[0.65rem]'
                    }
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-44 overflow-y-auto border-t border-b border-[#1c1c1c]/12 py-3 space-y-2 font-mono text-xs">
              {tasksToSync.length === 0 ? (
                <div className="text-[#1c1c1c]/50">No maintenance tasks match the current filter.</div>
              ) : (
                tasksToSync.map((t) => {
                  const dayOffset = Math.max(0, t.scheduledDay - currentDay);
                  const mappedDate = addDaysToDateString(horizonStartDate, dayOffset);
                  return (
                    <div key={t.id} className="flex items-center justify-between gap-2">
                      <span>
                        <strong>{t.assetId}</strong> · {mappedDate} ·{' '}
                        <span className="text-[#1c1c1c]/70">
                          {t.taskType === 'component_replacement' ? 'Overhaul' : 'Inspection'}
                        </span>
                      </span>
                      <span className="text-[#bc4b33] shrink-0">Bay 0{t.depotBay}</span>
                    </div>
                  );
                })
              )}
            </div>

            <button
              type="button"
              onClick={requestSyncMilpSchedule}
              disabled={isMutating || tasksToSync.length === 0}
              className="v6-btn-accent w-full disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Sync {tasksToSync.length} Events to Google Calendar
            </button>
          </div>
        </div>

        {/* Right: Single Custom Inspection / Work Order Event */}
        <div>
          <span className="v6-section-tag">§ 03 Schedule Single Appointment</span>
          <form
            onSubmit={requestCreateCustomEvent}
            className="bg-white border border-[#1c1c1c]/15 p-6 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="v6-metric-label">Vehicle Asset</label>
                <select
                  value={customAssetId}
                  onChange={(e) => setCustomAssetId(e.target.value)}
                  className="w-full bg-[#fdfcf8] border border-[#1c1c1c]/25 px-3 py-2 font-mono text-xs text-[#1c1c1c] focus:outline-none focus:border-[#1c1c1c]"
                >
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.id} · {a.make} {a.model}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="v6-metric-label">Event Date</label>
                <input
                  type="date"
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  required
                  className="w-full bg-[#fdfcf8] border border-[#1c1c1c]/25 px-3 py-2 font-mono text-xs text-[#1c1c1c] focus:outline-none focus:border-[#1c1c1c]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="v6-metric-label">Start Time</label>
                <input
                  type="time"
                  value={customStartTime}
                  onChange={(e) => setCustomStartTime(e.target.value)}
                  required
                  className="w-full bg-[#fdfcf8] border border-[#1c1c1c]/25 px-3 py-2 font-mono text-xs text-[#1c1c1c] focus:outline-none focus:border-[#1c1c1c]"
                />
              </div>

              <div>
                <label className="v6-metric-label">Duration (Hours)</label>
                <select
                  value={customDurationHours}
                  onChange={(e) => setCustomDurationHours(Number(e.target.value))}
                  className="w-full bg-[#fdfcf8] border border-[#1c1c1c]/25 px-3 py-2 font-mono text-xs text-[#1c1c1c] focus:outline-none focus:border-[#1c1c1c]"
                >
                  <option value={1}>1 Hour</option>
                  <option value={2}>2 Hours</option>
                  <option value={4}>4 Hours</option>
                  <option value={8}>8 Hours (Full Shift)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="v6-metric-label">Appointment Summary</label>
              <input
                type="text"
                placeholder={`[DFIMS] ${customAssetId} · Manual Depot Inspection`}
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                className="w-full bg-[#fdfcf8] border border-[#1c1c1c]/25 px-3 py-2 font-mono text-xs text-[#1c1c1c] placeholder-[#1c1c1c]/40 focus:outline-none focus:border-[#1c1c1c]"
              />
            </div>

            <div>
              <label className="v6-metric-label">Technician Notes</label>
              <input
                type="text"
                placeholder="Optional work order instructions..."
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                className="w-full bg-[#fdfcf8] border border-[#1c1c1c]/25 px-3 py-2 font-mono text-xs text-[#1c1c1c] placeholder-[#1c1c1c]/40 focus:outline-none focus:border-[#1c1c1c]"
              />
            </div>

            <button
              type="submit"
              disabled={isMutating}
              className="v6-btn-solid w-full disabled:opacity-40"
            >
              Schedule Calendar Appointment
            </button>
          </form>
        </div>
      </div>

      <div className="v6-divider" />

      {/* Section 04: Live Google Calendar Events Table */}
      <div className="flex flex-wrap items-baseline justify-between gap-4 mb-4">
        <span className="v6-section-tag !mb-0">
          § 04 Live Calendar Events ({selectedCalendarLabel})
        </span>
        <span className="font-mono text-[0.65rem] text-[#1c1c1c]/60 tabular-nums">
          Window: {horizonStartDate} → {addDaysToDateString(horizonStartDate, 14)}
        </span>
      </div>

      {isLoadingData ? (
        <div className="bg-white border border-[#1c1c1c]/15 p-8 font-mono text-xs text-[#1c1c1c]/60">
          Fetching live events and FreeBusy intervals from Google Calendar...
        </div>
      ) : events.length === 0 ? (
        <div className="bg-white border border-[#1c1c1c]/15 p-8 space-y-2">
          <p className="italic text-[#1c1c1c]/75">
            No events found on "{selectedCalendarLabel}" within this 14-day window.
          </p>
          <p className="font-mono text-xs text-[#1c1c1c]/55">
            Use Section § 02 above to publish the 14-day MILP maintenance schedule or create an appointment in Section § 03.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="v6-table">
            <thead>
              <tr>
                <th>Schedule Window</th>
                <th>Event Summary</th>
                <th>Location</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {events.map((ev) => {
                const isEditing = editingEventId === ev.id;
                return (
                  <tr key={ev.id}>
                    <td className="font-mono text-xs tabular-nums whitespace-nowrap">
                      {formatEventTime(ev)}
                    </td>

                    <td>
                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editingSummary}
                            onChange={(e) => setEditingSummary(e.target.value)}
                            className="bg-[#fdfcf8] border border-[#1c1c1c] px-2.5 py-1 font-mono text-xs text-[#1c1c1c] w-full max-w-sm"
                          />
                          <button
                            type="button"
                            onClick={() => requestUpdateEventTitle(ev)}
                            className="v6-btn-solid !py-1 !px-2.5 !text-[0.6rem]"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEventId(null);
                              setEditingSummary('');
                            }}
                            className="v6-btn !py-1 !px-2.5 !text-[0.6rem]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div>
                          <div className="font-medium text-[#1c1c1c]">
                            {ev.summary || '(No Title)'}
                          </div>
                          {ev.description && (
                            <div className="font-mono text-[0.62rem] text-[#1c1c1c]/55 mt-0.5 line-clamp-1">
                              {ev.description}
                            </div>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="italic text-sm text-[#1c1c1c]/70">
                      {ev.location || '—'}
                    </td>

                    <td className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEventId(ev.id);
                            setEditingSummary(ev.summary || '');
                          }}
                          className="v6-btn !py-1 !px-2.5 !text-[0.6rem]"
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() => requestShiftEventPlusOneDay(ev)}
                          className="v6-btn !py-1 !px-2.5 !text-[0.6rem]"
                        >
                          +1 Day
                        </button>
                        <button
                          type="button"
                          onClick={() => requestDeleteEvent(ev)}
                          className="v6-btn !py-1 !px-2.5 !text-[0.6rem] border-[#bc4b33] text-[#bc4b33] hover:bg-[#bc4b33] hover:text-white"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Mandatory Explicit User Confirmation Dialog for All Calendar Mutations */}
      {pendingConfirmation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1c1c1c]/60 backdrop-blur-[2px]">
          <div className="bg-[#fdfcf8] border border-[#1c1c1c] w-full max-w-lg overflow-hidden">
            <div className="p-6 border-b border-[#1c1c1c]/15 bg-white">
              <span className="v6-section-tag !mb-1">
                § Confirmation Required · Google Calendar Mutation
              </span>
              <h3 className="font-serif italic font-light text-3xl text-[#1c1c1c]">
                {pendingConfirmation.title}
              </h3>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-sm text-[#1c1c1c]/85 leading-relaxed">
                {pendingConfirmation.description}
              </p>

              <div className="bg-white border border-[#1c1c1c]/15 p-4 space-y-1.5 font-mono text-xs text-[#1c1c1c]/80">
                {pendingConfirmation.details.map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
              </div>
            </div>

            <div className="p-5 border-t border-[#1c1c1c]/15 bg-white flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingConfirmation(null)}
                disabled={isMutating}
                className="v6-btn !py-2.5 !px-5"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeConfirmedAction}
                disabled={isMutating}
                className={
                  pendingConfirmation.isDestructive
                    ? 'v6-btn-accent !py-2.5 !px-5'
                    : 'v6-btn-solid !py-2.5 !px-5'
                }
              >
                {isMutating ? 'Processing...' : pendingConfirmation.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
