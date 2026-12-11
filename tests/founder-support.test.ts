let user: any;
let insertError: any;
let dbError: any;
const writes: any[] = [];
const db = { from: jest.fn(() => {
  let operation = '';
  const q: any = {
    insert: (value: any) => { operation = 'insert'; writes.push(value); return q; },
    update: (value: any) => { operation = 'update'; writes.push(value); return q; },
    eq: () => q, is: () => q, select: () => q,
    single: async () => ({ data: { id: 'request-1' }, error: dbError || (operation === 'insert' ? insertError : null) }),
  }; return q;
}) };
jest.mock('@/lib/supabase', () => ({ supabaseAdmin: db }));
jest.mock('@/lib/supabase-server', () => ({ createClient: () => ({ auth: { getUser: async () => ({ data: { user } }) } }) }));
jest.mock('@/lib/lifecycle/context', () => ({ activationContext: async () => ({ state: { calendars: 3 } }) }));
import { POST } from '@/app/api/onboarding/support/route';
const request = (message: any) => ({ json: async () => ({ message }) }) as any;
const originalFetch = global.fetch;
beforeEach(() => {
  user = { id: 'customer', email: 'customer@example.com' }; insertError = null; dbError = null; writes.length = 0;
  process.env.RESEND_API_KEY = 'test-key';
  process.env.LIFECYCLE_EMAIL_FROM = 'Nick from CalConnect <support@calconnect.io>';
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ id: 'email-1' }) })) as any;
});
afterAll(() => { global.fetch = originalFetch; delete process.env.RESEND_API_KEY; });
test('rejects unauthenticated and invalid messages before sending', async () => {
  user = null; expect((await POST(request('Help'))).status).toBe(401);
  user = { id: 'customer', email: 'customer@example.com' };
  expect((await POST(request('   '))).status).toBe(400);
  expect((await POST(request('x'.repeat(2001)))).status).toBe(400);
  expect(global.fetch).not.toHaveBeenCalled();
});
test('sends only to the founder with customer reply-to and no diagnostic copy', async () => {
  expect((await POST(request(' My question '))).status).toBe(200);
  const [url, options] = (global.fetch as jest.Mock).mock.calls[0];
  expect(url).toBe('https://api.resend.com/emails');
  expect(JSON.parse(options.body)).toEqual({ from: process.env.LIFECYCLE_EMAIL_FROM, to: ['n.christensen4@gmail.com'], reply_to: 'customer@example.com', subject: 'CalConnect: message for the founder', text: 'From: customer@example.com\n\nMy question' });
});
test('failed delivery returns an error; retry reuses idempotency key', async () => {
  (global.fetch as jest.Mock).mockResolvedValueOnce({ ok: false });
  expect((await POST(request('Help'))).status).toBe(503);
  insertError = { code: '23505' };
  expect((await POST(request('Help'))).status).toBe(200);
  const calls = (global.fetch as jest.Mock).mock.calls;
  expect(calls[0][1].headers['Idempotency-Key']).toBe(calls[1][1].headers['Idempotency-Key']);
});
test('follow-up to an open request uses its own idempotency key', async () => {
  await POST(request('First question')); insertError = { code: '23505' };
  expect((await POST(request('Second question'))).status).toBe(200);
  const calls = (global.fetch as jest.Mock).mock.calls;
  expect(calls[0][1].headers['Idempotency-Key']).not.toBe(calls[1][1].headers['Idempotency-Key']);
});
test('does not send on database failure or absent credentials', async () => {
  dbError = { code: 'failure' }; expect((await POST(request('Help'))).status).toBe(503);
  dbError = null; delete process.env.RESEND_API_KEY;
  expect((await POST(request('Help'))).status).toBe(503);
  expect(global.fetch).not.toHaveBeenCalled();
});
