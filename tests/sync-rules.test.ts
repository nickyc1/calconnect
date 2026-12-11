import { DEFAULT_SYNC_RULES, validateSyncRules, shouldSkipEvent, mirrorContent } from '../lib/sync-rules';

const event = { summary: 'Client meeting', description: 'Notes', location: 'Office', hangoutLink: 'https://meet.google.com/example', attendees: [{ email: 'guest@example.com' }] };
const rules = validateSyncRules({ excluded_title_terms: ['  BuSy  '], destination_modes: { personal: 'details', work: 'busy' } });

test('work destinations remain private while personal gets whitelisted details', () => {
  expect(mirrorContent(event, 'work', rules)).toEqual({ summary: 'Busy', description: '', location: '' });
  expect(mirrorContent(event, 'unknown', rules)).toEqual({ summary: 'Busy', description: '', location: '' });
  expect(mirrorContent(event, 'personal', rules)).toEqual({ summary: 'Client meeting', description: 'Notes\n\nhttps://meet.google.com/example', location: 'Office' });
});
test('filters are case-insensitive substrings, with empty rules preserving real Busy events', () => {
  expect(shouldSkipEvent({ summary: 'BUSY: work' }, rules)).toBe(true);
  expect(shouldSkipEvent({ summary: 'Busy' }, DEFAULT_SYNC_RULES)).toBe(false);
  expect(shouldSkipEvent({}, rules)).toBe(false);
  expect(shouldSkipEvent(event, rules)).toBe(false);
});
test('all CalConnect mirrors are skipped regardless of their title or details mode', () => {
  expect(shouldSkipEvent({ ...event, extendedProperties: { private: { calconnect_is_mirror: 'true' } } }, DEFAULT_SYNC_RULES)).toBe(true);
  expect(shouldSkipEvent({ ...event, transparency: 'transparent' }, rules)).toBe(true);
});
test('invalid rules cannot silently enable sharing or exclude everything', () => {
  for (const input of [null, [], {}, { excluded_title_terms: [''], destination_modes: {} }, { excluded_title_terms: [], destination_modes: { x: 'public' } }]) {
    expect(() => validateSyncRules(input)).toThrow();
  }
});
test('removing source details clears copies; meeting links are not duplicated', () => {
  expect(mirrorContent({ summary: 'Updated' }, 'personal', rules)).toEqual({ summary: 'Updated', description: '', location: '' });
  expect(mirrorContent({ ...event, description: event.hangoutLink }, 'personal', rules).description).toBe(event.hangoutLink);
});
