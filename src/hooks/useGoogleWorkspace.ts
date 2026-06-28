import { useState, useCallback } from 'react';
import { useAuth } from './useAuth';

export interface CalendarEvent {
  id: string;
  summary: string;
  htmlLink: string;
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
}

export function useGoogleWorkspace() {
  const { requireGoogleToken, connectGoogle, hasGoogleToken } = useAuth();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchUpcomingMeetings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let accessToken = await requireGoogleToken();
      
      // If we don't have the Google token in memory, trigger Google Sign-In / connect popup
      if (!accessToken) {
        try {
          accessToken = await connectGoogle();
        } catch (authErr: any) {
          throw new Error("Google connection was closed or cancelled. Please try again to sync your calendar.");
        }
      }

      if (!accessToken) throw new Error("Authentication required to access Google APIs.");

      const now = new Date();
      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);

      const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(now.toISOString())}&timeMax=${encodeURIComponent(endOfDay.toISOString())}&singleEvents=true&orderBy=startTime`, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        const msg = errBody?.error?.message || res.statusText;
        throw new Error(`Failed to fetch calendar events: ${msg} (Status ${res.status})`);
      }
      
      const data = await res.json();
      setEvents(data.items || []);
    } catch (err: any) {
      console.error("fetchUpcomingMeetings error:", err);
      setError(err.message || "Failed to fetch events");
    } finally {
      setLoading(false);
    }
  }, [requireGoogleToken, connectGoogle]);

  const rescheduleMeeting = async (event: CalendarEvent, delayMinutes: number) => {
    if (!event.start.dateTime || !event.end.dateTime) return; // Ignore full-day events
    let accessToken = await requireGoogleToken();
    if (!accessToken) {
      try {
        accessToken = await connectGoogle();
      } catch (authErr) {
        return;
      }
    }
    if (!accessToken) return;

    const newStart = new Date(event.start.dateTime);
    newStart.setMinutes(newStart.getMinutes() + delayMinutes);
    const newEnd = new Date(event.end.dateTime);
    newEnd.setMinutes(newEnd.getMinutes() + delayMinutes);

    const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${event.id}`, {
      method: 'PATCH',
      headers: { 
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        start: { dateTime: newStart.toISOString() },
        end: { dateTime: newEnd.toISOString() }
      })
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      const msg = errBody?.error?.message || res.statusText;
      throw new Error(`Failed to reschedule meeting: ${msg} (Status ${res.status})`);
    }
    
    // Update locally
    setEvents(prev => prev.map(e => e.id === event.id ? {
      ...e,
      start: { dateTime: newStart.toISOString() },
      end: { dateTime: newEnd.toISOString() }
    } : e));
  };

  const sendLateMessage = async (messageText: string) => {
    let accessToken = await requireGoogleToken();
    if (!accessToken) {
      try {
        accessToken = await connectGoogle();
      } catch (authErr) {
        return;
      }
    }
    if (!accessToken) return;

    // Fetch spaces first
    const spacesRes = await fetch(`https://chat.googleapis.com/v1/spaces`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (!spacesRes.ok) {
      const errBody = await spacesRes.json().catch(() => ({}));
      const msg = errBody?.error?.message || spacesRes.statusText;
      throw new Error(`Failed to fetch Chat spaces: ${msg} (Status ${spacesRes.status})`);
    }
    
    const spacesData = await spacesRes.json();
    const space = spacesData.spaces?.[0];
    if (!space) throw new Error('No Google Chat spaces found for this account.');

    const msgRes = await fetch(`https://chat.googleapis.com/v1/${space.name}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ text: messageText })
    });
    if (!msgRes.ok) {
      const errBody = await msgRes.json().catch(() => ({}));
      const msg = errBody?.error?.message || msgRes.statusText;
      throw new Error(`Failed to send message to Chat: ${msg} (Status ${msgRes.status})`);
    }
    
    return msgRes.json();
  };

  return {
    hasToken: hasGoogleToken,
    events,
    loading,
    error,
    fetchUpcomingMeetings,
    rescheduleMeeting,
    sendLateMessage
  };
}
