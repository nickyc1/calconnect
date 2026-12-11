export type DestinationMode = 'busy' | 'details';
export interface SyncRules {
  excluded_title_terms: string[];
  destination_modes: Record<string, DestinationMode>;
}
export const DEFAULT_SYNC_RULES: SyncRules = { excluded_title_terms: [], destination_modes: {} };

export function validateSyncRules(raw: unknown): SyncRules {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Sync rules must be an object.');
  const { excluded_title_terms: terms, destination_modes: modes } = raw as any;
  if (!Array.isArray(terms) || terms.length > 20 || terms.some(t => typeof t !== 'string' || !t.trim() || t.trim().length > 100)) {
    throw new Error('Use up to 20 title phrases, each between 1 and 100 characters.');
  }
  if (!modes || typeof modes !== 'object' || Array.isArray(modes) || Object.keys(modes).length > 100 ||
      Object.entries(modes).some(([key, value]) => !key || key.length > 255 || !['busy', 'details'].includes(value as string))) {
    throw new Error('Choose Busy or event details for each destination.');
  }
  return { excluded_title_terms: [...new Set(terms.map((t: string) => t.trim().toLowerCase()))] as string[], destination_modes: { ...modes } };
}

export function shouldSkipEvent(event: any, rules: SyncRules): boolean {
  return event.status === 'cancelled' || event.transparency === 'transparent' ||
    event.extendedProperties?.private?.calconnect_is_mirror === 'true' ||
    rules.excluded_title_terms.some(term => (event.summary || '').toLowerCase().includes(term.toLowerCase()));
}

// Deliberately whitelist text fields: never copy attendees, organizers or invitations.
// Mirrors remain private on the destination, including in details mode.
export function mirrorContent(event: any, destinationId: string, rules: SyncRules, label = 'Busy') {
  if (rules.destination_modes[destinationId] !== 'details') {
    return { summary: label, description: '', location: '' };
  }
  const link = typeof event.hangoutLink === 'string' ? event.hangoutLink : '';
  const description = typeof event.description === 'string' ? event.description : '';
  return {
    summary: event.summary || '(No title)',
    description: link && !description.includes(link) ? [description, link].filter(Boolean).join('\n\n') : description,
    location: typeof event.location === 'string' ? event.location : '',
  };
}
