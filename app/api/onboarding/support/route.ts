import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase-server';
import { supabaseAdmin } from '@/lib/supabase';
import { activationContext } from '@/lib/lifecycle/context';
import { createHash } from 'crypto';
export async function POST(req: NextRequest) {
  const { data: { user } } = await createClient().auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  if (typeof body.message !== 'string' || !body.message.trim() || body.message.length > 2000)
    return NextResponse.json({ error: 'Enter a message under 2,000 characters.' }, { status: 400 });
  try {
    if (!process.env.RESEND_API_KEY || !user.email) throw new Error('Email unavailable');
    const message = body.message.trim();
    const { state } = await activationContext(user.id);
    const db = supabaseAdmin as any;
    let result = await db.from('activation_support_requests').insert({ user_id: user.id, message, snapshot: state }).select('id').single();
    // Keep one open support request; follow-ups replace its latest message.
    if (result.error?.code === '23505') {
      result = await db.from('activation_support_requests').update({ message, snapshot: state })
        .eq('user_id', user.id).is('resolved_at', null).select('id').single();
    }
    if (result.error || !result.data?.id) throw new Error('Could not save request');
    const digest = createHash('sha256').update(message).digest('hex');
    // Separate from lifecycle delivery: this only notifies the founder.
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json',
        'Idempotency-Key': `support-${result.data.id}-${digest}` },
      body: JSON.stringify({ from: process.env.LIFECYCLE_EMAIL_FROM || 'CalConnect <support@calconnect.io>',
        to: ['n.christensen4@gmail.com'], reply_to: user.email,
        subject: 'CalConnect: message for the founder',
        text: `From: ${user.email}\n\n${message}` }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error('Email delivery failed');
    const sent = await response.json();
    if (!sent.id) throw new Error('Email delivery not confirmed');
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: 'Could not send your message. Please try again or email n.christensen4@gmail.com directly.' }, { status: 503 }); }
}
