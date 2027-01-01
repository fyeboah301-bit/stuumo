import { useState, useEffect } from 'react'
import { useNavigate, Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Icon from '../components/Icon'
import Logo from '../components/Logo'

const inp = { width: '100%', padding: '12px 16px', border: '1.5px solid #E2E8F0', borderRadius: '10px', fontSize: '16px', color: '#0B0B0B', background: '#fff', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }
const lbl = { fontSize: '13px', fontWeight: '600', color: '#0B0B0B', display: 'block', marginBottom: '6px' }

export default function SetPassword() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const mode = params.get('mode') === 'create' ? 'create' : 'reset'

  const [ready, setReady] = useState(false)
  const [verifying, setVerifying] = useState(true)
  const [linkError, setLinkError] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  useEffect(() => {
    let active = true
    const tokenHash = params.get('token_hash')
    const type = params.get('type') || 'recovery'

    async function init() {
      // New, Outlook-safe flow: the email link carries a token_hash and lands here.
      // We verify it only now (in the real person's browser), so link-scanners that
      // merely pre-fetch the page never consume the one-time token.
      if (tokenHash) {
        const { error: vErr } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
        if (!active) return
        if (vErr) {
          setLinkError('This link has expired or was already used. Request a new one from the login page.')
          setVerifying(false)
          return
        }
        setReady(true); setVerifying(false)
        return
      }

      // Fallback: already-signed-in recovery session, or the older hash-based link.
      const { data } = await supabase.auth.getSession()
      if (!active) return
      if (data.session) setReady(true)
      setVerifying(false)
    }

    init()

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || session) { setReady(true); setVerifying(false) }
    })
    return () => { active = false; subscription.unsubscribe() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (password.length < 6) return setError('Password must be at least 6 characters')
    if (password !== confirm) return setError('Passwords do not match')
    setLoading(true)
    const { error: upErr } = await supabase.auth.updateUser({ password })
    setLoading(false)
    if (upErr) return setError(upErr.message)
    setDone(true)
  }

  const heading = mode === 'create' ? 'Create your password' : 'Reset your password'
  const subtext = mode === 'create'
    ? 'Welcome to Stuumo! Choose a password to activate your account and sign in.'
    : 'Choose a new password for your Stuumo account.'
  const ctaLabel = mode === 'create' ? 'Create password' : 'Reset password'

  return (
    <div style={{ minHeight: '100vh', background: '#F5F5F5', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '2rem 1rem', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <div style={{ width: '100%', maxWidth: '420px' }}>
        {typeof window !== 'undefined' && window.history.length > 1 && (
          <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', color: '#6D28D9', cursor: 'pointer', padding: '2px 0', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '4px', fontFamily: 'inherit', fontSize: '14px', fontWeight: '700' }}><Icon name="chevronLeft" size={20} color="#6D28D9" />Back</button>
        )}
        <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
          <Logo variant="yellow" height={32} />
        </div>
        <div style={{ background: '#fff', borderRadius: '20px', padding: '2rem', boxShadow: '0 4px 24px rgba(0,0,0,0.08)', border: '1px solid #E2E8F0' }}>
          {done ? (
            <div style={{ textAlign: 'center' }}>
              <div style={{ marginBottom: '1rem', color: '#16803D', display: 'flex', justifyContent: 'center' }}><Icon name="checkCircle" size={40} /></div>
              <h1 style={{ fontSize: '22px', fontWeight: '700', color: '#0B0B0B', marginBottom: '0.75rem' }}>{mode === 'create' ? 'Password created!' : 'Password updated!'}</h1>
              <p style={{ fontSize: '14px', color: '#6B7280', marginBottom: '1.5rem', lineHeight: '1.6' }}>You are now signed in to your Stuumo account.</p>
              <button onClick={() => navigate('/dashboard')} style={{ width: '100%', padding: '14px', background: '#6D28D9', color: '#fff', border: 'none', borderRadius: '12px', fontSize: '15px', fontWeight: '700', cursor: 'pointer', fontFamily: 'inherit' }}>Go to dashboard</button>
            </div>
          ) : verifying ? (
            <div style={{ textAlign: 'center', padding: '1rem 0' }}>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '6px', marginBottom: '1rem' }}>
                {[0, 1, 2].map((i) => (<div key={i} style={{ width: '9px', height: '9px', borderRadius: '50%', background: '#6D28D9', animation: `dot 1.4s ease-in-out ${i * 0.2}s infinite` }} />))}
              </div>
              <p style={{ fontSize: '14px', color: '#6B7280' }}>Verifying your link…</p>
              <style>{`@keyframes dot{0%,80%,100%{transform:scale(0.6);opacity:0.4}40%{transform:scale(1);opacity:1}}`}</style>
            </div>
          ) : !ready ? (
            <div style={{ textAlign: 'center' }}>
              <h1 style={{ fontSize: '20px', fontWeight: '700', color: '#0B0B0B', marginBottom: '0.75rem' }}>{heading}</h1>
              <p style={{ fontSize: '14px', color: '#6B7280', lineHeight: '1.6' }}>
                {linkError || 'Open this page from the link we emailed you.'} If you need a new link, go to the{' '}
                <Link to="/login" style={{ color: '#6D28D9', fontWeight: '700', textDecoration: 'none' }}>login page</Link>{' '}
                and choose "Set or reset your password".
              </p>
            </div>
          ) : (
            <>
              <h1 style={{ fontSize: '20px', fontWeight: '700', color: '#0B0B0B', marginBottom: '0.5rem' }}>{heading}</h1>
              <p style={{ fontSize: '13px', color: '#6B7280', marginBottom: '1.25rem' }}>{subtext}</p>
              {error && <div style={{ background: '#F5F5F5', color: '#DC2626', padding: '10px 14px', borderRadius: '10px', fontSize: '13px', marginBottom: '1rem', border: '1px solid #E2E8F0' }}>{error}</div>}
              <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label style={lbl}>{mode === 'create' ? 'Password *' : 'New password *'}</label>
                  <input type="password" style={inp} placeholder="At least 6 characters" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
                </div>
                <div>
                  <label style={lbl}>Confirm password *</label>
                  <input type="password" style={inp} placeholder="Repeat your password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
                </div>
                <button type="submit" disabled={loading} style={{ width: '100%', padding: '14px', background: loading ? '#E2E8F0' : '#6D28D9', color: loading ? '#9CA3AF' : '#fff', border: 'none', borderRadius: '12px', fontSize: '15px', fontWeight: '700', cursor: loading ? 'not-allowed' : 'pointer', fontFamily: 'inherit' }}>{loading ? 'Saving…' : ctaLabel}</button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
