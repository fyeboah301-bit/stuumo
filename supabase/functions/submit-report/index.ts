import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')

const CATEGORY_LABELS: Record<string, string> = {
  safety: 'Safety concern',
  session_booking: 'Problem with a session or booking',
  user: 'Report a user',
  payment: 'Payment or refund issue',
  technical: 'Technical problem',
  other: 'Something else',
}

const esc = (s: unknown) =>
  String(s ?? '').replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' } as Record<string, string>)[c])

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      },
    })
  }

  try {
    const body = await req.json()
    const {
      category = 'other', details = '', reporterName = '', reporterEmail = '',
      reporterRole = '', context = '', referenceId = '', pageUrl = '',
    } = body

    if (!details || !String(details).trim()) {
      return new Response(JSON.stringify({ error: 'Please describe the issue.' }), {
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
        status: 400,
      })
    }

    const isSafety = category === 'safety'
    const label = CATEGORY_LABELS[category] || 'Something else'
    // Routing: all reports go to support@ for now. Once safeguarding@stuumo.com
    // exists, change the safety recipient to it (and/or CC) in one line here.
    const to = 'support@stuumo.com'
    const subject = `${isSafety ? '[SAFETY CONCERN] ' : '[Report] '}${label}${reporterName ? ' — ' + reporterName : ''}`

    const rows: [string, string][] = [
      ['Category', label],
      ['Reporter', reporterName || '(not given)'],
      ['Email', reporterEmail || '(not given)'],
      ['Role', reporterRole || '(unknown)'],
      ['Where', context || '(general)'],
      ['Reference', referenceId || '—'],
      ['Page', pageUrl || '—'],
      ['Submitted', new Date().toISOString()],
    ]

    const emailHtml = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; background: #fff; border: 1px solid #E2E8F0; border-radius: 12px; overflow: hidden;">
        <div style="background: ${isSafety ? '#B91C1C' : '#6D28D9'}; padding: 1.25rem 2rem;">
          <h1 style="color: #fff; font-size: 18px; margin: 0;">${isSafety ? 'Safety concern reported' : 'New report / support request'}</h1>
        </div>
        <div style="padding: 1.5rem 2rem;">
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 1rem;">
            ${rows.map(([k, v]) => `<tr><td style="padding: 5px 0; color: #64748B; font-size: 13px; vertical-align: top; width: 120px;">${k}</td><td style="padding: 5px 0; color: #111; font-size: 13px; font-weight: 600;">${esc(v)}</td></tr>`).join('')}
          </table>
          <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 1rem;">
            <div style="color: #64748B; font-size: 12px; margin-bottom: 6px;">Details</div>
            <div style="color: #111; font-size: 14px; line-height: 1.6; white-space: pre-wrap;">${esc(details)}</div>
          </div>
          ${isSafety ? `<p style="color:#B91C1C;font-size:13px;margin-top:1rem;font-weight:600;">Flagged as a safety concern — please review promptly.</p>` : ''}
        </div>
      </div>
    `

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'Stuumo <noreply@stuumo.com>',
        reply_to: reporterEmail && String(reporterEmail).includes('@') ? reporterEmail : 'support@stuumo.com',
        to,
        subject,
        html: emailHtml,
      }),
    })
    const data = await res.json()
    return new Response(JSON.stringify({ ok: res.ok, id: data?.id }), {
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      status: res.ok ? 200 : 400,
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      status: 500,
    })
  }
})
