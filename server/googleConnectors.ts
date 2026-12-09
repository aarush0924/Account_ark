import type { ServiceId } from '../src/types/accountark.ts';
import { getDemoDataset, type RawNormalizedRecord } from './demoData.ts';

export interface ServiceSyncResult {
  service: ServiceId;
  status: 'connected' | 'demo' | 'warning';
  items: RawNormalizedRecord[];
  message: string;
}

async function fetchGmailItems(accessToken: string): Promise<ServiceSyncResult> {
  try {
    const listRes = await fetch(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=10',
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!listRes.ok) {
      throw new Error(`Gmail API returned ${listRes.status}`);
    }
    const listData = (await listRes.json()) as {
      messages?: Array<{ id: string }>;
    };
    const messageRefs = (listData.messages ?? []).slice(0, 10);
    const items: RawNormalizedRecord[] = [];

    for (const ref of messageRefs) {
      const msgRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!msgRes.ok) continue;
      const msg = (await msgRes.json()) as {
        id: string;
        snippet?: string;
        internalDate?: string;
        sizeEstimate?: number;
        labelIds?: string[];
        payload?: {
          headers?: Array<{ name: string; value: string }>;
        };
      };
      const headers = msg.payload?.headers ?? [];
      const getHeader = (name: string) =>
        headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? '';
      const subject = getHeader('Subject') || '(No Subject)';
      const from = getHeader('From') || 'Unknown sender';
      const isoDate = msg.internalDate
        ? new Date(Number(msg.internalDate)).toISOString()
        : new Date().toISOString();

      items.push({
        externalId: `gmail_${msg.id}`,
        sourceService: 'gmail',
        itemType: 'email',
        itemDate: isoDate,
        isDemoData: false,
        payload: {
          title: subject,
          subtitle: from,
          summary: msg.snippet || 'Email metadata archived from Gmail.',
          body: `From: ${from}\nSubject: ${subject}\nDate: ${isoDate}\n\nSnippet:\n${msg.snippet || ''}`,
          metadata: {
            from,
            labels: (msg.labelIds ?? []).join(', '),
            sizeEstimate: msg.sizeEstimate ?? 0,
          },
          tags: ['gmail', ...(msg.labelIds ?? []).slice(0, 3).map((l) => l.toLowerCase())],
        },
      });
    }

    return {
      service: 'gmail',
      status: 'connected',
      items,
      message: `Archived ${items.length} real Gmail messages`,
    };
  } catch (err) {
    return {
      service: 'gmail',
      status: 'warning',
      items: [],
      message: err instanceof Error ? err.message : 'Gmail scope unavailable',
    };
  }
}

async function fetchDriveItems(accessToken: string): Promise<ServiceSyncResult> {
  try {
    const res = await fetch(
      'https://www.googleapis.com/drive/v3/files?pageSize=15&fields=files(id,name,mimeType,size,modifiedTime,webViewLink)',
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!res.ok) {
      throw new Error(`Drive API returned ${res.status}`);
    }
    const data = (await res.json()) as {
      files?: Array<{
        id: string;
        name: string;
        mimeType: string;
        size?: string;
        modifiedTime?: string;
        webViewLink?: string;
      }>;
    };
    const items: RawNormalizedRecord[] = (data.files ?? []).map((f) => ({
      externalId: `drive_${f.id}`,
      sourceService: 'drive',
      itemType: 'file',
      itemDate: f.modifiedTime ?? new Date().toISOString(),
      isDemoData: false,
      payload: {
        title: f.name,
        subtitle: `${f.mimeType}${f.size ? ` · ${Math.max(1, Math.round(Number(f.size) / 1024))} KB` : ''}`,
        summary: `Google Drive file metadata preserved independently (${f.mimeType}).`,
        body: `File Name: ${f.name}\nMIME Type: ${f.mimeType}\nModified: ${f.modifiedTime ?? 'Unknown'}\nDrive ID: ${f.id}`,
        metadata: {
          mimeType: f.mimeType,
          reportedBytes: Number(f.size ?? 0),
        },
        sourceUrl: f.webViewLink,
        tags: ['drive', f.mimeType.split('/').pop() ?? 'file'],
      },
    }));

    return {
      service: 'drive',
      status: 'connected',
      items,
      message: `Archived ${items.length} real Drive file records`,
    };
  } catch (err) {
    return {
      service: 'drive',
      status: 'warning',
      items: [],
      message: err instanceof Error ? err.message : 'Drive scope unavailable',
    };
  }
}

async function fetchContactsItems(accessToken: string): Promise<ServiceSyncResult> {
  try {
    const res = await fetch(
      'https://people.googleapis.com/v1/people/me/connections?personFields=names,emailAddresses,phoneNumbers,organizations&pageSize=20',
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!res.ok) {
      throw new Error(`People API returned ${res.status}`);
    }
    const data = (await res.json()) as {
      connections?: Array<{
        resourceName: string;
        names?: Array<{ displayName?: string }>;
        emailAddresses?: Array<{ value?: string }>;
        phoneNumbers?: Array<{ value?: string }>;
        organizations?: Array<{ name?: string; title?: string }>;
      }>;
    };
    const items: RawNormalizedRecord[] = (data.connections ?? []).map((p, idx) => {
      const name = p.names?.[0]?.displayName || `Contact ${idx + 1}`;
      const email = p.emailAddresses?.[0]?.value || '';
      const phone = p.phoneNumbers?.[0]?.value || '';
      const org = p.organizations?.[0]?.name || '';
      const cleanId = p.resourceName.replace(/[^a-zA-Z0-9_-]/g, '_');
      return {
        externalId: `contact_${cleanId}`,
        sourceService: 'contacts',
        itemType: 'contact',
        itemDate: new Date().toISOString(),
        isDemoData: false,
        payload: {
          title: name,
          subtitle: org || email || 'Google Contact',
          summary: [email, phone].filter(Boolean).join(' · ') || 'Contact record',
          body: `Name: ${name}\nEmail: ${email || '—'}\nPhone: ${phone || '—'}\nOrganization: ${org || '—'}`,
          metadata: {
            email,
            phone,
            organization: org,
          },
          tags: ['contact'],
        },
      };
    });

    return {
      service: 'contacts',
      status: 'connected',
      items,
      message: `Archived ${items.length} real Google Contacts`,
    };
  } catch (err) {
    return {
      service: 'contacts',
      status: 'warning',
      items: [],
      message: err instanceof Error ? err.message : 'Contacts scope unavailable',
    };
  }
}

async function fetchCalendarItems(accessToken: string): Promise<ServiceSyncResult> {
  try {
    const res = await fetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=15&orderBy=startTime&singleEvents=true',
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!res.ok) {
      throw new Error(`Calendar API returned ${res.status}`);
    }
    const data = (await res.json()) as {
      items?: Array<{
        id: string;
        summary?: string;
        description?: string;
        location?: string;
        start?: { dateTime?: string; date?: string };
        end?: { dateTime?: string; date?: string };
        attendees?: Array<{ email?: string }>;
      }>;
    };
    const items: RawNormalizedRecord[] = (data.items ?? []).map((ev) => {
      const startIso = ev.start?.dateTime || ev.start?.date || new Date().toISOString();
      return {
        externalId: `cal_${ev.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`,
        sourceService: 'calendar',
        itemType: 'event',
        itemDate: new Date(startIso).toISOString(),
        isDemoData: false,
        payload: {
          title: ev.summary || 'Untitled Event',
          subtitle: `${new Date(startIso).toLocaleDateString()} · ${ev.location || 'No location'}`,
          summary: ev.description?.slice(0, 140) || `Calendar event (${ev.attendees?.length ?? 1} attendee)`,
          body: `Event: ${ev.summary || 'Untitled'}\nStart: ${startIso}\nLocation: ${ev.location || '—'}\nDescription: ${ev.description || '—'}`,
          metadata: {
            location: ev.location || '',
            attendeesCount: ev.attendees?.length ?? 0,
          },
          tags: ['calendar', 'event'],
        },
      };
    });

    return {
      service: 'calendar',
      status: 'connected',
      items,
      message: `Archived ${items.length} real Calendar events`,
    };
  } catch (err) {
    return {
      service: 'calendar',
      status: 'warning',
      items: [],
      message: err instanceof Error ? err.message : 'Calendar scope unavailable',
    };
  }
}

export async function syncServiceData(
  service: ServiceId,
  options: {
    googleAccessToken?: string;
    useDemoFallback: boolean;
  }
): Promise<ServiceSyncResult> {
  // Restricted / non-Workspace consumer APIs always use clearly labeled Demo connectors
  if (
    service === 'photos' ||
    service === 'youtube' ||
    service === 'maps' ||
    service === 'chrome'
  ) {
    const demoItems = getDemoDataset([service]);
    return {
      service,
      status: 'demo',
      items: demoItems,
      message: `Demo connector: ${demoItems.length} simulated records`,
    };
  }

  if (options.googleAccessToken && !options.useDemoFallback) {
    if (service === 'gmail') return fetchGmailItems(options.googleAccessToken);
    if (service === 'drive') return fetchDriveItems(options.googleAccessToken);
    if (service === 'contacts') return fetchContactsItems(options.googleAccessToken);
    if (service === 'calendar') return fetchCalendarItems(options.googleAccessToken);
  }

  // If no live Google token or Demo Mode requested, return clearly flagged Demo connector records
  const demoItems = getDemoDataset([service]);
  return {
    service,
    status: 'demo',
    items: demoItems,
    message: `Demo connector: ${demoItems.length} simulated records`,
  };
}
