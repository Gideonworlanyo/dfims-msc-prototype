/**
 * Google Calendar REST API v3 Client Service
 * All requests execute client-side using the in-memory OAuth Bearer access token.
 */

export class CalendarAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CalendarAuthError';
  }
}

export interface GoogleCalendarListEntry {
  id: string;
  summary: string;
  description?: string;
  primary?: boolean;
  accessRole?: string;
  timeZone?: string;
  backgroundColor?: string;
}

export interface GoogleCalendarEvent {
  id: string;
  summary?: string;
  description?: string;
  location?: string;
  status?: string;
  htmlLink?: string;
  start: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  end: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  extendedProperties?: {
    private?: Record<string, string>;
  };
}

export interface CreateCalendarEventPayload {
  summary: string;
  description?: string;
  location?: string;
  start: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  end: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  extendedProperties?: {
    private?: Record<string, string>;
  };
}

export interface FreeBusyInterval {
  start: string;
  end: string;
}

const CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3';

async function calendarFetch<T>(
  path: string,
  accessToken: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${CALENDAR_API_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (res.status === 401) {
    throw new CalendarAuthError('Google Calendar session expired. Please sign in again.');
  }

  if (res.status === 204) {
    return undefined as unknown as T;
  }

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const apiMsg = data?.error?.message || `Google Calendar API error (${res.status})`;
    throw new Error(apiMsg);
  }

  return data as T;
}

export async function listCalendars(accessToken: string): Promise<GoogleCalendarListEntry[]> {
  const data = await calendarFetch<{ items?: GoogleCalendarListEntry[] }>(
    '/users/me/calendarList?minAccessRole=reader',
    accessToken
  );
  return data.items || [];
}

export async function createSecondaryCalendar(
  accessToken: string,
  summary: string,
  description: string,
  timeZone: string
): Promise<GoogleCalendarListEntry> {
  return calendarFetch<GoogleCalendarListEntry>('/calendars', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      summary,
      description,
      timeZone,
    }),
  });
}

export async function listEvents(
  accessToken: string,
  calendarId: string,
  timeMinIso: string,
  timeMaxIso: string
): Promise<GoogleCalendarEvent[]> {
  const params = new URLSearchParams({
    timeMin: timeMinIso,
    timeMax: timeMaxIso,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '100',
  });
  const encodedId = encodeURIComponent(calendarId);
  const data = await calendarFetch<{ items?: GoogleCalendarEvent[] }>(
    `/calendars/${encodedId}/events?${params.toString()}`,
    accessToken
  );
  return data.items || [];
}

export async function queryFreeBusy(
  accessToken: string,
  calendarIds: string[],
  timeMinIso: string,
  timeMaxIso: string
): Promise<Record<string, FreeBusyInterval[]>> {
  const data = await calendarFetch<{
    calendars?: Record<string, { busy?: FreeBusyInterval[] }>;
  }>('/freeBusy', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      timeMin: timeMinIso,
      timeMax: timeMaxIso,
      items: calendarIds.map((id) => ({ id })),
    }),
  });

  const result: Record<string, FreeBusyInterval[]> = {};
  if (data.calendars) {
    Object.entries(data.calendars).forEach(([calId, info]) => {
      result[calId] = info.busy || [];
    });
  }
  return result;
}

export async function createCalendarEvent(
  accessToken: string,
  calendarId: string,
  payload: CreateCalendarEventPayload
): Promise<GoogleCalendarEvent> {
  const encodedId = encodeURIComponent(calendarId);
  return calendarFetch<GoogleCalendarEvent>(`/calendars/${encodedId}/events`, accessToken, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateCalendarEvent(
  accessToken: string,
  calendarId: string,
  eventId: string,
  patchPayload: Partial<CreateCalendarEventPayload>
): Promise<GoogleCalendarEvent> {
  const encodedCal = encodeURIComponent(calendarId);
  const encodedEvent = encodeURIComponent(eventId);
  return calendarFetch<GoogleCalendarEvent>(
    `/calendars/${encodedCal}/events/${encodedEvent}`,
    accessToken,
    {
      method: 'PATCH',
      body: JSON.stringify(patchPayload),
    }
  );
}

export async function deleteCalendarEvent(
  accessToken: string,
  calendarId: string,
  eventId: string
): Promise<void> {
  const encodedCal = encodeURIComponent(calendarId);
  const encodedEvent = encodeURIComponent(eventId);
  await calendarFetch<void>(`/calendars/${encodedCal}/events/${encodedEvent}`, accessToken, {
    method: 'DELETE',
  });
}
