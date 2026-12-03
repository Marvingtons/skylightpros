import { quoteSchema, formatPhone, type QuoteInput } from '@/lib/quote-schema';

// Web APIs only (fetch, Request, Response). Runs in the Node.js runtime on Cloudflare Workers via
// OpenNext, which does not support `runtime = 'edge'`.

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function emailBody(q: QuoteInput) {
  const rows: [string, string | undefined][] = [
    ['Name', q.name],
    ['Phone', formatPhone(q.phone)],
    ['Email', q.email],
    ['City / ZIP', q.location],
    ['Service', q.service],
    ['Property', q.propertyType],
    ['Message', q.message],
  ];
  const text = rows.map(([k, v]) => `${k}: ${v || '—'}`).join('\n');
  const html = `<table cellpadding="6" style="font-family:Helvetica,Arial,sans-serif;font-size:14px">${rows
    .map(([k, v]) => `<tr><td style="color:#777;vertical-align:top">${k}</td><td>${escape(v || '—').replace(/\n/g, '<br>')}</td></tr>`)
    .join('')}</table>`;
  return { text, html };
}

export async function POST(req: Request) {
  let data: unknown;
  try {
    data = await req.json();
  } catch {
    return json({ ok: false, error: 'Invalid JSON' }, 400);
  }

  // honeypot: pretend success, deliver nothing
  if (data && typeof data === 'object' && 'company' in data && (data as { company?: unknown }).company) {
    return json({ ok: true });
  }

  const parsed = quoteSchema.safeParse(data);
  if (!parsed.success) {
    return json({ ok: false, errors: parsed.error.issues.map((i) => ({ field: i.path[0], message: i.message })) }, 422);
  }
  const quote = parsed.data;

  const key = process.env.RESEND_API_KEY;
  const to = process.env.QUOTE_TO_EMAIL;

  if (!key || !to) {
    // Delivery stub: no provider configured. Log and succeed (development / previews).
    console.log('[quote] delivery not configured (RESEND_API_KEY / QUOTE_TO_EMAIL missing). Payload:', JSON.stringify(quote));
    if (process.env.NODE_ENV === 'production') {
      console.warn('[quote] WARNING: production request received with no delivery configured.');
    }
    return json({ ok: true, delivered: false });
  }

  const { text, html } = emailBody(quote);
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.QUOTE_FROM_EMAIL || 'Skylight Pros Website <onboarding@resend.dev>',
      to: to.split(',').map((s) => s.trim()),
      reply_to: quote.email || undefined,
      subject: `Quote request: ${quote.service} — ${quote.name} (${quote.location})`,
      text,
      html,
    }),
  });

  if (!res.ok) {
    console.error('[quote] Resend error', res.status, await res.text().catch(() => ''));
    return json({ ok: false, error: 'Delivery failed' }, 502);
  }
  return json({ ok: true, delivered: true });
}
