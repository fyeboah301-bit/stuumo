import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const ROLES = ['manager', 'coordinator', 'specialist']
const ROLE_LABEL: Record<string, string> = { manager: 'Manager', coordinator: 'Coordinator', specialist: 'Specialist' }

function inviteEmail(name: string, roleLabel: string, url: string) {
  return `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;background:#fff;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden">
    <div style="background:#6D28D9;padding:28px;text-align:center">
      <h1 style="color:#fff;font-size:24px;margin:0;font-family:Georgia,serif">Stuumo</h1>
      <div style="color:#C4B5FD;font-size:11px;letter-spacing:2px;text-transform:uppercase;margin-top:4px">Admin</div>
    </div>
    <div style="padding:32px">
      <h2 style="color:#111;font-size:20px;text-align:center;margin:0 0 16px">You've been added to the team</h2>
      <p style="color:#374151;font-size:15px;line-height:1.6">Hi <strong>${name}</strong>,</p>
      <p style="color:#374151;font-size:15px;line-height:1.6">You've been given access to the Stuumo admin panel as a <strong>${roleLabel}</strong>. Create your password to sign in.</p>
      <div style="text-align:center;margin:28px 0">
        <a href="${url}" style="background:#6D28D9;color:#fff;padding:14px 32px;border-radius:8px;text-decoration:none;font-weight:700;font-size:15px">Create your password</a>
      </div>
      <p style="font-size:13px;color:#6B7280;line-height:1.6">If the button doesn't work, copy this link into your browser:<br><span style="color:#6D28D9;word-break:break-all">${url}</span></p>
      <p style="font-size:13px;color:#6B7280">If you weren't expecting this, you can ignore this email.</p>
    </div>
    <div style="background:#F8FAFC;padding:16px 32px;text-align:center;border-top:1px solid #E2E8F0">
      <p style="color:#94A3B8;font-size:12px;margin:0">© Stuumo · This link is personal to you — please don't share it.</p>
    </div>
  </div>`
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  try {
    const SB_URL = Deno.env.get('SUPABASE_URL')!
    const SB_SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const ADMIN_APP_URL = Deno.env.get('ADMIN_APP_URL') || 'https://stuumo-admin.vercel.app'
    const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')
    const admin = createClient(SB_URL, SB_SERVICE)

    // --- authorize: caller must be a signed-in manager ---
    const authHeader = req.headers.get('Authorization') || ''
    const token = authHeader.replace('Bearer ', '').trim()
    if (!token) return json({ error: 'Not authorized.' }, 401)
    const { data: userData, error: userErr } = await admin.auth.getUser(token)
    if (userErr || !userData?.user) return json({ error: 'Not authorized.' }, 401)
    const { data: me } = await admin.from('admins').select('role').eq('id', userData.user.id).single()
    if (!me || (me.role || 'manager') !== 'manager') return json({ error: 'Only managers can invite admins.' }, 403)

    // --- validate input ---
    const { email, name, role } = await req.json()
    const cleanEmail = (email || '').trim().toLowerCase()
    const cleanName = (name || '').trim()
    if (!cleanEmail || !cleanEmail.includes('@')) return json({ error: 'A valid email is required.' }, 400)
    if (!ROLES.includes(role)) return json({ error: 'Invalid role.' }, 400)

    // --- create the auth user (ignore "already exists") ---
    let userId: string | undefined
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: cleanEmail, email_confirm: true, user_metadata: { full_name: cleanName },
    })
    if (created?.user) userId = created.user.id
    else if (createErr && !/registered|exists/i.test(createErr.message)) {
      return json({ error: createErr.message }, 400)
    }

    // --- recovery link (also resolves an existing user's id) ---
    const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({ type: 'recovery', email: cleanEmail })
    if (linkErr || !linkData?.properties?.hashed_token) return json({ error: 'Could not generate an invite link.' }, 400)
    if (!userId) userId = linkData.user?.id
    if (!userId) return json({ error: 'Could not resolve the new user.' }, 400)

    // --- make them an admin with the chosen role (permissions {} => role defaults) ---
    const { error: upsertErr } = await admin.from('admins')
      .upsert({ id: userId, full_name: cleanName, email: cleanEmail, role, permissions: {} }, { onConflict: 'id' })
    if (upsertErr) return json({ error: upsertErr.message }, 400)

    const inviteUrl = `${ADMIN_APP_URL}/set-password?token_hash=${encodeURIComponent(linkData.properties.hashed_token)}&type=recovery&mode=create`

    let emailed = false
    if (RESEND_API_KEY) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: 'Stuumo <noreply@stuumo.com>',
          reply_to: 'support@stuumo.com',
          to: [cleanEmail],
          subject: 'Your Stuumo admin access',
          html: inviteEmail(cleanName || 'there', ROLE_LABEL[role], inviteUrl),
        }),
      })
      emailed = res.ok
      if (!res.ok) console.error('Resend failed:', res.status, await res.text())
    }

    // invite_url returned so a manager can copy it if email isn't configured
    return json({ ok: true, emailed, invite_url: inviteUrl })
  } catch (err) {
    console.error('invite-admin error:', String(err))
    return json({ error: 'Something went wrong.' }, 500)
  }
})
