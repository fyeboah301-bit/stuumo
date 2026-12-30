import { useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import NavBar from '../components/NavBar'
import PublicNav from '../components/PublicNav'
import Footer from '../components/Footer'
import { isNativeApp } from '../lib/platform'
import NativeHeader from '../components/NativeHeader'
import usePageMeta from '../hooks/usePageMeta'
import { BLUE, TEXT, TEXT_MUTED, GREY_BG, BORDER, SHADOW_LG } from '../styles/colors'

const CATEGORIES = [
  { key: 'safety', label: 'Safety concern (someone\u2019s wellbeing or a child\u2019s safety)' },
  { key: 'session_booking', label: 'Problem with a session or booking' },
  { key: 'user', label: 'Report a user' },
  { key: 'payment', label: 'Payment or refund issue' },
  { key: 'technical', label: 'Technical problem' },
  { key: 'other', label: 'Something else' },
]
const KEYS = CATEGORIES.map(c => c.key)

const inp = { width: '100%', padding: '12px 14px', border: `1.5px solid ${BORDER}`, borderRadius: '10px', fontSize: '15px', color: TEXT, background: '#fff', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }
const lbl = { fontSize: '13px', fontWeight: '600', color: TEXT, display: 'block', marginBottom: '6px' }

export default function Support() {
  usePageMeta('Help & Support', 'Contact Stuumo support or report a concern')
  const { user, profile } = useAuth()
  const [params] = useSearchParams()
  const topic = params.get('topic')
  const ctx = params.get('context') || ''
  const refId = params.get('ref') || ''

  const [category, setCategory] = useState(KEYS.includes(topic) ? topic : 'other')
  const [name, setName] = useState(profile?.full_name || '')
  const [email, setEmail] = useState(profile?.email || '')
  const [details, setDetails] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  const isSafety = category === 'safety'

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!details.trim()) return setError('Please describe the issue so we can help.')
    if (!email.trim() || !email.includes('@')) return setError('Please add an email address so we can reply to you.')
    setSending(true)
    try {
      const { error: fnErr } = await supabase.functions.invoke('submit-report', {
        body: {
          category,
          details: details.trim(),
          reporterName: name.trim(),
          reporterEmail: email.trim(),
          reporterRole: profile?.role || 'visitor',
          context: ctx,
          referenceId: refId,
          pageUrl: typeof window !== 'undefined' ? window.location.href : '',
        },
      })
      if (fnErr) throw fnErr
      setSent(true)
    } catch (_err) {
      setError('Sorry — something went wrong sending your message. You can also email us directly at support@stuumo.com.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: GREY_BG, fontFamily: 'Inter, system-ui, sans-serif', display: 'flex', flexDirection: 'column' }}>
      {isNativeApp() ? <NativeHeader title="Help & Support" /> : (user ? <NavBar /> : <PublicNav />)}

      <div style={{ maxWidth: '620px', width: '100%', margin: '0 auto', padding: '2rem 1.25rem', flex: 1, boxSizing: 'border-box' }}>
        <h1 style={{ fontSize: '28px', fontWeight: '800', color: TEXT, margin: '0 0 6px', letterSpacing: '-0.02em' }}>Help &amp; Support</h1>
        <p style={{ fontSize: '15px', color: TEXT_MUTED, margin: '0 0 1.75rem', lineHeight: 1.6 }}>
          Need help, or want to report something? Send us a message below and we&apos;ll get back to you. Reports about safety are reviewed first.
        </p>

        {sent ? (
          <div style={{ background: '#fff', border: BORDER, borderRadius: '18px', padding: '2rem', boxShadow: SHADOW_LG, textAlign: 'center' }}>
            <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: '#DCFCE7', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#15803D" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12.5l5 5 11-12" /></svg>
            </div>
            <h2 style={{ fontSize: '19px', fontWeight: '800', color: TEXT, margin: '0 0 8px' }}>Message sent</h2>
            <p style={{ fontSize: '14px', color: TEXT_MUTED, lineHeight: 1.6, margin: '0 0 1.25rem' }}>
              Thanks — our team has received your message and will reply to <strong>{email}</strong>. For safety concerns, we review as a priority.
            </p>
            <Link to="/dashboard" style={{ display: 'inline-block', padding: '12px 24px', background: '#6D28D9', color: '#fff', borderRadius: '50px', fontSize: '14px', fontWeight: '700', textDecoration: 'none' }}>Back to app</Link>
          </div>
        ) : (
          <form onSubmit={submit} style={{ background: '#fff', border: BORDER, borderRadius: '18px', padding: '1.75rem', boxShadow: SHADOW_LG, display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={lbl}>What is this about?</label>
              <select value={category} onChange={e => setCategory(e.target.value)} style={{ ...inp, cursor: 'pointer' }}>
                {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
            </div>

            {isSafety && (
              <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '10px', padding: '12px 14px', fontSize: '13px', color: '#B91C1C', lineHeight: 1.55 }}>
                If someone is in immediate danger, contact your local emergency services first. Then tell us here and we&apos;ll act quickly.
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={lbl}>Your name</label>
                <input style={inp} value={name} onChange={e => setName(e.target.value)} placeholder="Your name" />
              </div>
              <div>
                <label style={lbl}>Email *</label>
                <input type="email" style={inp} value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required />
              </div>
            </div>

            <div>
              <label style={lbl}>Tell us what happened *</label>
              <textarea value={details} onChange={e => setDetails(e.target.value)} rows={6} placeholder="Describe the issue with as much detail as you can. If it's about a specific person, session or booking, include their name or the date."
                style={{ ...inp, resize: 'vertical', minHeight: '120px', lineHeight: 1.5 }} required />
            </div>

            {error && <div style={{ background: '#FEF2F2', color: '#B91C1C', padding: '11px 14px', borderRadius: '10px', fontSize: '14px' }}>{error}</div>}

            <button type="submit" disabled={sending}
              style={{ width: '100%', padding: '14px', background: sending ? '#E2E8F0' : '#6D28D9', color: sending ? '#9CA3AF' : '#fff', border: 'none', borderRadius: '12px', fontSize: '15px', fontWeight: '700', cursor: sending ? 'not-allowed' : 'pointer', fontFamily: 'inherit' }}>
              {sending ? 'Sending\u2026' : 'Send message'}
            </button>
          </form>
        )}

        {/* Direct contact + links */}
        <div style={{ marginTop: '1.5rem', background: '#fff', border: BORDER, borderRadius: '16px', padding: '1.25rem 1.5rem', boxShadow: SHADOW_LG }}>
          <div style={{ fontSize: '14px', fontWeight: '700', color: TEXT, marginBottom: '6px' }}>Prefer email?</div>
          <p style={{ fontSize: '14px', color: TEXT_MUTED, margin: '0 0 14px', lineHeight: 1.6 }}>
            Write to us any time at <a href="mailto:support@stuumo.com" style={{ color: BLUE, fontWeight: '600', textDecoration: 'none' }}>support@stuumo.com</a>.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {[['FAQ', '/how-it-works#faq'], ['Terms', '/terms'], ['Privacy', '/privacy']].map(([label, to]) => (
              <Link key={to} to={to} style={{ fontSize: '13px', fontWeight: '600', color: TEXT, background: GREY_BG, border: BORDER, padding: '8px 14px', borderRadius: '50px', textDecoration: 'none' }}>{label}</Link>
            ))}
          </div>
        </div>
      </div>

      {!isNativeApp() && <Footer />}
    </div>
  )
}
