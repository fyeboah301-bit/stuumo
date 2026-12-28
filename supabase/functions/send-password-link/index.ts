import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const ok = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { ...CORS, 'Content-Type': 'application/json' } })

function shell(inner: string) {
  return `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;background:#fff;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden">
      <div style="background:#6D28D9;padding:28px;text-align:center">
        <h1 style="color:#fff;font-size:24px;margin:0;font-family:Georgia,serif">Stuumo</h1>
      </div>
      <div style="padding:32px">${inner}</div>
      <div style="background:#F8FAFC;padding:16px 32px;text-align:center;border-top:1px solid #E2E8F0">
        <p style="color:#94A3B8;font-size:12px;margin:0">© Stuumo · This link is personal to you — please don't share it.</p>
      </div>
    </div>`
}

function createEmail(name: string, url: string) {
  return shell(`
    <div style="text-align:center;margin-bottom:20px">
      <div style="background:#DCFCE7;border-radius:50%;width:64px;height:64px;display:inline-flex;align-items:center;justify-content:center;font-size:28px">🎉</div>
    </div>
    <h2 style="color:#111;font-size:20px;text-align:center;margin:0 0 16px">Welcome to Stuumo!</h2>
    <p style="color:#374151;font-size:15px;line-height:1.6">Hi <strong>${name}</strong>,</p>
    <p style="color:#374151;font-size:15px;line-height:1.6">Great news — your teacher application has been <strong>approved</strong>. One last step: create a password to activate your account and go live so learners and parents can find and book you.</p>
    <div style="text-align:center;margin:28px 0">
      <a href="${url}" style="background:#6D28D9;color:#fff;padding:14px 32px;border-radius:8px;text-decoration:none;font-weight:700;font-size:15px">Create your password</a>
    </div>
    <p style="font-size:13px;color:#6B7280;line-height:1.6">If the button doesn't work, copy and paste this link into your browser:<br><span style="color:#6D28D9;word-break:break-all">${url}</span></p>
    <p style="font-size:13px;color:#6B7280">If you didn't apply to teach on Stuumo, you can safely ignore this email.</p>
  `)
}

function resetEmail(name: string, url: string) {
  return shell(`
    <h2 style="color:#111;font-size:20px;margin:0 0 16px">Reset your password</h2>
    <p style="color:#374151;font-size:15px;line-height:1.6">Hi <strong>${name}</strong>,</p>
    <p style="color:#374151;font-size:15px;line-height:1.6">We received a request to reset the password for your Stuumo account. Click the button below to choose a new one.</p>
    <div style="text-align:center;margin:28px 0">
      <a href="${url}" style="background:#6D28D9;color:#fff;padding:14px 32px;border-radius:8px;text-decoration:none;font-weight:700;font-size:15px">Reset password</a>
    </div>
    <p style="font-size:13px;color:#6B7280;line-height:1.6">If the button doesn't work, copy and paste this link into your browser:<br><span style="color:#6D28D9;word-break:break-all">${url}</span></p>
    <p style="font-size:13px;color:#6B7280">If you didn't request this, you can safely ignore this email — your password won't change.</p>
  `)
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })

  try {
    const { email, name, mode } = await req.json()
    if (!email) return ok({ error: 'email required' })

    const SB_URL = Deno.env.get('SUPABASE_URL')!
    const SB_SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const APP_URL = Deno.env.get('APP_URL') || 'https://stuumo.com'
    const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')
    const isCreate = mode === 'create'

    const admin = createClient(SB_URL, SB_SERVICE)

    // Generate a recovery token. We use the hashed token to build a link to OUR
    // page (not Supabase's /auth/v1/verify), so email link-scanners (e.g. Outlook
    // Safe Links) that pre-fetch the HTML don't consume the one-time token — only
    // the real person, whose browser runs verifyOtp, spends it.
    const { data, error } = await admin.auth.admin.generateLink({ type: 'recovery', email })
    if (error || !data?.properties?.hashed_token) {
      // User may not exist — return ok silently (no account enumeration).
      console.error('generateLink failed (non-fatal):', error?.message)
      return ok({ ok: true })
    }

    let displayName = (name || '').trim()
    if (!displayName && data.user?.id) {
      const { data: prof } = await admin.from('profiles').select('full_name').eq('id', data.user.id).single()
      displayName = prof?.full_name || ''
    }
    if (!displayName) displayName = 'there'

    const tokenHash = data.properties.hashed_token
    const url = `${APP_URL}/reset-password?token_hash=${encodeURIComponent(tokenHash)}&type=recovery&mode=${isCreate ? 'create' : 'reset'}`

    if (RESEND_API_KEY) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: 'Stuumo <noreply@stuumo.com>',
          reply_to: 'support@stuumo.com',
          to: [email],
          subject: isCreate ? 'Create your Stuumo password' : 'Reset your Stuumo password',
          html: isCreate ? createEmail(displayName, url) : resetEmail(displayName, url),
        }),
      })
      if (!res.ok) console.error('Resend failed:', res.status, await res.text())
    }

    return ok({ ok: true })
  } catch (err) {
    console.error('send-password-link error:', String(err))
    return ok({ ok: true })
  }
})
