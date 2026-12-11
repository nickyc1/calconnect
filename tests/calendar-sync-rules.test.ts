jest.mock('../lib/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../lib/google-auth', () => ({ googleAuth: { getClientByAccountId: jest.fn(async (_u, id) => id) } }));
jest.mock('../lib/google-calendar', () => ({ googleCalendar: { createMirrorEvent: jest.fn(async () => ({ id: 'mirror' })), updateMirrorEvent: jest.fn(async () => ({})), deleteEvent: jest.fn(async () => ({})) } }));
jest.mock('../utils/retry', () => ({ withRetry: (fn: any) => fn() }));
jest.mock('../lib/recurring-events', () => ({ isRecurringEvent: (e: any) => !!e.recurrence, expandRecurringEvent: (e: any) => [{ ...e, instanceDate: '2026-12-11' }], generateInstanceId: () => 'instance_1' }));
import { CalendarSyncService } from '../lib/calendar-sync';
import { supabaseAdmin } from '../lib/supabase';
import { googleCalendar } from '../lib/google-calendar';

const service = new CalendarSyncService();
let mapping: any;
let config: any;
let configError: any;
let inserts: any[];
let deletedMappings: number;
const event = { id: 'source', summary: 'Meeting', description: 'Private notes', location: 'Room', start: { dateTime: '2026-12-11T10:00:00Z' }, end: { dateTime: '2026-12-11T11:00:00Z' } };
beforeEach(() => {
  jest.clearAllMocks(); mapping = null; configError = null; inserts = []; deletedMappings = 0;
  config = { mirror_label: 'Busy', sync_rules: { excluded_title_terms: ['busy'], destination_modes: { personal: 'details' } } };
  (supabaseAdmin.from as jest.Mock).mockImplementation((table: string) => {
    const builder: any = {};
    for (const name of ['select', 'eq']) builder[name] = jest.fn(() => builder);
    builder.delete = jest.fn(() => { deletedMappings++; return builder; });
    builder.insert = jest.fn((value: any) => { inserts.push(value); return Promise.resolve({ error: null }); });
    builder.single = builder.maybeSingle = async () => ({ data: table === 'user_accounts' ? config : mapping, error: table === 'user_accounts' ? configError : null });
    builder.then = (resolve: any) => Promise.resolve({ error: null }).then(resolve);
    return builder;
  });
});
test.each([false, true])('creates work Busy and personal details copies (recurring=%s)', async recurring => {
  await service.createMirrorEvents('u', 'workA', 'primary', { ...event, ...(recurring ? { recurrence: ['RRULE:FREQ=DAILY'] } : {}) }, [{ account_id: 'workB' }, { account_id: 'personal' }]);
  expect(googleCalendar.createMirrorEvent).toHaveBeenCalledWith('workB', 'primary', expect.objectContaining({ summary: 'Busy', description: '', location: '' }));
  expect(googleCalendar.createMirrorEvent).toHaveBeenCalledWith('personal', 'primary', expect.objectContaining({ summary: 'Meeting', description: 'Private notes', location: 'Room' }));
  expect(inserts.length).toBeGreaterThan(0);
});
test('skips excluded events and mirrors before any calendar write', async () => {
  for (const e of [{ ...event, summary: 'BUSY work' }, { ...event, extendedProperties: { private: { calconnect_is_mirror: 'true' } } }]) {
    await service.createMirrorEvents('u', 'workA', 'primary', e, [{ account_id: 'personal' }]);
  }
  expect(googleCalendar.createMirrorEvent).not.toHaveBeenCalled();
});
test('rule read failure stops syncing instead of leaking details or ignoring exclusions', async () => {
  configError = { message: 'offline' };
  await expect(service.createMirrorEvents('u', 'workA', 'primary', event, [{ account_id: 'personal' }])).rejects.toThrow();
  expect(googleCalendar.createMirrorEvent).not.toHaveBeenCalled();
});
test('updates details and clears them if destination changes back to Busy', async () => {
  mapping = { id: 'm', source_account_id: 'workA', mirrored_events: [{ account_id: 'personal', event_id: 'copy', calendar_id: 'primary' }] };
  await service.updateMirrorEvents('u', 'source', 'primary', event);
  expect(googleCalendar.updateMirrorEvent).toHaveBeenLastCalledWith('personal', 'primary', 'copy', expect.objectContaining({ summary: 'Meeting', description: 'Private notes' }));
  config.sync_rules.destination_modes = {};
  await service.updateMirrorEvents('u', 'source', 'primary', event);
  expect(googleCalendar.updateMirrorEvent).toHaveBeenLastCalledWith('personal', 'primary', 'copy', expect.objectContaining({ summary: 'Busy', description: '', location: '' }));
});
test('renaming an already mirrored event to an excluded title deletes only its copies', async () => {
  mapping = { id: 'm', source_account_id: 'workA', mirrored_events: [{ account_id: 'personal', event_id: 'copy', calendar_id: 'primary' }] };
  await service.updateMirrorEvents('u', 'source', 'primary', { ...event, summary: 'Busy from competitor' });
  expect(googleCalendar.deleteEvent).toHaveBeenCalledWith('personal', 'primary', 'copy');
  expect(googleCalendar.updateMirrorEvent).not.toHaveBeenCalled();
});

test('failed exclusion cleanup retains the mapping for retry', async () => {
  mapping = { id: 'm', source_account_id: 'workA', mirrored_events: [{ account_id: 'personal', event_id: 'copy', calendar_id: 'primary' }] };
  (googleCalendar.deleteEvent as jest.Mock).mockRejectedValueOnce({ code: 503 });
  await expect(service.updateMirrorEvents('u', 'source', 'primary', { ...event, summary: 'Busy' })).rejects.toThrow('mapping retained');
  expect(deletedMappings).toBe(0);
});
